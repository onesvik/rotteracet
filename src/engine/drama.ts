import { addCash, currentRecord, getCompany, getPlayer } from "./queries";
import type { State } from "./types";

/**
 * A team fires a member to a team of its choice. Free. The player takes their statuses
 * along and spins the wheel at once, with odds pushed toward good.
 */
export function fire(state: State, companyId: string, playerId: string, to: string): void {
  getCompany(state, to);
  currentRecord(state).fired.push(companyId);
  getPlayer(state, playerId).companyId = to;
  state.moments.push({
    kind: "fired",
    companyId,
    playerId,
    to,
    round: state.round,
    screen: state.screen,
  });
  state.pendingSpins.push({ playerId, trigger: { kind: "fired", by: companyId } });
}

/** Bets on another team; the stake leaves the cash now. */
export function bet(state: State, companyId: string, on: string, amount: number): void {
  addCash(state, companyId, "bet", -amount, on);
  currentRecord(state).bets[companyId] = { on, stake: amount };
  state.moments.push({
    kind: "bet",
    companyId,
    on,
    stake: amount,
    round: state.round,
    screen: state.screen,
  });
}

/** GM power: moves a player as the table agreed. No money changes hands. */
export function movePlayer(state: State, playerId: string, companyId: string): void {
  const p = getPlayer(state, playerId);
  const from = p.companyId;
  p.companyId = companyId;
  state.moments.push({
    kind: "joined",
    companyId,
    playerId,
    from,
    reason: "gm",
    round: state.round,
    screen: state.screen,
  });
}

/** The GM removes a player who leaves the party. Their team keeps its cash. */
export function removePlayer(state: State, playerId: string): void {
  const p = getPlayer(state, playerId);
  p.companyId = null;
  p.removed = true;
  state.pendingSpins = state.pendingSpins.filter((s) => s.playerId !== playerId);
  delete state.forcedSlots[playerId];
}
