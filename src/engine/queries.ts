import type { CompanyState, LedgerKind, PlayerState, RoundRecord, State, StatusId } from "./types";

export class RuleError extends Error {
  override name = "RuleError";
}

export function getPlayer(state: State, id: string): PlayerState {
  const player = state.players[id];
  if (!player || player.removed) throw new RuleError(`Unknown player ${id}`);
  return player;
}

export function getCompany(state: State, id: string): CompanyState {
  const company = state.companies[id];
  if (!company) throw new RuleError(`Unknown team ${id}`);
  return company;
}

export function activePlayers(state: State): PlayerState[] {
  return state.playerOrder
    .map((id) => state.players[id])
    .filter((p): p is PlayerState => p !== undefined && !p.removed);
}

export function allCompanies(state: State): CompanyState[] {
  return state.companyOrder
    .map((id) => state.companies[id])
    .filter((c): c is CompanyState => c !== undefined);
}

export function members(state: State, companyId: string): PlayerState[] {
  return activePlayers(state).filter((p) => p.companyId === companyId);
}

export function companyOf(state: State, playerId: string): CompanyState | null {
  const id = getPlayer(state, playerId).companyId;
  return id === null ? null : getCompany(state, id);
}

export function currentRecord(state: State): RoundRecord {
  const record = state.rounds[state.round];
  if (!record) throw new Error(`No record for round ${state.round}`);
  return record;
}

/**
 * The team or teams in last place by the cash the round started with: they pick where a
 * fired player goes. Empty while every team is level, as in the first round.
 */
export function lastPlaced(state: State): string[] {
  const start = state.rounds[state.round]?.startCash ?? {};
  const cash = allCompanies(state).map((c) => ({ id: c.id, cash: start[c.id] ?? c.cash }));
  const worst = Math.min(...cash.map((c) => c.cash));
  const last = cash.filter((c) => c.cash === worst).map((c) => c.id);
  return last.length === cash.length ? [] : last;
}

/** Whether a player runs their team. */
export function isCeo(state: State, playerId: string): boolean {
  const id = state.players[playerId]?.companyId;
  return id != null && state.companies[id]?.ceoId === playerId;
}

export function currentType(state: State) {
  return state.roundTypes[state.round] ?? "standard";
}

/**
 * The activity a round gets when it starts: the one the GM named, the planned one, or the
 * first of the evening's activities not played yet.
 */
export function plannedActivity(state: State, round: number): string | null {
  const named = state.activityNames[round] ?? state.config.rounds[round]?.activity;
  if (named !== undefined) return named.trim() || null;
  const played = new Set(
    state.rounds.flatMap((r, i) =>
      i < round && r.activityName ? [r.activityName.trim().toLowerCase()] : [],
    ),
  );
  return (
    state.config.activities?.find((a) => a.trim() && !played.has(a.trim().toLowerCase())) ?? null
  );
}

/** A team's value is its cash. Kept as its own name so the screens read the same. */
export function companyValue(_state: State, company: CompanyState): number {
  return company.cash;
}

/**
 * Each team's cash over the game, for the chart: index 0 is the start, index r + 1 the
 * cash after round r (the current round so far).
 */
export function cashHistory(state: State, companyId: string): number[] {
  const history = [state.config.startingCash];
  for (let round = 0; round <= state.round && round < state.rounds.length; round++) {
    const change = state.ledger
      .filter((e) => e.round === round && e.companyId === companyId)
      .reduce((sum, e) => sum + e.amount, 0);
    history.push((history.at(-1) ?? 0) + change);
  }
  return history;
}

export interface Standing {
  companyId: string;
  value: number;
  /** 1 = first. Equal cash shares a rank. */
  rank: number;
}

/** Teams by cash, most first. */
export function leaderboard(state: State): Standing[] {
  const rows = allCompanies(state)
    .map((c) => ({ companyId: c.id, value: c.cash }))
    .sort((a, b) => b.value - a.value);
  return rows.map((row) => ({
    ...row,
    rank: rows.findIndex((r) => r.value === row.value) + 1,
  }));
}

/** A status gained before this round: it costs money and pulls places now. */
export function hasOldStatus(state: State, playerId: string, status: StatusId): boolean {
  const s = getPlayer(state, playerId).statuses[status];
  return s !== undefined && s.since < state.round;
}

/** A gym arc still paying: from the results after it was won, for `rounds` results. */
export function gymActive(state: State, playerId: string): boolean {
  const gym = getPlayer(state, playerId).gym;
  return gym !== undefined && state.round <= gym.since + state.balance.wheel.gym.rounds;
}

/** A gym arc pays in this round's results. */
export function gymPays(state: State, playerId: string): boolean {
  const gym = getPlayer(state, playerId).gym;
  return gym !== undefined && gym.since < state.round && gymActive(state, playerId);
}

/** What a status costs the player's team each round, or 0. */
export function statusCost(state: State, status: StatusId): number {
  return state.balance.statuses.costs[status] ?? 0;
}

/** What curing a status costs. */
export function cureCost(state: State, status: StatusId): number {
  return state.balance.statuses.cure[status];
}

/** A winning bet pays back this many times the stake. */
export function betPayout(state: State): number {
  return allCompanies(state).length <= 2 ? state.balance.bets.twoTeams : state.balance.bets.payout;
}

/** First place's prize down to last's, evenly spread, rounded to $10. Ties share. */
export function prizeFor(state: State, place: number, entrants: number): number {
  const first = state.balance.firstPrize * state.balance.roundTypes[currentType(state)].prize;
  if (entrants < 2) return first;
  const share = Math.max(0, (entrants - place) / (entrants - 1));
  return Math.round((first * share) / 10) * 10;
}

/** Team sizes, with a player moved from one team to another. */
export function sizesAfter(
  state: State,
  from: string | null,
  to: string | null,
): Record<string, number> {
  const sizes = Object.fromEntries(
    allCompanies(state).map((c) => [c.id, members(state, c.id).length]),
  );
  if (from !== null) sizes[from] = (sizes[from] ?? 0) - 1;
  if (to !== null) sizes[to] = (sizes[to] ?? 0) + 1;
  return sizes;
}

/** Whether a move keeps team sizes within the allowed gap and above the minimum. */
export function sizesOk(state: State, sizes: Record<string, number>): boolean {
  const values = Object.values(sizes);
  return (
    Math.max(...values) - Math.min(...values) <= state.balance.company.maxSizeGap &&
    values.every((n) => n >= state.balance.company.minSize)
  );
}

/** Adds a cash change to the team and the ledger. Zero amounts are skipped. */
export function addCash(
  state: State,
  companyId: string,
  kind: LedgerKind,
  amount: number,
  note: string | null = null,
  playerId: string | null = null,
): void {
  const rounded = Math.round(amount);
  if (rounded === 0) return;
  getCompany(state, companyId).cash += rounded;
  state.ledger.push({ round: state.round, companyId, playerId, kind, amount: rounded, note });
}
