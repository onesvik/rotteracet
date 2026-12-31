import type { Action } from "./actions";
import { allCompanies, currentRecord, currentType, members } from "./queries";
import { rng } from "./rng";
import { advanceBlockers, fireDestinations, firable } from "./rules";
import type { State } from "./types";

/**
 * A simple GM that keeps the game moving: a small bet from every team on a random other
 * team, the member with the most statuses fired in a layoff round (to the smallest team),
 * random placings and every spin. Used by tests, the dev view's demo game and as the base
 * for simulation bots.
 */
export function nextAutoAction(state: State): Action | null {
  if (state.screen === "end") return null;
  if (state.pendingSpins.length > 0) return { type: "spin" };
  const ceo = nextCeo(state);
  if (ceo) return ceo;
  const record = currentRecord(state);

  if (state.screen === "decisions") {
    for (const company of allCompanies(state)) {
      if (company.id in record.bets || company.cash < 10) continue;
      const others = allCompanies(state).filter((c) => c.id !== company.id);
      const r = rng(state.seed, "autoplay-bet", state.round, company.id);
      return {
        type: "bet",
        companyId: company.id,
        on: r.pick(others).id,
        amount: Math.max(1, Math.round(company.cash * 0.1)),
      };
    }
    if (currentType(state) === "layoffs") {
      for (const company of allCompanies(state)) {
        if (record.fired.includes(company.id)) continue;
        const target = firable(state, company).sort(
          (a, b) => Object.keys(b.statuses).length - Object.keys(a.statuses).length,
        )[0];
        const to = fireDestinations(state, company).sort(
          (a, b) => members(state, a.id).length - members(state, b.id).length,
        )[0];
        if (target && to) {
          return { type: "fire", companyId: company.id, playerId: target.id, to: to.id };
        }
      }
    }
  }

  if (state.screen === "activity" && record.activity === null) {
    const r = rng(state.seed, "autoplay", state.round);
    const companies = r.shuffle(allCompanies(state).map((c) => c.id));
    return {
      type: "recordActivity",
      placings: Object.fromEntries(companies.map((id, i) => [id, i + 1])),
    };
  }

  return advanceBlockers(state).length === 0 ? { type: "advance" } : null;
}

/** A team without a CEO (after a coup) gets its longest-serving member. */
export function nextCeo(state: State): Action | null {
  for (const company of allCompanies(state)) {
    if (company.ceoId !== null) continue;
    const first = members(state, company.id)[0];
    if (first) return { type: "setCeo", companyId: company.id, playerId: first.id };
  }
  return null;
}
