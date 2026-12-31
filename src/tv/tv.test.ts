import { describe, expect, it } from "vitest";
import {
  defaultBalance,
  demoConfig,
  nextAutoAction,
  replay,
  step,
  newGame,
  reelWeights,
  type Moment,
} from "../engine";
import { MOMENT_MS, REEL_ROWS, showsFrom, playTimes, updateQueue, type SpinMoment } from "./queue";
import { buildStrip, reelEase, STOP_INDEX, STRIP_LENGTH } from "./reel";

const spin = (playerId: string): Moment => ({
  kind: "spin",
  playerId,
  companyId: "a",
  trigger: { kind: "lastPlace" },
  slot: "alcoholic",
  habit: "downs 12 beers a day",
  cured: null,
  immune: false,
  round: 0,
  screen: "activity",
});
const bet: Moment = {
  kind: "bet",
  companyId: "a",
  on: "b",
  stake: 100,
  round: 0,
  screen: "decisions",
};
const hidden: Moment = {
  kind: "joined",
  companyId: "c",
  playerId: "a",
  from: null,
  reason: "gm",
  round: 0,
  screen: "decisions",
  gmOnly: true,
};
const fired: Moment = {
  kind: "fired",
  companyId: "c",
  playerId: "b",
  to: "a",
  round: 0,
  screen: "decisions",
};

describe("TV queue", () => {
  it("keeps wheel results secret until the last reel has stopped", () => {
    expect(playTimes([bet, hidden], 0)).toEqual({ reelsStop: 0, end: 0 });
    const one = playTimes([spin("a")], 0);
    expect(one.reelsStop).toBeGreaterThan(5_000);
    expect(one.end).toBeGreaterThan(one.reelsStop);
    expect(playTimes([spin("a"), spin("b")], 0).reelsStop).toBeGreaterThan(one.reelsStop);
    expect(playTimes([spin("a")], 1).reelsStop).toBe(0);
    expect(playTimes([fired], 0)).toEqual({ reelsStop: 0, end: MOMENT_MS });
    expect(playTimes([fired, spin("b")], 0).reelsStop).toBe(MOMENT_MS + one.reelsStop);
  });

  it("stacks spins in a row into reels of at most six rows", () => {
    const moments = [bet, ...Array.from({ length: REEL_ROWS + 1 }, (_, i) => spin(`p${i}`))];
    const shows = showsFrom(moments, 0);
    expect(shows.map((s) => (s.kind === "reel" ? s.spins.length : 0))).toEqual([REEL_ROWS, 1]);
  });

  it("gives the winners and each losing team a reel of their own", () => {
    const winner: Moment = { ...(spin("w") as SpinMoment), trigger: { kind: "firstPlace" } };
    const other: Moment = { ...(spin("x") as SpinMoment), companyId: "b" };
    const shows = showsFrom([winner, spin("a"), spin("b"), other], 0);
    expect(shows.map((s) => (s.kind === "reel" ? s.spins.length : 0))).toEqual([1, 2, 1]);
  });

  it("never shows GM-only moments, and splits reels around other moments", () => {
    const shows = showsFrom([hidden, spin("a"), fired, spin("b")], 0);
    expect(shows.map((s) => s.kind)).toEqual(["reel", "moment", "reel"]);
  });

  it("skips history, queues new moments, and drops undone ones", () => {
    let queue = updateQueue(null, [bet, spin("a")]);
    expect(queue.shows).toEqual([]);
    queue = updateQueue(queue, [bet, spin("a"), spin("b"), spin("c")]);
    expect(queue.shows).toHaveLength(1);
    queue = updateQueue(queue, [bet, spin("a")]);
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
    const wheelSlots = reelWeights(defaultBalance, moment.trigger).map((w) => w.value);
    expect(strip.cards.every((c) => wheelSlots.includes(c) || c === moment.slot)).toBe(true);
  });

  it("eases from 0 to 1", () => {
    expect(reelEase(0)).toBe(0);
    expect(reelEase(1)).toBe(1);
    expect(reelEase(0.5)).toBeGreaterThan(0.9);
  });
});

describe("slot machine faces", () => {
  it("shows each combination", async () => {
    const { slotFaces, slotStrip, RESULT_INDEX } = await import("./slotFaces");
    expect(slotFaces("s", 0, "a", "jackpot")).toEqual(["🐀", "🐀", "🐀"]);
    expect(slotFaces("s", 0, "a", "cherries")).toEqual(["🍒", "🍒", "🍒"]);
    for (let i = 0; i < 200; i++) {
      const [a, b, c] = slotFaces("s", i, "a", "none");
      expect(new Set([a, b, c]).size).toBe(3);
      const [d, e, f] = slotFaces("s", i, "a", "pair");
      expect(d === e && e !== f).toBe(true);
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
