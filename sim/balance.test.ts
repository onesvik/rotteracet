import { describe, expect, it } from "vitest";
import { summarize } from "./report";
import { simulateGame, type GameStats, type SimOptions } from "./simulate";

// Guards the balancing targets in PLAN.md. If a rule or number change breaks one, rerun
// `pnpm sim` and retune before changing the bounds.
const play = (games: number, options: SimOptions) =>
  Array.from({ length: games }, (_, i) => simulateGame(`balance-${i}`, undefined, options));

/** How often a company in this skill cell wins, in the games it plays. */
const winRate = (stats: GameStats[], ...cells: string[]) => {
  const played = stats.filter((g) => g.cells.some((c) => cells.includes(c))).length;
  return stats.filter((g) => g.winnerCell !== null && cells.includes(g.winnerCell)).length / played;
};

describe("balance", () => {
  const mixed = summarize(play(150, {}));
  const four = summarize(play(200, { size: { companies: 4, players: [12, 16] } }));
  const three = summarize(play(400, { size: { companies: 3, players: [9, 12] } }));

  it("keeps every company solvent through round 3", () => {
    expect(mixed.gamesWithDebtAfter3).toBeLessThanOrEqual(0.05);
  });

  it("does not hand the game to the leader after round 5", () => {
    expect(mixed.leaderAfter5Wins).toBeLessThan(0.75);
    expect(three.leaderAfter5Wins).toBeLessThan(0.6);
    expect(four.leaderAfter5Wins).toBeLessThan(0.6);
  });

  it("does not always crown the winning CEO as MVP", () => {
    expect(mixed.mvpIsWinningCeo).toBeLessThan(0.7);
  });

  it("needs both the activities and the money game to win", () => {
    const stats = play(300, { size: { companies: 4, players: [12, 16] }, skills: true });
    const bothGood = winRate(stats, "strong/smart");
    const onlyActivities = winRate(stats, "strong/blind", "strong/passive");
    const onlyMoney = winRate(stats, "weak/smart");
    const neither = winRate(stats, "weak/blind", "weak/passive");
    // Playing the money game well pays, whatever the activities did.
    expect(bothGood).toBeGreaterThan(onlyActivities * 2);
    expect(onlyMoney).toBeGreaterThan(neither * 2);
    // Either one alone wins sometimes, and neither alone is enough most of the time. A
    // company that is weak at the activities but reads the others well wins about one game
    // in four (company stocks, docs/company-stocks.md); strong and smart still wins most.
    expect(onlyActivities).toBeLessThan(0.35);
    expect(onlyMoney).toBeGreaterThan(0.18);
    expect(bothGood).toBeGreaterThan(onlyMoney);
  });
});
