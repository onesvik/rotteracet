import type { Action } from "../src/engine/actions";
import { defaultBalance, type Balance } from "../src/engine/balance";
import { createState } from "../src/engine/flow";
import { step } from "../src/engine/game";
import {
  allCompanies,
  betPayout,
  cureCost,
  currentRecord,
  currentType,
  leaderboard,
  members,
} from "../src/engine/queries";
import { rng } from "../src/engine/rng";
import { advanceBlockers, fireDestinations } from "../src/engine/rules";
import { nextCeo } from "../src/engine/autoplay";
import type {
  CompanyState,
  GameConfig,
  PlayerState,
  RoundType,
  State,
  StatusId,
} from "../src/engine/types";
import { STATUSES } from "../src/engine/types";

/** Head start of a strong team at the activities. */
const STRONG = 0.5;
/** How much each activity suits each team, ± half of this; the table knows it. */
const FIT = 0.6;
/** Luck on the night, ± half of this. */
const LUCK = 1;

const ROUNDS: RoundType[] = [
  "standard",
  "standard",
  "standard",
  "standard",
  "layoffs",
  "standard",
  "standard",
  "standard",
  "standard",
  "final",
];

export type Bettor = "smart" | "never";
export type Firer = "fires" | "keeps";

export interface Team {
  strong: boolean;
  bettor: Bettor;
  firer: Firer;
}

export interface PartySize {
  companies: number;
  players: [number, number];
}

export interface SimOptions {
  size?: PartySize | undefined;
  /** Some teams are strong at the activities. Without it, every team is as good. */
  skills?: boolean;
}

export interface GameStats {
  companies: number;
  players: number;
  teams: Team[];
  /** Index of the winning team, by company order. */
  winner: number;
  leaderAtHalfWon: boolean;
  /** Where the money came from over the game, summed over every team. */
  prize: number;
  betWins: number;
  betStakes: number;
  statusCosts: number;
  slots: number;
  cures: number;
  fired: number;
  spins: number;
  statusesAtEnd: number;
  /** Cash at the end, best first. */
  cash: number[];
}

/** What a status costs a team per round, as a bot sees it. */
function perRound(state: State, status: StatusId): number {
  if (status === "gambler") return 15;
  return state.balance.statuses.costs[status] ?? 0;
}

function burden(state: State, p: PlayerState): number {
  return STATUSES.reduce((sum, s) => sum + (p.statuses[s] ? perRound(state, s) : 0), 0);
}

function strengthAt(state: State, teams: Map<string, Team>, companyId: string): number {
  const fit = (rng(state.seed, "fit", state.round, companyId).next() - 0.5) * FIT;
  return (teams.get(companyId)?.strong ? STRONG : 0) + fit;
}

/** What a bot team shouts before the activity: a firing, a cure or a bet. */
function decide(state: State, teams: Map<string, Team>, c: CompanyState): Action | null {
  const team = teams.get(c.id);
  if (!team) return null;
  const record = currentRecord(state);
  const roundsLeft = state.roundTypes.length - state.round;
  const staff = members(state, c.id);

  if (!record.fired.includes(c.id)) {
    const destinations = fireDestinations(state, c);
    const worst = [...staff].sort((a, b) => burden(state, b) - burden(state, a))[0];
    const layoffs = currentType(state) === "layoffs";
    const wants = team.firer === "fires" && worst !== undefined && burden(state, worst) > 0;
    if (worst && destinations.length > 0 && (wants || layoffs)) {
      // Hand the habit to the leader, if the rules allow it.
      const board = leaderboard(state).map((s) => s.companyId);
      const to = [...destinations].sort((a, b) => board.indexOf(a.id) - board.indexOf(b.id))[0];
      if (to) return { type: "fire", companyId: c.id, playerId: worst.id, to: to.id };
    }
  }

  // Cure what would cost more than the cure over the rounds left.
  for (const p of staff) {
    for (const s of STATUSES) {
      if (!p.statuses[s]) continue;
      const cost = cureCost(state, s);
      if (perRound(state, s) * roundsLeft > cost && c.cash >= cost + 100) {
        return { type: "treat", playerId: p.id, status: s };
      }
    }
  }

  if (team.bettor === "smart" && !(c.id in record.bets) && c.cash > 0) {
    const others = allCompanies(state).filter((o) => o.id !== c.id);
    const best = [...others].sort(
      (a, b) => strengthAt(state, teams, b.id) - strengthAt(state, teams, a.id),
    )[0];
    const edge = best ? strengthAt(state, teams, best.id) : 0;
    // Bet when the favourite's chance beats the payout's break-even.
    const chance = Math.min(0.9, 1 / allCompanies(state).length + edge * 0.5);
    const cap = state.balance.bets.maxStake ?? Infinity;
    const amount = Math.min(cap, Math.round(c.cash * 0.2));
    if (best && amount > 0 && chance * betPayout(state) > 1) {
      return { type: "bet", companyId: c.id, on: best.id, amount };
    }
  }
  return null;
}

function placings(state: State, teams: Map<string, Team>): Record<string, number> {
  const scores = allCompanies(state).map((c) => ({
    id: c.id,
    score:
      strengthAt(state, teams, c.id) +
      (rng(state.seed, "luck", state.round, c.id).next() - 0.5) * LUCK,
  }));
  scores.sort((a, b) => b.score - a.score);
  return Object.fromEntries(scores.map((s, i) => [s.id, i + 1]));
}

function makeConfig(seed: string, size: PartySize | undefined): GameConfig {
  const r = rng(seed, "config");
  const companies = size?.companies ?? r.int(2, 4);
  const players = size ? r.int(size.players[0], size.players[1]) : r.int(companies * 2, 16);
  const ids = Array.from({ length: players }, (_, i) => `p${i}`);
  return {
    players: ids.map((id) => ({ id, name: id, avatar: "🐀" })),
    companies: Array.from({ length: companies }, (_, c) => ({
      id: `c${c}`,
      name: `Team ${c}`,
      members: ids.filter((_, i) => i % companies === c),
      ceo: ids[c],
    })),
    rounds: ROUNDS.map((type) => ({ type })),
    startingCash: 1_000,
  };
}

export function simulateGame(
  seed: string,
  balance: Balance = defaultBalance,
  options: SimOptions = {},
): GameStats {
  const config = makeConfig(seed, options.size);
  const state = createState(config, structuredClone(balance), seed);
  const r = rng(seed, "teams");
  const teams = new Map<string, Team>(
    config.companies.map((c) => [
      c.id,
      {
        strong: options.skills === true && r.chance(0.5),
        bettor: r.chance(0.5) ? "smart" : "never",
        firer: r.chance(0.5) ? "fires" : "keeps",
      },
    ]),
  );
  let leaderAtHalf: string | null = null;

  for (let i = 0; i < 5_000 && state.screen !== "end"; i++) {
    if (state.pendingSpins.length > 0) {
      step(state, { type: "spin" });
      continue;
    }
    const ceo = nextCeo(state);
    if (ceo) {
      step(state, ceo);
      continue;
    }
    if (state.screen === "decisions") {
      const action = allCompanies(state)
        .map((c) => decide(state, teams, c))
        .find((a) => a !== null);
      if (action) {
        step(state, action);
        continue;
      }
    }
    if (state.screen === "activity" && currentRecord(state).activity === null) {
      step(state, { type: "recordActivity", placings: placings(state, teams) });
      continue;
    }
    const blockers = advanceBlockers(state);
    if (blockers.length > 0) throw new Error(blockers.join(", "));
    if (state.screen === "recap" && state.round === Math.floor(state.roundTypes.length / 2) - 1) {
      leaderAtHalf = leaderboard(state)[0]?.companyId ?? null;
    }
    step(state, { type: "advance" });
  }

  const board = leaderboard(state);
  const winnerId = board[0]?.companyId ?? "";
  const total = (kind: string) =>
    state.ledger.filter((e) => e.kind === kind).reduce((sum, e) => sum + e.amount, 0);
  return {
    companies: config.companies.length,
    players: config.players.length,
    teams: config.companies.map(
      (c) => teams.get(c.id) ?? { strong: false, bettor: "never", firer: "keeps" },
    ),
    winner: config.companies.findIndex((c) => c.id === winnerId),
    leaderAtHalfWon: leaderAtHalf === winnerId,
    prize: total("prize"),
    betWins: total("betWin"),
    betStakes: -total("bet"),
    statusCosts: -total("status"),
    slots: total("slots"),
    cures: -total("cure"),
    fired: state.moments.filter((m) => m.kind === "fired").length,
    spins: state.moments.filter((m) => m.kind === "spin").length,
    statusesAtEnd: Object.values(state.players).reduce(
      (sum, p) => sum + Object.keys(p.statuses).length,
      0,
    ),
    cash: board.map((s) => s.value),
  };
}
