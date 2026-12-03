import type { Action } from "./actions";
import {
  activePlayers,
  bonusPool,
  businessPrice,
  companyOf,
  currentRecord,
  currentType,
  getCompany,
  getPlayer,
  holdingsValue,
  members,
  minimumOffer,
  price,
  roleOf,
  RuleError,
  treatmentCost,
} from "./queries";
import type { CompanyState, PlayerState, PendingSpin, State, Vote } from "./types";
import { BUSINESS_TYPES, LIFESTYLES, SLOTS, STATUSES, TICKERS, WHEELS } from "./types";
import { CURABLE } from "./wheel";

/**
 * The rules, in one place. Each predicate answers "may this actor do this kind of thing
 * now?". `availableActions` lists them for the TV board and GM buttons; `check` uses the
 * same predicates and then validates the action's details.
 */

export const PLAYER_ACTIONS = [
  "buyStock",
  "sellStock",
  "buyBusiness",
  "sellBusiness",
  "setLifestyle",
  "treat",
  "callVote",
] as const;
export type PlayerActionKind = (typeof PLAYER_ACTIONS)[number];

export const COMPANY_ACTIONS = [
  "splitBonus",
  "investTreasury",
  "divestTreasury",
  "fire",
  "hire",
  "offer",
] as const;
export type CompanyActionKind = (typeof COMPANY_ACTIONS)[number];

const deciding = (state: State) => state.screen === "decisions";

const playerCan: Record<PlayerActionKind, (state: State, p: PlayerState) => boolean> = {
  buyStock: (state, p) => deciding(state) && p.cash > 0,
  sellStock: (state, p) => deciding(state) && TICKERS.some((t) => (p.holdings[t] ?? 0) > 0),
  buyBusiness: (state, p) =>
    deciding(state) && BUSINESS_TYPES.some((b) => p.cash >= businessPrice(state, p.id, b)),
  sellBusiness: (state, p) => deciding(state) && p.businesses.length > 0,
  setLifestyle: (state) => deciding(state),
  treat: (state, p) =>
    deciding(state) &&
    CURABLE.some((s) => {
      const cost = treatmentCost(state, p.id, s);
      return p.statuses[s] && cost !== null && p.cash >= cost;
    }),
  callVote: (state, p) => {
    const company = companyOf(state, p.id);
    return (
      deciding(state) &&
      currentType(state) === "boardMeeting" &&
      state.vote === null &&
      company !== null &&
      company.ceoId !== null &&
      company.ceoId !== p.id &&
      !company.voteUsed &&
      p.cash >= state.balance.drama.voteCost
    );
  },
};

const companyCan: Record<CompanyActionKind, (state: State, c: CompanyState) => boolean> = {
  splitBonus: (state, c) =>
    deciding(state) && c.ceoId !== null && c.bonusSplit === null && bonusPool(state, c) > 0,
  investTreasury: (state, c) => deciding(state) && c.ceoId !== null && c.treasury > 0,
  divestTreasury: (state, c) =>
    deciding(state) && c.ceoId !== null && TICKERS.some((t) => (c.holdings[t] ?? 0) > 0),
  fire: (state, c) => deciding(state) && c.ceoId !== null && members(state, c.id).length > 1,
  hire: (state, c) =>
    deciding(state) &&
    currentType(state) === "transferWindow" &&
    c.ceoId !== null &&
    activePlayers(state).some((p) => p.companyId === null),
  offer: (state, c) =>
    deciding(state) &&
    currentType(state) === "transferWindow" &&
    c.ceoId !== null &&
    activePlayers(state).some((p) => p.companyId !== null && p.companyId !== c.id),
};

/** Why the GM cannot move to the next screen yet. Empty when they can. */
export function advanceBlockers(state: State): string[] {
  const blockers: string[] = [];
  if (state.screen === "end") return ["The game is over"];
  if (state.pendingSpins.length > 0) blockers.push("Spin the wheel first");
  if (state.pendingBabies.length > 0) blockers.push("A CEO has a secret to deal with");
  if (state.vote) blockers.push("Close the vote first");
  const record = currentRecord(state);
  if (state.screen === "activity" && record.activity === null) {
    blockers.push("Enter the placings or skip the activity");
  }
  if (state.screen === "decisions" && currentType(state) === "recession") {
    for (const c of Object.values(state.companies)) {
      if (c.ceoId !== null && members(state, c.id).length > 1 && !record.fired.includes(c.id)) {
        blockers.push(`${c.name} must fire someone (recession)`);
      }
    }
  }
  return blockers;
}

export interface Available {
  canAdvance: boolean;
  blockers: string[];
  /** Decisions board: what each player may do. */
  players: Record<string, PlayerActionKind[]>;
  /** Decisions board: what each company's CEO may do. */
  companies: Record<string, CompanyActionKind[]>;
  /** Everyone waiting to spin; one spin action resolves them all. */
  spins: PendingSpin[];
  babies: string[];
  vote: Vote | null;
  /** Activity screen: placings can still be entered. */
  activityOpen: boolean;
  /** Round start screen: the round type can still change. */
  roundTypeOpen: boolean;
  /** Stocks can still be nudged before this round's market. */
  nudgeOpen: boolean;
}

export function availableActions(state: State): Available {
  const blockers = advanceBlockers(state);
  const over = state.screen === "end";
  return {
    canAdvance: blockers.length === 0,
    blockers,
    players: Object.fromEntries(
      activePlayers(state).map((p) => [
        p.id,
        over ? [] : PLAYER_ACTIONS.filter((kind) => playerCan[kind](state, p)),
      ]),
    ),
    companies: Object.fromEntries(
      Object.values(state.companies).map((c) => [
        c.id,
        over ? [] : COMPANY_ACTIONS.filter((kind) => companyCan[kind](state, c)),
      ]),
    ),
    spins: state.pendingSpins,
    babies: state.pendingBabies,
    vote: state.vote,
    activityOpen: state.screen === "activity" && currentRecord(state).activity === null,
    roundTypeOpen: state.screen === "roundStart",
    nudgeOpen: nudgeOpen(state),
  };
}

function nudgeOpen(state: State): boolean {
  return state.screen === "roundStart" || state.screen === "activity" || deciding(state);
}

function wholeDollars(amount: number, what: string): string | null {
  return Number.isInteger(amount) && amount > 0 ? null : `${what} must be a whole number above 0`;
}

/** Returns why the action is not allowed now, or null when it is. */
export function check(state: State, action: Action): string | null {
  try {
    return checkOrThrow(state, action);
  } catch (error) {
    if (error instanceof RuleError) return error.message;
    throw error;
  }
}

function needCeo(state: State, companyId: string, kind: CompanyActionKind): CompanyState {
  const company = getCompany(state, companyId);
  if (!companyCan[kind](state, company)) throw new RuleError(`${company.name} cannot ${kind} now`);
  return company;
}

function needPlayer(state: State, playerId: string, kind: PlayerActionKind): PlayerState {
  const p = getPlayer(state, playerId);
  if (!playerCan[kind](state, p)) throw new RuleError(`${p.name} cannot ${kind} now`);
  return p;
}

function checkOrThrow(state: State, action: Action): string | null {
  if (state.screen === "end") return "The game is over";
  switch (action.type) {
    case "advance":
      return advanceBlockers(state)[0] ?? null;
    case "endGame":
      return null;

    case "nudge":
      return nudgeOpen(state) ? null : "Stocks can only be nudged before the market";
    case "babyChoice":
      return state.pendingBabies.includes(action.playerId) ? null : "No secret to deal with";

    case "setActivityName":
      return state.screen === "activity" ? null : "Not on the activity screen";
    case "recordActivity": {
      if (state.screen !== "activity") return "Not on the activity screen";
      if (currentRecord(state).activity !== null) return "The activity is already recorded";
      const entries = Object.entries(action.placings);
      if (entries.length < 2) return "Enter at least two placings";
      for (const [id, place] of entries) {
        if (action.mode === "player") getPlayer(state, id);
        else if (members(state, getCompany(state, id).id).length === 0) {
          return "That company has no players";
        }
        if (!Number.isInteger(place) || place < 1 || place > entries.length) {
          return "Places run from 1 to the number of entrants";
        }
      }
      return null;
    }
    case "skipActivity":
      if (state.screen !== "activity") return "Not on the activity screen";
      return currentRecord(state).activity === null ? null : "The activity is already recorded";
    case "awardTrophy":
      if (state.screen !== "activity") return "Trophies are awarded on the activity screen";
      if (!action.name.trim()) return "Give the trophy a name";
      if (action.winners.length === 0) return "Pick at least one winner";
      action.winners.forEach((id) => getPlayer(state, id));
      if (!Number.isInteger(action.cash) || !Number.isInteger(action.xp)) {
        return "Cash and XP must be whole numbers";
      }
      return action.cash < 0 || action.xp < 0 ? "Trophies cannot take anything away" : null;

    case "spin":
      return state.pendingSpins.length > 0 ? null : "Nobody is waiting to spin";

    case "markDone":
      getPlayer(state, action.playerId);
      return deciding(state) ? null : "Not on the decisions screen";
    case "buyStock": {
      const p = needPlayer(state, action.playerId, "buyStock");
      return (
        wholeDollars(action.amount, "The amount") ??
        (action.amount > p.cash ? `${p.name} does not have that much cash` : null)
      );
    }
    case "sellStock": {
      const p = needPlayer(state, action.playerId, "sellStock");
      const shares = p.holdings[action.ticker] ?? 0;
      if (shares <= 0) return `${p.name} owns no ${action.ticker}`;
      if (action.amount === "all") return null;
      return (
        wholeDollars(action.amount, "The amount") ??
        (action.amount > Math.round(shares * price(state, action.ticker))
          ? `${p.name} does not own that much ${action.ticker}`
          : null)
      );
    }
    case "buyBusiness": {
      const p = needPlayer(state, action.playerId, "buyBusiness");
      return p.cash >= businessPrice(state, p.id, action.business)
        ? null
        : `${p.name} cannot afford it`;
    }
    case "sellBusiness": {
      const p = needPlayer(state, action.playerId, "sellBusiness");
      return p.businesses.some((b) => b.id === action.businessId)
        ? null
        : `${p.name} does not own that business`;
    }
    case "setLifestyle": {
      const p = needPlayer(state, action.playerId, "setLifestyle");
      if (!LIFESTYLES.includes(action.lifestyle)) return "Unknown lifestyle";
      return action.lifestyle === p.lifestyle ? `${p.name} already lives there` : null;
    }
    case "treat": {
      const p = needPlayer(state, action.playerId, "treat");
      const cost = treatmentCost(state, p.id, action.status);
      if (!p.statuses[action.status] || cost === null) return "Nothing to treat";
      return p.cash >= cost ? null : `${p.name} cannot afford treatment`;
    }
    case "callVote": {
      const challenger = getPlayer(state, action.challengerId);
      if (challenger.companyId !== action.companyId) return "The challenger is not in that company";
      needPlayer(state, action.challengerId, "callVote");
      return null;
    }
    case "castVote": {
      if (!state.vote) return "No vote is open";
      const voter = getPlayer(state, action.voterId);
      return voter.companyId === state.vote.companyId ? null : `${voter.name} cannot vote here`;
    }
    case "closeVote":
      return state.vote ? null : "No vote is open";

    case "splitBonus": {
      const company = needCeo(state, action.companyId, "splitBonus");
      let total = 0;
      for (const [id, amount] of Object.entries(action.split)) {
        if (getPlayer(state, id).companyId !== company.id) return "Bonuses go to members only";
        if (!Number.isInteger(amount) || amount < 0) return "Bonuses must be whole dollars";
        total += amount;
      }
      return total <= bonusPool(state, company) ? null : "That is more than the bonus pool";
    }
    case "investTreasury": {
      const company = needCeo(state, action.companyId, "investTreasury");
      return (
        wholeDollars(action.amount, "The amount") ??
        (action.amount > company.treasury ? "Not enough in the treasury" : null)
      );
    }
    case "divestTreasury": {
      const company = needCeo(state, action.companyId, "divestTreasury");
      if ((company.holdings[action.ticker] ?? 0) <= 0) return `No ${action.ticker} in the treasury`;
      if (action.amount === "all") return null;
      return (
        wholeDollars(action.amount, "The amount") ??
        (action.amount > holdingsValue(state, { [action.ticker]: company.holdings[action.ticker] })
          ? "The treasury does not own that much"
          : null)
      );
    }
    case "fire": {
      const company = needCeo(state, action.companyId, "fire");
      const p = getPlayer(state, action.playerId);
      if (p.companyId !== company.id) return `${p.name} is not in ${company.name}`;
      return company.ceoId === p.id ? "The CEO cannot fire themselves" : null;
    }
    case "hire": {
      const company = needCeo(state, action.companyId, "hire");
      const p = getPlayer(state, action.playerId);
      if (p.companyId !== null) return `${p.name} is not a free agent`;
      return checkSignOn(company, action.signOn, 0);
    }
    case "offer": {
      const company = needCeo(state, action.companyId, "offer");
      const p = getPlayer(state, action.playerId);
      if (p.companyId === null || p.companyId === company.id) {
        return `${p.name} is not in another company`;
      }
      return checkSignOn(company, action.signOn, minimumOffer(state, p.id));
    }

    case "forceStatus":
      if (!STATUSES.includes(action.status)) return "Unknown status";
      if (action.playerIds.length === 0) return "Pick at least one player";
      action.playerIds.forEach((id) => getPlayer(state, id));
      return null;
    case "forceSpin":
      if (!WHEELS.includes(action.wheel)) return "Unknown wheel";
      if (action.playerIds.length === 0) return "Pick at least one player";
      action.playerIds.forEach((id) => getPlayer(state, id));
      return null;
    case "forceSlot":
      getPlayer(state, action.playerId);
      return SLOTS.includes(action.slot) ? null : "Unknown wheel slot";
    case "forceBaby": {
      const p = getPlayer(state, action.playerId);
      if (roleOf(state, p.id) !== "ceo") return `${p.name} is not a CEO`;
      return state.pendingBabies.includes(p.id) ? "Already waiting for a choice" : null;
    }
    case "forceBankrupt":
      return activePlayers(state).some((p) => p.businesses.some((b) => b.id === action.businessId))
        ? null
        : "Unknown business";
    case "setRoundType":
      if (action.round < state.round || action.round >= state.roundTypes.length) {
        return "Pick this round or a later one";
      }
      return action.round === state.round && state.screen !== "roundStart"
        ? "This round's type can only change on the round start screen"
        : null;
    case "cure":
      return getPlayer(state, action.playerId).statuses[action.status] ? null : "Nothing to cure";
    case "adjust":
      if (action.playerIds.length === 0) return "Pick at least one player";
      action.playerIds.forEach((id) => getPlayer(state, id));
      if (!Number.isInteger(action.cash) || !Number.isInteger(action.xp)) {
        return "Cash and XP must be whole numbers";
      }
      return action.cash === 0 && action.xp === 0 ? "Nothing to adjust" : null;
    case "editPlayer":
      getPlayer(state, action.playerId);
      return action.name !== undefined && !action.name.trim() ? "A name cannot be empty" : null;
    case "removePlayer":
      getPlayer(state, action.playerId);
      return activePlayers(state).length > 2 ? null : "A game needs at least 2 players";
  }
}

function checkSignOn(company: CompanyState, signOn: number, minimum: number): string | null {
  if (!Number.isInteger(signOn) || signOn < 0) return "The sign-on bonus must be whole dollars";
  if (signOn < minimum) return `The offer must be at least $${minimum}`;
  return signOn > company.treasury ? "Not enough in the treasury" : null;
}
