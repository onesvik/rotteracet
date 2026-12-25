import type { RecapStepKind } from "../engine/recap";
import type { StatusId } from "../engine/types";
import { statusInfo } from "./wheel";

/** The results' steps on the TV: the engine's, plus cash changes no step covers. */
export type BeatKind = RecapStepKind | "other";

export const recapLabels: Record<BeatKind, { emoji: string; label: string }> = {
  prize: { emoji: "🏆", label: "Prize money" },
  bets: { emoji: "🎲", label: "Bets that won" },
  status: { emoji: "🍾", label: "Status" },
  slots: { emoji: "🎰", label: "Slot machine" },
  corrections: { emoji: "⚖️", label: "GM" },
  other: { emoji: "📦", label: "Other" },
};

/** A status step's icon and name: 🍾 Smirnoff Ice and so on. */
const statusSteps: Partial<Record<StatusId, string>> = {
  alcoholic: "Smirnoff Ice",
  sugarBaby: "Sugar baby shopping",
};

export function recapLabel(kind: BeatKind, note: string | null) {
  if (kind === "status" && note && note in statusInfo) {
    const status = note as StatusId;
    return {
      emoji: statusInfo[status].emoji,
      label: statusSteps[status] ?? statusInfo[status].label,
    };
  }
  return recapLabels[kind];
}
