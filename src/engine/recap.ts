import type { LedgerKind, State } from "./types";

export type RecapStepKind =
  | "stocks"
  | "businesses"
  | "revenue"
  | "trophies"
  | "corporateTax"
  | "rent"
  | "status"
  | "treatment"
  | "ceoPay"
  | "brokerage"
  | "jobs"
  | "slots"
  | "wealthTax"
  | "interest"
  | "wheel"
  | "corrections";

export interface RecapEntry {
  companyId: string;
  amount: number;
  /** The members who caused it, for status and slot steps. */
  playerIds: string[];
}

export interface RecapStep {
  kind: RecapStepKind;
  /** For status steps: which status. */
  note: string | null;
  entries: RecapEntry[];
}

/** [step, ledger kinds, ledger note to match] */
type LedgerStep = [RecapStepKind, LedgerKind[], string?];

const LEDGER_STEPS: LedgerStep[] = [
  ["revenue", ["revenue"]],
  ["trophies", ["trophy"]],
  ["corporateTax", ["tax"], "corporate"],
  ["rent", ["rent", "move"]],
];

const TAIL_STEPS: LedgerStep[] = [
  ["treatment", ["treatment"]],
  ["ceoPay", ["ceoPay"]],
  ["brokerage", ["brokerage"]],
  ["jobs", ["severance", "transfer"]],
  ["slots", ["slots"]],
  ["wealthTax", ["tax"], "wealth"],
  ["interest", ["interest"]],
  ["wheel", ["wheel"]],
  ["corrections", ["correction"]],
];

type Row = { companyId: string; amount: number; playerId: string | null };

function sum(rows: Row[]): RecapEntry[] {
  const totals = new Map<string, RecapEntry>();
  for (const { companyId, amount, playerId } of rows) {
    const entry = totals.get(companyId) ?? { companyId, amount: 0, playerIds: [] };
    entry.amount += amount;
    if (playerId !== null && !entry.playerIds.includes(playerId)) entry.playerIds.push(playerId);
    totals.set(companyId, entry);
  }
  return [...totals.values()].filter((e) => e.amount !== 0);
}

/**
 * The recap screen, in order: what the round did to each company's money. Steps with no
 * company affected are left out. Trades and hush money are not steps: the TV shows
 * whatever value change no step explains as one step of its own.
 */
export function recapSteps(state: State, round: number): RecapStep[] {
  const record = state.rounds[round];
  if (!record) return [];
  const ledger = state.ledger.filter((e) => e.round === round);
  const fromLedger = (kinds: LedgerKind[], note?: string) =>
    sum(ledger.filter((e) => kinds.includes(e.kind) && (note === undefined || e.note === note)));
  const fromSteps = (steps: LedgerStep[]) =>
    steps.map(([kind, kinds, note]) => ({ kind, note: null, entries: fromLedger(kinds, note) }));

  const steps: RecapStep[] = [
    {
      kind: "stocks",
      note: null,
      entries: sum(
        Object.values(record.holderDeltas).flatMap((d) =>
          Object.entries(d).map(([companyId, amount]) => ({ companyId, amount, playerId: null })),
        ),
      ),
    },
    {
      kind: "businesses",
      note: null,
      entries: sum(record.businessOutcomes.map((o) => ({ ...o, playerId: o.playerId }))),
    },
    ...fromSteps(LEDGER_STEPS),
    ...[...new Set(ledger.filter((e) => e.kind === "status").map((e) => e.note ?? ""))].map(
      (note) => ({ kind: "status" as const, note, entries: fromLedger(["status"], note) }),
    ),
    ...fromSteps(TAIL_STEPS),
  ];
  return steps.filter((step) => step.entries.length > 0);
}
