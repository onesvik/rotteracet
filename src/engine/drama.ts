import {
  addCash,
  allCompanies,
  companyOf,
  companyValue,
  currentRecord,
  currentType,
  getCompany,
  getPlayer,
  marketLevel,
  members,
  price,
  severance,
  sizesAfter,
  smallestCompany,
} from "./queries";
import { giveStatus } from "./wheel";
import type { CompanyState, State } from "./types";

/**
 * Takes a player out of their company. A CEO who leaves makes the company pick a new one.
 */
function leave(state: State, playerId: string): string | null {
  const p = getPlayer(state, playerId);
  const from = p.companyId;
  if (from === null) return null;
  const company = getCompany(state, from);
  p.companyId = null;
  if (company.ceoId === playerId) {
    company.ceoId = null;
    if (members(state, from).length > 0 && !state.pendingCeos.includes(from)) {
      state.pendingCeos.push(from);
    }
  }
  return from;
}

function join(
  state: State,
  playerId: string,
  companyId: string,
  reason: "fired" | "offer" | "gm",
  amount = 0,
): void {
  const from = leave(state, playerId);
  getPlayer(state, playerId).companyId = companyId;
  state.moments.push({
    kind: "joined",
    companyId,
    playerId,
    from,
    amount,
    reason,
    round: state.round,
    screen: state.screen,
  });
}

/**
 * The CEO fires a member. The company pays severance; the player spins and joins the
 * smallest other company. In a recession they wait until every firing is in.
 */
export function fire(state: State, companyId: string, playerId: string): void {
  const company = getCompany(state, companyId);
  const ceoId = company.ceoId ?? "";
  addCash(state, companyId, "severance", -severance(state, company), null, playerId);
  currentRecord(state).fired.push(companyId);
  state.moments.push({
    kind: "fired",
    companyId,
    playerId,
    by: ceoId,
    round: state.round,
    screen: state.screen,
  });
  state.pendingSpins.push({ playerId, trigger: { kind: "fired", by: ceoId } });
  if (currentType(state) === "recession") {
    leave(state, playerId);
    state.unplaced.push({ playerId, from: companyId });
    return;
  }
  const to = smallestCompany(state, companyId, sizesAfter(state, companyId, null));
  if (to) join(state, playerId, to.id, "fired");
}

/**
 * Recession: every fired player goes to a company other than their own, so that sizes end
 * up as even as possible. Ties go to the companies with the lowest value. There are few
 * companies and at most one firing each, so trying every placement is cheap.
 */
export function placeUnplaced(state: State): void {
  const fired = state.unplaced;
  state.unplaced = [];
  if (fired.length === 0) return;
  const companies = allCompanies(state)
    .map((c) => ({ id: c.id, value: companyValue(state, c) }))
    .sort((a, b) => a.value - b.value);
  const sizes = sizesAfter(state, null, null);
  let best: { spread: number; rank: number; to: string[] } | null = null;
  const tryFrom = (i: number, to: string[]): void => {
    if (i === fired.length) {
      const after = { ...sizes };
      for (const id of to) after[id] = (after[id] ?? 0) + 1;
      const values = Object.values(after);
      const spread = Math.max(...values) - Math.min(...values);
      const rank = to.reduce((sum, id) => sum + companies.findIndex((c) => c.id === id), 0);
      if (!best || spread < best.spread || (spread === best.spread && rank < best.rank)) {
        best = { spread, rank, to: [...to] };
      }
      return;
    }
    for (const c of companies) {
      if (c.id !== fired[i]?.from) tryFrom(i + 1, [...to, c.id]);
    }
  };
  tryFrom(0, []);
  const placement = (best as { to: string[] } | null)?.to ?? [];
  fired.forEach(({ playerId }, i) => {
    const to = placement[i];
    if (to) join(state, playerId, to, "fired");
  });
}

export function offer(
  state: State,
  companyId: string,
  playerId: string,
  amount: number,
  accepted: boolean,
): void {
  if (!accepted) {
    state.moments.push({
      kind: "offerDeclined",
      companyId,
      playerId,
      amount,
      round: state.round,
      screen: state.screen,
    });
    return;
  }
  const seller = companyOf(state, playerId);
  addCash(state, companyId, "transfer", -amount, null, playerId);
  if (seller) addCash(state, seller.id, "transfer", amount, null, playerId);
  join(state, playerId, companyId, "offer", amount);
}

/** GM power: moves a player as the table agreed. No money changes hands. */
export function movePlayer(state: State, playerId: string, companyId: string): void {
  join(state, playerId, companyId, "gm");
}

export function pickCeo(state: State, companyId: string, playerId: string): void {
  state.pendingCeos = state.pendingCeos.filter((id) => id !== companyId);
  seatCeo(state, getCompany(state, companyId), playerId, "pick");
}

/**
 * A new CEO takes the seat: the crisis yardstick restarts at today's price and a Forbes
 * cover's pay ends. The moment says whether the company was in crisis, for a fresh start.
 */
function seatCeo(state: State, company: CompanyState, playerId: string, by: "coup" | "pick") {
  const crisis = company.crisis;
  company.ceoId = playerId;
  company.ceoBase = price(state, company.id);
  company.ceoMarket = marketLevel(state);
  company.crisis = false;
  company.forbes = null;
  state.moments.push({
    kind: "newCeo",
    companyId: company.id,
    playerId,
    by,
    crisis,
    round: state.round,
    screen: state.screen,
  });
}

export function stageCoup(state: State, challengerId: string): void {
  const company = companyOf(state, challengerId);
  if (!company) return;
  currentRecord(state).coups.push(company.id);
  state.coup = { companyId: company.id, challengerId, votes: { [challengerId]: true } };
}

/**
 * A majority of all members (missing votes count as no) makes the challenger CEO. The
 * loser of a coup spins the failure wheel; a new CEO spins the success wheel.
 */
export function closeVote(state: State): void {
  const coup = state.coup;
  if (!coup) return;
  state.coup = null;
  const company = getCompany(state, coup.companyId);
  const ceoId = company.ceoId ?? "";
  const staff = members(state, company.id);
  const yes = staff.filter((p) => coup.votes[p.id] === true).length;
  const passed = yes > staff.length / 2;
  state.moments.push({
    kind: "coup",
    companyId: company.id,
    challengerId: coup.challengerId,
    ceoId,
    yes,
    no: staff.length - yes,
    passed,
    round: state.round,
    screen: state.screen,
  });
  if (!passed) {
    state.pendingSpins.push({
      playerId: coup.challengerId,
      trigger: { kind: "failedCoup", ceo: ceoId },
    });
    return;
  }
  seatCeo(state, company, coup.challengerId, "coup");
  if (ceoId) {
    state.pendingSpins.push({
      playerId: ceoId,
      trigger: { kind: "ousted", by: coup.challengerId },
    });
  }
  state.pendingSpins.push({
    playerId: coup.challengerId,
    trigger: { kind: "tookOver", companyId: company.id },
  });
}

/** The GM removes a player who leaves the party. Their company keeps everything. */
export function removePlayer(state: State, playerId: string): void {
  leave(state, playerId);
  getPlayer(state, playerId).removed = true;
  state.pendingSpins = state.pendingSpins.filter((s) => s.playerId !== playerId);
  state.pendingBabies = state.pendingBabies.filter((id) => id !== playerId);
  state.unplaced = state.unplaced.filter((u) => u.playerId !== playerId);
  if (state.coup) {
    if (state.coup.challengerId === playerId) state.coup = null;
    else delete state.coup.votes[playerId];
  }
}

export function babyChoice(state: State, playerId: string, choice: "hush" | "raise"): void {
  state.pendingBabies = state.pendingBabies.filter((id) => id !== playerId);
  const p = getPlayer(state, playerId);
  if (choice === "hush") {
    const company = companyOf(state, playerId);
    if (company) {
      const hush = state.balance.baby.hushRevenue * state.balance.company.baseRevenue[company.tier];
      addCash(state, company.id, "hush", -hush, null, playerId);
    }
    p.hushRound = state.round;
    return;
  }
  giveStatus(state, playerId, "parent", null);
  state.moments.push({
    kind: "parent",
    playerId,
    round: state.round,
    screen: state.screen,
  });
}
