import type { Action } from "../src/engine/actions";
import { nextAutoAction } from "../src/engine/autoplay";
import { defaultBalance, type Balance } from "../src/engine/balance";
import { createState } from "../src/engine/flow";
import { step } from "../src/engine/game";
import { activePlayers, allCompanies, leaderboard, mvpRace } from "../src/engine/queries";
import { rng, type Rng } from "../src/engine/rng";
import { check } from "../src/engine/rules";
import type { GameConfig, RoundType, State } from "../src/engine/types";
import { castVotes, companyDecisions, coupCall, STYLES, type Style } from "./bots";

const ROUNDS: RoundType[] = [
  "standard",
  "standard",
  "boardMeeting",
  "bullMarket",
  "transferWindow",
  "recession",
  "standard",
  "boardMeeting",
  "standard",
  "final",
];

export interface GameStats {
  players: number;
  companies: number;
  /** Companies with negative cash after round 3. */
  inDebtAfter3: number;
  leaderAfter5Won: boolean;
  winnerStyle: Style;
  /** Company values at the end, highest first. */
  values: number[];
  /** Company values after each round, per company. */
  valueByRound: number[][];
  spins: number;
  /** Screens with a wheel reel; spins on one screen stack into one reel. */
  reels: number;
  spinsByTrigger: Record<string, number>;
  statusesAtEnd: number;
  coups: number;
  coupsPassed: number;
  fired: number;
  transfers: number;
  bankruptcies: number;
  businessesBought: number;
  officeMoves: number;
  /** Companies that moved office, and how many of them won. */
  officeWinners: number;
  taxPaid: number;
  revenue: number;
  inDebtAtEnd: number;
  mvpInWinner: boolean;
  mvpIsWinningCeo: boolean;
  mvpPoints: number;
}

/** Fixes the party size: a company count, and a range of players. Random when left out. */
export interface PartySize {
  companies: number;
  players: [number, number];
}

export function randomConfig(r: Rng, size?: PartySize): GameConfig {
  const count = size ? r.int(...size.players) : r.int(6, 15);
  const companies = size?.companies ?? r.int(2, Math.min(4, Math.floor(count / 3)));
  const ids = Array.from({ length: count }, (_, i) => `p${i}`);
  const shuffled = r.shuffle(ids);
  return {
    players: ids.map((id) => ({ id, name: id, avatar: "🤖" })),
    companies: Array.from({ length: companies }, (_, c) => ({
      id: `c${c}`,
      name: `Company ${c}`,
      members: shuffled.filter((_, i) => i % companies === c),
    })),
    rounds: ROUNDS.map((type, i) => ({ type, mode: i % 2 === 1 ? "team" : "individual" })),
    startingCash: 100_000,
  };
}

function spinAll(state: State): void {
  while (state.pendingSpins.length > 0) step(state, { type: "spin" });
}

function tryStep(state: State, action: Action): boolean {
  if (check(state, action) !== null) return false;
  step(state, action);
  return true;
}

export function simulateGame(
  seed: string,
  balance: Balance = defaultBalance,
  size?: PartySize,
): GameStats {
  const r = rng(seed, "sim");
  const config = randomConfig(r, size);
  const state = createState(config, structuredClone(balance), seed);
  const styles: Record<string, Style> = Object.fromEntries(
    config.companies.map((c) => [c.id, r.pick(STYLES)]),
  );
  const valueByRound: number[][] = [];
  let leaderAfter5: string | null = null;
  let inDebtAfter3 = 0;
  let decided = -1;

  for (let i = 0; i < 5_000 && state.screen !== "end"; i++) {
    if (
      state.screen === "decisions" &&
      decided !== state.round &&
      state.pendingSpins.length === 0
    ) {
      decided = state.round;
      for (const company of allCompanies(state)) {
        const call = coupCall(state, company.id, r);
        if (call && tryStep(state, call)) {
          castVotes(state, r).forEach((a) => tryStep(state, a));
          tryStep(state, { type: "closeVote" });
          spinAll(state);
        }
      }
      for (const company of allCompanies(state)) {
        companyDecisions(state, company.id, styles[company.id] ?? "balanced", r).forEach((a) =>
          tryStep(state, a),
        );
        spinAll(state);
      }
    }

    const wasStandings = state.screen === "standings";
    const action = nextAutoAction(state);
    if (!action) throw new Error(`Stuck on ${state.screen} in round ${state.round}`);
    step(state, action);

    if (!wasStandings && state.screen === "standings") {
      valueByRound.push(leaderboard(state).map((s) => s.value));
      if (state.round === 2) inDebtAfter3 = allCompanies(state).filter((c) => c.cash < 0).length;
      if (state.round === 4) leaderAfter5 = leaderboard(state)[0]?.companyId ?? null;
    }
  }

  const board = leaderboard(state);
  const winner = board[0]?.companyId ?? "";
  const mvp = mvpRace(state)[0];
  const mvpPlayer = mvp ? state.players[mvp.playerId] : undefined;
  const moments = state.moments;
  const sumLedger = (kind: string, note?: string) =>
    state.ledger
      .filter((e) => e.kind === kind && (note === undefined || e.note === note))
      .reduce((sum, e) => sum + e.amount, 0);
  const movers = new Set(moments.flatMap((m) => (m.kind === "officeMove" ? [m.companyId] : [])));

  return {
    players: activePlayers(state).length,
    companies: config.companies.length,
    inDebtAfter3,
    leaderAfter5Won: leaderAfter5 === winner,
    winnerStyle: styles[winner] ?? "balanced",
    values: board.map((s) => s.value),
    valueByRound,
    spins: moments.filter((m) => m.kind === "spin").length,
    reels: new Set(moments.flatMap((m) => (m.kind === "spin" ? [`${m.round}/${m.screen}`] : [])))
      .size,
    spinsByTrigger: moments.reduce<Record<string, number>>((acc, m) => {
      if (m.kind === "spin") acc[m.trigger.kind] = (acc[m.trigger.kind] ?? 0) + 1;
      return acc;
    }, {}),
    statusesAtEnd: activePlayers(state).reduce((sum, p) => sum + Object.keys(p.statuses).length, 0),
    coups: moments.filter((m) => m.kind === "coup").length,
    coupsPassed: moments.filter((m) => m.kind === "coup" && m.passed).length,
    fired: moments.filter((m) => m.kind === "fired").length,
    transfers: moments.filter((m) => m.kind === "joined" && m.reason === "offer").length,
    bankruptcies: moments.filter((m) => m.kind === "bankrupt").length,
    businessesBought: state.ledger.filter((e) => e.kind === "businessTrade" && e.amount < 0).length,
    officeMoves: movers.size,
    officeWinners: movers.has(winner) ? 1 : 0,
    taxPaid: -sumLedger("tax"),
    revenue: sumLedger("revenue"),
    inDebtAtEnd: allCompanies(state).filter((c) => c.cash < 0).length,
    mvpInWinner: mvpPlayer?.companyId === winner,
    mvpIsWinningCeo: mvp !== undefined && state.companies[winner]?.ceoId === mvp.playerId,
    mvpPoints: mvp?.points ?? 0,
  };
}
