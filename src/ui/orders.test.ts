import { describe, expect, it } from "vitest";
import { playDemo } from "../dev/demo";
import { replay, type Action } from "../engine";
import { orderedBy, ordersIn } from "./orders";

describe("orders", () => {
  it("lists only the round's own orders, and not GM powers", () => {
    const game = playDemo("orders", 2, "decisions");
    expect(ordersIn(game, 2)).toEqual([]);

    const state = replay(game);
    const office = state.companies.rats?.office === "office" ? "tower" : "office";
    const move: Action = { type: "moveOffice", companyId: "rats", office };
    const gift: Action = { type: "adjustCash", companyIds: ["rats"], amount: 1_000, reason: "x" };
    expect(ordersIn({ ...game, actions: [...game.actions, move, gift] }, 2)).toEqual([move]);
  });

  it("puts an order on its company's card", () => {
    const game = playDemo("orders", 5, "decisions");
    const state = replay(game);
    const fire = { type: "fire", companyId: "moles", playerId: "x" } as const;
    expect(orderedBy(fire, state)).toBe("moles");
    const ola = state.players.ola?.companyId ?? null;
    expect(orderedBy({ type: "stageCoup", challengerId: "ola" }, state)).toBe(ola);
  });
});
