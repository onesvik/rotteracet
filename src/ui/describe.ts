import { businesses } from "../content/businesses";
import { activityModes, offices, roundTypes } from "../content/rounds";
import { slots, statusInfo, triggerText } from "../content/wheel";
import type { Action, State, Trigger } from "../engine";
import { money, quarter } from "./format";

/** One line per logged action, for the undo button and the history list. */
export function describeAction(action: Action, state: State): string {
  const name = (id: string) => state.players[id]?.name ?? id;
  const names = (ids: string[]) => ids.map(name).join(", ");
  const company = (id: string) => state.companies[id]?.name ?? id;
  const ticker = (id: string) => `$${state.companies[id]?.ticker ?? id}`;
  switch (action.type) {
    case "advance":
      return "Next screen";
    case "endGame":
      return "End the game";
    case "nudge":
      return `Nudge ${ticker(action.stock)}: ${action.nudge ?? "none"}`;
    case "babyChoice":
      return `${name(action.playerId)}: ${action.choice === "hush" ? "hush money" : "raise the child"}`;
    case "setActivityName":
      return `Activity: ${action.name}`;
    case "setActivityMode":
      return `${activityModes[action.mode].label} activity`;
    case "recordActivity":
      return "Record placings";
    case "skipActivity":
      return "Skip the activity";
    case "awardTrophy":
      return `Trophy "${action.name}" to ${names(action.winners)}`;
    case "spin":
      return "Spin";
    case "buyStock":
      return `${company(action.companyId)} goes ${action.side} ${ticker(action.stock)} for ${money(action.amount)}`;
    case "sellStock":
      return `${company(action.companyId)} closes ${action.amount === "all" ? "all" : money(action.amount)} of its ${action.side} ${ticker(action.stock)}`;
    case "buyBusiness":
      return `${company(action.companyId)} buys a ${businesses[action.business].noun}`;
    case "sellBusiness":
      return `${company(action.companyId)} sells a business`;
    case "moveOffice":
      return `${company(action.companyId)} moves to a ${offices[action.office].label.toLowerCase()}`;
    case "treat":
      return `${name(action.playerId)} gets ${statusInfo[action.status].label.toLowerCase()} treated`;
    case "fire":
      return `${company(action.companyId)} fires ${name(action.playerId)}`;
    case "splitBonus":
      return `${company(action.companyId)} splits the bonus`;
    case "offer":
      return `${company(action.companyId)} offers ${name(action.playerId)} ${money(action.amount)} (${action.accepted ? "yes" : "no"})`;
    case "stageCoup":
      return `${name(action.challengerId)} stages a coup`;
    case "castVote":
      return `${name(action.voterId)} votes ${action.inFavour ? "yes" : "no"}`;
    case "closeVote":
      return "Close the vote";
    case "pickCeo":
      return `${name(action.playerId)} becomes CEO of ${company(action.companyId)}`;
    case "forceStatus":
      return `Force ${statusInfo[action.status].label.toLowerCase()}: ${names(action.playerIds)}`;
    case "forceSpin":
      return `Force a ${action.wheel} spin: ${names(action.playerIds)}`;
    case "forceSlot":
      return `Rig ${name(action.playerId)}'s next spin: ${slots[action.slot].label}`;
    case "forceBaby":
      return `Force a secret baby: ${name(action.playerId)}`;
    case "forceBankrupt":
      return "Force a bankruptcy";
    case "setRoundType":
      return `${quarter(action.round)} becomes ${roundTypes[action.roundType].label.toLowerCase()}`;
    case "cure":
      return `Cure ${name(action.playerId)}'s ${statusInfo[action.status].label.toLowerCase()}`;
    case "adjustCash":
      return `Adjust ${action.companyIds.map(company).join(", ")}: ${action.reason}`;
    case "adjustPoints":
      return `Adjust ${names(action.playerIds)}'s points: ${action.reason}`;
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
