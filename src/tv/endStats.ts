import type { State } from "../engine";
import { quarter, signedMoney, signedPercent, money } from "../ui/format";

/** One line on the end screen: what happened, and to whom. */
export interface Highlight {
  emoji: string;
  title: string;
  text: string;
}

const companyName = (state: State, id: string) => state.companies[id]?.name ?? id;
const playerName = (state: State, id: string) => state.players[id]?.name ?? id;
const ticker = (state: State, id: string) => `$${state.companies[id]?.ticker ?? id}`;

/** The entry with the largest score, or undefined; the first wins a tie. */
function best<T>(items: T[], score: (item: T) => number): T | undefined {
  let top: T | undefined;
  for (const item of items) if (top === undefined || score(item) > score(top)) top = item;
  return top;
}

/** Every key with how often it came up. */
function tally(keys: string[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const k of keys) counts.set(k, (counts.get(k) ?? 0) + 1);
  return [...counts];
}

/**
 * The evening's highlights, from the game's own records: the wildest quarters, the best and
 * worst trades, who won most, whose habits cost most. A highlight with nothing behind it is
 * left out.
 */
export function endHighlights(state: State): Highlight[] {
  const out: Highlight[] = [];

  const moves = state.rounds.flatMap((record, round) =>
    Object.entries(record.moves ?? {}).map(([id, m]) => ({
      id,
      round,
      change: m.to / m.from - 1,
    })),
  );
  const up = best(moves, (m) => m.change);
  if (up && up.change > 0) {
    out.push({
      emoji: "🚀",
      title: "Best quarter",
      text: `${ticker(state, up.id)} ${signedPercent(up.change)} in ${quarter(up.round)}`,
    });
  }
  const down = best(moves, (m) => -m.change);
  if (down && down.change < 0) {
    out.push({
      emoji: "💥",
      title: "Worst quarter",
      text: `${ticker(state, down.id)} ${signedPercent(down.change)} in ${quarter(down.round)}`,
    });
  }

  const trades = state.rounds.flatMap((record, round) =>
    Object.entries(record.holderDeltas).flatMap(([stock, deltas]) =>
      Object.entries(deltas).map(([holder, delta]) => ({ stock, holder, delta, round })),
    ),
  );
  const win = best(trades, (t) => t.delta);
  if (win && win.delta > 0) {
    out.push({
      emoji: "💼",
      title: "Best trade",
      text: `${companyName(state, win.holder)} ${signedMoney(win.delta)} on ${ticker(state, win.stock)} in ${quarter(win.round)}`,
    });
  }
  const loss = best(trades, (t) => -t.delta);
  if (loss && loss.delta < 0) {
    out.push({
      emoji: "🔥",
      title: "Worst trade",
      text: `${companyName(state, loss.holder)} ${signedMoney(loss.delta)} on ${ticker(state, loss.stock)} in ${quarter(loss.round)}`,
    });
  }

  const players = Object.values(state.players);
  const golds = (id: string) =>
    state.players[id]?.trophies.filter((t) => t.name.startsWith("1st")).length ?? 0;
  const champ = best(players, (p) => p.trophies.length * 100 + golds(p.id));
  if (champ && champ.trophies.length > 0) {
    const g = golds(champ.id);
    out.push({
      emoji: "🏆",
      title: "Most trophies",
      text: `${champ.name}: ${champ.trophies.length} trophies${g > 0 ? `, ${g} gold` : ""}`,
    });
  }

  // Habits: what statuses, treatment and the slot machine cost the company, by player.
  const habits = new Map<string, { cost: number; companyId: string }>();
  for (const e of state.ledger) {
    if (e.playerId === null) continue;
    if (e.kind !== "status" && e.kind !== "treatment" && e.kind !== "slots") continue;
    const h = habits.get(e.playerId) ?? { cost: 0, companyId: e.companyId };
    h.cost -= e.amount;
    habits.set(e.playerId, h);
  }
  const habit = best([...habits], ([, h]) => h.cost);
  if (habit && habit[1].cost > 0) {
    out.push({
      emoji: "🍾",
      title: "Most expensive habits",
      text: `${playerName(state, habit[0])}: ${money(habit[1].cost)}`,
    });
  }

  const spins = tally(
    state.moments.flatMap((m) => (m.kind === "spin" && m.wheel === "failure" ? [m.playerId] : [])),
  );
  const spinner = best(spins, ([, n]) => n);
  if (spinner && spinner[1] > 1) {
    out.push({
      emoji: "🎡",
      title: "Failure wheel regular",
      text: `${playerName(state, spinner[0])}: ${spinner[1]} spins`,
    });
  }

  const ousted = state.moments.filter((m) => m.kind === "coup" && m.passed).length;
  const covers = state.moments.filter((m) => m.kind === "spin" && m.slot === "forbes").length;
  if (ousted > 0 || covers > 0) {
    const parts = [
      ousted > 0 ? `${ousted} ousted` : null,
      covers > 0 ? `${covers} on the cover of Forbes` : null,
    ].filter((p) => p !== null);
    out.push({ emoji: "👑", title: "CEOs", text: parts.join(" · ") });
  }

  return out;
}
