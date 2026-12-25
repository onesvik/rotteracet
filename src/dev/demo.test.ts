import { describe, expect, it } from "vitest";
import { activePlayers, partyConfig, replay } from "../engine";
import { playDemo } from "./demo";

describe("demo game", () => {
  it("stops at the round and screen asked for, with a log that replays", () => {
    const game = playDemo("demo", 4, "recap");
    const state = replay(game);
    expect(state.round).toBe(4);
    expect(state.screen).toBe("recap");
    expect(state.ledger.some((e) => e.kind === "prize" && e.round === 4)).toBe(true);
  });

  it("can play a 15-player party to the end", () => {
    const state = replay(playDemo("party", 99, "decisions", partyConfig()));
    expect(state.screen).toBe("end");
    expect(activePlayers(state)).toHaveLength(15);
  });

  it("can play to the end", () => {
    expect(replay(playDemo("demo", 99, "decisions")).screen).toBe("end");
  });
});
