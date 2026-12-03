import type { GameStats } from "./simulate";
import { STYLES } from "./bots";

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length === 0
    ? 0
    : s.length % 2
      ? (s[mid] ?? 0)
      : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
};
const pct = (x: number) => `${Math.round(x * 100)}%`;
const k = (x: number) => `$${Math.round(x / 1000)}k`;

export interface Summary {
  games: number;
  firstCeoMean: number;
  firstCeoByRound3: number;
  neverCeo: number;
  gamesWithBrokeAfter3: number;
  gamesWithDebtAfter3: number;
  leaderAfter5Wins: number;
  topLevel: number;
  medianLevel: number;
  bottomLevel: number;
  winnerWorth: number;
  medianWorth: number;
  lastWorth: number;
  taxShare: number;
}

export function summarize(stats: GameStats[]): Summary {
  const ceo = stats.flatMap((s) => s.firstCeo);
  const reached = ceo.filter((x): x is number => x !== null);
  const salary = stats.reduce((sum, s) => sum + s.salaryPaid, 0);
  return {
    games: stats.length,
    firstCeoMean: mean(reached),
    firstCeoByRound3: reached.filter((x) => x <= 3).length / ceo.length,
    neverCeo: (ceo.length - reached.length) / ceo.length,
    gamesWithBrokeAfter3: stats.filter((s) => s.brokeAfter3 > 0).length / stats.length,
    gamesWithDebtAfter3: stats.filter((s) => s.inDebtAfter3 > 0).length / stats.length,
    leaderAfter5Wins: stats.filter((s) => s.leaderAfter5Won).length / stats.length,
    topLevel: median(stats.map((s) => Math.max(...s.levels))),
    medianLevel: median(stats.map((s) => median(s.levels))),
    bottomLevel: median(stats.map((s) => Math.min(...s.levels))),
    winnerWorth: median(stats.map((s) => s.netWorths[0] ?? 0)),
    medianWorth: median(stats.map((s) => median(s.netWorths))),
    lastWorth: median(stats.map((s) => s.netWorths.at(-1) ?? 0)),
    taxShare: salary > 0 ? stats.reduce((sum, s) => sum + s.taxPaid, 0) / salary : 0,
  };
}

export function report(stats: GameStats[]): string {
  const s = summarize(stats);
  const n = stats.length;
  const per = (f: (g: GameStats) => number) =>
    (stats.reduce((sum, g) => sum + f(g), 0) / n).toFixed(1);
  const rounds = stats[0]?.levelByRound.length ?? 0;
  const curve = (pick: (g: GameStats) => number[][]) =>
    Array.from({ length: rounds }, (_, r) =>
      median(stats.map((g) => median(g.levelByRound[r] ? (pick(g)[r] ?? []) : []))),
    );
  const styleWins = STYLES.map((style) => {
    const wins = stats.filter((g) => g.winnerStyle === style).length;
    return `${style} ${pct(wins / n)}`;
  });
  const bought = stats.reduce((sum, g) => sum + g.businessesBought, 0);
  const bankrupt = stats.reduce((sum, g) => sum + g.bankruptcies, 0);

  return [
    `Games: ${n}`,
    "",
    "Targets",
    `  First CEO: round ${s.firstCeoMean.toFixed(1)} on average, ${pct(s.firstCeoByRound3)} by round 3, ${pct(s.neverCeo)} never   (target: round 2–3)`,
    `  Games with someone at negative net worth after round 3: ${pct(s.gamesWithBrokeAfter3)}   (target: ~0%)`,
    `  Games with someone in debt after round 3: ${pct(s.gamesWithDebtAfter3)}`,
    `  Leader after round 5 wins: ${pct(s.leaderAfter5Wins)}   (target: well under 100%)`,
    "",
    "Levels at the end (median game)",
    `  top ${s.topLevel} · median ${s.medianLevel} · bottom ${s.bottomLevel}`,
    `  median level by round: ${curve((g) => g.levelByRound).join(" → ")}`,
    "",
    "Net worth at the end (median game)",
    `  winner ${k(s.winnerWorth)} · median ${k(s.medianWorth)} · last ${k(s.lastWorth)}`,
    `  median net worth by round: ${curve((g) => g.worthByRound)
      .map(k)
      .join(" → ")}`,
    `  in debt at the end: ${per((g) => g.inDebtAtEnd)} players per game`,
    "",
    "Drama per game",
    `  spins ${per((g) => g.spins)} in ${per((g) => g.reels)} reels · statuses at the end ${per((g) => g.statusesAtEnd)} · votes ${per((g) => g.votes)} (passed ${per((g) => g.votesPassed)}) · fired ${per((g) => g.fired)}`,
    `  spins by trigger: ${Object.entries(
      stats.reduce<Record<string, number>>((acc, g) => {
        for (const [kind, count] of Object.entries(g.spinsByTrigger))
          acc[kind] = (acc[kind] ?? 0) + count;
        return acc;
      }, {}),
    )
      .map(([kind, count]) => `${kind} ${(count / n).toFixed(1)}`)
      .join(" · ")}`,
    `  businesses bought ${per((g) => g.businessesBought)} · bankrupt ${pct(bought ? bankrupt / bought : 0)} of them`,
    `  tax: ${pct(s.taxShare)} of salary and bonus (income + wealth)`,
    `  winner was a CEO: ${pct(stats.filter((g) => g.ceoWon).length / n)} · players per game ${per((g) => g.players)}`,
    `  winner style: ${styleWins.join(" · ")}`,
  ].join("\n");
}
