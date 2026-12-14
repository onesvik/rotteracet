import { getPlayer, statusCost, tierScale, companyOf, type State, type StatusId } from "../engine";
import { money } from "./format";

const percent = (share: number) => `${Math.round(share * 100)}%`;
const rounds = (n: number | null) => (n === null ? "" : `, ${n} round${n === 1 ? "" : "s"} left`);

/** What a status does to this player and their company, in a few words: "−$3,000 a round". */
export function statusEffect(state: State, playerId: string, status: StatusId): string {
  const { statuses, slots, baby } = state.balance;
  const { level = 1, roundsLeft = null } = getPlayer(state, playerId).statuses[status] ?? {};
  switch (status) {
    case "alcoholic":
    case "sugarBaby":
      return `${money(-statusCost(state, playerId, status))} a round`;
    case "parent":
      return `${money(-statusCost(state, playerId, status))} a round, −${percent(baby.parentRevenueCut)} revenue as CEO`;
    case "gambler":
      return `${percent(slots.stake * level)} of cash in the slot machine every round`;
    case "cryptoBro": {
      const amount = statuses.crypto * level * tierScale(state, companyOf(state, playerId));
      return `${money(amount)} into another company's stock every round`;
    }
    case "doomscroller":
      return `−${percent(statuses.doomscroll * level)} of the company's revenue every round`;
    case "burnout":
      return `drags the stock down${rounds(roundsLeft)}`;
    case "gym":
      return `climbs a place in individual activities${rounds(roundsLeft)}`;
  }
}

/** What treating a status is called: "Rehab", "Break up". */
export const TREATMENT: Partial<Record<StatusId, string>> = {
  alcoholic: "Rehab",
  gambler: "Gambling help",
  sugarBaby: "Break up",
  cryptoBro: "Delete the app",
  burnout: "Sick leave",
  doomscroller: "Digital detox",
};
