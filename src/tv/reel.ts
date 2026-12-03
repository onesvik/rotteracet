import { reelWeights, rng, type Balance, type SlotId } from "../engine";
import type { SpinMoment } from "./queue";

/** Cards in a strip, and where the result sits. Enough cards to fly past for ~5 seconds. */
export const STRIP_LENGTH = 64;
export const STOP_INDEX = 56;

export interface Strip {
  cards: SlotId[];
  /** Where in the result card the marker stops, 0–1, so it never looks rigged-centred. */
  landing: number;
}

/**
 * The cards that fly past one player's spin. Fillers are drawn with the wheel's odds,
 * and seeded by the moment, so undo and replay show the same strip.
 */
export function buildStrip(balance: Balance, seed: string, index: number, spin: SpinMoment): Strip {
  const r = rng(seed, "reel", spin.round, index);
  const weights = reelWeights(balance, spin.trigger);
  const cards = Array.from({ length: STRIP_LENGTH }, () => r.weighted(weights));
  cards[STOP_INDEX] = spin.slot;
  return { cards, landing: 0.15 + r.next() * 0.7 };
}

/** Eases out hard, like a reel that loses speed: fast start, long slow finish. */
export function reelEase(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - x, 4);
}
