import { describe, expect, it } from "vitest";
import { defaultBalance } from "../src/engine/balance";
import { slotValue, summarize } from "./report";
import { simulateGame, type SimOptions } from "./simulate";

// Guards the balancing targets in PLAN.md. If a rule or number change breaks one, rerun
// `pnpm sim` and retune before changing the bounds.
const play = (games: number, options: SimOptions) =>
  summarize(
    Array.from({ length: games }, (_, i) => simulateGame(`balance-${i}`, defaultBalance, options)),
  );

describe("balance", () => {
  const four = play(250, { size: { companies: 4, players: [12, 17] } });
  const three = play(250, { size: { companies: 3, players: [9, 15] } });

  it("does not hand the game to the leader after half the rounds", () => {
    expect(four.leaderAtHalfWins).toBeLessThan(0.7);
    expect(three.leaderAtHalfWins).toBeLessThan(0.7);
  });

  it("makes firing a habit pay", () => {
    expect(four.firesWin).toBeGreaterThan(four.keepsWin);
    expect(three.firesWin).toBeGreaterThan(three.keepsWin);
  });

  it("rewards betting well, without bets outweighing the activities", () => {
    expect(four.smartWin).toBeGreaterThan(four.neverWin);
    expect(four.prizeShare).toBeGreaterThan(0.5);
    expect(three.prizeShare).toBeGreaterThan(0.5);
  });

  it("keeps the slot machine a losing game", () => {
    expect(slotValue(defaultBalance)).toBeLessThan(0);
  });
});
