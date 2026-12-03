import { createContext, useContext } from "react";
import type { Action, Available, Game, State } from "../engine";

export interface GameContextValue {
  game: Game;
  state: State;
  available: Available;
  /** Applies an action. Shows the rule that stopped it and returns false if not allowed. */
  dispatch: (action: Action) => boolean;
}

export const GameContext = createContext<GameContextValue | null>(null);

export function useGame(): GameContextValue {
  const value = useContext(GameContext);
  if (!value) throw new Error("useGame outside a game");
  return value;
}
