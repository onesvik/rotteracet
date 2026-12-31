import type { Action } from "./actions";
import {
  activePlayers,
  allCompanies,
  cureCost,
  currentRecord,
  currentType,
  getCompany,
  getPlayer,
  members,
  RuleError,
  sizesAfter,
  sizesOk,
} from "./queries";
import type { CompanyState, PendingSpin, PlayerState, State } from "./types";
import { ROUND_TYPES, SLOTS, STATUSES } from "./types";

/**
 * The rules, in one place. Each predicate answers "may this team do this kind of thing
 * now?". `availableActions` lists them for the GM buttons; `check` uses the same predicates
 * and then validates the action's details.
 */

export const COMPANY_ACTIONS = ["bet", "fire", "treat"] as const;
export type CompanyActionKind = (typeof COMPANY_ACTIONS)[number];

const deciding = (state: State) => state.screen === "decisions";

/** Teams a member of `company` may be fired to now: sizes must stay in range. */
export function fireDestinations(state: State, company: CompanyState): CompanyState[] {
  if (!deciding(state) || currentRecord(state).fired.includes(company.id)) return [];
  return allCompanies(state).filter(
    (to) => to.id !== company.id && sizesOk(state, sizesAfter(state, company.id, to.id)),
  );
}

/** Members the team may fire now: anyone, as long as there is somewhere to send them. */
export function firable(state: State, company: CompanyState): PlayerState[] {
  return fireDestinations(state, company).length > 0 ? members(state, company.id) : [];
}

/** Layoff round: a team that still has to fire someone (and can). */
function mustFire(state: State, c: CompanyState): boolean {
  return currentType(state) === "layoffs" && firable(state, c).length > 0;
}

const companyCan: Record<CompanyActionKind, (state: State, c: CompanyState) => boolean> = {
  bet: (state, c) => deciding(state) && c.cash > 0 && !(c.id in currentRecord(state).bets),
  fire: (state, c) => firable(state, c).length > 0,
  treat: (state, c) =>
    deciding(state) &&
    members(state, c.id).some((p) =>
      STATUSES.some((s) => p.statuses[s] && c.cash >= cureCost(state, s)),
    ),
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
  const record = currentRecord(state);
  if (state.screen === "activity" && record.activity === null) {
    blockers.push("Enter the placings or skip the activity");
  }
  if (deciding(state)) {
    const firing = allCompanies(state)
      .filter((c) => mustFire(state, c))
      .map((c) => c.name);
    if (firing.length > 0) blockers.push(`${andList(firing)} must fire someone (layoffs)`);
  }
  const headless = allCompanies(state)
    .filter((c) => c.ceoId === null && members(state, c.id).length > 0)
    .map((c) => c.name);
  if (headless.length > 0) blockers.push(`${andList(headless)} must pick a CEO`);
  return blockers;
}

export interface Available {
  canAdvance: boolean;
  blockers: string[];
  /** What each team may order now. */
  companies: Record<string, CompanyActionKind[]>;
  /** Everyone waiting to spin; one spin action resolves them all. */
  spins: PendingSpin[];
  /** Activity screen: placings can still be entered. */
  activityOpen: boolean;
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
    spins: state.pendingSpins,
    activityOpen: state.screen === "activity" && currentRecord(state).activity === null,
  };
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

    case "bet": {
      const c = needCompany(state, action.companyId, "bet");
      const on = getCompany(state, action.on);
      if (on.id === c.id) return `${c.name} cannot bet on itself`;
      if (!Number.isInteger(action.amount) || action.amount <= 0) {
        return "The stake must be a whole number above 0";
      }
      const max = state.balance.bets.maxStake;
      if (max !== null && action.amount > max) return `The most a team can bet is $${max}`;
      return action.amount > c.cash ? `${c.name} does not have that much cash` : null;
    }
    case "fire": {
      const c = needCompany(state, action.companyId, "fire");
      const p = getPlayer(state, action.playerId);
      if (p.companyId !== c.id) return `${p.name} is not in ${c.name}`;
      const to = getCompany(state, action.to);
      return fireDestinations(state, c).some((d) => d.id === to.id)
        ? null
        : `${p.name} cannot go to ${to.name}: the teams would get too uneven`;
    }
    case "treat": {
      const p = getPlayer(state, action.playerId);
      if (p.companyId === null) return `${p.name} is not in a team`;
      const c = needCompany(state, p.companyId, "treat");
      if (!p.statuses[action.status]) return "Nothing to cure";
      return c.cash >= cureCost(state, action.status) ? null : `${c.name} cannot afford the cure`;
    }

    case "setActivityName":
      if (action.round !== undefined && action.round !== state.round) {
        if (action.round !== state.round + 1) {
          return "Name this round's activity or the next one's";
        }
        return currentType(state) === "final" ? "The game ends after this round" : null;
      }
      if (state.screen !== "decisions" && state.screen !== "activity") {
        return "The activity can only change before it is played";
      }
      return currentRecord(state).activity === null ? null : "The activity is already recorded";
    case "recordActivity": {
      if (state.screen !== "activity") return "Not on the activity screen";
      if (currentRecord(state).activity !== null) return "The activity is already recorded";
      const entries = Object.entries(action.placings);
      if (entries.length < 2) return "Enter at least two placings";
      for (const [id, place] of entries) {
        if (members(state, getCompany(state, id).id).length === 0)
          return "That team has no players";
        if (!Number.isInteger(place) || place < 1 || place > entries.length) {
          return "Places run from 1 to the number of teams";
        }
      }
      for (const id of action.sittingOut ?? []) getPlayer(state, id);
      return null;
    }
    case "skipActivity":
      if (state.screen !== "activity") return "Not on the activity screen";
      return currentRecord(state).activity === null ? null : "The activity is already recorded";

    case "spin":
      return state.pendingSpins.length > 0 ? null : "Nobody is waiting to spin";

    case "forceStatus":
      if (!STATUSES.includes(action.status)) return "Unknown status";
      if (action.playerIds.length === 0) return "Pick at least one player";
      action.playerIds.forEach((id) => getPlayer(state, id));
      return null;
    case "forceSpin":
      if (action.playerIds.length === 0) return "Pick at least one player";
      action.playerIds.forEach((id) => getPlayer(state, id));
      return null;
    case "forceSlot":
      getPlayer(state, action.playerId);
      return SLOTS.includes(action.slot) ? null : "Unknown wheel slot";
    case "setRoundType":
      if (!ROUND_TYPES.includes(action.roundType)) return "Unknown round type";
      // Any planned round, or the next one: the GM picks it on the results screen.
      if (
        action.round < state.round ||
        action.round >= Math.max(state.roundTypes.length, state.round + 2)
      ) {
        return "Pick this round or the next one";
      }
      return action.round === state.round && !deciding(state)
        ? "This round's type can only change before the activity"
        : null;
    case "cure":
      return getPlayer(state, action.playerId).statuses[action.status] ? null : "Nothing to cure";
    case "adjustCash":
      if (action.companyIds.length === 0) return "Pick at least one team";
      action.companyIds.forEach((id) => getCompany(state, id));
      if (!Number.isInteger(action.amount)) return "The amount must be whole dollars";
      return action.amount === 0 ? "Nothing to adjust" : null;
    case "movePlayer": {
      const p = getPlayer(state, action.playerId);
      const c = getCompany(state, action.companyId);
      if (p.companyId === c.id) return `${p.name} is already in ${c.name}`;
      if (p.companyId !== null && members(state, p.companyId).length <= 1) {
        return "A team cannot be left empty";
      }
      return null;
    }
    case "editPlayer":
      getPlayer(state, action.playerId);
      return action.name !== undefined && !action.name.trim() ? "A name cannot be empty" : null;
    case "setCeo": {
      const c = getCompany(state, action.companyId);
      const p = getPlayer(state, action.playerId);
      if (p.companyId !== c.id) return `${p.name} is not in ${c.name}`;
      return c.ceoId === p.id ? `${p.name} is already the CEO` : null;
    }
    case "removePlayer": {
      const p = getPlayer(state, action.playerId);
      if (activePlayers(state).length <= 2) return "A game needs at least 2 players";
      return p.companyId !== null && members(state, p.companyId).length <= 1
        ? "A team cannot be left empty"
        : null;
    }
  }
}
