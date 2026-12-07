import { describe, expect, it } from "vitest";
import { summarize } from "./report";
import { simulateGame } from "./simulate";

// Guards the balancing targets in PLAN.md. If a rule or number change breaks one, rerun
// `pnpm sim` and retune before changing the bounds.
describe("balance", () => {
  const summary = summarize(Array.from({ length: 150 }, (_, i) => simulateGame(`balance-${i}`)));

  it("keeps every company solvent through round 3", () => {
    expect(summary.gamesWithDebtAfter3).toBeLessThanOrEqual(0.05);
  });

  it("does not hand the game to the leader after round 5", () => {
    expect(summary.leaderAfter5Wins).toBeLessThan(0.75);
    expect(summary.leaderAfter5WinsBig).toBeLessThan(0.6);
  });

  it("does not always crown the winning CEO as MVP", () => {
    expect(summary.mvpIsWinningCeo).toBeLessThan(0.7);
  });
});
