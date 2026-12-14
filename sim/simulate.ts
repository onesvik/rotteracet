import type { Action } from "../src/engine/actions";
import { nextAutoAction } from "../src/engine/autoplay";
import { defaultBalance, type Balance } from "../src/engine/balance";
import { createState } from "../src/engine/flow";
import { step } from "../src/engine/game";
import { activePlayers, allCompanies, ceoCrisis, leaderboard } from "../src/engine/queries";
import { rng, type Rng } from "../src/engine/rng";
import { check } from "../src/engine/rules";
import type { GameConfig, RoundType, State } from "../src/engine/types";
import {
  castVotes,
  companyDecisions,
  coupCall,
  STYLES,
  type CoupPolicy,
  type Play,
  type Style,
} from "./bots";

/** Head start of a strong company in the activities: it beats a weak one about 75% of the time. */
const STRONG = 0.3;
/**
 * How much each announced activity suits each company, ± half of this. Beer pong suits other
 * people than a quiz, and the table knows who, so a strong company can be the underdog at
 * one activity: that is what the smart companies bet on.
 */
const FIT = 0.6;

/** A company's expected strength at this round's activity: what the table knows. */
function strengthAt(state: State, skills: Map<string, Skill>, companyId: string): number {
  const fit = (rng(state.seed, "fit", state.round, companyId).next() - 0.5) * FIT;
  return (skills.get(companyId)?.strong ? STRONG : 0) + fit;
}

const ROUNDS: RoundType[] = [
  "standard",
  "standard",
  "standard",
  "bullMarket",
  "transferWindow",
  "recession",
  "standard",
  "transferWindow",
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
  winnerId: string;
  /** Companies that were ever in a CEO crisis, or ever had a Forbes cover CEO. */
  crisisIds: string[];
  forbesIds: string[];
  /** Company-rounds that ended in a CEO crisis. */
  crisisRounds: number;
  /** Companies that were ever in a CEO crisis, and whether one of them won. */
  crisisCompanies: number;
  crisisWon: boolean;
  /** Companies in crisis that replaced the CEO, and those that kept the CEO to the end. */
  ousted: number;
  oustedWon: boolean;
  kept: number;
  keptWon: boolean;
  freshStarts: number;
  forbesCovers: number;
  /** Cash Forbes CEOs took, summed. */
  forbesPaid: number;
  /** What every company gained from price moves on the stocks it held, summed. */
  stockGains: number;
  /** Money every company put into stocks (buys, including crypto bro buys). */
  stockBought: number;
  /** Growth of every company: end value minus starting cash, summed. */
  growth: number;
  winnerStockGains: number;
  winnerGrowth: number;
  /** Without anyone's stock gains, another company would have won. */
  stocksDecide: boolean;
  /**
   * How far apart the companies ended, split into what the activities did (the revenue
   * their placings added or cost) and everything else: the variance of each across companies.
   */
  activitySpread: number;
  otherSpread: number;
  /** The company with the best activity placings won. */
  bestAtActivitiesWon: boolean;
  /** Without the activities' revenue, another company would have won. */
  activitiesDecide: boolean;
  /** With skills: each company's "activities/play" cell, and the winner's. */
  cells: string[];
  winnerCell: string | null;
  /** With skills: stock gains, money put into stocks and end value by cell. */
  byCell: Record<string, { gains: number; bought: number; value: number }>;
}

export interface SimOptions {
  size?: PartySize;
  /**
   * Gives every company a skill: strong or weak at the activities, smart or bad (blind or
   * passive) at the money game, so each matters can be measured.
   */
  skills?: boolean;
  /** Bots stage coups (normal) or never do, to measure what coups are worth. Per company id. */
  coups?: CoupPolicy | Record<string, CoupPolicy>;
}

type Skill = { strong: boolean; play: Play };

/** Placings that favour the strong companies, for the skills runs. */
function skilledPlacings(
  state: State,
  action: Extract<Action, { type: "recordActivity" }>,
  skills: Map<string, Skill>,
  r: Rng,
): Action {
  const score = (companyId: string | null) =>
    r.next() + (companyId !== null ? strengthAt(state, skills, companyId) : 0);
  const ids = Object.keys(action.placings);
  const scores = new Map(
    ids.map((id) => [
      id,
      action.mode === "team" ? score(id) : score(state.players[id]?.companyId ?? null),
    ]),
  );
  const order = [...ids].sort((a, b) => (scores.get(b) ?? 0) - (scores.get(a) ?? 0));
  return { ...action, placings: Object.fromEntries(order.map((id, i) => [id, i + 1])) };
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
  { size, skills: withSkills = false, coups = "normal" }: SimOptions = {},
): GameStats {
  const r = rng(seed, "sim");
  const config = randomConfig(r, size);
  const skills = new Map<string, Skill>();
  if (withSkills) {
    const cells: Skill[] = [
      { strong: true, play: "smart" },
      { strong: true, play: r.pick(["blind", "passive"] as const) },
      { strong: false, play: "smart" },
      { strong: false, play: r.pick(["blind", "passive"] as const) },
    ];
    r.shuffle(config.companies).forEach((c, i) => {
      const cell = cells[i % cells.length];
      if (cell) skills.set(c.id, cell);
    });
  }
  const cellOf = (id: string) => {
    const skill = skills.get(id);
    return skill ? `${skill.strong ? "strong" : "weak"}/${skill.play}` : null;
  };
  const state = createState(config, structuredClone(balance), seed);
  const styles: Record<string, Style> = Object.fromEntries(
    config.companies.map((c) => [c.id, r.pick(STYLES)]),
  );
  const valueByRound: number[][] = [];
  let leaderAfter5: string | null = null;
  let inDebtAfter3 = 0;
  let decided = -1;
  let crisisRounds = 0;
  const inCrisis = new Set<string>();
  const withForbes = new Set<string>();

  for (let i = 0; i < 5_000 && state.screen !== "end"; i++) {
    if (
      state.screen === "decisions" &&
      decided !== state.round &&
      state.pendingSpins.length === 0
    ) {
      decided = state.round;
      const strengths =
        skills.size > 0
          ? Object.fromEntries([...skills.keys()].map((id) => [id, strengthAt(state, skills, id)]))
          : undefined;
      for (const company of allCompanies(state)) {
        const call = coupCall(
          state,
          company.id,
          r,
          typeof coups === "string" ? coups : (coups[company.id] ?? "normal"),
        );
        if (call && tryStep(state, call)) {
          castVotes(state, r).forEach((a) => tryStep(state, a));
          tryStep(state, { type: "closeVote" });
          spinAll(state);
        }
      }
      for (const company of allCompanies(state)) {
        companyDecisions(
          state,
          company.id,
          styles[company.id] ?? "balanced",
          r,
          skills.get(company.id)?.play,
          strengths,
        ).forEach((a) => tryStep(state, a));
        spinAll(state);
      }
    }

    const wasStandings = state.screen === "standings";
    let action = nextAutoAction(state);
    if (!action) throw new Error(`Stuck on ${state.screen} in round ${state.round}`);
    if (action.type === "recordActivity" && skills.size > 0) {
      action = skilledPlacings(state, action, skills, r);
    }
    step(state, action);

    if (!wasStandings && state.screen === "standings") {
      valueByRound.push(leaderboard(state).map((s) => s.value));
      for (const c of allCompanies(state)) {
        if (c.forbes !== null) withForbes.add(c.id);
        if (!ceoCrisis(c)) continue;
        crisisRounds++;
        inCrisis.add(c.id);
      }
      if (state.round === 2) inDebtAfter3 = allCompanies(state).filter((c) => c.cash < 0).length;
      if (state.round === 4) leaderAfter5 = leaderboard(state)[0]?.companyId ?? null;
    }
  }

  const board = leaderboard(state);
  const winner = board[0]?.companyId ?? "";
  const moments = state.moments;
  const sumLedger = (kind: string, note?: string) =>
    state.ledger
      .filter((e) => e.kind === kind && (note === undefined || e.note === note))
      .reduce((sum, e) => sum + e.amount, 0);
  const fresh = new Set(
    moments.flatMap((m) => (m.kind === "newCeo" && m.crisis ? [m.companyId] : [])),
  );
  const movers = new Set(moments.flatMap((m) => (m.kind === "officeMove" ? [m.companyId] : [])));

  const gains = new Map<string, number>();
  for (const record of state.rounds) {
    for (const deltas of Object.values(record.holderDeltas)) {
      for (const [id, delta] of Object.entries(deltas)) gains.set(id, (gains.get(id) ?? 0) + delta);
    }
  }
  const gain = (id: string) => gains.get(id) ?? 0;
  const withoutStocks = [...board].sort(
    (a, b) => b.value - gain(b.companyId) - (a.value - gain(a.companyId)),
  );
  const start = config.startingCash + balance.stocks.founderShares * balance.stocks.startPrice;

  // Revenue the placings added or cost, after corporate tax: the activities' money.
  const spread = state.balance.company.revenueSpread;
  const keep = 1 - state.balance.taxes.corporate;
  const fromActivities = new Map<string, number>();
  const placingScore = new Map<string, number>();
  for (const record of state.rounds) {
    for (const [id, revenue] of Object.entries(record.revenue)) {
      const score = record.companyScores[id] ?? 0.5;
      const factor = 1 - spread + 2 * spread * score;
      const extra = factor > 0 ? (revenue * 2 * spread * (score - 0.5)) / factor : 0;
      fromActivities.set(id, (fromActivities.get(id) ?? 0) + extra * keep);
      placingScore.set(id, (placingScore.get(id) ?? 0) + score);
    }
  }
  const act = (id: string) => fromActivities.get(id) ?? 0;
  const variance = (xs: number[]) => {
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    return xs.reduce((sum, x) => sum + (x - mean) ** 2, 0) / xs.length;
  };
  const bestAtActivities = [...placingScore.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const withoutActivities = [...board].sort(
    (a, b) => b.value - act(b.companyId) - (a.value - act(a.companyId)),
  );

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
    winnerId: winner,
    crisisIds: [...inCrisis],
    forbesIds: [...withForbes],
    crisisRounds,
    crisisCompanies: inCrisis.size,
    crisisWon: inCrisis.has(winner),
    ousted: fresh.size,
    oustedWon: fresh.has(winner),
    kept: [...inCrisis].filter((id) => !fresh.has(id)).length,
    keptWon: inCrisis.has(winner) && !fresh.has(winner),
    freshStarts: moments.filter((m) => m.kind === "newCeo" && m.crisis).length,
    forbesCovers: moments.filter((m) => m.kind === "spin" && m.slot === "forbes").length,
    forbesPaid: -sumLedger("ceoPay"),
    stockGains: board.reduce((sum, c) => sum + gain(c.companyId), 0),
    stockBought: -state.ledger
      .filter((e) => (e.kind === "stockTrade" || e.kind === "crypto") && e.amount < 0)
      .reduce((sum, e) => sum + e.amount, 0),
    growth: board.reduce((sum, c) => sum + c.value - start, 0),
    winnerStockGains: gain(winner),
    winnerGrowth: (board[0]?.value ?? start) - start,
    stocksDecide: withoutStocks[0]?.companyId !== winner,
    activitySpread: variance(board.map((c) => act(c.companyId))),
    otherSpread: variance(board.map((c) => c.value - act(c.companyId))),
    bestAtActivitiesWon: bestAtActivities === winner,
    activitiesDecide: withoutActivities[0]?.companyId !== winner,
    cells: config.companies.flatMap((c) => cellOf(c.id) ?? []),
    winnerCell: cellOf(winner),
    byCell: Object.fromEntries(
      board.flatMap((c) => {
        const cell = cellOf(c.companyId);
        if (!cell) return [];
        const bought = -state.ledger
          .filter((e) => e.companyId === c.companyId && e.kind === "stockTrade" && e.amount < 0)
          .reduce((sum, e) => sum + e.amount, 0);
        return [[cell, { gains: gain(c.companyId), bought, value: c.value }]];
      }),
    ),
  };
}
