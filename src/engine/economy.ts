import {
  addCash,
  allCompanies,
  betPayout,
  currentRecord,
  gymPays,
  hasOldStatus,
  members,
  prizeFor,
  statusCost,
} from "./queries";
import { rng } from "./rng";
import type { State } from "./types";
import { STATUSES } from "./types";

/**
 * Results screen: prize money, bets, the statuses' costs and the gamblers' slot machines.
 * Every cash change goes to the ledger; the screen plays it by kind.
 */
export function resolveRecap(state: State): void {
  const { balance } = state;
  const record = currentRecord(state);
  const played = record.activity !== null && record.activity !== "skipped";
  const entrants = Object.keys(record.companyPlaces).length;

  for (const company of allCompanies(state)) {
    const place = record.companyPlaces[company.id];
    if (played && place !== undefined) {
      addCash(state, company.id, "prize", prizeFor(state, place, entrants));
    }
  }

  for (const [companyId, bet] of Object.entries(record.bets)) {
    if (!played) {
      addCash(state, companyId, "betRefund", bet.stake, bet.on);
      continue;
    }
    if (record.companyPlaces[bet.on] === 1) {
      addCash(state, companyId, "betWin", bet.stake * betPayout(state), bet.on);
    }
  }

  for (const company of allCompanies(state)) {
    const staff = members(state, company.id);
    for (const p of staff) {
      for (const status of STATUSES) {
        if (hasOldStatus(state, p.id, status)) {
          addCash(state, company.id, "status", -statusCost(state, status), status, p.id);
        }
      }
    }
    for (const p of staff) {
      if (gymPays(state, p.id)) {
        addCash(state, company.id, "gym", balance.wheel.gym.perRound, "gym", p.id);
      }
    }
    for (const p of staff) {
      if (!hasOldStatus(state, p.id, "gambler")) continue;
      const outcome = rng(state.seed, "slots", state.round, p.id).weighted(
        balance.slots.map((o) => ({ value: o, weight: o.weight })),
      );
      addCash(state, company.id, "slots", outcome.amount, outcome.combo, p.id);
      state.moments.push({
        kind: "slots",
        playerId: p.id,
        companyId: company.id,
        combo: outcome.combo,
        amount: outcome.amount,
        round: state.round,
        screen: state.screen,
      });
    }
  }
}
