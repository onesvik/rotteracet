import type { State } from "../engine";
import { money, signedMoney } from "../ui/format";

/** One line on the end screen: what happened, and to whom. */
export interface Highlight {
  emoji: string;
  title: string;
  text: string;
}

const companyName = (state: State, id: string) => state.companies[id]?.name ?? id;
const playerName = (state: State, id: string) => state.players[id]?.name ?? id;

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
 * The evening's highlights, from the game's own records: most activity wins, the best bet,
 * who was fired most, whose habits cost most, the biggest slot win. A highlight with nothing
 * behind it is left out.
 */
export function endHighlights(state: State): Highlight[] {
  const out: Highlight[] = [];

  const wins = tally(
    state.rounds.flatMap((r) =>
      r.activity && r.activity !== "skipped"
        ? Object.entries(r.companyPlaces).flatMap(([id, place]) => (place === 1 ? [id] : []))
        : [],
    ),
  );
  const champ = best(wins, ([, n]) => n);
  if (champ) {
    out.push({
      emoji: "🏆",
      title: "Most activity wins",
      text: `${companyName(state, champ[0])}: ${champ[1]}`,
    });
  }

  const betWins = state.ledger.filter((e) => e.kind === "betWin");
  const bet = best(betWins, (e) => e.amount);
  if (bet) {
    const on = state.rounds[bet.round]?.bets[bet.companyId]?.on;
    out.push({
      emoji: "🎯",
      title: "Best bet",
      text: `${companyName(state, bet.companyId)} ${signedMoney(bet.amount)}${on ? ` on ${companyName(state, on)}` : ""}`,
    });
  }

  const fired = tally(state.moments.flatMap((m) => (m.kind === "fired" ? [m.playerId] : [])));
  const most = best(fired, ([, n]) => n);
  if (most) {
    out.push({
      emoji: "🔥",
      title: "Fired most",
      text: `${playerName(state, most[0])}: ${most[1]} ${most[1] === 1 ? "time" : "times"}`,
    });
  }

  // Habits: what statuses, cures and the slot machine cost the team, by player.
  const habits = new Map<string, number>();
  for (const e of state.ledger) {
    if (e.playerId === null) continue;
    if (e.kind !== "status" && e.kind !== "cure" && e.kind !== "slots") continue;
    habits.set(e.playerId, (habits.get(e.playerId) ?? 0) - e.amount);
  }
  const habit = best([...habits], ([, cost]) => cost);
  if (habit && habit[1] > 0) {
    out.push({
      emoji: "🍾",
      title: "Most expensive habits",
      text: `${playerName(state, habit[0])}: ${money(habit[1])}`,
    });
  }

  const slots = state.moments.flatMap((m) => (m.kind === "slots" ? [m] : []));
  const jackpot = best(slots, (m) => m.amount);
  if (jackpot && jackpot.amount > 0) {
    out.push({
      emoji: "🎰",
      title: "Best slot win",
      text: `${playerName(state, jackpot.playerId)}: ${signedMoney(jackpot.amount)}`,
    });
  }

  const spins = tally(state.moments.flatMap((m) => (m.kind === "spin" ? [m.playerId] : [])));
  const spinner = best(spins, ([, n]) => n);
  if (spinner && spinner[1] > 1) {
    out.push({
      emoji: "🎡",
      title: "Wheel regular",
      text: `${playerName(state, spinner[0])}: ${spinner[1]} spins`,
    });
  }

  return out;
}
