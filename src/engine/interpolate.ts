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
