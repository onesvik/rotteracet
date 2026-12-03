import type { RecapStepKind } from "../engine/recap";
import type { StatusId } from "../engine/types";
import { statusInfo } from "./wheel";

/** The recap's steps on the TV: the engine's, plus net worth changes no step covers. */
export type BeatKind = RecapStepKind | "shares" | "treatment" | "vote" | "jobs";

export const recapLabels: Record<BeatKind, { emoji: string; label: string }> = {
  stocks: { emoji: "📈", label: "Stocks" },
  businesses: { emoji: "🥙", label: "Side businesses" },
  salary: { emoji: "💰", label: "Salary" },
  trophies: { emoji: "🏆", label: "Trophies" },
  bonus: { emoji: "🎁", label: "CEO bonus" },
  incomeTax: { emoji: "🧾", label: "Income tax" },
  rent: { emoji: "🏠", label: "Rent" },
  food: { emoji: "🍔", label: "Food" },
  status: { emoji: "🍾", label: "Status" },
  slots: { emoji: "🎰", label: "Slot machine" },
  wealthTax: { emoji: "🏛️", label: "Wealth tax" },
  interest: { emoji: "💸", label: "Debt interest" },
  wheel: { emoji: "🎟️", label: "Wheel winnings" },
  corrections: { emoji: "⚖️", label: "GM" },
  shares: { emoji: "🏢", label: "Company shares" },
  treatment: { emoji: "🧘", label: "Treatment" },
  vote: { emoji: "🗳️", label: "No-confidence vote" },
  jobs: { emoji: "🤝", label: "Severance and sign-on" },
};

/** A status step's icon and name: 🍾 Smirnoff Ice and so on. */
const statusSteps: Partial<Record<StatusId, string>> = {
  alcoholic: "Smirnoff Ice",
  lifestyleInflation: "Lifestyle inflation",
  sugarBaby: "Sugar baby",
  cryptoBro: "Crypto",
  parent: "Kindergarten",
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
