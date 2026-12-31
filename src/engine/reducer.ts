import { slots } from "../content/wheel";
import type { Action } from "./actions";
import * as drama from "./drama";
import { advance, recordActivity, settle } from "./flow";
import { addCash, cureCost, currentRecord, getPlayer } from "./queries";
import { rng } from "./rng";
import { SPIN_GROUPS, type State, type StatusId } from "./types";
import { applySlot, cure, groupOf, resolveSpin } from "./wheel";

/** Applies a checked action to a state, in place. */
export function reduce(state: State, action: Action): void {
  switch (action.type) {
    case "advance":
      advance(state);
      return;
    case "endGame":
      settle(state);
      return;

    case "bet":
      drama.bet(state, action.companyId, action.on, action.amount);
      return;
    case "fire":
      drama.fire(state, action.companyId, action.playerId, action.to);
      return;
    case "treat": {
      const p = getPlayer(state, action.playerId);
      if (p.companyId !== null) {
        addCash(
          state,
          p.companyId,
          "cure",
          -cureCost(state, action.status),
          action.status,
          action.playerId,
        );
      }
      cure(state, action.playerId, action.status);
      return;
    }

    case "setActivityName":
      if (action.round !== undefined && action.round > state.round) {
        state.activityNames[action.round] = action.name.trim();
      } else {
        currentRecord(state).activityName = action.name.trim() || null;
      }
      return;
    case "recordActivity":
      recordActivity(state, action.placings, action.sittingOut ?? []);
      return;
    case "skipActivity":
      currentRecord(state).activity = "skipped";
      return;

    case "spin":
      // Every waiting spin at once: the winners first, then the losers, the fired and the
      // game master's. The TV plays each team's spins as one reel.
      state.pendingSpins.sort(
        (a, b) => SPIN_GROUPS.indexOf(groupOf(a.trigger)) - SPIN_GROUPS.indexOf(groupOf(b.trigger)),
      );
      for (let spin = state.pendingSpins.shift(); spin; spin = state.pendingSpins.shift()) {
        resolveSpin(state, spin);
      }
      return;

    case "forceStatus":
      for (const id of action.playerIds) forceStatus(state, id, action.status, action.trigger);
      return;
    case "forceSpin":
      for (const id of action.playerIds) {
        state.pendingSpins.push({ playerId: id, trigger: { kind: "gm", text: null } });
      }
      return;
    case "forceSlot":
      state.forcedSlots[action.playerId] = action.slot;
      return;
    case "setRoundType":
      state.roundTypes[action.round] = action.roundType;
      if (action.round === state.round) currentRecord(state).type = action.roundType;
      return;
    case "cure":
      cure(state, action.playerId, action.status);
      return;
    case "adjustCash":
      for (const id of action.companyIds) {
        addCash(state, id, "correction", action.amount, action.reason);
      }
      return;
    case "movePlayer":
      drama.movePlayer(state, action.playerId, action.companyId);
      return;
    case "editPlayer": {
      const p = getPlayer(state, action.playerId);
      if (action.name !== undefined) p.name = action.name.trim();
      if (action.avatar !== undefined) p.avatar = action.avatar;
      return;
    }
    case "removePlayer":
      drama.removePlayer(state, action.playerId);
      return;
    case "setCeo":
      drama.setCeo(state, action.companyId, action.playerId);
      return;
  }
}

/** A GM-given status: shows the normal status story, with the GM's trigger text. */
function forceStatus(
  state: State,
  playerId: string,
  status: StatusId,
  trigger: string | null,
): void {
  const n = state.moments.filter((m) => m.kind === "spin" && m.round === state.round).length;
  const r = rng(state.seed, "force", state.round, playerId, n);
  applySlot(state, playerId, status);
  state.moments.push({
    kind: "spin",
    playerId,
    companyId: getPlayer(state, playerId).companyId,
    trigger: { kind: "gm", text: trigger },
    slot: status,
    habit: r.pick(slots[status].habits),
    cured: null,
    immune: false,
    round: state.round,
    screen: state.screen,
  });
}
