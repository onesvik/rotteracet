import type { Action } from "./actions";
import { defaultBalance, type Balance } from "./balance";
import { createState } from "./flow";
import { RuleError } from "./queries";
import { reduce } from "./reducer";
import { check } from "./rules";
import type { Game, GameConfig, State } from "./types";

export function newGame(config: GameConfig, seed: string, balance: Balance = defaultBalance): Game {
  const game: Game = { config, balance: structuredClone(balance), seed, actions: [] };
  createState(game.config, game.balance, game.seed); // validates the config
  return game;
}

/** Rebuilds the state from the start. Throws if a logged action is no longer valid. */
export function replay(game: Game): State {
  const state = createState(structuredClone(game.config), game.balance, game.seed);
  game.actions.forEach((action, index) => {
    const reason = check(state, action);
    if (reason !== null) throw new RuleError(`Action ${index} (${action.type}): ${reason}`);
    reduce(state, action);
  });
  return state;
}

/**
 * Replays as far as the log stays valid. A save from an older version whose rules have
 * since changed still loads up to the first action that no longer fits.
 */
export function replayValid(game: Game): { state: State; applied: number } {
  const state = createState(structuredClone(game.config), game.balance, game.seed);
  let applied = 0;
  for (const action of game.actions) {
    if (check(state, action) !== null) break;
    reduce(state, action);
    applied++;
  }
  return { state, applied };
}

/** Applies one action to the state in place. For simulations that do not need history. */
export function step(state: State, action: Action): void {
  const reason = check(state, action);
  if (reason !== null) throw new RuleError(reason);
  reduce(state, action);
}

/** Applies one action and returns a new state; the old one is untouched. */
export function apply(state: State, action: Action): State {
  const reason = check(state, action);
  if (reason !== null) throw new RuleError(reason);
  const next = structuredClone(state);
  reduce(next, action);
  return next;
}

/** Applies an action to a game: the new action log and its state. */
export function act(game: Game, state: State, action: Action): { game: Game; state: State } {
  return { game: { ...game, actions: [...game.actions, action] }, state: apply(state, action) };
}

/** Drops the last action and replays. */
export function undo(game: Game): { game: Game; state: State } {
  const previous = { ...game, actions: game.actions.slice(0, -1) };
  return { game: previous, state: replay(previous) };
}
