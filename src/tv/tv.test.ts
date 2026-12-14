import { describe, expect, it } from "vitest";
import {
  defaultBalance,
  demoConfig,
  nextAutoAction,
  replay,
  step,
  newGame,
  type Moment,
} from "../engine";
import { MOMENT_MS, REEL_ROWS, showsFrom, playTimes, updateQueue, type SpinMoment } from "./queue";
import { buildStrip, reelEase, STOP_INDEX, STRIP_LENGTH } from "./reel";

const spin = (playerId: string): Moment => ({
  kind: "spin",
  playerId,
  trigger: { kind: "lastPlace" },
  wheel: "failure",
  slot: "alcoholic",
  habit: "downs 12 beers a day",
  immune: false,
  amount: 0,
  round: 0,
  screen: "activity",
});
const trophy: Moment = {
  kind: "trophy",
  name: "1st place",
  winners: ["a"],
  cash: 1,
  round: 0,
  screen: "activity",
};
const baby: Moment = {
  kind: "secretBaby",
  playerId: "a",
  round: 0,
  screen: "roundStart",
  gmOnly: true,
};

describe("TV queue", () => {
  it("keeps wheel results secret until the last reel has stopped", () => {
    expect(playTimes([trophy, baby], 0)).toEqual({ reelsStop: 0, end: 0 });
    const one = playTimes([spin("a")], 0);
    expect(one.reelsStop).toBeGreaterThan(5_000);
    expect(one.end).toBeGreaterThan(one.reelsStop);
    expect(playTimes([spin("a"), spin("b")], 0).reelsStop).toBeGreaterThan(one.reelsStop);
    expect(playTimes([spin("a")], 1).reelsStop).toBe(0);
    const fired: Moment = {
      kind: "fired",
      companyId: "c",
      playerId: "b",
      by: "a",
      round: 0,
      screen: "decisions",
    };
    expect(playTimes([fired], 0)).toEqual({ reelsStop: 0, end: MOMENT_MS });
    expect(playTimes([fired, spin("b")], 0).reelsStop).toBe(MOMENT_MS + one.reelsStop);
  });

  it("stacks spins in a row into reels of at most six rows", () => {
    const moments = [trophy, ...Array.from({ length: REEL_ROWS + 1 }, (_, i) => spin(`p${i}`))];
    const shows = showsFrom(moments, 0);
    expect(shows.map((s) => (s.kind === "reel" ? s.spins.length : 0))).toEqual([REEL_ROWS, 1]);
  });

  it("never shows GM-only moments, and splits reels around other moments", () => {
    const fired: Moment = {
      kind: "fired",
      companyId: "c",
      playerId: "b",
      by: "a",
      round: 0,
      screen: "decisions",
    };
    const shows = showsFrom([baby, spin("a"), fired, spin("b")], 0);
    expect(shows.map((s) => s.kind)).toEqual(["reel", "moment", "reel"]);
  });

  it("shows a new CEO on its own only when the company picked one, not after a coup", () => {
    const ceo = (by: "coup" | "pick"): Moment => ({
      kind: "newCeo",
      companyId: "c",
      playerId: "a",
      by,
      crisis: false,
      round: 0,
      screen: "decisions",
    });
    expect(showsFrom([ceo("coup")], 0)).toEqual([]);
    expect(showsFrom([ceo("pick")], 0)).toHaveLength(1);
  });

  it("skips history, queues new moments, and drops undone ones", () => {
    let queue = updateQueue(null, [trophy, spin("a")]);
    expect(queue.shows).toEqual([]);
    queue = updateQueue(queue, [trophy, spin("a"), spin("b"), spin("c")]);
    expect(queue.shows).toHaveLength(1);
    queue = updateQueue(queue, [trophy, spin("a")]);
    expect(queue.shows).toEqual([]);
    expect(queue.seen).toBe(2);
  });
});

describe("reel strip", () => {
  it("lands on the result and looks the same on replay", () => {
    const game = newGame(demoConfig(), "reel");
    const state = replay(game);
    for (let i = 0; i < 400 && !state.moments.some((m) => m.kind === "spin"); i++) {
      const action = nextAutoAction(state);
      if (!action) break;
      step(state, action);
    }
    const index = state.moments.findIndex((m) => m.kind === "spin");
    const moment = state.moments[index] as SpinMoment;
    const strip = buildStrip(defaultBalance, state.seed, index, moment);
    expect(strip.cards).toHaveLength(STRIP_LENGTH);
    expect(strip.cards[STOP_INDEX]).toBe(moment.slot);
    expect(buildStrip(defaultBalance, state.seed, index, moment)).toEqual(strip);
    const wheelSlots = Object.keys(defaultBalance.wheel.weights[moment.wheel]);
    expect(strip.cards.every((c) => wheelSlots.includes(c) || c === moment.slot)).toBe(true);
  });

  it("eases from 0 to 1", () => {
    expect(reelEase(0)).toBe(0);
    expect(reelEase(1)).toBe(1);
    expect(reelEase(0.5)).toBeGreaterThan(0.9);
  });
});

describe("slot machine faces", () => {
  it("shows three of a kind for a win and never for a loss", async () => {
    const { slotFaces, slotStrip, RESULT_INDEX } = await import("./slotFaces");
    expect(slotFaces("s", 0, "a", 5)).toEqual(["🐀", "🐀", "🐀"]);
    expect(slotFaces("s", 0, "a", 1)).toEqual(["🍒", "🍒", "🍒"]);
    for (let i = 0; i < 200; i++) {
      const [a, b, c] = slotFaces("s", i, "a", 0);
      expect(a === b && b === c).toBe(false);
    }
    expect(slotStrip("s", 0, "a", 2, "💎")[RESULT_INDEX]).toBe("💎");
  });
});

describe("doomscroll reels", () => {
  it("plays every reel before any repeats, and never the same twice in a row", async () => {
    const { pickReel } = await import("./reelPick");
    const reels = ["a.mp4", "b.mp4", "c.mp4"];
    let played: string[] = [];
    const picks: (string | null)[] = [];
    for (let i = 0; i < 30; i++) {
      const next = pickReel(reels, played, `seed${i % 4}`, i);
      picks.push(next.reel);
      played = next.played;
    }
    expect(new Set(picks.slice(0, 3)).size).toBe(3);
    for (let i = 1; i < picks.length; i++) expect(picks[i]).not.toBe(picks[i - 1]);
    // A reel that was removed from the folder is forgotten; a new one plays first.
    expect(pickReel(["a.mp4", "d.mp4"], ["a.mp4", "gone.mp4"], "s", 0)).toEqual({
      reel: "d.mp4",
      played: ["a.mp4", "d.mp4"],
    });
    expect(pickReel([], [], "s", 0).reel).toBeNull();
  });

  it("captions a reel with its file name", async () => {
    const { reelCaption } = await import("./reelPick");
    expect(reelCaption("/rotteracet/party-media/reels/Tuff%23viral%20%23fyp%F0%9F%98%82.mp4")).toBe(
      "Tuff#viral #fyp😂",
    );
    expect(reelCaption("/x/100%.mov")).toBe("100%");
  });
});
