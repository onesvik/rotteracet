import { describe, expect, it } from "vitest";
import { money, quarter, shortMoney, signedMoney, signedPercent } from "./format";

describe("format", () => {
  it("writes dollars with a real minus for debt", () => {
    expect(money(12345.4)).toBe("$12,345");
    expect(money(-1200)).toBe("−$1,200");
    expect(signedMoney(500)).toBe("+$500");
    expect(signedMoney(0)).toBe("$0");
  });

  it("shortens prices to thousands", () => {
    expect(shortMoney(30000)).toBe("$30k");
    expect(shortMoney(1500)).toBe("$1.5k");
    expect(shortMoney(-14000)).toBe("−$14k");
    expect(shortMoney(800)).toBe("$800");
  });

  it("names rounds as quarters from Q1 2027", () => {
    expect(quarter(0)).toBe("Q1 2027");
    expect(quarter(3)).toBe("Q4 2027");
    expect(quarter(4)).toBe("Q1 2028");
  });

  it("writes percent changes", () => {
    expect(signedPercent(0.123)).toBe("+12%");
    expect(signedPercent(-0.4)).toBe("−40%");
  });
});
