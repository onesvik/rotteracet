import { describe, expect, it } from "vitest";
import { defaultBalance as balance } from "./balance";
import { incomeTax } from "./economy";

describe("income tax", () => {
  it("is free below the first bracket", () => {
    expect(incomeTax(balance, 0)).toBe(0);
    expect(incomeTax(balance, 10_000)).toBe(0);
  });

  it("taxes each bracket at its own rate", () => {
    expect(incomeTax(balance, 40_000)).toBe(7_500);
    expect(incomeTax(balance, 100_000)).toBe(7_500 + 24_000);
    expect(incomeTax(balance, 200_000)).toBe(7_500 + 24_000 + 55_000);
  });
});
