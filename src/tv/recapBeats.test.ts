import { describe, expect, it } from "vitest";
import { replay } from "../engine";
import { playDemo } from "../dev/demo";
import { buildRecap, worthAfter } from "./recapBeats";

describe("recap beats", () => {
  it("add up from the round's start to net worth now, in every round", () => {
    for (let round = 0; round < 10; round++) {
      const game = playDemo("recap", round, "recap");
      const state = replay(game);
      expect(state.screen).toBe("recap");
      const model = buildRecap(game, state);
      expect(model.start.round).toBe(round);
      expect(model.start.screen).toBe("roundStart");
      const end = worthAfter(model, model.beats.length);
      for (const [id, worth] of Object.entries(model.to)) {
        expect(Math.round(end[id] ?? 0)).toBe(Math.round(worth));
      }
    }
  });

  it("plays the market first and lets a bankruptcy show its price but cost its resale", () => {
    const game = playDemo("recap", 3, "recap");
    const model = buildRecap(game, replay(game));
    expect(model.beats[0]?.kind).toBe("stocks");
    for (const beat of model.beats.filter((b) => b.kind === "businesses")) {
      for (const e of beat.entries) {
        if (e.amount < 0) expect(e.worth).toBeGreaterThan(e.amount);
      }
    }
  });
});

describe("slot machine beat", () => {
  it("has one entry per gambler, money back included", async () => {
    const { act, getPlayer } = await import("../engine");
    // Make everyone a gambler in round 3, so round 4's recap spins the machines.
    let game = playDemo("slots", 3, "decisions");
    let state = replay(game);
    const ids = Object.keys(state.players);
    ({ game, state } = act(game, state, {
      type: "forceStatus",
      playerIds: ids,
      status: "gambler",
      trigger: null,
    }));
    const { nextAutoAction } = await import("../engine");
    while (!(state.round === 4 && state.screen === "recap")) {
      const action = nextAutoAction(state);
      if (!action) throw new Error("stuck");
      ({ game, state } = act(game, state, action));
    }
    const spins = state.moments.filter((m) => m.kind === "slots" && m.round === 4);
    const beat = buildRecap(game, state).beats.find((b) => b.kind === "slots");
    expect(spins.length).toBeGreaterThan(0);
    expect(beat?.entries).toHaveLength(spins.length);
    expect(getPlayer(state, ids[0] ?? "").statuses.gambler).toBeDefined();
  });
});
