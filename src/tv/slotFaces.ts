import { rng } from "../engine";

export const SLOT_SYMBOLS = ["🍒", "🍋", "🔔", "💎", "🍀", "🐀"] as const;
export type SlotSymbol = (typeof SLOT_SYMBOLS)[number];

/** Three of a kind per payout; anything else loses the stake. */
const WINS: Record<number, SlotSymbol> = { 1: "🍒", 2: "💎", 5: "🐀" };

/** Cards per reel, and where the result sits. */
export const REEL_LENGTH = 26;
export const RESULT_INDEX = 23;

/**
 * The faces a slot machine stops on for the engine's result. A loss is never three of a
 * kind, and half the time it is a near miss: the first two match.
 */
export function slotFaces(seed: string, round: number, playerId: string, multiplier: number) {
  const r = rng(seed, "slotFaces", round, playerId);
  const win = WINS[multiplier];
  if (win) return [win, win, win] as const;
  const first = r.pick(SLOT_SYMBOLS);
  const second = r.chance(0.5) ? first : r.pick(SLOT_SYMBOLS);
  // The third reel never completes a pair.
  const third = r.pick(SLOT_SYMBOLS.filter((s) => s !== first || first !== second));
  return [first, second, third] as const;
}

/** One reel's strip, seeded, ending on its face. */
export function slotStrip(
  seed: string,
  round: number,
  playerId: string,
  reel: number,
  face: SlotSymbol,
) {
  const r = rng(seed, "slotStrip", round, playerId, reel);
  const strip = Array.from({ length: REEL_LENGTH }, () => r.pick(SLOT_SYMBOLS));
  strip[RESULT_INDEX] = face;
  return strip;
}
