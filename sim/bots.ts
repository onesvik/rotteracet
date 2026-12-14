import type { Action } from "../src/engine/actions";
import {
  businessPrice,
  ceoCrisis,
  currentType,
  leaderboard,
  members,
  price,
  treatmentCost,
} from "../src/engine/queries";
import type { Rng } from "../src/engine/rng";
import { offerable } from "../src/engine/rules";
import type { BusinessType, Office, Side, State } from "../src/engine/types";
import { CURABLE } from "../src/engine/wheel";

export const STYLES = ["careful", "balanced", "gambler"] as const;

/** Normal: coups for a crisis, a Forbes CEO or last place. Never: for measuring coups. */
export type CoupPolicy = "normal" | "never";
export type Style = (typeof STYLES)[number];

/**
 * How well a company plays the money game. Smart: bets on the announced activity, long the
 * companies the market underrates at it and short the overrated, and closes a bet once the
 * market agrees. Blind: buys and holds random positions. Passive: sits on its cash. Random
 * bots (no play) do a bit of each.
 */
export const PLAYS = ["smart", "blind", "passive"] as const;
export type Play = (typeof PLAYS)[number];

/** Share of spare cash a smart company puts on a bet. */
const SMART_INVEST = 0.6;
/** How far the strength rank must beat the price rank (share of the field) to bet. */
const EDGE = 0.3;

const PROFILE: Record<
  Style,
  {
    invest: number;
    business: BusinessType;
    businessChance: number;
    /** Office the company moves to once it has this much cash to spare. */
    office: [Office, number] | null;
  }
> = {
  careful: {
    invest: 0.15,
    business: "kebab",
    businessChance: 0.15,
    office: null,
  },
  balanced: {
    invest: 0.3,
    business: "airbnb",
    businessChance: 0.25,
    office: ["office", 150_000],
  },
  gambler: {
    invest: 0.5,
    business: "dropshipping",
    businessChance: 0.4,
    office: ["tower", 200_000],
  },
};

/**
 * Each other company's edge for this round's activity: how many places (as a share of the
 * field) its strength rank beats its price rank. Positive is underrated, so long; negative
 * is overrated, so short. Without known strengths a bot guesses.
 */
function edges(
  state: State,
  companyId: string,
  r: Rng,
  strengths: Record<string, number> | undefined,
): Map<string, number> {
  const ids = Object.keys(state.companies);
  const strength = new Map(ids.map((id) => [id, strengths?.[id] ?? r.next()]));
  const rank = (value: (id: string) => number) => {
    const sorted = ids.map(value).sort((a, b) => b - a);
    return (id: string) => sorted.indexOf(value(id)) + 1;
  };
  const byStrength = rank((id) => strength.get(id) ?? 0.5);
  const byPrice = rank((id) => price(state, id));
  const n = Math.max(1, ids.length - 1);
  return new Map(
    ids.filter((id) => id !== companyId).map((id) => [id, (byPrice(id) - byStrength(id)) / n]),
  );
}

function closeAll(state: State, companyId: string): Extract<Action, { type: "sellStock" }>[] {
  const company = state.companies[companyId];
  if (!company) return [];
  return [
    ...Object.keys(company.holdings).map((stock) => ({
      type: "sellStock" as const,
      companyId,
      stock,
      side: "long" as const,
      amount: "all" as const,
    })),
    ...Object.keys(company.shorts).map((stock) => ({
      type: "sellStock" as const,
      companyId,
      stock,
      side: "short" as const,
      amount: "all" as const,
    })),
  ];
}

/**
 * What a company's CEO tells the GM on the decisions screen. `strengths` is what the table
 * knows about each company's strength in the activities (0 weak to 1 strong).
 */
export function companyDecisions(
  state: State,
  companyId: string,
  style: Style,
  r: Rng,
  play?: Play,
  strengths?: Record<string, number>,
): Action[] {
  const company = state.companies[companyId];
  if (!company) return [];
  const profile = PROFILE[style];
  const actions: Action[] = [];
  const rent = state.balance.offices[company.office].rent;

  // In debt: sell everything to cover it.
  if (company.cash < 0) return closeAll(state, companyId);

  let cash = company.cash;
  if (play === "passive") return actions;

  for (const p of members(state, companyId)) {
    const status = CURABLE.find((s) => p.statuses[s]);
    const cost = status ? treatmentCost(state, p.id, status) : null;
    if (status && cost !== null && cash > cost * (style === "careful" ? 2 : 4)) {
      actions.push({ type: "treat", playerId: p.id, status });
      cash -= cost;
    }
  }

  // Positions close after every market, so each round is a fresh bet.
  const edge = edges(state, companyId, r, play === "smart" ? strengths : undefined);
  const sideOf = (e: number): Side | null => (e >= EDGE ? "long" : e <= -EDGE ? "short" : null);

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

  // A smart company backs its best bet with real money; the others invest their usual share.
  const invest = play === "smart" ? Math.max(profile.invest, SMART_INVEST) : profile.invest;
  const budget = Math.floor(Math.max(0, cash - buffer) * invest);
  if (budget >= 1_000) {
    const [best, bestEdge] = [...edge].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0] ?? [];
    const others = [...edge.keys()];
    const bet: [string, Side] | null =
      play === "smart"
        ? best !== undefined && sideOf(bestEdge ?? 0)
          ? [best, sideOf(bestEdge ?? 0) as Side]
          : null
        : others.length > 0
          ? [r.pick(others), r.chance(0.7) ? "long" : "short"]
          : null;
    if (bet) {
      actions.push({ type: "buyStock", companyId, stock: bet[0], side: bet[1], amount: budget });
    }
  }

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
export function coupCall(
  state: State,
  companyId: string,
  r: Rng,
  coups: CoupPolicy = "normal",
): Action | null {
  const company = state.companies[companyId];
  if (!company?.ceoId || coups === "never") return null;
  const board = leaderboard(state);
  const last = board[board.length - 1]?.companyId === companyId;
  // A CEO in crisis is the best reason; a Forbes CEO's growing pay tempts even a leader.
  const chance = ceoCrisis(company)
    ? 0.6
    : company.forbes !== null
      ? Math.min(0.9, 0.3 * (company.forbes + 1))
      : last
        ? 0.15
        : 0;
  if (!r.chance(chance)) return null;
  const challenger = r.shuffle(members(state, companyId).filter((p) => p.id !== company.ceoId))[0];
  return challenger ? { type: "stageCoup", challengerId: challenger.id } : null;
}

export function castVotes(state: State, r: Rng): Action[] {
  const coup = state.coup;
  if (!coup) return [];
  const company = state.companies[coup.companyId];
  const grievance = company && (ceoCrisis(company) || company.forbes !== null);
  return members(state, coup.companyId)
    .filter((p) => p.id !== coup.challengerId)
    .map((p) => ({
      type: "castVote" as const,
      voterId: p.id,
      inFavour: p.id !== company?.ceoId && r.chance(grievance ? 0.8 : 0.55),
    }));
}
