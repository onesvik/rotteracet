import { describe, expect, it } from "vitest";
import { money, signedMoney, signedPercent } from "./format";

describe("format", () => {
  it("writes dollars with a real minus for debt", () => {
    expect(money(12345.4)).toBe("$12,345");
    expect(money(-1200)).toBe("−$1,200");
    expect(signedMoney(500)).toBe("+$500");
    expect(signedMoney(0)).toBe("$0");
  });

  it("writes percent changes", () => {
    expect(signedPercent(0.123)).toBe("+12%");
    expect(signedPercent(-0.4)).toBe("−40%");
  });
});
