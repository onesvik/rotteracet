import { describe, expect, it } from "vitest";
import type { BusinessOutcome } from "../engine";
import { groupOutcomes } from "./outcomes";

const outcome = (o: Partial<BusinessOutcome>): BusinessOutcome => ({
  companyId: "rats",
  businessId: "b1",
  type: "kebab",
  outcome: "quiet",
  amount: 0,
  reason: null,
  playerId: null,
  ...o,
});

describe("groupOutcomes", () => {
  it("sums a company's businesses with the same type and outcome", () => {
    const lines = groupOutcomes([
      outcome({ businessId: "b1", outcome: "income", amount: 100 }),
      outcome({ businessId: "b2", outcome: "income", amount: 50 }),
      outcome({ businessId: "b3" }),
      outcome({ businessId: "b4", companyId: "moles", outcome: "income", amount: 10 }),
    ]);
    expect(lines.map((l) => [l.companyId, l.outcome, l.count, l.amount])).toEqual([
      ["rats", "income", 2, 150],
      ["rats", "quiet", 1, 0],
      ["moles", "income", 1, 10],
    ]);
  });

  it("keeps each bankruptcy apart when asked", () => {
    const bust = [
      outcome({ businessId: "b1", outcome: "bankrupt", amount: -100, reason: "a" }),
      outcome({ businessId: "b2", outcome: "bankrupt", amount: -50, reason: "b" }),
    ];
    expect(groupOutcomes(bust)).toHaveLength(1);
    expect(groupOutcomes(bust, true).map((l) => l.reason)).toEqual(["a", "b"]);
  });
});
