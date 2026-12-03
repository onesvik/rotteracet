import type { Action } from "../src/engine/actions";
import { nextAutoAction } from "../src/engine/autoplay";
import { defaultBalance, type Balance } from "../src/engine/balance";
import { createState } from "../src/engine/flow";
import { step } from "../src/engine/game";
import { activePlayers, leaderboard, netWorth } from "../src/engine/queries";
import { rng, type Rng } from "../src/engine/rng";
import { check } from "../src/engine/rules";
import type { GameConfig, RoundType, State } from "../src/engine/types";
import { castVotes, ceoDecisions, playerDecisions, STYLES, voteCall, type Style } from "./bots";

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
  /** 1-based round each company got its first CEO; null if never. */
  firstCeo: (number | null)[];
  /** Players with negative net worth after round 3. */
  brokeAfter3: number;
  /** Players with negative cash after round 3. */
  inDebtAfter3: number;
  leaderAfter5Won: boolean;
  winnerStyle: Style;
  levels: number[];
  netWorths: number[];
  spins: number;
  /** Screens with a wheel reel; spins on one screen stack into one reel. */
  reels: number;
  spinsByTrigger: Record<string, number>;
  /** Did a CEO (at the end) win? */
  ceoWon: boolean;
  statusesAtEnd: number;
  votes: number;
  votesPassed: number;
  fired: number;
  bankruptcies: number;
  businessesBought: number;
  taxPaid: number;
  salaryPaid: number;
  inDebtAtEnd: number;
  /** Net worth after each round, per player. */
  worthByRound: number[][];
  levelByRound: number[][];
}

export function randomConfig(r: Rng): GameConfig {
  const count = r.int(4, 10);
  const companies = count <= 5 ? 2 : r.int(2, 3);
  const ids = Array.from({ length: count }, (_, i) => `p${i}`);
  const shuffled = r.shuffle(ids);
  return {
    players: ids.map((id) => ({ id, name: id, avatar: "🤖" })),
    companies: Array.from({ length: companies }, (_, c) => ({
      id: `c${c}`,
      name: `Company ${c}`,
      members: shuffled.filter((_, i) => i % companies === c),
    })),
    rounds: ROUNDS.map((type) => ({ type })),
    startingCash: 10_000,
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

export function simulateGame(seed: string, balance: Balance = defaultBalance): GameStats {
  const r = rng(seed, "sim");
  const config = randomConfig(r);
  const state = createState(config, structuredClone(balance), seed);
  const styles: Record<string, Style> = Object.fromEntries(
    config.players.map((p) => [p.id, r.pick(STYLES)]),
  );
  const worthByRound: number[][] = [];
  const levelByRound: number[][] = [];
  let leaderAfter5: string | null = null;
  let brokeAfter3 = 0;
  let inDebtAfter3 = 0;
  let decided = -1;

  for (let i = 0; i < 5_000 && state.screen !== "end"; i++) {
    if (
      state.screen === "decisions" &&
      decided !== state.round &&
      state.pendingSpins.length === 0
    ) {
      decided = state.round;
      for (const company of Object.values(state.companies)) {
        const call = voteCall(state, company.id, r);
        if (call && tryStep(state, call)) {
          castVotes(state, styles, r).forEach((a) => tryStep(state, a));
          tryStep(state, { type: "closeVote" });
          spinAll(state);
        }
      }
      for (const p of activePlayers(state)) {
        playerDecisions(state, p.id, styles[p.id] ?? "balanced", r).forEach((a) =>
          tryStep(state, a),
        );
      }
      for (const company of Object.values(state.companies)) {
        ceoDecisions(state, company.id, r).forEach((a) => tryStep(state, a));
      }
    }

    const wasCareer = state.screen === "career";
    const action = nextAutoAction(state);
    if (!action) throw new Error(`Stuck on ${state.screen} in round ${state.round}`);
    step(state, action);

    if (!wasCareer && state.screen === "career") {
      const players = activePlayers(state);
      worthByRound.push(players.map((p) => netWorth(state, p.id)));
      levelByRound.push(players.map((p) => p.level));
      if (state.round === 2) {
        brokeAfter3 = players.filter((p) => netWorth(state, p.id) < 0).length;
        inDebtAfter3 = players.filter((p) => p.cash < 0).length;
      }
      if (state.round === 4) leaderAfter5 = leaderboard(state)[0]?.playerId ?? null;
    }
  }

  const board = leaderboard(state);
  const winner = board[0]?.playerId ?? "";
  const moments = state.moments;
  const ceoMoments = moments.filter((m) => m.kind === "newCeo");
  const sumLedger = (kind: string) =>
    state.ledger.filter((e) => e.kind === kind).reduce((sum, e) => sum + e.amount, 0);
  const players = activePlayers(state);

  return {
    players: players.length,
    firstCeo: config.companies.map((c) => {
      const first = ceoMoments.find((m) => m.companyId === c.id);
      return first ? first.round + 1 : null;
    }),
    brokeAfter3,
    inDebtAfter3,
    leaderAfter5Won: leaderAfter5 === winner,
    winnerStyle: styles[winner] ?? "balanced",
    levels: players.map((p) => p.level),
    netWorths: board.map((s) => s.netWorth),
    spins: moments.filter((m) => m.kind === "spin").length,
    reels: new Set(moments.flatMap((m) => (m.kind === "spin" ? [`${m.round}/${m.screen}`] : [])))
      .size,
    spinsByTrigger: moments.reduce<Record<string, number>>((acc, m) => {
      if (m.kind === "spin") acc[m.trigger.kind] = (acc[m.trigger.kind] ?? 0) + 1;
      return acc;
    }, {}),
    ceoWon: Object.values(state.companies).some((c) => c.ceoId === winner),
    statusesAtEnd: players.reduce((sum, p) => sum + Object.keys(p.statuses).length, 0),
    votes: moments.filter((m) => m.kind === "vote").length,
    votesPassed: moments.filter((m) => m.kind === "vote" && m.passed).length,
    fired: moments.filter((m) => m.kind === "fired").length,
    bankruptcies: moments.filter((m) => m.kind === "bankrupt").length,
    businessesBought: state.ledger.filter((e) => e.kind === "businessTrade" && e.amount < 0).length,
    taxPaid: -sumLedger("tax"),
    salaryPaid: sumLedger("salary") + sumLedger("bonus"),
    inDebtAtEnd: players.filter((p) => p.cash < 0).length,
    worthByRound,
    levelByRound,
  };
}
