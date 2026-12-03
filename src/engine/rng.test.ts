import { describe, expect, it } from "vitest";
import { rng } from "./rng";

describe("rng", () => {
  it("gives the same rolls for the same key", () => {
    const a = rng("seed", "stock", 1, "GPTX");
    const b = rng("seed", "stock", 1, "GPTX");
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()]);
  });

  it("gives different rolls for a different purpose", () => {
    expect(rng("seed", "stock", 1).next()).not.toBe(rng("seed", "wheel", 1).next());
  });

  it("keeps int within bounds and reaches both ends", () => {
    const r = rng("bounds");
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) {
      const n = r.int(1, 3);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(3);
      seen.add(n);
    }
    expect([...seen].sort()).toEqual([1, 2, 3]);
  });

  it("never picks a zero-weight item", () => {
    const r = rng("weights");
    for (let i = 0; i < 200; i++) {
      expect(
        r.weighted([
          { value: "a", weight: 1 },
          { value: "b", weight: 0 },
        ]),
      ).toBe("a");
    }
  });
});
