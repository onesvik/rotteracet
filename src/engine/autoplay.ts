import type { Action } from "./actions";
import { activePlayers, allCompanies, currentRecord, currentType, members } from "./queries";
import { rng } from "./rng";
import { advanceBlockers, draftable, draftTurn, firable } from "./rules";
import type { State } from "./types";

/**
 * A simple GM that keeps the game moving: random placings, every spin, hush money on
 * every second baby, the first member as a new CEO, and the member with the most statuses
 * fired in a recession. Used by tests, the dev view's demo game and as the base for
 * simulation bots.
 */
export function nextAutoAction(state: State): Action | null {
  if (state.screen === "end") return null;
  const baby = state.pendingBabies[0];
  if (baby !== undefined) {
    return { type: "babyChoice", playerId: baby, choice: state.round % 2 ? "hush" : "raise" };
  }
  if (state.pendingSpins.length > 0) return { type: "spin" };
  if (state.coup) return { type: "closeVote" };
  const leaderless = state.pendingCeos[0];
  if (leaderless !== undefined) {
    const next = members(state, leaderless)[0];
    if (next) return { type: "pickCeo", companyId: leaderless, playerId: next.id };
  }

  const record = currentRecord(state);
  if (state.screen === "activity" && record.activity === null) {
    const r = rng(state.seed, "autoplay", state.round);
    if (record.activityMode === "team") {
      const companies = r.shuffle(allCompanies(state).map((c) => c.id));
      return {
        type: "recordActivity",
        mode: "team",
        placings: Object.fromEntries(companies.map((id, i) => [id, i + 1])),
      };
    }
    const players = r.shuffle(activePlayers(state).map((p) => p.id));
    return {
      type: "recordActivity",
      mode: "individual",
      placings: Object.fromEntries(players.map((id, i) => [id, i + 1])),
    };
  }

  if (state.screen === "decisions" && currentType(state) === "recession") {
    for (const company of allCompanies(state)) {
      if (record.fired.includes(company.id)) continue;
      const target = firable(state, company).sort(
        (a, b) => Object.keys(b.statuses).length - Object.keys(a.statuses).length,
      )[0];
      if (target) return { type: "fire", companyId: company.id, playerId: target.id };
    }
    // The draft: take the fired player with the fewest statuses.
    const turn = draftTurn(state);
    if (turn) {
      const pick = draftable(state, turn).sort(
        (a, b) =>
          Object.keys(state.players[a]?.statuses ?? {}).length -
          Object.keys(state.players[b]?.statuses ?? {}).length,
      )[0];
      if (pick) return { type: "draftPick", companyId: turn, playerId: pick };
    }
  }

  return advanceBlockers(state).length === 0 ? { type: "advance" } : null;
}
