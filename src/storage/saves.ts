import {
  leaderboard,
  mvpRace,
  newGame,
  replayValid,
  type Game,
  type GameConfig,
  type State,
} from "../engine";
import { RotteracetDb, type FinalResult, type Profile, type SavedGame } from "./db";

/** Profiles from before the company pivot have no MVP count or best points. */
function normalize(stored: Profile): Profile {
  const old: Partial<Pick<Profile, "mvps" | "bestPoints">> = stored;
  return { ...stored, mvps: old.mvps ?? 0, bestPoints: old.bestPoints ?? null };
}

/**
 * Saves from before the company pivot had personal money and levels; their balance has no
 * offices. They stay listed but cannot be played.
 */
export function isOldRules(game: Game): boolean {
  return !("offices" in game.balance);
}

export function newId(): string {
  return crypto.randomUUID();
}

/** Profiles and saved games in IndexedDB. Every action is saved as soon as it happens. */
export class Saves {
  constructor(readonly db: RotteracetDb = new RotteracetDb()) {}

  // Profiles

  async listProfiles(): Promise<Profile[]> {
    const profiles = await this.db.profiles.orderBy("name").toArray();
    return profiles.map(normalize);
  }

  async createProfile(name: string, avatar: string): Promise<Profile> {
    const profile: Profile = {
      id: newId(),
      name: name.trim(),
      avatar,
      createdAt: Date.now(),
      gamesPlayed: 0,
      wins: 0,
      mvps: 0,
      bestPoints: null,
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
    return games.find((g) => g.finishedAt === null && !isOldRules(g.game)) ?? null;
  }

  /** null if there is no such game, or it was made by a version of the rules that is gone. */
  async loadGame(id: string): Promise<LoadedGame | null> {
    const saved = await this.db.games.get(id);
    if (!saved) return null;
    try {
      const { state, applied } = replayValid(saved.game);
      return { saved, state, skipped: saved.game.actions.length - applied };
    } catch {
      return null;
    }
  }

  async saveActions(id: string, game: Game): Promise<void> {
    await this.db.games.update(id, { game, updatedAt: Date.now() });
  }

  /** Records the result once, and adds the game to every player's profile. */
  async finishGame(id: string, state: State): Promise<void> {
    const winner = leaderboard(state)[0];
    const race = mvpRace(state);
    const mvp = race[0];
    if (!winner || !mvp) return;
    const result: FinalResult = {
      winnerId: winner.companyId,
      winnerName: state.companies[winner.companyId]?.name ?? "",
      value: winner.value,
      mvpId: mvp.playerId,
      mvpPoints: mvp.points,
    };
    await this.db.transaction("rw", this.db.games, this.db.profiles, async () => {
      const saved = await this.db.games.get(id);
      if (!saved || saved.finishedAt !== null) return;
      await this.db.games.update(id, { finishedAt: Date.now(), result });
      for (const standing of race) {
        const stored = await this.db.profiles.get(standing.playerId);
        const profile = stored && normalize(stored);
        if (!profile) continue;
        const won = state.players[standing.playerId]?.companyId === winner.companyId;
        await this.db.profiles.update(profile.id, {
          gamesPlayed: profile.gamesPlayed + 1,
          wins: profile.wins + (won ? 1 : 0),
          mvps: profile.mvps + (standing.rank === 1 ? 1 : 0),
          bestPoints: Math.max(profile.bestPoints ?? -Infinity, standing.points),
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
