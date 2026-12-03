import type { Balance } from "./balance";

/** Linear interpolation between [x, y] keyframes, clamped at both ends. */
export function interpolate(keyframes: readonly [number, number][], x: number): number {
  const first = keyframes[0];
  if (!first) throw new Error("No keyframes");
  if (x <= first[0]) return first[1];
  for (let i = 1; i < keyframes.length; i++) {
    const [x1, y1] = keyframes[i] as [number, number];
    const [x0, y0] = keyframes[i - 1] as [number, number];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return (keyframes[keyframes.length - 1] as [number, number])[1];
}

export function xpToReach(balance: Balance, level: number): number {
  return Math.round(balance.levels.xpBase * Math.max(0, level - 1) ** balance.levels.xpExponent);
}

export function levelForXp(balance: Balance, xp: number): number {
  let level = 1;
  while (level < balance.levels.max && xp >= xpToReach(balance, level + 1)) level++;
  return level;
}

/** Base salary per round at a level, before the company tier multiplier. */
export function baseSalary(balance: Balance, level: number): number {
  return Math.round(interpolate(balance.levels.salary, level));
}
