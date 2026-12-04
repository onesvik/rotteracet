import type { Scaled } from "./balance";
import { baseSalary } from "./levels";
import type {
  Business,
  CompanyState,
  LedgerKind,
  Lifestyle,
  PlayerState,
  Role,
  RoundRecord,
  State,
  StatusId,
  Ticker,
  Tier,
} from "./types";
import { TICKERS, TIERS } from "./types";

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

export function members(state: State, companyId: string): PlayerState[] {
  return activePlayers(state).filter((p) => p.companyId === companyId);
}

export function companyOf(state: State, playerId: string): CompanyState | null {
  const id = getPlayer(state, playerId).companyId;
  return id === null ? null : getCompany(state, id);
}

/** null for a free agent. */
export function roleOf(state: State, playerId: string): Role | null {
  const company = companyOf(state, playerId);
  if (!company) return null;
  if (company.ceoId === playerId) return "ceo";
  if (company.cSuiteIds.includes(playerId)) return "cSuite";
  return "employee";
}

export function currentRecord(state: State): RoundRecord {
  const record = state.rounds[state.round];
  if (!record) throw new Error(`No record for round ${state.round}`);
  return record;
}

export function currentType(state: State) {
  return state.roundTypes[state.round] ?? "standard";
}

export function price(state: State, ticker: Ticker): number {
  const history = state.prices[ticker];
  return history[history.length - 1] ?? 0;
}

export function holdingsValue(state: State, holdings: Partial<Record<Ticker, number>>): number {
  return Math.round(TICKERS.reduce((sum, t) => sum + (holdings[t] ?? 0) * price(state, t), 0));
}

export function businessValue(state: State, business: Business): number {
  return Math.round(business.price * state.balance.businessResale);
}

export function companyValue(state: State, company: CompanyState): number {
  return (
    company.treasury +
    holdingsValue(state, company.holdings) +
    company.lastRevenue * state.balance.company.valueMultiple
  );
}

export function tierFor(state: State, value: number): Tier {
  let tier: Tier = "startup";
  for (const t of TIERS) if (value >= state.balance.company.tierValue[t]) tier = t;
  return tier;
}

/** Each member's fraction of the company value. */
export function equityShares(state: State, companyId: string): Record<string, number> {
  const { equityWeight, equityPool } = state.balance.company;
  const weights = members(state, companyId).map((p) => {
    const role = roleOf(state, p.id) ?? "employee";
    const weight =
      role === "employee" && p.trialRounds > 0 ? equityWeight.trial : equityWeight[role];
    return [p.id, weight] as const;
  });
  const total = weights.reduce((sum, [, w]) => sum + w, 0);
  return Object.fromEntries(
    weights.map(([id, w]) => [id, total > 0 ? (equityPool * w) / total : 0]),
  );
}

export function equityValue(state: State, playerId: string): number {
  const company = companyOf(state, playerId);
  if (!company) return 0;
  const share = equityShares(state, company.id)[playerId] ?? 0;
  return Math.round(share * companyValue(state, company));
}

/** Cash + stocks + side businesses at resale value + equity. Negative cash is debt. */
export function netWorth(state: State, playerId: string): number {
  const p = getPlayer(state, playerId);
  // After the settlement everything has been sold and paid out as cash.
  if (state.screen === "end") return p.cash;
  return (
    p.cash +
    holdingsValue(state, p.holdings) +
    p.businesses.reduce((sum, b) => sum + businessValue(state, b), 0) +
    equityValue(state, playerId)
  );
}

export interface Standing {
  playerId: string;
  netWorth: number;
  /** 1 = first. Equal net worth shares a rank. */
  rank: number;
}

export function leaderboard(state: State): Standing[] {
  const rows = activePlayers(state)
    .map((p) => ({ playerId: p.id, netWorth: netWorth(state, p.id) }))
    .sort((a, b) => b.netWorth - a.netWorth);
  return rows.map((row) => ({
    ...row,
    rank: rows.findIndex((r) => r.netWorth === row.netWorth) + 1,
  }));
}

/** Gross salary per round: level × company tier. Free agents earn nothing. */
export function salaryOf(state: State, playerId: string): number {
  const company = companyOf(state, playerId);
  if (!company) return 0;
  const p = getPlayer(state, playerId);
  return Math.round(
    baseSalary(state.balance, p.level) * state.balance.company.salaryMultiplier[company.tier],
  );
}

/**
 * Rent and food for one round, with lifestyle inflation on top of the tier's base. For the
 * player's current home, or what another one would cost them.
 */
export function livingCosts(
  state: State,
  playerId: string,
  lifestyle: Lifestyle = getPlayer(state, playerId).lifestyle,
): { rent: number; food: number } {
  const { living } = state.balance;
  return {
    rent: Math.round(
      living.rent[lifestyle] + living.salaryShare[lifestyle] * salaryOf(state, playerId),
    ),
    food: living.food[lifestyle],
  };
}

function scaled(state: State, playerId: string, amount: Scaled): number {
  return amount.base + amount.salaryShare * salaryOf(state, playerId);
}

/** What a status costs this round, or 0 for statuses without a running cost. */
export function statusCost(state: State, playerId: string, status: StatusId): number {
  const level = getPlayer(state, playerId).statuses[status]?.level ?? 0;
  const cost = state.balance.statuses.costs[status];
  return cost ? Math.round(scaled(state, playerId, cost) * level) : 0;
}

/** The price to cure a status from the options board, or null if it cannot be treated. */
export function treatmentCost(state: State, playerId: string, status: StatusId): number | null {
  if (status === "sugarBaby") {
    const { rent, food } = livingCosts(state, playerId);
    return (rent + food) * state.balance.statuses.breakUpRounds;
  }
  const price = state.balance.statuses.treatment[status];
  return price ? Math.round(scaled(state, playerId, price)) : null;
}

export function minimumOffer(state: State, playerId: string): number {
  const p = getPlayer(state, playerId);
  const { minOfferPerLevel, viralOfferMultiplier } = state.balance.drama;
  return Math.round(p.level * minOfferPerLevel * (p.viral ? viralOfferMultiplier : 1));
}

export function businessPrice(state: State, playerId: string, type: Business["type"]): number {
  const discount = roleOf(state, playerId) === "cSuite" ? state.balance.cSuiteBusinessDiscount : 0;
  return Math.round(state.balance.businesses[type].price * (1 - discount));
}

export function bonusPool(state: State, company: CompanyState): number {
  const { bonusPoolShare } = state.balance.drama;
  const factor = state.balance.roundTypes[currentType(state)].bonusPool;
  return Math.max(0, Math.round(company.treasury * bonusPoolShare * factor));
}

/** Players ranked in the bottom third get better wheel odds. */
export function isUnderdog(state: State, playerId: string): boolean {
  const board = leaderboard(state);
  const rank = board.find((s) => s.playerId === playerId)?.rank ?? 1;
  return board.length >= 3 && rank > Math.ceil((board.length * 2) / 3);
}

/** Adds a cash change to the player and the ledger. Zero amounts are skipped. */
export function addCash(
  state: State,
  playerId: string,
  kind: LedgerKind,
  amount: number,
  note: string | null = null,
): void {
  const rounded = Math.round(amount);
  if (rounded === 0) return;
  getPlayer(state, playerId).cash += rounded;
  state.ledger.push({ round: state.round, playerId, kind, amount: rounded, note });
}
