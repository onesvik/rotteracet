import type {
  Business,
  BusinessType,
  CompanyState,
  LedgerKind,
  PlayerState,
  PointsSource,
  RoundRecord,
  State,
  StatusId,
  Tier,
} from "./types";
import { TIERS } from "./types";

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
  if (!company) throw new RuleError(`Unknown company ${id}`);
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

export function isCeo(state: State, playerId: string): boolean {
  return companyOf(state, playerId)?.ceoId === playerId;
}

export function currentRecord(state: State): RoundRecord {
  const record = state.rounds[state.round];
  if (!record) throw new Error(`No record for round ${state.round}`);
  return record;
}

export function currentType(state: State) {
  return state.roundTypes[state.round] ?? "standard";
}

/** A company's stock price now. `stock` is the company's id. */
export function price(state: State, stock: string): number {
  const history = state.prices[stock] ?? [];
  return history[history.length - 1] ?? 0;
}

/** Every stock: one per company, in company order. */
export function stockIds(state: State): string[] {
  return state.companyOrder;
}

/** The value of a company's long position in one stock. */
export function longValue(state: State, company: CompanyState, stock: string): number {
  return Math.round((company.holdings[stock] ?? 0) * price(state, stock));
}

/** The value of a company's short position in one stock. */
export function shortValue(company: CompanyState, stock: string): number {
  return Math.round(company.shorts[stock] ?? 0);
}

/** Every long and short position a company holds in other companies, at today's prices. */
export function positionsValue(state: State, company: CompanyState): number {
  return stockIds(state).reduce(
    (sum, s) => sum + longValue(state, company, s) + shortValue(company, s),
    0,
  );
}

/** The company's locked stake in itself at its own price. It can never be sold. */
export function founderValue(state: State, company: CompanyState): number {
  return Math.round(state.balance.stocks.founderShares * price(state, company.id));
}

export function businessValue(state: State, business: Business): number {
  return Math.round(business.price * state.balance.businessResale);
}

/**
 * Cash + positions in other companies + the founder stake at the company's own price +
 * side businesses at resale value. Negative cash is debt.
 */
export function companyValue(state: State, company: CompanyState): number {
  return (
    company.cash +
    positionsValue(state, company) +
    founderValue(state, company) +
    company.businesses.reduce((sum, b) => sum + businessValue(state, b), 0)
  );
}

export function tierFor(state: State, value: number): Tier {
  let tier: Tier = "startup";
  for (const t of TIERS) if (value >= state.balance.company.tierValue[t]) tier = t;
  return tier;
}

export interface Standing {
  companyId: string;
  value: number;
  /** 1 = first. Equal value shares a rank. */
  rank: number;
}

/** Companies by value, highest first. */
export function leaderboard(state: State): Standing[] {
  const rows = allCompanies(state)
    .map((c) => ({ companyId: c.id, value: companyValue(state, c) }))
    .sort((a, b) => b.value - a.value);
  return rows.map((row) => ({
    ...row,
    rank: rows.findIndex((r) => r.value === row.value) + 1,
  }));
}

export function careerPoints(state: State, playerId: string): number {
  return state.points.reduce((sum, e) => (e.playerId === playerId ? sum + e.amount : sum), 0);
}

export interface PlayerStanding {
  playerId: string;
  points: number;
  /** 1 = first. Equal points share a rank. */
  rank: number;
}

/** The MVP race: players by career points, most first. */
export function mvpRace(state: State): PlayerStanding[] {
  const rows = activePlayers(state)
    .map((p) => ({ playerId: p.id, points: careerPoints(state, p.id) }))
    .sort((a, b) => b.points - a.points);
  return rows.map((row) => ({
    ...row,
    rank: rows.findIndex((r) => r.points === row.points) + 1,
  }));
}

/** Status costs, treatment and severance grow with the company's tier. */
export function tierScale(state: State, company: CompanyState | null): number {
  return state.balance.company.tierScale[company?.tier ?? "startup"];
}

/** What a status costs the player's company this round, or 0. */
export function statusCost(state: State, playerId: string, status: StatusId): number {
  const level = getPlayer(state, playerId).statuses[status]?.level ?? 0;
  const cost = state.balance.statuses.costs[status] ?? 0;
  return Math.round(cost * level * tierScale(state, companyOf(state, playerId)));
}

/** The price to cure a status from the options board, or null if it cannot be treated. */
export function treatmentCost(state: State, playerId: string, status: StatusId): number | null {
  const { statuses } = state.balance;
  if (status === "sugarBaby") {
    const cost = statuses.costs.sugarBaby ?? 0;
    return Math.round(cost * statuses.breakUpRounds * tierScale(state, companyOf(state, playerId)));
  }
  const price = statuses.treatment[status];
  return price ? Math.round(price * tierScale(state, companyOf(state, playerId))) : null;
}

export function businessPrice(state: State, type: BusinessType): number {
  return state.balance.businesses[type].price;
}

export function severance(state: State, company: CompanyState): number {
  return Math.round(state.balance.company.severance * tierScale(state, company));
}

export function bonusPool(state: State, company: CompanyState): number {
  const factor = state.balance.roundTypes[currentType(state)].bonusPool;
  return Math.round(
    members(state, company.id).length * state.balance.points.bonusPerMember * factor,
  );
}

/** Company sizes, with a player moved from one company to another. */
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

/** Whether a move keeps company sizes within the allowed gap and above the minimum. */
export function sizesOk(state: State, sizes: Record<string, number>): boolean {
  const values = Object.values(sizes);
  return (
    Math.max(...values) - Math.min(...values) <= state.balance.company.maxSizeGap &&
    values.every((n) => n >= state.balance.company.minSize)
  );
}

/**
 * Where a fired player goes: the company with the fewest players, then the lowest value,
 * never the one they left.
 */
export function smallestCompany(
  state: State,
  except: string,
  sizes: Record<string, number> = sizesAfter(state, null, null),
): CompanyState | null {
  return (
    allCompanies(state)
      .filter((c) => c.id !== except)
      .sort(
        (a, b) =>
          (sizes[a.id] ?? 0) - (sizes[b.id] ?? 0) ||
          companyValue(state, a) - companyValue(state, b),
      )[0] ?? null
  );
}

/** Companies in the bottom third by value get better wheel odds. */
export function isUnderdog(state: State, companyId: string | null): boolean {
  if (companyId === null) return false;
  const board = leaderboard(state);
  const rank = board.find((s) => s.companyId === companyId)?.rank ?? 1;
  return board.length >= 3 && rank > Math.ceil((board.length * 2) / 3);
}

/** Adds a cash change to the company and the ledger. Zero amounts are skipped. */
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

/**
 * Adds career points, × the round type's factor. A player with burnout earns none, except
 * GM corrections.
 */
export function addPoints(
  state: State,
  playerId: string,
  source: PointsSource,
  amount: number,
  note: string | null = null,
): void {
  const p = getPlayer(state, playerId);
  if (source !== "correction" && p.statuses.burnout) return;
  const factor = source === "correction" ? 1 : state.balance.roundTypes[currentType(state)].points;
  const rounded = Math.round(amount * factor);
  if (rounded === 0) return;
  state.points.push({ round: state.round, playerId, source, amount: rounded, note });
}
