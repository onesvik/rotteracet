import type { Action } from "./actions";
import { activePlayers, currentRecord, currentType, members } from "./queries";
import { rng } from "./rng";
import { advanceBlockers } from "./rules";
import type { State } from "./types";

/**
 * A simple GM that keeps the game moving: random placings, every spin, hush money on
 * every second baby, and the lowest-level member fired in a recession. Used by tests,
 * the dev view's demo game and as the base for simulation bots.
 */
export function nextAutoAction(state: State): Action | null {
  if (state.screen === "end") return null;
  const baby = state.pendingBabies[0];
  if (baby !== undefined) {
    return { type: "babyChoice", playerId: baby, choice: state.round % 2 ? "hush" : "raise" };
  }
  if (state.pendingSpins.length > 0) return { type: "spin" };
  if (state.vote) return { type: "closeVote" };

  const record = currentRecord(state);
  if (state.screen === "activity" && record.activity === null) {
    const players = rng(state.seed, "autoplay", state.round).shuffle(
      activePlayers(state).map((p) => p.id),
    );
    return {
      type: "recordActivity",
      mode: "player",
      placings: Object.fromEntries(players.map((id, i) => [id, i + 1])),
    };
  }

  if (state.screen === "decisions" && currentType(state) === "recession") {
    for (const company of Object.values(state.companies)) {
      const staff = members(state, company.id).filter((p) => p.id !== company.ceoId);
      if (company.ceoId === null || staff.length === 0 || record.fired.includes(company.id)) {
        continue;
      }
      const target = staff.sort((a, b) => a.level - b.level)[0];
      if (target) return { type: "fire", companyId: company.id, playerId: target.id };
    }
  }

  return advanceBlockers(state).length === 0 ? { type: "advance" } : null;
}
