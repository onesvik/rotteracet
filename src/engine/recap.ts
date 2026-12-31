import type { LedgerKind, State } from "./types";

export type RecapStepKind = "prize" | "bets" | "wheel" | "gym" | "status" | "slots" | "corrections";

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
 * The results screen, in order: what the round did to each team's cash after the screen
 * before the game. Bets and cures were paid there, so they are not steps here; winning bets
 * and refunds are. Steps with no team affected are left out.
 */
export function recapSteps(state: State, round: number): RecapStep[] {
  if (!state.rounds[round]) return [];
  const ledger = state.ledger.filter((e) => e.round === round);
  const fromLedger = (kinds: LedgerKind[], note?: string) =>
    sum(ledger.filter((e) => kinds.includes(e.kind) && (note === undefined || e.note === note)));

  const steps: RecapStep[] = [
    { kind: "prize", note: null, entries: fromLedger(["prize"]) },
    { kind: "bets", note: null, entries: fromLedger(["betWin", "betRefund"]) },
    ...[...new Set(ledger.filter((e) => e.kind === "wheel").map((e) => e.note ?? ""))].map(
      (note) => ({ kind: "wheel" as const, note, entries: fromLedger(["wheel"], note) }),
    ),
    { kind: "gym", note: null, entries: fromLedger(["gym"]) },
    ...[...new Set(ledger.filter((e) => e.kind === "status").map((e) => e.note ?? ""))].map(
      (note) => ({ kind: "status" as const, note, entries: fromLedger(["status"], note) }),
    ),
    { kind: "slots", note: null, entries: fromLedger(["slots"]) },
    { kind: "corrections", note: null, entries: fromLedger(["correction"]) },
  ];
  return steps.filter((step) => step.entries.length > 0);
}

/** Ledger kinds paid on the screen before the game, before the results start counting. */
export const BEFORE_RESULTS: readonly LedgerKind[] = ["bet", "cure"];
