import type { Action } from "./actions";
import * as drama from "./drama";
import { advance, recordActivity, settle, startBaby } from "./flow";
import {
  addCash,
  businessPrice,
  currentRecord,
  getCompany,
  getPlayer,
  price,
  treatmentCost,
} from "./queries";
import { writeRumours } from "./market";
import type { State, Ticker } from "./types";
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
      if (action.nudge === null) delete state.nudges[action.ticker];
      else state.nudges[action.ticker] = action.nudge;
      return;
    case "babyChoice":
      drama.babyChoice(state, action.playerId, action.choice);
      return;

    case "setActivityName":
      currentRecord(state).activityName = action.name.trim() || null;
      return;
    case "recordActivity":
      recordActivity(state, action.mode, action.placings);
      return;
    case "skipActivity":
      currentRecord(state).activity = "skipped";
      return;
    case "awardTrophy":
      for (const id of action.winners) {
        addCash(state, id, "trophy", action.cash, action.name);
        const p = getPlayer(state, id);
        if (action.xp > 0)
          p.pendingXp.push({ source: "trophy", amount: action.xp, note: action.name });
        p.trophies.push({ round: state.round, name: action.name });
      }
      state.moments.push({
        kind: "trophy",
        name: action.name,
        winners: action.winners,
        cash: action.cash,
        xp: action.xp,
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

    case "markDone": {
      const record = currentRecord(state);
      record.done = record.done.filter((id) => id !== action.playerId);
      if (action.done) record.done.push(action.playerId);
      return;
    }
    case "buyStock": {
      const p = getPlayer(state, action.playerId);
      addCash(state, p.id, "stockTrade", -action.amount, action.ticker);
      p.holdings[action.ticker] =
        (p.holdings[action.ticker] ?? 0) + action.amount / price(state, action.ticker);
      return;
    }
    case "sellStock": {
      const p = getPlayer(state, action.playerId);
      addCash(
        state,
        p.id,
        "stockTrade",
        sellShares(state, p.holdings, action.ticker, action.amount),
        action.ticker,
      );
      return;
    }
    case "buyBusiness": {
      const p = getPlayer(state, action.playerId);
      const cost = businessPrice(state, p.id, action.business);
      addCash(state, p.id, "businessTrade", -cost, action.business);
      p.businesses.push({
        id: `b${state.nextId++}`,
        type: action.business,
        price: cost,
        boughtRound: state.round,
      });
      return;
    }
    case "sellBusiness": {
      const p = getPlayer(state, action.playerId);
      const business = p.businesses.find((b) => b.id === action.businessId);
      if (!business) return;
      p.businesses = p.businesses.filter((b) => b.id !== business.id);
      addCash(
        state,
        p.id,
        "businessTrade",
        business.price * state.balance.businessResale,
        business.type,
      );
      return;
    }
    case "setLifestyle":
      getPlayer(state, action.playerId).lifestyle = action.lifestyle;
      return;
    case "treat":
      addCash(
        state,
        action.playerId,
        "treatment",
        -(treatmentCost(state, action.playerId, action.status) ?? 0),
        action.status,
      );
      cure(state, action.playerId, action.status);
      return;
    case "callVote":
      drama.callVote(state, action.companyId, action.challengerId);
      return;
    case "castVote":
      if (state.vote) state.vote.votes[action.voterId] = action.inFavour;
      return;
    case "closeVote":
      drama.closeVote(state);
      return;

    case "splitBonus":
      getCompany(state, action.companyId).bonusSplit = { ...action.split };
      return;
    case "investTreasury": {
      const company = getCompany(state, action.companyId);
      company.treasury -= action.amount;
      company.holdings[action.ticker] =
        (company.holdings[action.ticker] ?? 0) + action.amount / price(state, action.ticker);
      return;
    }
    case "divestTreasury": {
      const company = getCompany(state, action.companyId);
      company.treasury += sellShares(state, company.holdings, action.ticker, action.amount);
      return;
    }
    case "fire":
      drama.fire(state, action.companyId, action.playerId);
      return;
    case "hire":
      drama.hire(state, action.companyId, action.playerId, action.signOn);
      return;
    case "offer":
      drama.offer(state, action.companyId, action.playerId, action.signOn, action.accepted);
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
        record.rumours = writeRumours(state);
      }
      return;
    case "cure":
      cure(state, action.playerId, action.status);
      return;
    case "adjust":
      for (const id of action.playerIds) {
        addCash(state, id, "correction", action.cash, action.reason);
        if (action.xp !== 0) {
          getPlayer(state, id).pendingXp.push({
            source: "correction",
            amount: action.xp,
            note: action.reason,
          });
        }
      }
      return;
    case "editPlayer": {
      const p = getPlayer(state, action.playerId);
      if (action.name !== undefined) p.name = action.name.trim();
      if (action.avatar !== undefined) p.avatar = action.avatar;
      return;
    }
    case "removePlayer": {
      drama.leaveCompany(state, action.playerId);
      getPlayer(state, action.playerId).removed = true;
      state.pendingSpins = state.pendingSpins.filter((s) => s.playerId !== action.playerId);
      state.pendingBabies = state.pendingBabies.filter((id) => id !== action.playerId);
      if (state.vote) {
        delete state.vote.votes[action.playerId];
      }
      return;
    }
  }
}

/** Sells shares worth `amount` (or all) at the current price. Returns the cash raised. */
function sellShares(
  state: State,
  holdings: Partial<Record<Ticker, number>>,
  ticker: Ticker,
  amount: number | "all",
): number {
  const owned = holdings[ticker] ?? 0;
  const current = price(state, ticker);
  const shares = amount === "all" ? owned : Math.min(owned, amount / current);
  const remaining = owned - shares;
  if (remaining * current < 0.5) delete holdings[ticker];
  else holdings[ticker] = remaining;
  return Math.round(shares * current);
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
