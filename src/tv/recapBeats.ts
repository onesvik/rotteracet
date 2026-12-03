import type { BeatKind } from "../content/recap";
import {
  businessValue,
  netWorth,
  recapSteps,
  replay,
  step,
  type Game,
  type LedgerKind,
  type State,
} from "../engine";

/** Ledger kinds from the decisions screen that change net worth and get their own beat. */
const EXTRA: [BeatKind, LedgerKind[]][] = [
  ["treatment", ["treatment"]],
  ["vote", ["vote"]],
  ["jobs", ["severance", "signOn"]],
];

/** Steps that come after the slot machines. */
const TAIL: BeatKind[] = ["wealthTax", "interest", "wheel", "corrections"];

/** One recap step as the TV plays it. */
export interface Beat {
  kind: BeatKind;
  note: string | null;
  entries: {
    playerId: string;
    /** What the card shows: "−$10,000" for a bankrupt business. */
    amount: number;
    /** What it does to net worth: a bankrupt business only loses its resale value. */
    worth: number;
  }[];
}

export interface RecapModel {
  /** The state when this round started. */
  start: State;
  beats: Beat[];
  /** Net worth per player when the round started, and after all beats. */
  from: Record<string, number>;
  to: Record<string, number>;
}

/** How long each beat stays on screen. Slot machines take longer: one spin per gambler. */
export const BEAT_MS = 2400;
export const SLOT_MS = 4800;

export function beatMs(beat: Beat | undefined): number {
  if (beat?.kind === "slots") return BEAT_MS + beat.entries.length * SLOT_MS;
  return BEAT_MS;
}

/** Replays the log until the current round's start. */
export function roundStartState(game: Game, round: number): State {
  const state = replay({ ...game, actions: [] });
  for (const action of game.actions) {
    if (state.round >= round) break;
    step(state, action);
  }
  return state;
}

/**
 * The recap as beats whose net worth changes add up exactly: worth at the round's start,
 * plus every beat, is worth now. Whatever no step explains (company shares changing in
 * value, trades, treatment) lands in a last "shares" beat.
 */
export function buildRecap(game: Game, state: State): RecapModel {
  const start = roundStartState(game, state.round);
  const record = state.rounds[state.round];
  const ids = state.playerOrder.filter((id) => state.players[id] && !state.players[id].removed);
  const from = Object.fromEntries(
    ids.map((id) => [id, start.players[id] ? netWorth(start, id) : 0]),
  );
  const to = Object.fromEntries(ids.map((id) => [id, netWorth(state, id)]));

  const beats: Beat[] = [];
  for (const s of recapSteps(state, state.round)) {
    if (s.kind === "businesses" && record) {
      const entries = new Map<string, Beat["entries"][number]>();
      for (const o of record.businessOutcomes) {
        if (o.outcome === "quiet") continue;
        const worth =
          o.outcome === "bankrupt"
            ? -businessValue(state, {
                id: o.businessId,
                type: o.type,
                price: -o.amount,
                boughtRound: 0,
              })
            : o.amount;
        const e = entries.get(o.playerId) ?? { playerId: o.playerId, amount: 0, worth: 0 };
        entries.set(o.playerId, { ...e, amount: e.amount + o.amount, worth: e.worth + worth });
      }
      if (entries.size > 0)
        beats.push({ kind: s.kind, note: null, entries: [...entries.values()] });
      continue;
    }
    if (s.kind === "slots") continue;
    // Crypto money buys DOGK: cash goes down, net worth does not.
    const neutral = s.kind === "status" && s.note === "cryptoBro";
    beats.push({
      kind: s.kind,
      note: s.note,
      entries: s.entries.map((e) => ({ ...e, worth: neutral ? 0 : e.amount })),
    });
  }

  // Every gambler's spin, money back included, so the TV plays a machine for each.
  const spins = state.moments.flatMap((m) =>
    m.kind === "slots" && m.round === state.round ? [m] : [],
  );
  if (spins.length > 0) {
    const entries = spins.map((m) => {
      const amount = m.stake * (m.multiplier - 1);
      return { playerId: m.playerId, amount, worth: amount };
    });
    const at = beats.findIndex((b) => TAIL.includes(b.kind));
    beats.splice(at < 0 ? beats.length : at, 0, { kind: "slots", note: null, entries });
  }

  for (const [kind, ledgerKinds] of EXTRA) {
    const sums = new Map<string, number>();
    for (const e of state.ledger) {
      if (e.round !== state.round || !ledgerKinds.includes(e.kind)) continue;
      sums.set(e.playerId, (sums.get(e.playerId) ?? 0) + e.amount);
    }
    const entries = [...sums]
      .filter(([, amount]) => amount !== 0)
      .map(([playerId, amount]) => ({ playerId, amount, worth: amount }));
    if (entries.length > 0) beats.push({ kind, note: null, entries });
  }

  const explained = new Map<string, number>();
  for (const b of beats) {
    for (const e of b.entries)
      explained.set(e.playerId, (explained.get(e.playerId) ?? 0) + e.worth);
  }
  const rest = ids
    .map((id) => ({
      playerId: id,
      amount: (to[id] ?? 0) - (from[id] ?? 0) - (explained.get(id) ?? 0),
    }))
    .filter((e) => Math.abs(e.amount) >= 1)
    .map((e) => ({ ...e, worth: e.amount }));
  // Company shares move with the company's result, so they follow salary and bonus.
  if (rest.length > 0) {
    const after = beats.findLastIndex((b) =>
      ["stocks", "businesses", "salary", "trophies", "bonus"].includes(b.kind),
    );
    beats.splice(after + 1, 0, { kind: "shares", note: null, entries: rest });
  }

  return { start, beats, from, to };
}

/** Net worth per player after the first `count` beats. */
export function worthAfter(model: RecapModel, count: number): Record<string, number> {
  const out = { ...model.from };
  for (const beat of model.beats.slice(0, count)) {
    for (const e of beat.entries) out[e.playerId] = (out[e.playerId] ?? 0) + e.worth;
  }
  return out;
}
