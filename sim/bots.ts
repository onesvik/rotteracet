import type { Action } from "../src/engine/actions";
import {
  activePlayers,
  bonusPool,
  businessPrice,
  companyOf,
  currentRecord,
  currentType,
  members,
  minimumOffer,
  price,
  salaryOf,
} from "../src/engine/queries";
import type { Rng } from "../src/engine/rng";
import type { BusinessType, Lifestyle, State, Ticker } from "../src/engine/types";
import { TICKERS } from "../src/engine/types";
import { CURABLE } from "../src/engine/wheel";

export const STYLES = ["careful", "balanced", "gambler"] as const;
export type Style = (typeof STYLES)[number];

const PROFILE: Record<
  Style,
  {
    invest: number;
    stocks: readonly Ticker[];
    business: BusinessType;
    businessChance: number;
    sellOnBadRumour: number;
    voteAgainstCeo: number;
  }
> = {
  careful: {
    invest: 0.2,
    stocks: ["BRNG", "LAKS"],
    business: "kebab",
    businessChance: 0.15,
    sellOnBadRumour: 0.8,
    voteAgainstCeo: 0.3,
  },
  balanced: {
    invest: 0.35,
    stocks: ["LAKS", "OILY", "GPTX"],
    business: "airbnb",
    businessChance: 0.25,
    sellOnBadRumour: 0.6,
    voteAgainstCeo: 0.45,
  },
  gambler: {
    invest: 0.6,
    stocks: ["GPTX", "GOOS", "DOGK"],
    business: "dropshipping",
    businessChance: 0.4,
    sellOnBadRumour: 0.3,
    voteAgainstCeo: 0.6,
  },
};

function livingCost(state: State, lifestyle: Lifestyle): number {
  return state.balance.living.rent[lifestyle] + state.balance.living.food[lifestyle];
}

function wantedLifestyle(state: State, playerId: string, style: Style): Lifestyle {
  const salary = salaryOf(state, playerId);
  const cash = state.players[playerId]?.cash ?? 0;
  if (style === "careful") return salary > 60_000 ? "apartment" : "studio";
  if (style === "gambler" && cash > 80_000) return "penthouse";
  if (salary > 20_000 || cash > 60_000) return "apartment";
  return "studio";
}

/** What one player tells the GM on the decisions screen. */
export function playerDecisions(state: State, playerId: string, style: Style, r: Rng): Action[] {
  const p = state.players[playerId];
  if (!p) return [];
  const profile = PROFILE[style];
  const actions: Action[] = [];
  const rumours = currentRecord(state).rumours;
  const rumour = (t: Ticker) => rumours.find((x) => x.ticker === t)?.direction;

  // Out of cash: sell everything to cover the debt.
  if (p.cash < 0) {
    for (const t of TICKERS) {
      if ((p.holdings[t] ?? 0) > 0)
        actions.push({ type: "sellStock", playerId, ticker: t, amount: "all" });
    }
    if (p.lifestyle !== p.lifestyleFloor) {
      actions.push({ type: "setLifestyle", playerId, lifestyle: p.lifestyleFloor });
    }
    return actions;
  }

  const lifestyle = wantedLifestyle(state, playerId, style);
  if (lifestyle !== p.lifestyle) actions.push({ type: "setLifestyle", playerId, lifestyle });

  let cash = p.cash;
  const status = CURABLE.find((s) => p.statuses[s]);
  const treatment = status ? state.balance.statuses.treatment[status] : undefined;
  if (status && treatment !== undefined && cash > treatment * (style === "careful" ? 1.5 : 3)) {
    actions.push({ type: "treat", playerId, status });
    cash -= treatment;
  }

  for (const t of TICKERS) {
    if ((p.holdings[t] ?? 0) > 0 && rumour(t) === "down" && r.chance(profile.sellOnBadRumour)) {
      actions.push({ type: "sellStock", playerId, ticker: t, amount: "all" });
    }
  }

  const buffer = livingCost(state, lifestyle) * 3;
  const spare = Math.max(0, cash - buffer);

  const owned = p.businesses.length;
  const businessCost = businessPrice(state, playerId, profile.business);
  if (owned < 2 && spare > businessCost * 1.5 && r.chance(profile.businessChance)) {
    actions.push({ type: "buyBusiness", playerId, business: profile.business });
    cash -= businessCost;
  }

  const budget = Math.floor(Math.max(0, cash - buffer) * profile.invest);
  if (budget >= 500) {
    const tipped = TICKERS.filter((t) => rumour(t) === "up");
    const ticker = tipped.length > 0 && r.chance(0.6) ? r.pick(tipped) : r.pick(profile.stocks);
    actions.push({ type: "buyStock", playerId, ticker, amount: budget });
  }
  return actions;
}

/** What a CEO does for the company on the decisions screen. */
export function ceoDecisions(state: State, companyId: string, r: Rng): Action[] {
  const company = state.companies[companyId];
  if (!company?.ceoId) return [];
  const actions: Action[] = [];
  const staff = members(state, companyId);
  const roundType = currentType(state);

  const pool = bonusPool(state, company);
  if (pool > 0 && company.bonusSplit === null) {
    const others = staff.filter((p) => p.id !== company.ceoId);
    const ceoShare = others.length > 0 ? Math.floor(pool * 0.5) : pool;
    const each = others.length > 0 ? Math.floor((pool - ceoShare) / others.length) : 0;
    actions.push({
      type: "splitBonus",
      companyId,
      split: { [company.ceoId]: ceoShare, ...Object.fromEntries(others.map((p) => [p.id, each])) },
    });
  }

  if (company.treasury > 300_000 && r.chance(0.3)) {
    actions.push({
      type: "investTreasury",
      companyId,
      ticker: r.pick(["BRNG", "LAKS", "OILY"] as const),
      amount: Math.floor(company.treasury * 0.1),
    });
  }

  if (roundType === "recession") {
    const target = staff
      .filter((p) => p.id !== company.ceoId)
      .sort((a, b) => a.level - b.level || a.xp - b.xp)[0];
    if (target) actions.push({ type: "fire", companyId, playerId: target.id });
  }

  if (roundType === "transferWindow") {
    for (const free of activePlayers(state).filter((p) => p.companyId === null)) {
      if (company.treasury > 50_000 && r.chance(0.6)) {
        actions.push({ type: "hire", companyId, playerId: free.id, signOn: 0 });
      }
    }
    const star = activePlayers(state)
      .filter((p) => p.companyId !== null && p.companyId !== companyId)
      .sort((a, b) => b.level - a.level)[0];
    if (star && r.chance(0.3)) {
      const signOn = Math.round(minimumOffer(state, star.id) * 1.5);
      if (company.treasury > signOn * 3) {
        actions.push({
          type: "offer",
          companyId,
          playerId: star.id,
          signOn,
          accepted: companyOf(state, star.id)?.ceoId !== star.id && r.chance(0.5),
        });
      }
    }
  }
  return actions;
}

/** In a board meeting, an ambitious member of a struggling company may call a vote. */
export function voteCall(state: State, companyId: string, r: Rng): Action | null {
  const company = state.companies[companyId];
  if (!company?.ceoId || currentType(state) !== "boardMeeting" || company.voteUsed) return null;
  const record = state.rounds[state.round - 1];
  const performance = record?.companyResults[companyId]?.performance ?? 0.5;
  if (performance >= 0.5 || !r.chance(0.6)) return null;
  const challenger = members(state, companyId)
    .filter((p) => p.id !== company.ceoId && p.cash >= state.balance.drama.voteCost)
    .sort((a, b) => b.level - a.level)[0];
  return challenger ? { type: "callVote", companyId, challengerId: challenger.id } : null;
}

export function castVotes(state: State, styles: Record<string, Style>, r: Rng): Action[] {
  const vote = state.vote;
  if (!vote) return [];
  const company = state.companies[vote.companyId];
  return members(state, vote.companyId).map((p) => ({
    type: "castVote" as const,
    voterId: p.id,
    inFavour:
      p.id === vote.challengerId ||
      (p.id !== company?.ceoId && r.chance(PROFILE[styles[p.id] ?? "balanced"].voteAgainstCeo)),
  }));
}

/** Stock value in dollars, for reports. */
export function stockValue(state: State, playerId: string): number {
  const p = state.players[playerId];
  if (!p) return 0;
  return TICKERS.reduce((sum, t) => sum + (p.holdings[t] ?? 0) * price(state, t), 0);
}
