import { slots } from "../content/wheel";
import { addCash, getPlayer, isUnderdog } from "./queries";
import { rng } from "./rng";
import type { Lifestyle, PendingSpin, SlotId, State, StatusId, Trigger } from "./types";
import { LIFESTYLES, SLOTS } from "./types";

/** Statuses the wheel and treatment deal with. Gym and parent are not cured. */
export const CURABLE: readonly StatusId[] = [
  "alcoholic",
  "gambler",
  "shopaholic",
  "cryptoBro",
  "burnout",
  "doomscroller",
];

/** 0 minor, 1 medium, 2 major. Bigger disasters push the odds toward bad slots. */
export function severity(trigger: Trigger): 0 | 1 | 2 {
  switch (trigger.kind) {
    case "lastPlace":
      return 0;
    case "fired":
    case "votedOut":
      return 2;
    case "stockCrash":
      return trigger.drop >= 0.5 ? 2 : 1;
    case "bankrupt":
    case "broke":
    case "gm":
      return 1;
  }
}

export function slotWeights(
  state: State,
  playerId: string,
  trigger: Trigger,
): { value: SlotId; weight: number }[] {
  const { wheel } = state.balance;
  const p = getPlayer(state, playerId);
  const statusCount = CURABLE.filter((s) => p.statuses[s]).length;
  const underdog = isUnderdog(state, playerId);
  return SLOTS.map((slot) => {
    let weight = wheel.weights[slot];
    const kind = slots[slot].kind;
    if (kind === "bad") {
      weight *= wheel.severity[severity(trigger)];
      if (statusCount >= 2) weight *= wheel.pity;
    }
    if (kind === "good" && underdog) weight *= wheel.underdog;
    return { value: slot, weight };
  });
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
  let slot = forced ?? r.weighted(slotWeights(state, p.id, spin.trigger));
  const immune = p.immune;
  if (immune) {
    p.immune = false;
    if (slots[slot].kind === "bad" && !forced) slot = "touchedGrass";
  }
  const amount = applySlot(state, p.id, slot, r.next());
  state.moments.push({
    kind: "spin",
    playerId: p.id,
    trigger: spin.trigger,
    slot,
    habit: r.pick(slots[slot].habits),
    immune,
    amount,
    round: state.round,
    screen: state.screen,
  });
}

/** Applies a wheel result. Returns the cash it paid, if any. */
export function applySlot(state: State, playerId: string, slot: SlotId, roll: number): number {
  const p = getPlayer(state, playerId);
  const { wheel } = state.balance;
  switch (slot) {
    case "touchedGrass":
      return 0;
    case "therapy": {
      const curable = CURABLE.filter((s) => p.statuses[s]);
      const target = curable[Math.floor(roll * curable.length)];
      if (target) cure(state, playerId, target);
      else p.immune = true;
      return 0;
    }
    case "viral":
      p.viral = true;
      p.pendingXp.push({ source: "viral", amount: state.balance.xp.viral, note: null });
      return 0;
    case "lottery":
      addCash(state, playerId, "wheel", wheel.lottery, "lottery");
      return wheel.lottery;
    case "burnout": {
      const [min, max] = wheel.burnoutRounds;
      giveStatus(state, playerId, "burnout", min + Math.floor(roll * (max - min + 1)));
      return 0;
    }
    case "gym":
      giveStatus(state, playerId, "gym", wheel.gymRounds);
      return 0;
    case "alcoholic":
    case "gambler":
    case "shopaholic":
    case "cryptoBro":
    case "doomscroller":
      giveStatus(state, playerId, slot, null);
      return 0;
  }
}

/** Adds a status, or makes an existing one worse. Timed statuses restart their clock. */
export function giveStatus(
  state: State,
  playerId: string,
  status: StatusId,
  roundsLeft: number | null,
): void {
  const p = getPlayer(state, playerId);
  const existing = p.statuses[status];
  const timed = roundsLeft !== null;
  p.statuses[status] = {
    level: existing && !timed && status !== "parent" ? existing.level + 1 : 1,
    since: existing?.since ?? state.round,
    roundsLeft,
  };
  if (status === "shopaholic") {
    const next = LIFESTYLES[Math.min(LIFESTYLES.indexOf(p.lifestyle) + 1, LIFESTYLES.length - 1)];
    p.lifestyle = next as Lifestyle;
    p.lifestyleFloor = p.lifestyle;
  }
}

export function cure(state: State, playerId: string, status: StatusId): void {
  const p = getPlayer(state, playerId);
  delete p.statuses[status];
  if (status === "shopaholic") p.lifestyleFloor = "studio";
}
