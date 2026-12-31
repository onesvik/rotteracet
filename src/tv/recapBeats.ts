import type { BeatKind } from "../content/recap";
import {
  allCompanies,
  BEFORE_RESULTS,
  companyValue,
  recapSteps,
  replay,
  step,
  type Game,
  type State,
} from "../engine";
import { DOOMSCROLL_MS } from "./queue";

/** Steps that come after the slot machines. */
const TAIL: BeatKind[] = ["corrections"];

/** One recap step as the TV plays it. */
export interface Beat {
  kind: BeatKind;
  note: string | null;
  entries: {
    companyId: string;
    /** What it does to the company's value. */
    amount: number;
    /** The members who caused it: the gambler, the sugar baby's owner and so on. */
    playerIds: string[];
  }[];
}

export interface RecapModel {
  /** The state when this round started. */
  start: State;
  beats: Beat[];
  /** Cash per team when the results start (after bets and cures), and after all beats. */
  from: Record<string, number>;
  to: Record<string, number>;
}

/**
 * How long each beat stays on screen: the beat shows, its money lands after HIT_MS. Slot
 * machines take longer: one spin per gambler.
 */
export const BEAT_MS = 3000;
export const HIT_MS = 1000;
export const SLOT_MS = 8500;

/** The doomscroll break: the reel plays, then the doomscrollers' cost lands. */
export function isDoomscroll(beat: Beat | undefined): boolean {
  return beat?.kind === "status" && beat.note === "doomscroller";
}

/** The doomscroll beat ends early, when its reel does: the TV then moves on by itself. */
export function beatMs(beat: Beat | undefined): number {
  if (beat?.kind === "slots") return BEAT_MS + beat.entries.length * SLOT_MS;
  if (isDoomscroll(beat)) return DOOMSCROLL_MS + BEAT_MS;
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
 * The results as beats whose cash changes add up exactly: cash when the results start
 * (the round's start, less the bets and cures paid before the activity), plus every beat,
 * is cash now. Whatever no step explains lands in an "other" beat.
 */
export function buildRecap(game: Game, state: State): RecapModel {
  const start = roundStartState(game, state.round);
  const ids = allCompanies(state).map((c) => c.id);
  const paidBefore = (id: string) =>
    state.ledger
      .filter((e) => e.round === state.round && e.companyId === id)
      .filter((e) => BEFORE_RESULTS.includes(e.kind))
      .reduce((sum, e) => sum + e.amount, 0);
  const from = Object.fromEntries(
    ids.map((id) => {
      const c = start.companies[id];
      return [id, (c ? companyValue(start, c) : 0) + paidBefore(id)];
    }),
  );
  const to = Object.fromEntries(
    allCompanies(state).map((c) => [c.id, companyValue(state, c)] as const),
  );

  const beats: Beat[] = [];
  for (const s of recapSteps(state, state.round)) {
    if (s.kind === "slots") continue;
    beats.push({ kind: s.kind, note: s.note, entries: s.entries });
  }

  // Every gambler's spin, money back included, so the TV plays a machine for each.
  const spins = state.moments.flatMap((m) =>
    m.kind === "slots" && m.round === state.round ? [m] : [],
  );
  if (spins.length > 0) {
    const entries = spins.map((m) => ({
      companyId: m.companyId,
      amount: m.amount,
      playerIds: [m.playerId],
    }));
    const at = beats.findIndex((b) => TAIL.includes(b.kind));
    beats.splice(at < 0 ? beats.length : at, 0, { kind: "slots", note: null, entries });
  }

  const explained = new Map<string, number>();
  for (const b of beats) {
    for (const e of b.entries)
      explained.set(e.companyId, (explained.get(e.companyId) ?? 0) + e.amount);
  }
  const rest = ids
    .map((id) => ({
      companyId: id,
      amount: (to[id] ?? 0) - (from[id] ?? 0) - (explained.get(id) ?? 0),
      playerIds: [],
    }))
    .filter((e) => Math.abs(e.amount) >= 1);
  if (rest.length > 0) {
    const at = beats.findIndex((b) => TAIL.includes(b.kind) || b.kind === "slots");
    beats.splice(at < 0 ? beats.length : at, 0, { kind: "other", note: null, entries: rest });
  }

  // The doomscroll break comes last, after every other effect.
  const doom = beats.findIndex(isDoomscroll);
  if (doom >= 0) {
    const [beat] = beats.splice(doom, 1);
    const at = beats.findIndex((b) => TAIL.includes(b.kind));
    if (beat) beats.splice(at < 0 ? beats.length : at, 0, beat);
  }

  return { start, beats, from, to };
}

/** Value per company after the first `count` beats. */
export function valueAfter(model: RecapModel, count: number): Record<string, number> {
  const out = { ...model.from };
  for (const beat of model.beats.slice(0, count)) {
    for (const e of beat.entries) out[e.companyId] = (out[e.companyId] ?? 0) + e.amount;
  }
  return out;
}
