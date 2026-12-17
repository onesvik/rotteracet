import type { Action } from "./actions";
import {
  activePlayers,
  allCompanies,
  businessPrice,
  companyOf,
  companyValue,
  currentRecord,
  currentType,
  getCompany,
  getPlayer,
  members,
  price,
  RuleError,
  sizesAfter,
  sizesOk,
  smallestCompany,
  treatmentCost,
} from "./queries";
import type { CompanyState, Coup, PendingSpin, PlayerState, State } from "./types";
import { BUSINESS_TYPES, OFFICES, SLOTS, STATUSES, WHEELS } from "./types";
import { CURABLE } from "./wheel";

/**
 * The rules, in one place. Each predicate answers "may this company (or player) do this
 * kind of thing now?". `availableActions` lists them for the TV board and GM buttons;
 * `check` uses the same predicates and then validates the action's details.
 */

export const COMPANY_ACTIONS = [
  "buyStock",
  "sellStock",
  "buyBusiness",
  "sellBusiness",
  "moveOffice",
  "treat",
  "fire",
] as const;
export type CompanyActionKind = (typeof COMPANY_ACTIONS)[number];

export const PLAYER_ACTIONS = ["stageCoup"] as const;
export type PlayerActionKind = (typeof PLAYER_ACTIONS)[number];

const deciding = (state: State) => state.screen === "decisions";

/** Members the company may fire now: never the CEO, and sizes must stay in range. */
export function firable(state: State, company: CompanyState): PlayerState[] {
  if (!deciding(state) || company.ceoId === null) return [];
  if (currentRecord(state).fired.includes(company.id)) return [];
  const staff = members(state, company.id).filter((p) => p.id !== company.ceoId);
  if (staff.length === 0) return [];
  if (currentType(state) === "recession") return staff;
  const to = smallestCompany(state, company.id, sizesAfter(state, company.id, null));
  return to && sizesOk(state, sizesAfter(state, company.id, to.id)) ? staff : [];
}

/** Recession: a company that still has to fire someone. */
function mustFire(state: State, c: CompanyState): boolean {
  return !currentRecord(state).fired.includes(c.id) && firable(state, c).length > 0;
}

/**
 * Recession draft: once every firing is in, the companies that fired take turns picking a
 * fired player, the lowest value first. Returns whose turn it is, or null.
 */
export function draftTurn(state: State): string | null {
  if (state.screen !== "decisions" || currentType(state) !== "recession") return null;
  if (state.unplaced.length === 0) return null;
  if (allCompanies(state).some((c) => mustFire(state, c))) return null;
  const record = currentRecord(state);
  const waiting = allCompanies(state).filter(
    (c) => record.fired.includes(c.id) && !record.drafted.includes(c.id),
  );
  waiting.sort((a, b) => companyValue(state, a) - companyValue(state, b));
  return waiting[0]?.id ?? null;
}

/**
 * The fired players a company may take in the draft: never its own, and never one that
 * would leave a later company with only its own fired player to take.
 */
export function draftable(state: State, companyId: string): string[] {
  const record = currentRecord(state);
  const later = allCompanies(state)
    .filter((c) => record.fired.includes(c.id) && !record.drafted.includes(c.id))
    .map((c) => c.id)
    .filter((id) => id !== companyId);
  return state.unplaced
    .filter((u) => u.from !== companyId)
    .filter((u) =>
      canPlace(
        state.unplaced.filter((x) => x.playerId !== u.playerId),
        later,
      ),
    )
    .map((u) => u.playerId);
}

/** Every fired player can still go to a different later picker than the one that fired them. */
function canPlace(players: { from: string }[], pickers: string[]): boolean {
  const [first, ...rest] = players;
  if (!first) return true;
  return pickers.some(
    (p, i) =>
      p !== first.from &&
      canPlace(
        rest,
        pickers.filter((_, j) => j !== i),
      ),
  );
}

const companyCan: Record<CompanyActionKind, (state: State, c: CompanyState) => boolean> = {
  buyStock: (state, c) => deciding(state) && c.cash > 0,
  sellStock: (state, c) =>
    deciding(state) &&
    (Object.values(c.holdings).some((n) => n > 0) || Object.values(c.shorts).some((n) => n > 0)),
  buyBusiness: (state, c) =>
    deciding(state) && BUSINESS_TYPES.some((b) => c.cash >= businessPrice(state, b)),
  sellBusiness: (state, c) => deciding(state) && c.businesses.length > 0,
  moveOffice: (state, c) => deciding(state) && c.cash >= state.balance.moveFee,
  treat: (state, c) =>
    deciding(state) &&
    members(state, c.id).some((p) =>
      CURABLE.some((s) => {
        const cost = treatmentCost(state, p.id, s);
        return p.statuses[s] && cost !== null && c.cash >= cost;
      }),
    ),
  fire: (state, c) => firable(state, c).length > 0,
};

const playerCan: Record<PlayerActionKind, (state: State, p: PlayerState) => boolean> = {
  stageCoup: (state, p) => {
    const company = companyOf(state, p.id);
    return (
      deciding(state) &&
      state.coup === null &&
      company !== null &&
      company.ceoId !== null &&
      company.ceoId !== p.id &&
      !currentRecord(state).coups.includes(company.id)
    );
  },
};

/** "A", "A and B", "A, B and C". */
function andList(names: string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** Why the GM cannot move to the next screen yet. Empty when they can. */
export function advanceBlockers(state: State): string[] {
  const blockers: string[] = [];
  if (state.screen === "end") return ["The game is over"];
  if (state.pendingSpins.length > 0) blockers.push("Spin the wheel first");
  if (state.pendingBabies.length > 0) blockers.push("A CEO has a secret to deal with");
  if (state.coup) blockers.push("Close the vote first");
  for (const id of state.pendingCeos) {
    blockers.push(`${state.companies[id]?.name ?? id} must pick a new CEO`);
  }
  const record = currentRecord(state);
  if (state.screen === "activity" && record.activity === null) {
    blockers.push("Enter the placings or skip the activity");
  }
  if (state.screen === "decisions" && currentType(state) === "recession") {
    const firing = allCompanies(state)
      .filter((c) => mustFire(state, c))
      .map((c) => c.name);
    if (firing.length > 0) blockers.push(`${andList(firing)} must fire someone (recession)`);
    const turn = draftTurn(state);
    if (turn) blockers.push(`${state.companies[turn]?.name ?? turn} picks in the draft`);
  }
  return blockers;
}

export interface Available {
  canAdvance: boolean;
  blockers: string[];
  /** Decisions board: what each company may order. */
  companies: Record<string, CompanyActionKind[]>;
  /** Decisions board: what each player may do on their own. */
  players: Record<string, PlayerActionKind[]>;
  /** Everyone waiting to spin; one spin action resolves them all. */
  spins: PendingSpin[];
  babies: string[];
  ceos: string[];
  coup: Coup | null;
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
    companies: Object.fromEntries(
      allCompanies(state).map((c) => [
        c.id,
        over ? [] : COMPANY_ACTIONS.filter((kind) => companyCan[kind](state, c)),
      ]),
    ),
    players: Object.fromEntries(
      activePlayers(state).map((p) => [
        p.id,
        over ? [] : PLAYER_ACTIONS.filter((kind) => playerCan[kind](state, p)),
      ]),
    ),
    spins: state.pendingSpins,
    babies: state.pendingBabies,
    ceos: state.pendingCeos,
    coup: state.coup,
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

function needCompany(state: State, companyId: string, kind: CompanyActionKind): CompanyState {
  const company = getCompany(state, companyId);
  if (!companyCan[kind](state, company)) throw new RuleError(`${company.name} cannot ${kind} now`);
  return company;
}

function checkOrThrow(state: State, action: Action): string | null {
  if (state.screen === "end") return "The game is over";
  switch (action.type) {
    case "advance":
      return advanceBlockers(state)[0] ?? null;
    case "endGame":
      return null;

    case "nudge":
      if (!state.companies[action.stock]) return "Unknown stock";
      return nudgeOpen(state) ? null : "Stocks can only be nudged before the market";
    case "babyChoice":
      return state.pendingBabies.includes(action.playerId) ? null : "No secret to deal with";

    case "setActivityName":
    case "setActivityMode":
      if (
        state.screen !== "roundStart" &&
        state.screen !== "decisions" &&
        state.screen !== "activity"
      ) {
        return "The activity can only change before it is played";
      }
      return currentRecord(state).activity === null ? null : "The activity is already recorded";
    case "recordActivity": {
      if (state.screen !== "activity") return "Not on the activity screen";
      if (currentRecord(state).activity !== null) return "The activity is already recorded";
      const entries = Object.entries(action.placings);
      if (entries.length < 2) return "Enter at least two placings";
      for (const [id, place] of entries) {
        if (action.mode === "individual") getPlayer(state, id);
        else if (members(state, getCompany(state, id).id).length === 0) {
          return "That company has no players";
        }
        if (!Number.isInteger(place) || place < 1 || place > entries.length) {
          return "Places run from 1 to the number of entrants";
        }
      }
      for (const id of action.sittingOut ?? []) getPlayer(state, id);
      if (action.mode === "individual" && (action.sittingOut ?? []).length > 0) {
        return "Only team activities have players sitting out";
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
      if (!Number.isInteger(action.cash)) return "Cash must be whole dollars";
      return action.cash < 0 ? "Trophies cannot take anything away" : null;

    case "spin":
      return state.pendingSpins.length > 0 ? null : "Nobody is waiting to spin";

    case "buyStock": {
      const c = needCompany(state, action.companyId, "buyStock");
      const target = state.companies[action.stock];
      if (!target) return "Unknown stock";
      if (target.id === c.id) return `${c.name} cannot trade its own stock`;
      return (
        wholeDollars(action.amount, "The amount") ??
        (action.amount > c.cash ? `${c.name} does not have that much cash` : null)
      );
    }
    case "sellStock": {
      const c = needCompany(state, action.companyId, "sellStock");
      const ticker = state.companies[action.stock]?.ticker ?? action.stock;
      const held =
        action.side === "long"
          ? (c.holdings[action.stock] ?? 0) * price(state, action.stock)
          : (c.shorts[action.stock] ?? 0);
      if (held <= 0) return `${c.name} has no ${action.side} position in ${ticker}`;
      if (action.amount === "all") return null;
      return (
        wholeDollars(action.amount, "The amount") ??
        (action.amount > Math.round(held) ? `${c.name} does not hold that much ${ticker}` : null)
      );
    }
    case "buyBusiness": {
      const c = needCompany(state, action.companyId, "buyBusiness");
      return c.cash >= businessPrice(state, action.business) ? null : `${c.name} cannot afford it`;
    }
    case "sellBusiness": {
      const c = needCompany(state, action.companyId, "sellBusiness");
      return c.businesses.some((b) => b.id === action.businessId)
        ? null
        : `${c.name} does not own that business`;
    }
    case "moveOffice": {
      const c = needCompany(state, action.companyId, "moveOffice");
      if (!OFFICES.includes(action.office)) return "Unknown office";
      return action.office === c.office ? `${c.name} is already there` : null;
    }
    case "treat": {
      const p = getPlayer(state, action.playerId);
      const c = companyOf(state, p.id);
      if (!c) return `${p.name} is not in a company`;
      needCompany(state, c.id, "treat");
      const cost = treatmentCost(state, p.id, action.status);
      if (!p.statuses[action.status] || cost === null) return "Nothing to treat";
      return c.cash >= cost ? null : `${c.name} cannot afford the treatment`;
    }
    case "fire": {
      const c = needCompany(state, action.companyId, "fire");
      const p = getPlayer(state, action.playerId);
      if (p.companyId !== c.id) return `${p.name} is not in ${c.name}`;
      if (c.ceoId === p.id) return "The CEO cannot fire themselves";
      return firable(state, c).some((x) => x.id === p.id) ? null : `${c.name} cannot fire now`;
    }
    case "draftPick": {
      const c = getCompany(state, action.companyId);
      const p = getPlayer(state, action.playerId);
      if (draftTurn(state) !== c.id) return `It is not ${c.name}'s turn in the draft`;
      return draftable(state, c.id).includes(p.id) ? null : `${c.name} cannot take ${p.name}`;
    }

    case "stageCoup": {
      const p = getPlayer(state, action.challengerId);
      return playerCan.stageCoup(state, p) ? null : `${p.name} cannot stage a coup now`;
    }
    case "castVote": {
      if (!state.coup) return "No vote is open";
      const voter = getPlayer(state, action.voterId);
      return voter.companyId === state.coup.companyId ? null : `${voter.name} cannot vote here`;
    }
    case "closeVote":
      return state.coup ? null : "No vote is open";
    case "pickCeo": {
      const c = getCompany(state, action.companyId);
      const p = getPlayer(state, action.playerId);
      if (p.companyId !== c.id) return `${p.name} is not in ${c.name}`;
      return c.ceoId === p.id ? `${p.name} is already CEO` : null;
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
      if (companyOf(state, p.id)?.ceoId !== p.id) return `${p.name} is not a CEO`;
      return state.pendingBabies.includes(p.id) ? "Already waiting for a choice" : null;
    }
    case "forceBankrupt":
      return allCompanies(state).some((c) => c.businesses.some((b) => b.id === action.businessId))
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
    case "adjustCash":
      if (action.companyIds.length === 0) return "Pick at least one company";
      action.companyIds.forEach((id) => getCompany(state, id));
      if (!Number.isInteger(action.amount)) return "The amount must be whole dollars";
      return action.amount === 0 ? "Nothing to adjust" : null;
    case "movePlayer": {
      const p = getPlayer(state, action.playerId);
      const c = getCompany(state, action.companyId);
      if (p.companyId === c.id) return `${p.name} is already in ${c.name}`;
      if (p.companyId !== null && members(state, p.companyId).length <= 1) {
        return "A company cannot be left empty";
      }
      return null;
    }
    case "editPlayer":
      getPlayer(state, action.playerId);
      return action.name !== undefined && !action.name.trim() ? "A name cannot be empty" : null;
    case "removePlayer": {
      const p = getPlayer(state, action.playerId);
      if (activePlayers(state).length <= 2) return "A game needs at least 2 players";
      return p.companyId !== null && members(state, p.companyId).length <= 1
        ? "A company cannot be left empty"
        : null;
    }
  }
}
