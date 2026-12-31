import { slots } from "../content/wheel";
import type { Balance } from "./balance";
import { addCash, gymActive, getPlayer } from "./queries";
import { rng } from "./rng";
import type { PendingSpin, SlotId, SpinGroup, State, StatusId, Trigger } from "./types";
import { STATUSES } from "./types";

/** Which odds a trigger spins with. */
export function groupOf(trigger: Trigger): SpinGroup {
  switch (trigger.kind) {
    case "firstPlace":
      return "winners";
    case "lastPlace":
      return "losers";
    case "fired":
      return "fired";
    case "gm":
      return "gm";
  }
}

/**
 * A player's odds: the group's weights, without the statuses they already have (the rest
 * scale up by themselves, since weights are relative).
 */
export function slotWeights(
  state: State,
  playerId: string,
  trigger: Trigger,
): { value: SlotId; weight: number }[] {
  const p = getPlayer(state, playerId);
  const weights = Object.entries(state.balance.wheel.weights[groupOf(trigger)]) as [
    SlotId,
    number,
  ][];
  const held = (slot: SlotId) =>
    slot in p.statuses || (slot === "gym" && gymActive(state, playerId));
  return weights.map(([slot, weight]) => ({ value: slot, weight: held(slot) ? 0 : weight }));
}

/** The odds the TV reel draws its passing cards from: the group's weights. */
export function reelWeights(
  balance: Balance,
  trigger: Trigger,
): { value: SlotId; weight: number }[] {
  const weights = Object.entries(balance.wheel.weights[groupOf(trigger)]) as [SlotId, number][];
  return weights.map(([value, weight]) => ({ value, weight }));
}

/** Spins this round for a player so far; keys each spin's random roll. */
function spinCount(state: State, playerId: string): number {
  return state.moments.filter(
    (m) => m.kind === "spin" && m.round === state.round && m.playerId === playerId,
  ).length;
}

export function resolveSpin(state: State, spin: PendingSpin): void {
  const p = getPlayer(state, spin.playerId);
  const r = rng(state.seed, "wheel", state.round, p.id, spinCount(state, p.id));
  const forced = state.forcedSlots[p.id];
  delete state.forcedSlots[p.id];
  const weights = slotWeights(state, p.id, spin.trigger);
  let slot: SlotId =
    forced ?? (weights.some((w) => w.weight > 0) ? r.weighted(weights) : "nothing");
  let immune = false;
  if (p.immune && slots[slot].kind === "bad") {
    p.immune = false;
    immune = true;
    if (!forced) slot = "nothing";
  }
  const cured = applySlot(state, p.id, slot);
  state.moments.push({
    kind: "spin",
    playerId: p.id,
    companyId: p.companyId,
    trigger: spin.trigger,
    slot,
    habit: r.pick(slots[slot].habits),
    cured,
    immune,
    round: state.round,
    screen: state.screen,
  });
}

/** Applies a wheel result. Returns the status therapy cured, if any. */
export function applySlot(state: State, playerId: string, slot: SlotId): StatusId | null {
  const p = getPlayer(state, playerId);
  switch (slot) {
    case "nothing":
      return null;
    case "therapy": {
      // The most expensive habit goes first.
      const target = [...STATUSES]
        .filter((s) => p.statuses[s])
        .sort((a, b) => state.balance.statuses.cure[b] - state.balance.statuses.cure[a])[0];
      if (target === undefined) {
        p.immune = true;
        return null;
      }
      cure(state, playerId, target);
      return target;
    }
    case "alcoholic":
    case "sugarBaby":
    case "doomscroller":
    case "gambler":
      giveStatus(state, playerId, slot);
      return null;
    case "gym":
      p.gym = { since: state.round };
      return null;
    case "viral":
    case "lottery":
      if (p.companyId) addCash(state, p.companyId, "wheel", state.balance.wheel[slot], slot, p.id);
      return null;
  }
}

/** Adds a status. A player has each at most once. */
export function giveStatus(state: State, playerId: string, status: StatusId): void {
  const p = getPlayer(state, playerId);
  p.statuses[status] ??= { since: state.round };
}

export function cure(state: State, playerId: string, status: StatusId): void {
  delete getPlayer(state, playerId).statuses[status];
}
