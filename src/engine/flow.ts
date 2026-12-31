import type { Balance } from "./balance";
import { resolveRecap } from "./economy";
import {
  activePlayers,
  allCompanies,
  currentRecord,
  currentType,
  hasOldStatus,
  members,
  plannedActivity,
  RuleError,
} from "./queries";
import type { GameConfig, PlayerState, RoundRecord, State, StatusId } from "./types";
import { ROUND_TYPES, SCREENS, STATUSES } from "./types";

export function createState(config: GameConfig, balance: Balance, seed: string): State {
  validateConfig(config);
  const state: State = {
    config,
    balance,
    seed,
    round: 0,
    screen: "decisions",
    roundTypes: config.rounds.length
      ? config.rounds.map((r) => (ROUND_TYPES.includes(r.type) ? r.type : "standard"))
      : ["standard"],
    activityNames: {},
    playerOrder: config.players.map((p) => p.id),
    companyOrder: config.companies.map((c) => c.id),
    players: {},
    companies: {},
    forcedSlots: {},
    rounds: [],
    ledger: [],
    moments: [],
    pendingSpins: [],
  };
  for (const p of config.players) {
    state.players[p.id] = {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      companyId: config.companies.find((c) => c.members.includes(p.id))?.id ?? null,
      statuses: startingStatuses(p.statuses ?? []),
      immune: false,
      removed: false,
    };
  }
  const tickers = new Set<string>();
  for (const c of config.companies) {
    state.companies[c.id] = {
      id: c.id,
      name: c.name,
      ticker: uniqueTicker(c.ticker?.trim().toUpperCase() || tickerFrom(c.name), tickers),
      cash: config.startingCash,
    };
  }
  enterRound(state);
  return state;
}

/** A ticker from a team's name: "Rat Capital" → "RATC". */
function tickerFrom(name: string): string {
  const letters = name.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return letters.slice(0, 4) || "CO";
}

function uniqueTicker(ticker: string, taken: Set<string>): string {
  let unique = ticker;
  for (let i = 2; taken.has(unique); i++) unique = `${ticker}${i}`;
  taken.add(unique);
  return unique;
}

/** Statuses a player starts with count as gained before round 1, so they work from round 1. */
function startingStatuses(ids: readonly StatusId[]): PlayerState["statuses"] {
  return Object.fromEntries([...new Set(ids)].map((id) => [id, { since: -1 }]));
}

function validateConfig(config: GameConfig): void {
  const ids = new Set(config.players.map((p) => p.id));
  if (ids.size !== config.players.length) throw new RuleError("Player ids must be unique");
  if (config.players.length < 2) throw new RuleError("A game needs at least 2 players");
  if (config.companies.length < 2) throw new RuleError("A game needs at least 2 teams");
  for (const p of config.players) {
    const unknown = p.statuses?.find((s) => !STATUSES.includes(s));
    if (unknown !== undefined) throw new RuleError(`${p.name} has an unknown status ${unknown}`);
  }
  const seen = new Set<string>();
  for (const c of config.companies) {
    if (c.members.length === 0) throw new RuleError(`Team ${c.name} has no players`);
    for (const id of c.members) {
      if (!ids.has(id)) throw new RuleError(`Team ${c.name} has an unknown member ${id}`);
      if (seen.has(id)) throw new RuleError(`Player ${id} is in more than one team`);
      seen.add(id);
    }
  }
  if (seen.size !== ids.size) throw new RuleError("Every player must be in a team");
}

function emptyRecord(state: State): RoundRecord {
  return {
    type: currentType(state),
    activityName: plannedActivity(state, state.round),
    activity: null,
    companyPlaces: {},
    doomPull: {},
    bets: {},
    fired: [],
    startCash: Object.fromEntries(allCompanies(state).map((c) => [c.id, c.cash])),
  };
}

/** A new round opens on the screen before the game, with the doomscroll break first. */
function enterRound(state: State): void {
  state.rounds[state.round] = emptyRecord(state);
  state.moments.push({
    kind: "roundStart",
    roundType: currentType(state),
    round: state.round,
    screen: state.screen,
  });
  const scrollers = activePlayers(state).filter((p) => hasOldStatus(state, p.id, "doomscroller"));
  if (scrollers.length > 0) {
    state.moments.push({
      kind: "doomscroll",
      playerIds: scrollers.map((p) => p.id),
      round: state.round,
      screen: state.screen,
    });
  }
}

/** Moves to the next screen and runs what that screen resolves. */
export function advance(state: State): void {
  if (state.screen === "end") throw new RuleError("The game is over");
  const next = SCREENS[SCREENS.indexOf(state.screen) + 1];
  if (next === undefined) {
    // The game goes on until a final round is played or the GM ends it.
    if (currentType(state) === "final") {
      settle(state);
      return;
    }
    state.round++;
    state.roundTypes[state.round] ??= "standard";
    state.screen = "decisions";
    enterRound(state);
    return;
  }
  state.screen = next;
  if (next === "recap") resolveRecap(state);
}

/** The end: the team with the most cash wins. */
export function settle(state: State): void {
  state.pendingSpins = [];
  state.screen = "end";
  state.moments.push({ kind: "gameOver", round: state.round, screen: "end" });
}

/** Places run from 1; ties share a place. Turns values into places, best (lowest) first. */
function placesBy(values: Map<string, number>): Map<string, number> {
  const sorted = [...values.values()].sort((a, b) => a - b);
  return new Map([...values].map(([id, v]) => [id, sorted.indexOf(v) + 1]));
}

/**
 * The GM places the teams. Each doomscroller pulls their team one place down; then the
 * teams are placed again. Every player of the first and the last team spins.
 */
export function recordActivity(
  state: State,
  placings: Record<string, number>,
  sittingOut: string[],
): void {
  const record = currentRecord(state);
  const n = Object.keys(placings).length;
  const pulled = new Map<string, number>();
  for (const [companyId, place] of Object.entries(placings)) {
    const pull = members(state, companyId).filter((p) =>
      hasOldStatus(state, p.id, "doomscroller"),
    ).length;
    if (pull > 0) record.doomPull[companyId] = pull;
    // A pulled team lands behind the team it moves down to, not level with it.
    pulled.set(companyId, place + pull + (pull > 0 ? 0.5 / (n + 1) : 0));
  }
  const places = placesBy(pulled);
  for (const [companyId, place] of places) record.companyPlaces[companyId] = place;
  record.activity = { name: record.activityName, placings, sittingOut };

  const used = [...places.values()];
  const first = Math.min(...used);
  const last = Math.max(...used);
  if (last <= first) return;
  for (const [companyId, place] of places) {
    if (place !== first && place !== last) continue;
    const trigger =
      place === first ? { kind: "firstPlace" as const } : { kind: "lastPlace" as const };
    for (const p of members(state, companyId)) state.pendingSpins.push({ playerId: p.id, trigger });
  }
}

export function ordinal(n: number): string {
  if (n % 100 >= 11 && n % 100 <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}
