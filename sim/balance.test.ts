import { describe, expect, it } from "vitest";
import { summarize } from "./report";
import { simulateGame } from "./simulate";

// Guards the balancing targets in PLAN.md. If a rule or number change breaks one, rerun
// `pnpm sim` and retune before changing the bounds.
describe("balance", () => {
  const summary = summarize(Array.from({ length: 150 }, (_, i) => simulateGame(`balance-${i}`)));

  it("makes the first CEO around round 2–3", () => {
    expect(summary.firstCeoMean).toBeGreaterThanOrEqual(2);
    expect(summary.firstCeoMean).toBeLessThanOrEqual(3.5);
    expect(summary.neverCeo).toBe(0);
  });

  it("keeps everyone solvent through round 3", () => {
    expect(summary.gamesWithBrokeAfter3).toBeLessThanOrEqual(0.05);
  });

  it("does not hand the game to the leader after round 5", () => {
    expect(summary.leaderAfter5Wins).toBeLessThan(0.7);
  });

  it("spreads levels from the top to the bottom", () => {
    expect(summary.topLevel).toBeGreaterThanOrEqual(70);
    expect(summary.medianLevel).toBeGreaterThanOrEqual(45);
    expect(summary.medianLevel).toBeLessThanOrEqual(75);
    expect(summary.bottomLevel).toBeGreaterThanOrEqual(25);
  });
});
