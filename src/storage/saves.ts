import {
  leaderboard,
  newGame,
  replayValid,
  type Game,
  type GameConfig,
  type State,
} from "../engine";
import { RotteracetDb, type FinalStanding, type Profile, type SavedGame } from "./db";

export function newId(): string {
  return crypto.randomUUID();
}

/** Profiles and saved games in IndexedDB. Every action is saved as soon as it happens. */
export class Saves {
  constructor(readonly db: RotteracetDb = new RotteracetDb()) {}

  // Profiles

  listProfiles(): Promise<Profile[]> {
    return this.db.profiles.orderBy("name").toArray();
  }

  async createProfile(name: string, avatar: string): Promise<Profile> {
    const profile: Profile = {
      id: newId(),
      name: name.trim(),
      avatar,
      createdAt: Date.now(),
      gamesPlayed: 0,
      wins: 0,
      bestNetWorth: null,
    };
    await this.db.profiles.add(profile);
    return profile;
  }

  async updateProfile(id: string, changes: Partial<Pick<Profile, "name" | "avatar">>) {
    await this.db.profiles.update(id, changes);
  }

  async deleteProfile(id: string) {
    await this.db.profiles.delete(id);
  }

  // Games

  async createGame(name: string, config: GameConfig, seed = newId().slice(0, 8)) {
    const now = Date.now();
    const saved: SavedGame = {
      id: newId(),
      name: name.trim() || "Rotteracet",
      createdAt: now,
      updatedAt: now,
      finishedAt: null,
      game: newGame(config, seed),
      result: null,
    };
    await this.db.games.add(saved);
    return saved;
  }

  /** Newest first. */
  listGames(): Promise<SavedGame[]> {
    return this.db.games.orderBy("updatedAt").reverse().toArray();
  }

  /** The game to offer after a crash or reload: the newest one not finished. */
  async latestUnfinished(): Promise<SavedGame | null> {
    const games = await this.listGames();
    return games.find((g) => g.finishedAt === null) ?? null;
  }

  async loadGame(id: string): Promise<LoadedGame | null> {
    const saved = await this.db.games.get(id);
    if (!saved) return null;
    const { state, applied } = replayValid(saved.game);
    return { saved, state, skipped: saved.game.actions.length - applied };
  }

  async saveActions(id: string, game: Game): Promise<void> {
    await this.db.games.update(id, { game, updatedAt: Date.now() });
  }

  /** Records the final standings once, and adds the game to every player's profile. */
  async finishGame(id: string, state: State): Promise<void> {
    const result: FinalStanding[] = leaderboard(state);
    await this.db.transaction("rw", this.db.games, this.db.profiles, async () => {
      const saved = await this.db.games.get(id);
      if (!saved || saved.finishedAt !== null) return;
      await this.db.games.update(id, { finishedAt: Date.now(), result });
      for (const standing of result) {
        const profile = await this.db.profiles.get(standing.playerId);
        if (!profile) continue;
        await this.db.profiles.update(profile.id, {
          gamesPlayed: profile.gamesPlayed + 1,
          wins: profile.wins + (standing.rank === 1 ? 1 : 0),
          bestNetWorth: Math.max(profile.bestNetWorth ?? -Infinity, standing.netWorth),
        });
      }
    });
  }

  async deleteGame(id: string) {
    await this.db.games.delete(id);
  }

  /** A save as JSON, to move between browsers or keep as a backup. */
  async exportGame(id: string): Promise<string> {
    const saved = await this.db.games.get(id);
    if (!saved) throw new Error("No such game");
    return JSON.stringify(saved);
  }

  /** Imports a save as a new game, so it never overwrites one already here. */
  async importGame(json: string): Promise<SavedGame> {
    const parsed = JSON.parse(json) as Partial<SavedGame>;
    if (!parsed.game?.config || !Array.isArray(parsed.game.actions) || !parsed.game.seed) {
      throw new Error("This is not a Rotteracet save");
    }
    const saved: SavedGame = {
      id: newId(),
      name: parsed.name ?? "Imported game",
      createdAt: parsed.createdAt ?? Date.now(),
      updatedAt: Date.now(),
      finishedAt: parsed.finishedAt ?? null,
      game: parsed.game,
      result: parsed.result ?? null,
    };
    await this.db.games.add(saved);
    return saved;
  }
}

export interface LoadedGame {
  saved: SavedGame;
  state: State;
  /** Actions at the end of the log that no longer fit the rules and were left out. */
  skipped: number;
}
