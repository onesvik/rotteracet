import { describe, expect, it } from "vitest";
import { activePlayers, partyConfig, replay } from "../engine";
import { playDemo } from "./demo";

describe("demo game", () => {
  it("stops at the round and screen asked for, with a log that replays", () => {
    const game = playDemo("demo", 4, "market");
    const state = replay(game);
    expect(state.round).toBe(4);
    expect(state.screen).toBe("market");
    expect(Object.values(state.companies).some((c) => Object.keys(c.holdings).length > 0)).toBe(
      true,
    );
  });

  it("can play a 15-player party to the end", () => {
    const state = replay(playDemo("party", 99, "roundStart", partyConfig()));
    expect(state.screen).toBe("end");
    expect(activePlayers(state)).toHaveLength(15);
  });

  it("can play to the end", () => {
    expect(replay(playDemo("demo", 99, "roundStart")).screen).toBe("end");
  });
});
