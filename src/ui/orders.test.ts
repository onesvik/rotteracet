import { describe, expect, it } from "vitest";
import { playDemo } from "../dev/demo";
import { replay, type Action } from "../engine";
import { orderedBy, ordersIn } from "./orders";

describe("orders", () => {
  it("lists only the round's own orders, and not GM powers", () => {
    const game = playDemo("orders", 2, "decisions");
    expect(ordersIn(game, 2)).toEqual([]);
    expect(ordersIn(game, 0).length).toBeGreaterThan(0);

    const home = replay(game).players.kari?.lifestyle === "penthouse" ? "studio" : "penthouse";
    const move: Action = { type: "setLifestyle", playerId: "kari", lifestyle: home };
    const gift: Action = { type: "adjust", playerIds: ["ola"], cash: 1_000, xp: 0, reason: "x" };
    expect(ordersIn({ ...game, actions: [...game.actions, move, gift] }, 2)).toEqual([move]);
  });

  it("puts a company order on the CEO's card", () => {
    const game = playDemo("orders", 5, "decisions");
    const state = replay(game);
    const company = Object.values(state.companies).find((c) => c.ceoId !== null);
    expect(company).toBeDefined();
    if (!company) return;
    const fire = { type: "fire", companyId: company.id, playerId: "x" } as const;
    expect(orderedBy(fire, state)).toBe(company.ceoId);
    expect(orderedBy({ type: "buyStock", playerId: "ola", ticker: "BRNG", amount: 1 }, state)).toBe(
      "ola",
    );
  });
});
