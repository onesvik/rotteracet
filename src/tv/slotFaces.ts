import { rng, type SlotCombo } from "../engine";

export const SLOT_SYMBOLS = ["🍒", "🍋", "🔔", "💎", "🍀", "🐀"] as const;
export type SlotSymbol = (typeof SLOT_SYMBOLS)[number];

/** Three of a kind for each winning combination. */
const WINS: Partial<Record<SlotCombo, SlotSymbol>> = {
  cherries: "🍒",
  bells: "🔔",
  jackpot: "🐀",
};

/** Cards per reel, and where the result sits. */
export const REEL_LENGTH = 26;
export const RESULT_INDEX = 23;

/**
 * The faces a slot machine stops on for the engine's combination: three of a kind for a
 * win, the first two alike for a pair, three different for nothing.
 */
export function slotFaces(seed: string, round: number, playerId: string, combo: SlotCombo) {
  const r = rng(seed, "slotFaces", round, playerId);
  const win = WINS[combo];
  if (win) return [win, win, win] as const;
  const first = r.pick(SLOT_SYMBOLS);
  const second = combo === "pair" ? first : r.pick(SLOT_SYMBOLS.filter((s) => s !== first));
  const third = r.pick(SLOT_SYMBOLS.filter((s) => s !== first && s !== second));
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
