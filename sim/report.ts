import type { Balance } from "../src/engine/balance";
import type { GameStats, Team } from "./simulate";

const pct = (x: number) => `${Math.round(x * 100)}%`;
const avg = (xs: number[]) => (xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length);

/** How often a team with this trait wins the games it plays. */
function winRate(stats: GameStats[], has: (t: Team) => boolean): number {
  let played = 0;
  let won = 0;
  for (const g of stats) {
    g.teams.forEach((t, i) => {
      if (!has(t)) return;
      played++;
      if (i === g.winner) won++;
    });
  }
  return played === 0 ? 0 : won / played;
}

export interface Summary {
  games: number;
  /** In games with 3 or more teams. */
  leaderAtHalfWins: number;
  firesWin: number;
  keepsWin: number;
  smartWin: number;
  neverWin: number;
  strongWin: number;
  weakWin: number;
  /** Share of the money teams earned that came from prizes, not bets. */
  prizeShare: number;
}

export function summarize(stats: GameStats[]): Summary {
  const big = stats.filter((s) => s.companies >= 3);
  const prize = stats.reduce((s, g) => s + g.prize, 0);
  const betProfit = stats.reduce((s, g) => s + Math.max(0, g.betWins - g.betStakes), 0);
  return {
    games: stats.length,
    leaderAtHalfWins: big.filter((s) => s.leaderAtHalfWon).length / Math.max(1, big.length),
    firesWin: winRate(stats, (t) => t.firer === "fires"),
    keepsWin: winRate(stats, (t) => t.firer === "keeps"),
    smartWin: winRate(stats, (t) => t.bettor === "smart"),
    neverWin: winRate(stats, (t) => t.bettor === "never"),
    strongWin: winRate(stats, (t) => t.strong),
    weakWin: winRate(stats, (t) => !t.strong),
    prizeShare: prize / Math.max(1, prize + betProfit),
  };
}

/** The slot machine's expected payout per spin. */
export function slotValue(balance: Balance): number {
  const weight = balance.slots.reduce((s, o) => s + o.weight, 0);
  return balance.slots.reduce((s, o) => s + (o.amount * o.weight) / weight, 0);
}

export function report(stats: GameStats[], balance: Balance): string {
  const s = summarize(stats);
  const fair = avg(stats.map((g) => 1 / g.companies));
  const lines = [
    `${s.games} games, ${avg(stats.map((g) => g.players)).toFixed(1)} players and ${avg(stats.map((g) => g.companies)).toFixed(1)} teams on average`,
    `Fair share of wins: ${pct(fair)}`,
    `Leader after half the rounds wins (3+ teams): ${pct(s.leaderAtHalfWins)}`,
    `Wins: fires ${pct(s.firesWin)} · keeps ${pct(s.keepsWin)} · bets smart ${pct(s.smartWin)} · never bets ${pct(s.neverWin)}`,
    `Wins: strong ${pct(s.strongWin)} · weak ${pct(s.weakWin)} (only with skills)`,
    `Money from prizes vs bet profit: ${pct(s.prizeShare)} prizes`,
    `Per game: prize $${Math.round(avg(stats.map((g) => g.prize)))}, bets won $${Math.round(avg(stats.map((g) => g.betWins)))} for $${Math.round(avg(stats.map((g) => g.betStakes)))} staked, statuses −$${Math.round(avg(stats.map((g) => g.statusCosts)))}, slots $${Math.round(avg(stats.map((g) => g.slots)))}, cures −$${Math.round(avg(stats.map((g) => g.cures)))}`,
    `Per game: ${avg(stats.map((g) => g.fired)).toFixed(1)} firings, ${avg(stats.map((g) => g.spins)).toFixed(1)} spins, ${avg(stats.map((g) => g.statusesAtEnd)).toFixed(1)} statuses at the end`,
    `Cash at the end: winner $${Math.round(avg(stats.map((g) => g.cash[0] ?? 0)))}, last $${Math.round(avg(stats.map((g) => g.cash.at(-1) ?? 0)))}`,
    `Slot machine: $${slotValue(balance).toFixed(1)} a spin on average`,
  ];
  return lines.join("\n");
}
