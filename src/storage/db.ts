import Dexie, { type EntityTable } from "dexie";
import type { Game } from "../engine";

/** A person who has played. Lives outside games; the id is reused as the player id. */
export interface Profile {
  id: string;
  name: string;
  /** An emoji, or a data URL for a photo. */
  avatar: string;
  createdAt: number;
  gamesPlayed: number;
  /** Games the player's company won. */
  wins: number;
  mvps: number;
  bestPoints: number | null;
}

/** How a finished game ended. */
export interface FinalResult {
  winnerId: string;
  winnerName: string;
  value: number;
  mvpId: string;
  mvpPoints: number;
}

export interface SavedGame {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  /** Set when the game reached the end-of-game screen. */
  finishedAt: number | null;
  /** The whole save: config, balance, seed and the action log. */
  game: Game;
  /** Set when the game ended. Saves from before the company pivot hold an older shape. */
  result: FinalResult | null;
}

export class RotteracetDb extends Dexie {
  profiles!: EntityTable<Profile, "id">;
  games!: EntityTable<SavedGame, "id">;

  constructor(name = "rotteracet") {
    super(name);
    this.version(1).stores({
      profiles: "id, name",
      games: "id, updatedAt",
    });
  }
}
