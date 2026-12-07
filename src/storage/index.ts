import { Saves } from "./saves";

export type { FinalResult, Profile, SavedGame } from "./db";
export { RotteracetDb } from "./db";
export { isOldRules, newId, Saves, type LoadedGame } from "./saves";
export { GameSession, type Snapshot } from "./session";

/** The app's saves. */
export const saves = new Saves();

/** Asks the browser not to clear our data when disk space runs low. */
export async function keepData(): Promise<boolean> {
  try {
    return (await navigator.storage.persist()) || false;
  } catch {
    return false;
  }
}
