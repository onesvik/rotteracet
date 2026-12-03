import { describe, expect, it } from "vitest";
import { defaultBalance as balance } from "./balance";
import { baseSalary, levelForXp, xpToReach } from "./levels";

describe("levels", () => {
  it("starts at level 1 with 0 XP", () => {
    expect(xpToReach(balance, 1)).toBe(0);
    expect(levelForXp(balance, 0)).toBe(1);
  });

  it("is the inverse of xpToReach", () => {
    for (const level of [2, 10, 30, 99, 100]) {
      expect(levelForXp(balance, xpToReach(balance, level))).toBe(level);
      expect(levelForXp(balance, xpToReach(balance, level) - 1)).toBe(level - 1);
    }
  });

  it("caps at the max level", () => {
    expect(levelForXp(balance, 10 ** 9)).toBe(balance.levels.max);
  });

  it("follows the salary keyframes", () => {
    expect(baseSalary(balance, 1)).toBe(0);
    expect(baseSalary(balance, 10)).toBe(5_000);
    expect(baseSalary(balance, 100)).toBe(200_000);
    expect(baseSalary(balance, 40)).toBeGreaterThan(baseSalary(balance, 30));
  });
});
