import { businesses } from "../content/businesses";
import { lifestyles, roundTypes } from "../content/rounds";
import { slots, statusInfo } from "../content/wheel";
import type { Action, State } from "../engine";
import { money } from "../ui/format";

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
    case "nudge":
      return `Nudge ${action.ticker}: ${action.nudge ?? "none"}`;
    case "babyChoice":
      return `${name(action.playerId)}: ${action.choice === "hush" ? "hush money" : "raise the child"}`;
    case "setActivityName":
      return `Activity: ${action.name}`;
    case "recordActivity":
      return "Record placings";
    case "skipActivity":
      return "Skip the activity";
    case "awardTrophy":
      return `Trophy "${action.name}" to ${names(action.winners)}`;
    case "spin":
      return "Spin";
    case "markDone":
      return `${name(action.playerId)} ${action.done ? "done" : "not done"}`;
    case "buyStock":
      return `${name(action.playerId)} buys ${money(action.amount)} ${action.ticker}`;
    case "sellStock":
      return `${name(action.playerId)} sells ${action.amount === "all" ? "all" : money(action.amount)} ${action.ticker}`;
    case "buyBusiness":
      return `${name(action.playerId)} buys a ${businesses[action.business].noun}`;
    case "sellBusiness":
      return `${name(action.playerId)} sells a business`;
    case "setLifestyle":
      return `${name(action.playerId)} moves to a ${lifestyles[action.lifestyle].label.toLowerCase()}`;
    case "treat":
      return `${name(action.playerId)} treats ${statusInfo[action.status].label.toLowerCase()}`;
    case "callVote":
      return `${name(action.challengerId)} calls a vote`;
    case "castVote":
      return `${name(action.voterId)} votes ${action.inFavour ? "yes" : "no"}`;
    case "closeVote":
      return "Close the vote";
    case "splitBonus":
      return `${company(action.companyId)} splits the bonus`;
    case "investTreasury":
      return `${company(action.companyId)} buys ${money(action.amount)} ${action.ticker}`;
    case "divestTreasury":
      return `${company(action.companyId)} sells ${action.amount === "all" ? "all" : money(action.amount)} ${action.ticker}`;
    case "fire":
      return `${company(action.companyId)} fires ${name(action.playerId)}`;
    case "hire":
      return `${company(action.companyId)} hires ${name(action.playerId)}`;
    case "offer":
      return `${company(action.companyId)} offers ${name(action.playerId)} ${money(action.signOn)} (${action.accepted ? "yes" : "no"})`;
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
      return `Round ${action.round + 1} becomes ${roundTypes[action.roundType].label.toLowerCase()}`;
    case "cure":
      return `Cure ${name(action.playerId)}'s ${statusInfo[action.status].label.toLowerCase()}`;
    case "adjust":
      return `Adjust ${names(action.playerIds)}: ${action.reason}`;
    case "editPlayer":
      return `Edit ${name(action.playerId)}`;
    case "removePlayer":
      return `Remove ${name(action.playerId)}`;
  }
}
