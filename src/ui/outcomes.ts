import type { BusinessOutcome } from "../engine";

export type OutcomeLine = BusinessOutcome & { count: number };

/**
 * One line per business type, company and outcome: two quiet kebab shops are one line, ×2.
 * With `separateBankrupt`, each bankruptcy keeps its own line, for its reason.
 */
export function groupOutcomes(
  outcomes: BusinessOutcome[],
  separateBankrupt = false,
): OutcomeLine[] {
  const lines = new Map<string, OutcomeLine>();
  for (const o of outcomes) {
    const key =
      separateBankrupt && o.outcome === "bankrupt"
        ? o.businessId
        : `${o.type}:${o.companyId}:${o.outcome}`;
    const line = lines.get(key);
    if (line) {
      line.count += 1;
      line.amount += o.amount;
    } else lines.set(key, { ...o, count: 1 });
  }
  return [...lines.values()];
}

/** A stable React key for a line. */
export function outcomeKey(line: OutcomeLine): string {
  return `${line.businessId}:${line.outcome}`;
}
