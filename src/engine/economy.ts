import {
  addCash,
  allCompanies,
  ceoCrisis,
  companyValue,
  currentRecord,
  currentType,
  forbesPay,
  getPlayer,
  members,
  price,
  statusCost,
  tierScale,
} from "./queries";
import { rng } from "./rng";
import type { CompanyState, State, StatusId } from "./types";
import { STATUSES } from "./types";

/** A status gained this round starts costing money from the next round's recap. */
function hasOldStatus(state: State, playerId: string, status: StatusId) {
  const s = getPlayer(state, playerId).statuses[status];
  return s !== undefined && s.since < state.round ? s : null;
}

/** This round's revenue for a company: tier, placing, office, round type and cuts. */
export function revenueFor(state: State, company: CompanyState): number {
  const { balance } = state;
  const record = currentRecord(state);
  const score = record.companyScores[company.id] ?? 0.5;
  const type = balance.roundTypes[currentType(state)];
  const spread = type.spread;
  let factor =
    (1 - spread + 2 * spread * score) *
    type.revenue *
    balance.offices[company.office].revenue *
    (1 + company.revenueBoost);
  const ceo = company.ceoId === null ? null : state.players[company.ceoId];
  if (ceo && company.scandalCeoId === ceo.id) factor *= 1 - balance.baby.scandalRevenueCut;
  if (ceo?.statuses.parent) factor *= 1 - balance.baby.parentRevenueCut;
  // Customers and partners have lost faith in the CEO too.
  if (ceoCrisis(company)) factor *= 1 - balance.ceo.crisisRevenue;
  return Math.round(balance.company.baseRevenue[company.tier] * factor);
}

/**
 * Recap screen: revenue, corporate tax, rent, statuses, slot machines, wealth tax and debt
 * interest. Every cash change goes to the ledger; the recap plays it by kind.
 */
export function resolveRecap(state: State): void {
  const { balance } = state;
  const record = currentRecord(state);

  for (const company of allCompanies(state)) {
    const staff = members(state, company.id);
    const cashBefore = company.cash;

    const revenue = revenueFor(state, company);
    record.revenue[company.id] = revenue;
    company.revenueBoost = 0;
    addCash(state, company.id, "revenue", revenue);

    // Doomscrollers get less done: revenue lost, shown as the status's cost.
    let scrolled = 0;
    for (const p of staff) {
      const doom = hasOldStatus(state, p.id, "doomscroller");
      if (!doom) continue;
      const lost = Math.round(revenue * balance.statuses.doomscroll * doom.level);
      scrolled += lost;
      addCash(state, company.id, "status", -lost, "doomscroller", p.id);
    }

    const businessIncome = state.ledger
      .filter((e) => e.round === state.round && e.companyId === company.id && e.kind === "business")
      .reduce((sum, e) => sum + e.amount, 0);
    addCash(
      state,
      company.id,
      "tax",
      -(revenue - scrolled + businessIncome) * balance.taxes.corporate,
      "corporate",
    );

    addCash(state, company.id, "rent", -balance.offices[company.office].rent, company.office);

    // A Forbes cover CEO's pay package grows every recap until the CEO is gone.
    if (company.forbes !== null) {
      addCash(state, company.id, "ceoPay", -forbesPay(state, company), "forbes", company.ceoId);
      company.forbes += 1;
    }

    for (const p of staff) {
      for (const status of STATUSES) {
        if (hasOldStatus(state, p.id, status)) {
          addCash(state, company.id, "status", -statusCost(state, p.id, status), status, p.id);
        }
      }
      const crypto = hasOldStatus(state, p.id, "cryptoBro");
      if (crypto) {
        const amount = Math.round(
          balance.statuses.crypto * crypto.level * tierScale(state, company),
        );
        // All in on a hunch: another company's stock, picked by the seed.
        const others = allCompanies(state).filter((c) => c.id !== company.id);
        const stock = rng(state.seed, "crypto", state.round, p.id).pick(others);
        addCash(state, company.id, "crypto", -amount, stock.ticker, p.id);
        company.holdings[stock.id] =
          (company.holdings[stock.id] ?? 0) + amount / price(state, stock.id);
      }
    }

    for (const p of staff) {
      const gambler = hasOldStatus(state, p.id, "gambler");
      const stake = gambler
        ? Math.round(Math.max(0, company.cash) * balance.slots.stake * gambler.level)
        : 0;
      if (stake <= 0) continue;
      const multiplier = rng(state.seed, "slots", state.round, p.id).weighted(
        balance.slots.payouts.map((o) => ({ value: o.multiplier, weight: o.weight })),
      );
      addCash(state, company.id, "slots", stake * (multiplier - 1), null, p.id);
      state.moments.push({
        kind: "slots",
        playerId: p.id,
        companyId: company.id,
        stake,
        multiplier,
        round: state.round,
        screen: state.screen,
      });
    }

    const taxable = companyValue(state, company) - balance.taxes.wealthThreshold;
    if (taxable > 0) {
      addCash(state, company.id, "tax", -taxable * balance.taxes.wealthRate, "wealth");
    }

    if (company.cash < 0) {
      addCash(state, company.id, "interest", company.cash * balance.company.debtInterest);
      if (cashBefore >= 0) {
        for (const p of staff) {
          state.pendingSpins.push({
            playerId: p.id,
            trigger: { kind: "broke", companyId: company.id },
          });
        }
      }
    }
  }
}
