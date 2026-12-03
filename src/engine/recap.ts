import type { LedgerKind, State } from "./types";

export type RecapStepKind =
  | "stocks"
  | "businesses"
  | "salary"
  | "trophies"
  | "bonus"
  | "incomeTax"
  | "rent"
  | "food"
  | "status"
  | "slots"
  | "wealthTax"
  | "interest"
  | "wheel"
  | "corrections";

export interface RecapStep {
  kind: RecapStepKind;
  /** For status steps: which status. */
  note: string | null;
  entries: { playerId: string; amount: number }[];
}

/** [step, ledger kind, ledger note to match] */
type LedgerStep = [RecapStepKind, LedgerKind, string?];

const LEDGER_STEPS: LedgerStep[] = [
  ["salary", "salary"],
  ["trophies", "trophy"],
  ["bonus", "bonus"],
  ["incomeTax", "tax", "income"],
  ["rent", "rent"],
  ["food", "food"],
];

const TAIL_STEPS: LedgerStep[] = [
  ["slots", "slots"],
  ["wealthTax", "tax", "wealth"],
  ["interest", "interest"],
  ["wheel", "wheel"],
  ["corrections", "correction"],
];

/**
 * The recap screen, in order: what the round did to everyone's money. Steps with nobody
 * affected are left out.
 */
export function recapSteps(state: State, round: number): RecapStep[] {
  const record = state.rounds[round];
  if (!record) return [];
  const ledger = state.ledger.filter((e) => e.round === round);
  const sum = (pairs: [string, number][]) => {
    const totals = new Map<string, number>();
    for (const [id, amount] of pairs) totals.set(id, (totals.get(id) ?? 0) + amount);
    return [...totals]
      .filter(([, amount]) => amount !== 0)
      .map(([playerId, amount]) => ({ playerId, amount }));
  };
  const fromLedger = (kind: LedgerKind, note?: string) =>
    sum(
      ledger
        .filter((e) => e.kind === kind && (note === undefined || e.note === note))
        .map((e) => [e.playerId, e.amount]),
    );

  const steps: RecapStep[] = [
    {
      kind: "stocks",
      note: null,
      entries: sum(Object.values(record.holderDeltas).flatMap((d) => Object.entries(d))),
    },
    {
      kind: "businesses",
      note: null,
      entries: sum(record.businessOutcomes.map((o) => [o.playerId, o.amount])),
    },
    ...LEDGER_STEPS.map(([kind, ledgerKind, note]) => ({
      kind,
      note: null,
      entries: fromLedger(ledgerKind, note),
    })),
    ...[...new Set(ledger.filter((e) => e.kind === "status").map((e) => e.note ?? ""))].map(
      (note) => ({ kind: "status" as const, note, entries: fromLedger("status", note) }),
    ),
    ...TAIL_STEPS.map(([kind, ledgerKind, note]) => ({
      kind,
      note: null,
      entries: fromLedger(ledgerKind, note),
    })),
  ];
  return steps.filter((step) => step.entries.length > 0);
}
