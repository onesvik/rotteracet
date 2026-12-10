import type { Action } from "./actions";
import * as drama from "./drama";
import { advance, recordActivity, settle, startBaby } from "./flow";
import {
  addCash,
  addPoints,
  businessPrice,
  companyOf,
  currentRecord,
  getCompany,
  getPlayer,
  price,
  treatmentCost,
} from "./queries";
import type { State } from "./types";
import { applySlot, cure, giveStatus, resolveSpin, wheelWithSlot } from "./wheel";
import { rng } from "./rng";
import { slots } from "../content/wheel";

/** Applies a checked action to a state, in place. */
export function reduce(state: State, action: Action): void {
  switch (action.type) {
    case "advance":
      advance(state);
      return;
    case "endGame":
      settle(state);
      return;

    case "nudge":
      if (action.nudge === null) delete state.nudges[action.stock];
      else state.nudges[action.stock] = action.nudge;
      return;
    case "babyChoice":
      drama.babyChoice(state, action.playerId, action.choice);
      return;

    case "setActivityName":
      currentRecord(state).activityName = action.name.trim() || null;
      return;
    case "setActivityMode":
      currentRecord(state).activityMode = action.mode;
      return;
    case "recordActivity":
      recordActivity(state, action.mode, action.placings, action.sittingOut ?? []);
      return;
    case "skipActivity":
      currentRecord(state).activity = "skipped";
      return;
    case "awardTrophy":
      for (const id of action.winners) {
        const p = getPlayer(state, id);
        if (p.companyId !== null) {
          addCash(state, p.companyId, "trophy", action.cash, action.name, id);
        }
        if (action.points > 0) addPoints(state, id, "trophy", action.points, action.name);
        p.trophies.push({ round: state.round, name: action.name });
      }
      state.moments.push({
        kind: "trophy",
        name: action.name,
        winners: action.winners,
        cash: action.cash,
        points: action.points,
        round: state.round,
        screen: state.screen,
      });
      return;

    case "spin": {
      // Every waiting spin at once, in order; the TV stacks them as rows.
      for (let spin = state.pendingSpins.shift(); spin; spin = state.pendingSpins.shift()) {
        resolveSpin(state, spin);
      }
      return;
    }

    case "buyStock": {
      const c = getCompany(state, action.companyId);
      const fee = Math.round(action.amount * state.balance.stocks.fee);
      const note = stockNote(state, action.stock, action.side);
      addCash(state, c.id, "stockTrade", fee - action.amount, note);
      addCash(state, c.id, "brokerage", -fee, note);
      if (action.side === "long") {
        c.holdings[action.stock] =
          (c.holdings[action.stock] ?? 0) + (action.amount - fee) / price(state, action.stock);
      } else {
        c.shorts[action.stock] = (c.shorts[action.stock] ?? 0) + action.amount - fee;
      }
      return;
    }
    case "sellStock": {
      const c = getCompany(state, action.companyId);
      const value =
        action.side === "long"
          ? sellShares(state, c.holdings, action.stock, action.amount)
          : coverShort(c.shorts, action.stock, action.amount);
      const fee = Math.round(value * state.balance.stocks.fee);
      const note = stockNote(state, action.stock, action.side);
      addCash(state, c.id, "stockTrade", value, note);
      addCash(state, c.id, "brokerage", -fee, note);
      return;
    }
    case "buyBusiness": {
      const c = getCompany(state, action.companyId);
      const cost = businessPrice(state, action.business);
      addCash(state, c.id, "businessTrade", -cost, action.business);
      c.businesses.push({
        id: `b${state.nextId++}`,
        type: action.business,
        price: cost,
        boughtRound: state.round,
      });
      return;
    }
    case "sellBusiness": {
      const c = getCompany(state, action.companyId);
      const business = c.businesses.find((b) => b.id === action.businessId);
      if (!business) return;
      c.businesses = c.businesses.filter((b) => b.id !== business.id);
      addCash(
        state,
        c.id,
        "businessTrade",
        business.price * state.balance.businessResale,
        business.type,
      );
      return;
    }
    case "moveOffice": {
      const c = getCompany(state, action.companyId);
      addCash(state, c.id, "move", -state.balance.moveFee, action.office);
      state.moments.push({
        kind: "officeMove",
        companyId: c.id,
        from: c.office,
        to: action.office,
        round: state.round,
        screen: state.screen,
      });
      c.office = action.office;
      return;
    }
    case "treat": {
      const c = companyOf(state, action.playerId);
      if (c) {
        addCash(
          state,
          c.id,
          "treatment",
          -(treatmentCost(state, action.playerId, action.status) ?? 0),
          action.status,
          action.playerId,
        );
      }
      cure(state, action.playerId, action.status);
      return;
    }
    case "fire":
      drama.fire(state, action.companyId, action.playerId);
      return;
    case "splitBonus":
      getCompany(state, action.companyId).bonusSplit = { ...action.split };
      return;
    case "offer":
      drama.offer(state, action.companyId, action.playerId, action.amount, action.accepted);
      return;

    case "stageCoup":
      drama.stageCoup(state, action.challengerId);
      return;
    case "castVote":
      if (state.coup) state.coup.votes[action.voterId] = action.inFavour;
      return;
    case "closeVote":
      drama.closeVote(state);
      return;
    case "pickCeo":
      drama.pickCeo(state, action.companyId, action.playerId);
      return;

    case "forceStatus":
      for (const id of action.playerIds) forceStatus(state, id, action.status, action.trigger);
      return;
    case "forceSpin":
      for (const id of action.playerIds) {
        state.pendingSpins.push({
          playerId: id,
          trigger: { kind: "gm", text: null, wheel: action.wheel },
        });
      }
      return;
    case "forceSlot":
      state.forcedSlots[action.playerId] = action.slot;
      return;
    case "forceBaby":
      startBaby(state, action.playerId);
      return;
    case "forceBankrupt":
      state.forcedBankruptcies[action.businessId] = action.reason?.trim() || null;
      return;
    case "setRoundType":
      state.roundTypes[action.round] = action.roundType;
      if (action.round === state.round) {
        const record = currentRecord(state);
        record.type = action.roundType;
      }
      return;
    case "cure":
      cure(state, action.playerId, action.status);
      return;
    case "adjustCash":
      for (const id of action.companyIds) {
        addCash(state, id, "correction", action.amount, action.reason);
      }
      return;
    case "adjustPoints":
      for (const id of action.playerIds) {
        addPoints(state, id, "correction", action.amount, action.reason);
      }
      return;
    case "movePlayer":
      drama.movePlayer(state, action.playerId, action.companyId);
      return;
    case "editPlayer": {
      const p = getPlayer(state, action.playerId);
      if (action.name !== undefined) p.name = action.name.trim();
      if (action.avatar !== undefined) p.avatar = action.avatar;
      return;
    }
    case "removePlayer":
      drama.removePlayer(state, action.playerId);
      return;
  }
}

/** The ledger note for a trade: the stock's ticker, with "short" for a short. */
function stockNote(state: State, stock: string, side: "long" | "short"): string {
  const ticker = state.companies[stock]?.ticker ?? stock;
  return side === "short" ? `${ticker} short` : ticker;
}

/** Sells shares worth `amount` (or all) at the current price. Returns the cash raised. */
function sellShares(
  state: State,
  holdings: Record<string, number>,
  stock: string,
  amount: number | "all",
): number {
  const owned = holdings[stock] ?? 0;
  const current = price(state, stock);
  const shares = amount === "all" ? owned : Math.min(owned, amount / current);
  const remaining = owned - shares;
  if (remaining * current < 0.5) delete holdings[stock];
  else holdings[stock] = remaining;
  return Math.round(shares * current);
}

/** Closes `amount` (or all) of a short at its current value. Returns the cash raised. */
function coverShort(shorts: Record<string, number>, stock: string, amount: number | "all"): number {
  const owned = shorts[stock] ?? 0;
  const value = amount === "all" ? owned : Math.min(owned, amount);
  const remaining = owned - value;
  if (remaining < 0.5) delete shorts[stock];
  else shorts[stock] = remaining;
  return Math.round(value);
}

/** A GM-forced status: shows the normal status story, with the GM's trigger text. */
function forceStatus(
  state: State,
  playerId: string,
  status: Parameters<typeof giveStatus>[2],
  trigger: string | null,
): void {
  if (status === "parent") {
    giveStatus(state, playerId, "parent", null);
    state.moments.push({ kind: "parent", playerId, round: state.round, screen: state.screen });
    return;
  }
  const n = state.moments.filter((m) => m.kind === "spin" && m.round === state.round).length;
  const r = rng(state.seed, "force", state.round, playerId, n);
  applySlot(state, playerId, status, r.next());
  const wheel = wheelWithSlot(state, status);
  state.moments.push({
    kind: "spin",
    playerId,
    trigger: { kind: "gm", text: trigger, wheel },
    wheel,
    slot: status,
    habit: r.pick(slots[status].habits),
    immune: false,
    amount: 0,
    round: state.round,
    screen: state.screen,
  });
}
