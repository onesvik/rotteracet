import type { GameStats } from "./simulate";
import { STYLES } from "./bots";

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
  gamesWithDebtAfter3: number;
  leaderAfter5Wins: number;
  /** The same, in games with 3 or more companies. */
  leaderAfter5WinsBig: number;
  winnerValue: number;
  medianValue: number;
  lastValue: number;
  taxShare: number;
  officeWinRate: number;
  /** What the office win rate would be if moving made no difference. */
  officeFairShare: number;
  /** Of the companies that were ever in a CEO crisis, how many won. */
  crisisWinRate: number;
}

export function summarize(stats: GameStats[]): Summary {
  const big = stats.filter((s) => s.companies >= 3);
  const movers = stats.reduce((sum, s) => sum + s.officeMoves, 0);
  const moverWins = stats.reduce((sum, s) => sum + s.officeWinners, 0);
  const revenue = stats.reduce((sum, s) => sum + s.revenue, 0);
  return {
    games: stats.length,
    gamesWithDebtAfter3: stats.filter((s) => s.inDebtAfter3 > 0).length / stats.length,
    leaderAfter5Wins: stats.filter((s) => s.leaderAfter5Won).length / stats.length,
    leaderAfter5WinsBig: big.length ? big.filter((s) => s.leaderAfter5Won).length / big.length : 0,
    winnerValue: median(stats.map((s) => s.values[0] ?? 0)),
    medianValue: median(stats.map((s) => median(s.values))),
    lastValue: median(stats.map((s) => s.values.at(-1) ?? 0)),
    taxShare: revenue > 0 ? stats.reduce((sum, s) => sum + s.taxPaid, 0) / revenue : 0,
    officeWinRate: movers > 0 ? moverWins / movers : 0,
    officeFairShare:
      movers > 0 ? stats.reduce((sum, g) => sum + g.officeMoves / g.companies, 0) / movers : 0,
    crisisWinRate:
      stats.reduce((sum, s) => sum + (s.crisisWon ? 1 : 0), 0) /
      Math.max(
        1,
        stats.reduce((sum, s) => sum + s.crisisCompanies, 0),
      ),
  };
}

export function report(stats: GameStats[]): string {
  const s = summarize(stats);
  const n = stats.length;
  const per = (f: (g: GameStats) => number) =>
    (stats.reduce((sum, g) => sum + f(g), 0) / n).toFixed(1);
  const rounds = stats[0]?.valueByRound.length ?? 0;
  const curve = Array.from({ length: rounds }, (_, r) =>
    median(stats.map((g) => median(g.valueByRound[r] ?? []))),
  );
  const styleWins = STYLES.map((style) => {
    const wins = stats.filter((g) => g.winnerStyle === style).length;
    return `${style} ${pct(wins / n)}`;
  });
  const bought = stats.reduce((sum, g) => sum + g.businessesBought, 0);
  const total = (f: (g: GameStats) => number) => stats.reduce((sum, g) => sum + f(g), 0);
  const cellNames = [...new Set(stats.flatMap((g) => g.cells))].sort();
  const cellLine = cellNames
    .map((cell) => {
      const played = stats.filter((g) => g.cells.includes(cell)).length;
      const won = stats.filter((g) => g.winnerCell === cell).length;
      return `${cell} ${pct(won / played)}`;
    })
    .join(" · ");
  const stockLine = `  stocks: ${pct(total((g) => g.stockGains) / total((g) => g.growth))} of all growth · ${pct(
    total((g) => g.winnerStockGains) / total((g) => g.winnerGrowth),
  )} of the winner's · ${pct(total((g) => g.stockGains) / total((g) => g.stockBought))} return on money put in · decide the winner in ${pct(
    stats.filter((g) => g.stocksDecide).length / n,
  )} of games`;
  const bankrupt = stats.reduce((sum, g) => sum + g.bankruptcies, 0);

  return [
    `Games: ${n} (${per((g) => g.players)} players in ${per((g) => g.companies)} companies on average)`,
    "",
    "Targets",
    `  Games with a company in debt after round 3: ${pct(s.gamesWithDebtAfter3)}   (target: ~0%)`,
    `  Leader after round 5 wins: ${pct(s.leaderAfter5Wins)}, with 3+ companies ${pct(s.leaderAfter5WinsBig)}   (target: under 60% with 3)`,
    `  A company that moved office wins: ${pct(s.officeWinRate)}   (chance: ${pct(s.officeFairShare)})`,
    `  A company that hit a CEO crisis wins: ${pct(s.crisisWinRate)}`,
    "",
    "Company value (median game)",
    `  winner ${k(s.winnerValue)} · median ${k(s.medianValue)} · last ${k(s.lastValue)}`,
    `  median value by round: ${curve.map(k).join(" → ")}`,
    `  in debt at the end: ${per((g) => g.inDebtAtEnd)} companies per game`,
    "",
    "Drama per game",
    `  spins ${per((g) => g.spins)} in ${per((g) => g.reels)} reels · statuses at the end ${per((g) => g.statusesAtEnd)} · coups ${per((g) => g.coups)} (passed ${per((g) => g.coupsPassed)}) · fired ${per((g) => g.fired)} · transfers ${per((g) => g.transfers)}`,
    `  spins by trigger: ${Object.entries(
      stats.reduce<Record<string, number>>((acc, g) => {
        for (const [kind, count] of Object.entries(g.spinsByTrigger))
          acc[kind] = (acc[kind] ?? 0) + count;
        return acc;
      }, {}),
    )
      .map(([kind, count]) => `${kind} ${(count / n).toFixed(1)}`)
      .join(" · ")}`,
    `  businesses bought ${per((g) => g.businessesBought)} · bankrupt ${pct(bought ? bankrupt / bought : 0)} of them · office moves ${per((g) => g.officeMoves)}`,
    `  CEOs: crisis ${per((g) => g.crisisRounds)} company-rounds · fresh starts ${per((g) => g.freshStarts)} · Forbes covers ${per((g) => g.forbesCovers)}, paid ${k(stats.reduce((sum, g) => sum + g.forbesPaid, 0) / n)}`,
    `  tax: ${pct(s.taxShare)} of revenue (corporate + wealth)`,
    stockLine,
    ...(cellNames.length > 0 ? [`  wins by skill (activities/money game): ${cellLine}`] : []),
    `  activities: ${pct(total((g) => g.activitySpread) / total((g) => g.activitySpread + g.otherSpread))} of the gap between companies · best at activities wins ${pct(
      stats.filter((g) => g.bestAtActivitiesWon).length / n,
    )} · decide the winner in ${pct(stats.filter((g) => g.activitiesDecide).length / n)} of games`,
    `  winner style: ${styleWins.join(" · ")}`,
  ].join("\n");
}
