import { rng } from "../engine";

/**
 * Picks a doomscroll reel that has not played yet. Only when every reel has played does the
 * list start over, and then never with the reel that played last. `played` is the reels
 * shown so far, oldest first; returns the pick and the new list to remember.
 */
export function pickReel(
  reels: readonly string[],
  played: readonly string[],
  seed: string,
  index: number,
): { reel: string | null; played: string[] } {
  if (reels.length === 0) return { reel: null, played: [...played] };
  const known = played.filter((r) => reels.includes(r));
  const fresh = reels.filter((r) => !known.includes(r));
  const last = known[known.length - 1];
  const pool =
    fresh.length > 0 ? fresh : reels.length > 1 ? reels.filter((r) => r !== last) : reels;
  const reel = rng(seed, "doomscroll", index).pick(pool);
  return { reel, played: fresh.length > 0 ? [...known, reel] : [reel] };
}

const KEY = "rotteracet.reelsPlayed";

/** The reels this browser has played, across games. */
export function loadPlayed(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((r): r is string => typeof r === "string") : [];
  } catch {
    return [];
  }
}

export function savePlayed(played: readonly string[]): void {
  localStorage.setItem(KEY, JSON.stringify(played));
}

/** A reel's caption: its file name without the extension, as Instagram downloads keep it. */
export function reelCaption(url: string): string {
  const file = url.slice(url.lastIndexOf("/") + 1);
  let name: string;
  try {
    name = decodeURIComponent(file);
  } catch {
    name = file;
  }
  const dot = name.lastIndexOf(".");
  return (dot > 0 ? name.slice(0, dot) : name).trim();
}
