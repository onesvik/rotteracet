import type { RecapStepKind } from "../engine/recap";
import type { StatusId } from "../engine/types";
import { statusInfo } from "./wheel";

/** The recap's steps on the TV: the engine's, plus value changes no step covers. */
export type BeatKind = RecapStepKind | "other";

export const recapLabels: Record<BeatKind, { emoji: string; label: string }> = {
  stocks: { emoji: "📈", label: "Stocks" },
  businesses: { emoji: "🥙", label: "Side businesses" },
  revenue: { emoji: "💰", label: "Revenue" },
  trophies: { emoji: "🏆", label: "Trophies" },
  corporateTax: { emoji: "🧾", label: "Corporate tax" },
  rent: { emoji: "🏢", label: "Office rent" },
  status: { emoji: "🍾", label: "Status" },
  treatment: { emoji: "🩺", label: "Treatment" },
  ceoPay: { emoji: "📰", label: "Forbes CEO pay" },
  brokerage: { emoji: "🧾", label: "Brokerage" },
  jobs: { emoji: "🤝", label: "Severance and offers" },
  slots: { emoji: "🎰", label: "Slot machine" },
  wealthTax: { emoji: "🏛️", label: "Wealth tax" },
  interest: { emoji: "💸", label: "Debt interest" },
  wheel: { emoji: "🎟️", label: "Wheel winnings" },
  corrections: { emoji: "⚖️", label: "GM" },
  other: { emoji: "📦", label: "Trades and other costs" },
};

/** A status step's icon and name: 🍾 Smirnoff Ice and so on. */
const statusSteps: Partial<Record<StatusId, string>> = {
  alcoholic: "Smirnoff Ice",
  sugarBaby: "Sugar baby shopping",
  parent: "Kindergarten",
  doomscroller: "Doomscrolling",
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
