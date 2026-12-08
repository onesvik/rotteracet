import type { Action } from "../src/engine/actions";
import {
  bonusPool,
  businessPrice,
  currentRecord,
  currentType,
  leaderboard,
  members,
  treatmentCost,
} from "../src/engine/queries";
import type { Rng } from "../src/engine/rng";
import { offerable } from "../src/engine/rules";
import type { BusinessType, Office, State, Ticker } from "../src/engine/types";
import { TICKERS } from "../src/engine/types";
import { CURABLE } from "../src/engine/wheel";

export const STYLES = ["careful", "balanced", "gambler"] as const;
export type Style = (typeof STYLES)[number];

/**
 * How well a company plays the money game. Smart: follows the newspaper, buys only tipped
 * stocks and sells on bad rumours. Blind: buys and holds whatever it likes. Passive: sits on
 * its cash. Random bots (no play) do a bit of each, as before.
 */
export const PLAYS = ["smart", "blind", "passive"] as const;
export type Play = (typeof PLAYS)[number];

/** Share of spare cash a smart company puts on a tip. */
const SMART_INVEST = 0.6;

const PROFILE: Record<
  Style,
  {
    invest: number;
    stocks: readonly Ticker[];
    business: BusinessType;
    businessChance: number;
    sellOnBadRumour: number;
    /** Office the company moves to once it has this much cash to spare. */
    office: [Office, number] | null;
    greed: number;
  }
> = {
  careful: {
    invest: 0.15,
    stocks: ["BRNG", "LAKS"],
    business: "kebab",
    businessChance: 0.15,
    sellOnBadRumour: 0.8,
    office: null,
    greed: 0.2,
  },
  balanced: {
    invest: 0.3,
    stocks: ["LAKS", "OILY", "GPTX"],
    business: "airbnb",
    businessChance: 0.25,
    sellOnBadRumour: 0.6,
    office: ["office", 150_000],
    greed: 0.4,
  },
  gambler: {
    invest: 0.5,
    stocks: ["GPTX", "GOOS", "DOGK"],
    business: "dropshipping",
    businessChance: 0.4,
    sellOnBadRumour: 0.3,
    office: ["tower", 200_000],
    greed: 0.7,
  },
};

/** What a company's CEO tells the GM on the decisions screen. */
export function companyDecisions(
  state: State,
  companyId: string,
  style: Style,
  r: Rng,
  play?: Play,
): Action[] {
  const company = state.companies[companyId];
  if (!company) return [];
  const profile = PROFILE[style];
  const actions: Action[] = [];
  const rumours = currentRecord(state).rumours;
  const rumour = (t: Ticker) => rumours.find((x) => x.ticker === t)?.direction;
  const rent = state.balance.offices[company.office].rent;

  // In debt: sell everything to cover it.
  if (company.cash < 0) {
    for (const t of TICKERS) {
      if ((company.holdings[t] ?? 0) > 0) {
        actions.push({ type: "sellStock", companyId, ticker: t, amount: "all" });
      }
    }
    return actions;
  }

  let cash = company.cash;
  const pool = bonusPool(state, company);
  const splitBonus = () => {
    if (pool > 0 && company.ceoId !== null && company.bonusSplit === null) {
      const staff = members(state, companyId);
      const split = r.chance(profile.greed)
        ? { [company.ceoId]: pool }
        : Object.fromEntries(staff.slice(0, pool).map((p) => [p.id, 1]));
      actions.push({ type: "splitBonus", companyId, split });
    }
  };
  if (play === "passive") {
    splitBonus();
    return actions;
  }

  for (const p of members(state, companyId)) {
    const status = CURABLE.find((s) => p.statuses[s]);
    const cost = status ? treatmentCost(state, p.id, status) : null;
    if (status && cost !== null && cash > cost * (style === "careful" ? 2 : 4)) {
      actions.push({ type: "treat", playerId: p.id, status });
      cash -= cost;
    }
  }

  for (const t of TICKERS) {
    if (
      (company.holdings[t] ?? 0) > 0 &&
      play !== "blind" &&
      // Smart: keep only what the paper tips up, and take the gains on the rest.
      (play === "smart"
        ? rumour(t) !== "up"
        : rumour(t) === "down" && r.chance(profile.sellOnBadRumour))
    ) {
      actions.push({ type: "sellStock", companyId, ticker: t, amount: "all" });
    }
  }

  const roundsLeft = state.roundTypes.length - state.round;
  const wanted = profile.office;
  if (
    wanted &&
    company.office === "garage" &&
    roundsLeft >= 4 &&
    cash - state.balance.moveFee > wanted[1]
  ) {
    actions.push({ type: "moveOffice", companyId, office: wanted[0] });
    cash -= state.balance.moveFee;
  }

  const buffer = rent * 4;
  const spare = Math.max(0, cash - buffer);
  const businessCost = businessPrice(state, profile.business);
  if (
    company.businesses.length < 3 &&
    spare > businessCost * 2 &&
    r.chance(profile.businessChance)
  ) {
    actions.push({ type: "buyBusiness", companyId, business: profile.business });
    cash -= businessCost;
  }

  // A smart company backs a tip with real money; the others invest their usual share.
  const invest = play === "smart" ? Math.max(profile.invest, SMART_INVEST) : profile.invest;
  const budget = Math.floor(Math.max(0, cash - buffer) * invest);
  if (budget >= 1_000) {
    const tipped = TICKERS.filter((t) => rumour(t) === "up");
    const ticker =
      play === "smart"
        ? tipped.length > 0
          ? r.pick(tipped)
          : null
        : play !== "blind" && tipped.length > 0 && r.chance(0.6)
          ? r.pick(tipped)
          : r.pick(profile.stocks);
    if (ticker) actions.push({ type: "buyStock", companyId, ticker, amount: budget });
  }

  splitBonus();

  if (currentType(state) === "transferWindow" && r.chance(0.3)) {
    const target = r.shuffle(offerable(state, company))[0];
    const amount = Math.floor(cash * 0.1);
    if (target && amount > 0) {
      actions.push({
        type: "offer",
        companyId,
        playerId: target.id,
        amount,
        accepted: r.chance(0.5),
      });
    }
  }
  return actions;
}

/** A member of a company in last place may stage a coup. */
export function coupCall(state: State, companyId: string, r: Rng): Action | null {
  const company = state.companies[companyId];
  if (!company?.ceoId) return null;
  const board = leaderboard(state);
  const last = board[board.length - 1]?.companyId === companyId;
  if (!last || !r.chance(0.3)) return null;
  const challenger = r.shuffle(members(state, companyId).filter((p) => p.id !== company.ceoId))[0];
  return challenger ? { type: "stageCoup", challengerId: challenger.id } : null;
}

export function castVotes(state: State, r: Rng): Action[] {
  const coup = state.coup;
  if (!coup) return [];
  const company = state.companies[coup.companyId];
  return members(state, coup.companyId)
    .filter((p) => p.id !== coup.challengerId)
    .map((p) => ({
      type: "castVote" as const,
      voterId: p.id,
      inFavour: p.id !== company?.ceoId && r.chance(0.55),
    }));
}
