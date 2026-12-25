import {
  allCompanies,
  check,
  cureCost,
  demoConfig,
  firable,
  fireDestinations,
  members,
  newGame,
  nextAutoAction,
  replay,
  rng,
  step,
  STATUSES,
  type Action,
  type Game,
  type GameConfig,
  type Screen,
} from "../engine";

/**
 * The demo game, played by bots up to a round and screen, so the UI can be checked at
 * any point of a game. Teams now and then fire or cure a member with a habit; the auto GM
 * does the rest. Stops on arrival: spins waiting there are left for the GM.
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
      const r = rng(seed, "demo", state.round);
      for (const company of allCompanies(state)) {
        const habit = members(state, company.id).find((p) => Object.keys(p.statuses).length > 0);
        if (!habit) continue;
        const to = r.pick([...fireDestinations(state, company), null]);
        if (to && firable(state, company).length > 0 && r.chance(0.5)) {
          play({ type: "fire", companyId: company.id, playerId: habit.id, to: to.id });
        } else {
          const status = STATUSES.find((s) => habit.statuses[s]);
          if (status && company.cash >= cureCost(state, status) && r.chance(0.4)) {
            play({ type: "treat", playerId: habit.id, status });
          }
        }
      }
      continue;
    }
    const action = nextAutoAction(state);
    if (!action) break;
    play(action);
  }
  return { ...game, actions };
}
