/** Title by level, from the highest level the player has reached. */
const titles: [number, string][] = [
  [100, "Boss"],
  [90, "C-suite executive"],
  [80, "VP"],
  [70, "Director"],
  [60, "Manager"],
  [50, "Senior"],
  [40, "Consultant"],
  [30, "Junior"],
  [20, "Graduate"],
  [10, "Paid intern"],
  [1, "Unpaid intern"],
];

export function titleFor(level: number): string {
  return titles.find(([min]) => level >= min)?.[1] ?? "Unpaid intern";
}
