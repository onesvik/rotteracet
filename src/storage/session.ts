import { act, undo, type Action, type Game, type State } from "../engine";
import type { LoadedGame, Saves } from "./saves";

export interface Snapshot {
  game: Game;
  state: State;
}

/**
 * One running game: applies the GM's actions, saves each one, and tells listeners
 * (the GM window, and later the TV channel). Framework-free; React reads it through
 * `subscribe` and `snapshot`.
 */
export class GameSession {
  private current: Snapshot;
  private listeners = new Set<(snapshot: Snapshot) => void>();
  private saving: Promise<void> = Promise.resolve();

  constructor(
    private readonly saves: Saves,
    readonly id: string,
    loaded: Pick<LoadedGame, "saved" | "state" | "skipped">,
  ) {
    // Drop actions that no longer replay, so the saved log matches the state.
    const game = loaded.saved.game;
    const kept = game.actions.length - loaded.skipped;
    this.current = { game: { ...game, actions: game.actions.slice(0, kept) }, state: loaded.state };
    if (loaded.skipped > 0) this.persist();
  }

  static async open(saves: Saves, id: string): Promise<GameSession | null> {
    const loaded = await saves.loadGame(id);
    return loaded ? new GameSession(saves, id, loaded) : null;
  }

  snapshot = (): Snapshot => this.current;

  subscribe = (listener: (snapshot: Snapshot) => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Applies an action. Throws a RuleError, and changes nothing, if it is not allowed. */
  dispatch(action: Action): void {
    this.set(act(this.current.game, this.current.state, action));
  }

  canUndo(): boolean {
    return this.current.game.actions.length > 0;
  }

  undo(): void {
    if (this.canUndo()) this.set(undo(this.current.game));
  }

  /** Resolves when every action so far is on disk. */
  flush(): Promise<void> {
    return this.saving;
  }

  private set(next: Snapshot): void {
    this.current = next;
    this.persist();
    for (const listener of this.listeners) listener(next);
  }

  private persist(): void {
    const { game, state } = this.current;
    // Saves run one after another, so an older log never overwrites a newer one.
    this.saving = this.saving
      .then(async () => {
        await this.saves.saveActions(this.id, game);
        if (state.screen === "end") await this.saves.finishGame(this.id, state);
      })
      .catch((error: unknown) => {
        // Keep the chain alive; the next action saves the whole log again.
        console.error("Saving the game failed", error);
      });
  }
}
