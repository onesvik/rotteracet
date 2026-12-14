import { describe, expect, it } from "vitest";
import { demoConfig, newGame, replay } from "../engine";
import { playDemo } from "../dev/demo";
import { endHighlights } from "./endStats";

describe("end highlights", () => {
  it("finds the evening's records in a played game", () => {
    const config = demoConfig();
    const game = playDemo("end-highlights", config.rounds.length, "end", config);
    const state = replay(game);
    expect(state.screen).toBe("end");
    const highlights = endHighlights(state);
    const titles = highlights.map((h) => h.title);
    expect(titles).toEqual(expect.arrayContaining(["Best quarter", "Worst quarter"]));
    expect(titles).toContain("Most trophies");
    for (const h of highlights) {
      expect(h.text).not.toMatch(/undefined|NaN/);
    }
  });

  it("leaves out what never happened", () => {
    expect(endHighlights(replay(newGame(demoConfig(), "fresh")))).toEqual([]);
  });
});
