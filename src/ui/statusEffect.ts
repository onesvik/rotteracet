import { getPlayer, statusCost, type State, type StatusId } from "../engine";
import { money } from "./format";

const percent = (share: number) => `${Math.round(share * 100)}%`;
const rounds = (n: number | null) => (n === null ? "" : `, ${n} round${n === 1 ? "" : "s"} left`);

/** What a status does to this player, in a few words: "−$1,500 a round". */
export function statusEffect(state: State, playerId: string, status: StatusId): string {
  const { statuses, slots, xp } = state.balance;
  const { level = 1, roundsLeft = null } = getPlayer(state, playerId).statuses[status] ?? {};
  switch (status) {
    case "alcoholic":
    case "lifestyleInflation":
    case "sugarBaby":
      return `${money(-statusCost(state, playerId, status))} a round`;
    case "gambler":
      return `${percent(slots.stake * level)} of cash in the slot machine every round`;
    case "cryptoBro":
      return `${percent(statuses.cryptoShare * level)} of salary goes into DOGK`;
    case "doomscroller":
      return `drops ${level} place${level === 1 ? "" : "s"} in every activity`;
    case "burnout":
      return `XP ×${xp.burnoutFactor}${rounds(roundsLeft)}`;
    case "gym":
      return `+${xp.gymPerRound} XP a round${rounds(roundsLeft)}`;
    case "parent":
      return `−${percent(statuses.parentSalaryCut)} salary for good`;
  }
}

/** What treating a status is called: "Rehab", "Break up". */
export const TREATMENT: Partial<Record<StatusId, string>> = {
  alcoholic: "Rehab",
  gambler: "Gambling help",
  lifestyleInflation: "Debt counselling",
  sugarBaby: "Break up",
  cryptoBro: "Delete the app",
  burnout: "Sick leave",
  doomscroller: "Digital detox",
};
