/** Below this the text is unreadable anyway, so the content is cut off instead. */
export const MIN_SCALE = 0.35;

/**
 * The largest scale up to `max` that fits, to within 1%. A smaller font can wrap a grid
 * differently, so the result is always a scale that was measured to fit, unless not even
 * the smallest does.
 */
export function fitScale(fits: (scale: number) => boolean, max = 1): number {
  if (fits(max)) return max;
  let low = MIN_SCALE;
  let high = max;
  while (high - low > 0.01) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle;
    else high = middle;
  }
  return low;
}
