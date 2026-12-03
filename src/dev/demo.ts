import { ceoDecisions, playerDecisions, STYLES } from "../../sim/bots";
import {
  activePlayers,
  check,
  demoConfig,
  newGame,
  nextAutoAction,
  replay,
  rng,
  step,
  type Action,
  type Game,
  type GameConfig,
  type Screen,
} from "../engine";

/**
 * The demo game, played by bots up to a round and screen, so the UI can be checked at
 * any point of a game. Stops on arrival: spins and decisions waiting there are left for
 * the GM.
 */
export function playDemo(
  seed: string,
  round: number,
  screen: Screen,
  config: GameConfig = demoConfig(),
): Game {
  const game = newGame(config, seed);
  const state = replay(game);
  const actions: Action[] = [];
  const r = rng(seed, "demo");
  const styles = Object.fromEntries(activePlayers(state).map((p) => [p.id, r.pick(STYLES)]));
  const play = (action: Action) => {
    if (check(state, action) !== null) return;
    step(state, action);
    actions.push(action);
  };

  let decided = -1;
  for (let i = 0; i < 5_000 && state.screen !== "end"; i++) {
    if (state.round === round && state.screen === screen) break;
    if (
      state.screen === "decisions" &&
      decided !== state.round &&
      state.pendingSpins.length === 0
    ) {
      decided = state.round;
      for (const p of activePlayers(state)) {
        playerDecisions(state, p.id, styles[p.id] ?? "balanced", r).forEach(play);
      }
      for (const company of Object.values(state.companies)) {
        ceoDecisions(state, company.id, r).forEach(play);
      }
    }
    const action = nextAutoAction(state);
    if (!action) break;
    play(action);
  }
  return { ...game, actions };
}
