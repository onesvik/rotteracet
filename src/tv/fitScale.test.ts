import { describe, expect, it } from "vitest";
import { fitScale, MIN_SCALE } from "./fitScale";

describe("fitScale", () => {
  it("keeps the size when everything fits", () => {
    expect(fitScale(() => true)).toBe(1);
    expect(fitScale(() => true, 0.7)).toBe(0.7);
  });

  it("finds the largest scale that fits, and never one that does not", () => {
    const scale = fitScale((s) => s <= 0.62);
    expect(scale).toBeLessThanOrEqual(0.62);
    expect(scale).toBeGreaterThan(0.6);
  });

  it("stops at the smallest readable scale", () => {
    expect(fitScale(() => false)).toBe(MIN_SCALE);
  });
});
