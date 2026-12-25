import { statusInfo } from "../content/wheel";
import type { StatusId } from "../engine";

/** What a status does to the player's team, in a few words: "−$30 every round". */
export function statusEffect(status: StatusId): string {
  return statusInfo[status].effect;
}

/** What curing a status is called: "Rehab", "Break up". */
export const TREATMENT: Record<StatusId, string> = {
  alcoholic: "Rehab",
  sugarBaby: "Break up",
  doomscroller: "Digital detox",
  gambler: "Gambling help",
};
