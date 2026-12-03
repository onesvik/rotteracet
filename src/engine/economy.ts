import type { Balance } from "./balance";
import {
  activePlayers,
  addCash,
  companyValue,
  currentRecord,
  currentType,
  getPlayer,
  members,
  netWorth,
  price,
  salaryOf,
  tierFor,
} from "./queries";
import { rng } from "./rng";
import type { State } from "./types";

/** A status gained this round starts costing money from the next round's recap. */
function hasOldStatus(
  state: State,
  playerId: string,
  status: "alcoholic" | "gambler" | "cryptoBro",
) {
  const s = getPlayer(state, playerId).statuses[status];
  return s !== undefined && s.since < state.round ? s : null;
}

/** Marginal income tax on one round's salary and bonus. */
export function incomeTax(balance: Balance, income: number): number {
  const brackets = balance.taxes.income;
  let tax = 0;
  brackets.forEach(([from, rate], i) => {
    const to = brackets[i + 1]?.[0] ?? Infinity;
    if (income > from) tax += (Math.min(income, to) - from) * rate;
  });
  return Math.round(tax);
}

/**
 * Recap screen: company revenue and payday, then living costs, statuses, slot machines
 * and debt interest. Every cash change goes to the ledger; the recap plays it by kind.
 */
export function resolveRecap(state: State): void {
  const { balance } = state;
  const record = currentRecord(state);
  const roundType = balance.roundTypes[currentType(state)];
  const cashBefore = new Map(activePlayers(state).map((p) => [p.id, p.cash]));
  const salaryPaid = new Map<string, number>();
  const income = new Map<string, number>();
  const earn = (id: string, amount: number) => income.set(id, (income.get(id) ?? 0) + amount);

  for (const company of Object.values(state.companies)) {
    const staff = members(state, company.id);
    if (staff.length === 0) continue;

    const performance = record.companyScores[company.id] ?? 0.5;
    const spread = balance.company.revenueSpread;
    let factor = (1 - spread + 2 * spread * performance) * roundType.revenue;
    if (company.ceoId !== null && company.scandalCeoId === company.ceoId) {
      factor *= 1 - balance.baby.scandalRevenueCut;
    }
    if (company.ceoId !== null && getPlayer(state, company.ceoId).statuses.parent) {
      factor *= 1 - balance.baby.parentRevenueCut;
    }
    const revenue = Math.round(balance.company.baseRevenue[company.tier] * factor);
    company.treasury += revenue + Math.round(company.treasury * balance.company.savingsRate);
    company.lastRevenue = revenue;

    // Salaries are cut proportionally when the treasury cannot cover them.
    const due = staff.map((p) => [p.id, salaryOf(state, p.id)] as const);
    const totalDue = due.reduce((sum, [, amount]) => sum + amount, 0);
    const payable = totalDue > 0 ? Math.min(1, company.treasury / totalDue) : 1;
    let totalPaid = 0;
    for (const [id, amount] of due) {
      const paid = Math.floor(amount * payable);
      totalPaid += paid;
      salaryPaid.set(id, paid);
      earn(id, paid);
      addCash(state, id, "salary", paid, payable < 1 ? "cut" : null);
      if (getPlayer(state, id).statuses.parent) {
        addCash(state, id, "status", -paid * balance.statuses.parentSalaryCut, "parent");
      }
    }
    company.treasury -= totalPaid;

    if (company.bonusSplit) {
      for (const [id, amount] of Object.entries(company.bonusSplit)) {
        const paid = Math.min(amount, company.treasury);
        const recipient = state.players[id];
        if (paid <= 0 || !recipient || recipient.removed) continue;
        company.treasury -= paid;
        addCash(state, id, "bonus", paid);
        earn(id, paid);
      }
      company.bonusSplit = null;
    }

    record.companyResults[company.id] = {
      performance,
      revenue,
      salariesDue: totalDue,
      salariesPaid: totalPaid,
    };

    const tier = tierFor(state, companyValue(state, company));
    if (tier !== company.tier) {
      state.moments.push({
        kind: "tierChange",
        companyId: company.id,
        from: company.tier,
        to: tier,
        round: state.round,
        screen: state.screen,
      });
      company.tier = tier;
    }
  }

  for (const [id, amount] of income) {
    addCash(state, id, "tax", -incomeTax(balance, amount), "income");
  }

  for (const p of activePlayers(state)) {
    addCash(state, p.id, "rent", -balance.living.rent[p.lifestyle], p.lifestyle);
    addCash(state, p.id, "food", -balance.living.food[p.lifestyle], p.lifestyle);

    const alcoholic = hasOldStatus(state, p.id, "alcoholic");
    if (alcoholic) {
      addCash(
        state,
        p.id,
        "status",
        -balance.statuses.alcoholicCost * alcoholic.level,
        "alcoholic",
      );
    }

    const crypto = hasOldStatus(state, p.id, "cryptoBro");
    const salary = salaryPaid.get(p.id) ?? 0;
    if (crypto && salary > 0) {
      const amount = Math.round(salary * balance.statuses.cryptoShare * crypto.level);
      addCash(state, p.id, "status", -amount, "cryptoBro");
      p.holdings.DOGK = (p.holdings.DOGK ?? 0) + amount / price(state, "DOGK");
    }

    const gambler = hasOldStatus(state, p.id, "gambler");
    const stake = gambler
      ? Math.round(Math.max(0, p.cash) * balance.slots.stake * gambler.level)
      : 0;
    if (stake > 0) {
      const multiplier = rng(state.seed, "slots", state.round, p.id).weighted(
        balance.slots.payouts.map((o) => ({ value: o.multiplier, weight: o.weight })),
      );
      addCash(state, p.id, "slots", stake * (multiplier - 1));
      state.moments.push({
        kind: "slots",
        playerId: p.id,
        stake,
        multiplier,
        round: state.round,
        screen: state.screen,
      });
    }

    const taxable = netWorth(state, p.id) - balance.taxes.wealthThreshold;
    if (taxable > 0) addCash(state, p.id, "tax", -taxable * balance.taxes.wealthRate, "wealth");

    if (p.cash < 0) {
      addCash(state, p.id, "interest", p.cash * balance.living.debtInterest);
      if ((cashBefore.get(p.id) ?? 0) >= 0) {
        state.pendingSpins.push({ playerId: p.id, trigger: { kind: "broke" } });
      }
    }
  }
}
