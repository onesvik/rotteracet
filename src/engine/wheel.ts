import { slots } from "../content/wheel";
import type { Balance } from "./balance";
import { addCash, companyOf, getPlayer, isUnderdog, members } from "./queries";
import { rng } from "./rng";
import type { PendingSpin, SlotId, State, StatusId, Trigger, WheelId } from "./types";
import { WHEELS } from "./types";

/** Statuses the wheel and treatment deal with. Gym and parent are not cured. */
export const CURABLE: readonly StatusId[] = [
  "alcoholic",
  "gambler",
  "sugarBaby",
  "cryptoBro",
  "burnout",
  "doomscroller",
];

export function wheelOf(trigger: Trigger): WheelId {
  switch (trigger.kind) {
    case "lastPlace":
    case "fired":
    case "ousted":
    case "failedCoup":
    case "stockCrash":
    case "bankrupt":
    case "broke":
      return "failure";
    case "firstPlace":
    case "tookOver":
    case "stockBoom":
    case "tierUp":
      return "success";
    case "gm":
      return trigger.wheel;
  }
}

/** The wheel a slot is on, for statuses the GM gives without a spin. */
export function wheelWithSlot(state: State, slot: SlotId): WheelId {
  return WHEELS.find((w) => slot in state.balance.wheel.weights[w]) ?? "failure";
}

/** Each wheel's "nothing happens" slot, where an immune player lands. */
const NEUTRAL: Record<WheelId, SlotId> = { failure: "touchedGrass", success: "humble" };

/**
 * 0 minor, 1 medium, 2 major. Bigger disasters, and bigger successes, push the odds
 * toward bad slots.
 */
export function severity(trigger: Trigger): 0 | 1 | 2 {
  switch (trigger.kind) {
    case "lastPlace":
    case "firstPlace":
      return 0;
    case "fired":
    case "ousted":
      return 2;
    case "stockCrash":
      return trigger.drop >= 0.5 ? 2 : 1;
    case "stockBoom":
      return trigger.rise >= 1 ? 2 : 1;
    case "failedCoup":
    case "tookOver":
    case "bankrupt":
    case "broke":
    case "tierUp":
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
  const company = companyOf(state, playerId);
  const underdog = isUnderdog(state, company?.id ?? null);
  const tower = company?.office === "tower";
  const weights = Object.entries(wheel.weights[wheelOf(trigger)]) as [SlotId, number][];
  return weights.map(([slot, base]) => {
    let weight = base;
    const kind = slots[slot].kind;
    if (kind === "bad") {
      weight *= wheel.severity[severity(trigger)];
      if (statusCount >= 2) weight *= wheel.pity;
      if (tower) weight *= state.balance.towerWheel;
    }
    if (kind === "good" && underdog) weight *= wheel.underdog;
    // Only a CEO makes the cover of Forbes.
    if (slot === "forbes" && company?.ceoId !== playerId) weight = 0;
    return { value: slot, weight };
  });
}

/**
 * The odds the TV reel draws its passing cards from: the wheel's base weights with the
 * trigger's severity. Close to a player's real odds without needing the state at spin time.
 */
export function reelWeights(
  balance: Balance,
  trigger: Trigger,
): { value: SlotId; weight: number }[] {
  const weights = Object.entries(balance.wheel.weights[wheelOf(trigger)]) as [SlotId, number][];
  const factor = balance.wheel.severity[severity(trigger)];
  return weights.map(([slot, base]) => ({
    value: slot,
    weight: slots[slot].kind === "bad" ? base * factor : base,
  }));
}

/** Spins this round for a player so far; keys each spin's random roll. */
function spinCount(state: State, playerId: string): number {
  return state.moments.filter(
    (m) => m.kind === "spin" && m.round === state.round && m.playerId === playerId,
  ).length;
}

/**
 * Members of a company who spin for a company event, picked at random (seeded). One or
 * two lose their head over a crash; one spins for a bankruptcy or a boom.
 */
export function pickMembers(
  state: State,
  companyId: string,
  purpose: string,
  min: number,
  max: number,
): string[] {
  const r = rng(state.seed, "pick", state.round, companyId, purpose);
  const ids = members(state, companyId).map((p) => p.id);
  return r.shuffle(ids).slice(0, Math.min(ids.length, r.int(min, max)));
}

export function resolveSpin(state: State, spin: PendingSpin): void {
  const p = getPlayer(state, spin.playerId);
  const r = rng(state.seed, "wheel", state.round, p.id, spinCount(state, p.id));
  const forced = state.forcedSlots[p.id];
  delete state.forcedSlots[p.id];
  const wheel = wheelOf(spin.trigger);
  let slot = forced ?? r.weighted(slotWeights(state, p.id, spin.trigger));
  const immune = p.immune;
  if (immune) {
    p.immune = false;
    if (slots[slot].kind === "bad" && !forced) slot = NEUTRAL[wheel];
  }
  const amount = applySlot(state, p.id, slot, r.next());
  state.moments.push({
    kind: "spin",
    playerId: p.id,
    trigger: spin.trigger,
    wheel,
    slot,
    habit: r.pick(slots[slot].habits),
    immune,
    amount,
    round: state.round,
    screen: state.screen,
  });
}

/** Applies a wheel result. Returns the cash it paid the company, if any. */
export function applySlot(state: State, playerId: string, slot: SlotId, roll: number): number {
  const p = getPlayer(state, playerId);
  const { wheel } = state.balance;
  switch (slot) {
    case "touchedGrass":
    case "humble":
      return 0;
    case "therapy": {
      const curable = CURABLE.filter((s) => p.statuses[s]);
      const target = curable[Math.floor(roll * curable.length)];
      if (target) cure(state, playerId, target);
      else p.immune = true;
      return 0;
    }
    case "viral": {
      const company = companyOf(state, playerId);
      if (company) company.revenueBoost += wheel.viralRevenue;
      return 0;
    }
    case "lottery": {
      const company = companyOf(state, playerId);
      if (!company) return 0;
      addCash(state, company.id, "wheel", wheel.lottery, "lottery", playerId);
      return wheel.lottery;
    }
    case "burnout": {
      const [min, max] = wheel.burnoutRounds;
      giveStatus(state, playerId, "burnout", min + Math.floor(roll * (max - min + 1)));
      return 0;
    }
    case "gym":
      giveStatus(state, playerId, "gym", wheel.gymRounds);
      return 0;
    case "forbes": {
      // A GM-forced cover for a non-CEO does nothing; the stock still gets the news.
      const company = companyOf(state, playerId);
      if (company?.ceoId === playerId && company.forbes === null) company.forbes = 0;
      return 0;
    }
    case "alcoholic":
    case "gambler":
    case "sugarBaby":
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
}

export function cure(state: State, playerId: string, status: StatusId): void {
  const p = getPlayer(state, playerId);
  delete p.statuses[status];
}
