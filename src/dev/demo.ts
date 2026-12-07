import { castVotes, companyDecisions, coupCall, STYLES } from "../../sim/bots";
import {
  allCompanies,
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
  const styles = Object.fromEntries(allCompanies(state).map((c) => [c.id, r.pick(STYLES)]));
  const play = (action: Action) => {
    if (check(state, action) !== null) return;
    step(state, action);
    actions.push(action);
  };
  const spinAll = () => {
    while (state.pendingSpins.length > 0) play({ type: "spin" });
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
      for (const company of allCompanies(state)) {
        const coup = coupCall(state, company.id, r);
        if (coup && check(state, coup) === null) {
          play(coup);
          castVotes(state, r).forEach(play);
          play({ type: "closeVote" });
          spinAll();
        }
      }
      for (const company of allCompanies(state)) {
        companyDecisions(state, company.id, styles[company.id] ?? "balanced", r).forEach(play);
        spinAll();
      }
    }
    const action = nextAutoAction(state);
    if (!action) break;
    play(action);
  }
  return { ...game, actions };
}
