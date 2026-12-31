import { groupOf, type Moment } from "../engine";

export type SpinMoment = Extract<Moment, { kind: "spin" }>;

/** One thing the TV plays over the screen. `at` is the index of its first moment. */
export type Show =
  | { kind: "reel"; at: number; spins: { index: number; moment: SpinMoment }[] }
  | { kind: "moment"; at: number; moment: Moment };

/** At most this many reel rows at once; more spins run in the next batch. */
export const REEL_ROWS = 6;

export const SPIN_MS = 5200;
/** The reel's intro: the title, each spinner sliding in, then a drumroll. */
export const INTRO_TITLE_MS = 900;
export const INTRO_ROW_MS = 450;
export const INTRO_DRUM_MS = 1300;
export const introMs = (rows: number): number =>
  INTRO_TITLE_MS + rows * INTRO_ROW_MS + INTRO_DRUM_MS;
export const ROW_DELAY_MS = 600;
/** How long the stories stay after the reels stop. */
export const STORY_MS = 3000;
export const MOMENT_MS = 5000;
/** The longest a doomscroll reel plays in the results before the TV moves on. */
export const DOOMSCROLL_MS = 60_000;

/** Moments that interrupt the screen. The rest show on the screen itself. */
function isOverlay(m: Moment): boolean {
  if (m.gmOnly) return false;
  switch (m.kind) {
    case "spin":
    case "fired":
    case "joined":
    case "ceo":
      return true;
    case "roundStart":
    case "slots":
    case "bet":
    case "gameOver":
      return false;
  }
}

/**
 * Which reel a spin plays in: each winning or losing team gets its own, each fired player
 * too, and the game master's spins share one.
 */
export function reelKey(m: SpinMoment): string {
  const group = groupOf(m.trigger);
  if (group === "fired") return `fired:${m.playerId}`;
  if (group === "gm") return "gm";
  return `${group}:${m.companyId ?? ""}`;
}

/** Turns moments into shows. Spins in a row of one reel stack, up to REEL_ROWS each. */
export function showsFrom(moments: readonly Moment[], from: number): Show[] {
  const shows: Show[] = [];
  for (let i = from; i < moments.length; i++) {
    const m = moments[i];
    if (!m || !isOverlay(m)) continue;
    if (m.kind === "spin") {
      const last = shows[shows.length - 1];
      const previous = moments[i - 1];
      if (
        last?.kind === "reel" &&
        previous?.kind === "spin" &&
        last.spins.length < REEL_ROWS &&
        reelKey(previous) === reelKey(m)
      ) {
        last.spins.push({ index: i, moment: m });
      } else {
        shows.push({ kind: "reel", at: i, spins: [{ index: i, moment: m }] });
      }
    } else {
      shows.push({ kind: "moment", at: i, moment: m });
    }
  }
  return shows;
}

export interface Queue {
  /** Moments already turned into shows. */
  seen: number;
  shows: Show[];
}

/**
 * Keeps the TV's queue in step with the game. The first game it sees is history and is
 * not replayed. When moments disappear (undo), shows built from them are dropped.
 */
export function updateQueue(queue: Queue | null, moments: readonly Moment[]): Queue {
  if (queue === null) return { seen: moments.length, shows: [] };
  if (moments.length < queue.seen) {
    return { seen: moments.length, shows: queue.shows.filter((s) => s.at < moments.length) };
  }
  return { seen: moments.length, shows: [...queue.shows, ...showsFrom(moments, queue.seen)] };
}

/**
 * How long the TV needs for the moments from `from`: until the last reel has stopped (0
 * without one), and until everything has played.
 */
export function playTimes(
  moments: readonly Moment[],
  from: number,
): { reelsStop: number; end: number } {
  let end = 0;
  let reelsStop = 0;
  for (const show of showsFrom(moments, from)) {
    if (show.kind === "moment") {
      end += MOMENT_MS;
      continue;
    }
    reelsStop =
      end + introMs(show.spins.length) + SPIN_MS + (show.spins.length - 1) * ROW_DELAY_MS + 500;
    end = reelsStop + STORY_MS;
  }
  return { reelsStop, end };
}
