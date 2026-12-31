import { roundTypes } from "../content/rounds";
import { slots, statusInfo, triggerText } from "../content/wheel";
import type { Action, State, Trigger } from "../engine";
import { money, quarter } from "./format";
import { TREATMENT } from "./statusEffect";

/** One line per logged action, for the undo button and the history list. */
export function describeAction(action: Action, state: State): string {
  const name = (id: string) => state.players[id]?.name ?? id;
  const names = (ids: string[]) => ids.map(name).join(", ");
  const company = (id: string) => state.companies[id]?.name ?? id;
  switch (action.type) {
    case "advance":
      return "Next screen";
    case "endGame":
      return "End the game";
    case "bet":
      return `${company(action.companyId)} bets ${money(action.amount)} on ${company(action.on)}`;
    case "fire":
      // Described after it happened, so the coup is in the moments, not in who is CEO now.
      return state.moments.some(
        (m) =>
          m.kind === "fired" &&
          m.coup &&
          m.playerId === action.playerId &&
          m.companyId === action.companyId,
      )
        ? `${company(action.companyId)} ousts CEO ${name(action.playerId)} to ${company(action.to)}`
        : `${company(action.companyId)} fires ${name(action.playerId)} to ${company(action.to)}`;
    case "setCeo":
      return `${name(action.playerId)} becomes CEO of ${company(action.companyId)}`;
    case "treat":
      return `${TREATMENT[action.status]} for ${name(action.playerId)}`;
    case "setActivityName":
      return action.round === undefined
        ? `Activity: ${action.name}`
        : `${quarter(action.round)} activity: ${action.name}`;
    case "recordActivity":
      return "Record placings";
    case "skipActivity":
      return "Skip the activity";
    case "spin":
      return "Spin";
    case "forceStatus":
      return `Force ${statusInfo[action.status].label.toLowerCase()}: ${names(action.playerIds)}`;
    case "forceSpin":
      return `Force a spin: ${names(action.playerIds)}`;
    case "forceSlot":
      return `Rig ${name(action.playerId)}'s next spin: ${slots[action.slot].label}`;
    case "setRoundType":
      return `${quarter(action.round)} becomes ${roundTypes[action.roundType].label.toLowerCase()}`;
    case "cure":
      return `Cure ${name(action.playerId)}'s ${statusInfo[action.status].label.toLowerCase()}`;
    case "adjustCash":
      return `Adjust ${action.companyIds.map(company).join(", ")}: ${action.reason}`;
    case "movePlayer":
      return `Move ${name(action.playerId)} to ${company(action.companyId)}`;
    case "editPlayer":
      return `Edit ${name(action.playerId)}`;
    case "removePlayer":
      return `Remove ${name(action.playerId)}`;
  }
}

/** The few words that open a status story, with the state's names filled in. */
export function triggerLine(state: State, trigger: Trigger): string {
  return triggerText(
    trigger,
    (id) => state.players[id]?.name ?? id,
    (id) => state.companies[id]?.name ?? id,
  );
}
