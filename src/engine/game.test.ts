import { describe, expect, it } from "vitest";
import type { Action } from "./actions";
import { nextAutoAction } from "./autoplay";
import { demoConfig, partyConfig } from "./demo";
import { act, newGame, replay, undo } from "./game";
import { cashHistory, currentRecord, lastPlaced, leaderboard, members } from "./queries";
import { recapSteps } from "./recap";
import { advanceBlockers, availableActions, check, fireDestinations } from "./rules";
import type { Game, GameConfig, Screen, State, StatusId } from "./types";
import { slotWeights } from "./wheel";

/** Three teams: rats (kari, ola, per), moles (nora, emil, sara), pigeons (ida, jonas, maja). */
function threeTeams(): GameConfig {
  const base = demoConfig();
  return {
    ...base,
    players: [
      ...base.players,
      { id: "ida", name: "Ida", avatar: "🐶" },
      { id: "jonas", name: "Jonas", avatar: "🐼" },
      { id: "maja", name: "Maja", avatar: "🐨" },
    ],
    companies: [
      ...base.companies,
      { id: "pigeons", name: "Pigeon Partners", members: ["ida", "jonas", "maja"], ceo: "maja" },
    ],
  };
}

type Run = { game: Game; state: State };

function start(config: GameConfig = threeTeams(), seed = "test"): Run {
  const game = newGame(config, seed);
  return { game, state: replay(game) };
}

function run({ game, state }: Run, ...actions: Action[]): Run {
  for (const action of actions) ({ game, state } = act(game, state, action));
  return { game, state };
}

/** Runs the auto GM until `stop` returns true or the game ends. */
function playUntil(from: Run, stop: (state: State) => boolean = () => false): Run {
  let { game, state } = from;
  for (let i = 0; i < 2_000 && !stop(state); i++) {
    const action = nextAutoAction(state);
    if (!action) break;
    ({ game, state } = act(game, state, action));
  }
  return { game, state };
}

const at = (round: number, screen: Screen) => (s: State) =>
  s.round === round && s.screen === screen;

const cash = (s: State, id: string) => s.companies[id]?.cash ?? NaN;
const advance: Action = { type: "advance" };
const spin: Action = { type: "spin" };
const skip: Action = { type: "skipActivity" };
const placings = (order: string[]): Action => ({
  type: "recordActivity",
  placings: Object.fromEntries(order.map((id, i) => [id, i + 1])),
});
const give = (playerId: string, status: StatusId): Action => ({
  type: "forceStatus",
  playerIds: [playerId],
  status,
  trigger: null,
});

describe("a game", () => {
  it("starts before the first activity with the starting cash", () => {
    const { state } = start();
    expect(state.screen).toBe("decisions");
    expect(cash(state, "rats")).toBe(1_000);
  });

  it("plays to the end, and the ledger explains every dollar", () => {
    for (const config of [demoConfig(), partyConfig()]) {
      const { state } = playUntil(start(config));
      expect(state.screen).toBe("end");
      for (const c of Object.values(state.companies)) {
        const ledger = state.ledger.filter((e) => e.companyId === c.id);
        expect(c.cash).toBe(config.startingCash + ledger.reduce((s, e) => s + e.amount, 0));
        expect(cashHistory(state, c.id).at(-1)).toBe(c.cash);
      }
      expect(leaderboard(state)[0]?.rank).toBe(1);
    }
  });

  it("replays to the same state, and undo drops the last action", () => {
    const played = playUntil(start(), at(3, "recap"));
    expect(replay(played.game)).toEqual(played.state);
    const back = undo(played.game);
    expect(back.game.actions).toHaveLength(played.game.actions.length - 1);
  });
});

describe("prize money", () => {
  it("pays first $300, last nothing and the middle between", () => {
    const r = run(start(), advance, placings(["moles", "rats", "pigeons"]), spin, advance);
    const prizes = r.state.ledger.filter((e) => e.kind === "prize");
    expect(prizes.map((e) => [e.companyId, e.amount])).toEqual([
      ["rats", 150],
      ["moles", 300],
    ]);
  });

  it("lets tied teams share the better prize", () => {
    const r = run(
      start(),
      advance,
      { type: "recordActivity", placings: { rats: 1, moles: 1, pigeons: 3 } },
      spin,
      advance,
    );
    expect(cash(r.state, "rats")).toBe(1_300);
    expect(cash(r.state, "moles")).toBe(1_300);
  });

  it("doubles in the final round", () => {
    const config = { ...threeTeams(), rounds: [{ type: "final" as const }] };
    const r = run(start(config), advance, placings(["rats", "moles", "pigeons"]), spin, advance);
    expect(cash(r.state, "rats")).toBe(1_600);
  });
});

describe("bets", () => {
  it("takes the stake now and pays three times back when the team wins", () => {
    let r = run(start(), { type: "bet", companyId: "rats", on: "moles", amount: 200 });
    expect(cash(r.state, "rats")).toBe(800);
    r = run(r, advance, placings(["moles", "pigeons", "rats"]), spin, advance);
    // 800 + 600 back; last place pays nothing.
    expect(cash(r.state, "rats")).toBe(1_400);
    expect(recapSteps(r.state, 0).map((s) => s.kind)).toContain("bets");
  });

  it("pays twice back with only two teams", () => {
    let r = run(start(demoConfig()), { type: "bet", companyId: "rats", on: "moles", amount: 100 });
    r = run(r, advance, placings(["moles", "rats"]), spin, advance);
    expect(cash(r.state, "rats")).toBe(1_100);
  });

  it("refunds the stake when the activity is skipped", () => {
    let r = run(start(), { type: "bet", companyId: "rats", on: "moles", amount: 100 });
    r = run(r, advance, skip, advance);
    expect(cash(r.state, "rats")).toBe(1_000);
  });

  it("is never on your own team, once a round, and only what the team has", () => {
    const { state } = start();
    expect(check(state, { type: "bet", companyId: "rats", on: "rats", amount: 10 })).toMatch(
      /itself/,
    );
    expect(check(state, { type: "bet", companyId: "rats", on: "moles", amount: 5_000 })).toMatch(
      /cash/,
    );
    const r = run(start(), { type: "bet", companyId: "rats", on: "moles", amount: 10 });
    const again = { type: "bet", companyId: "rats", on: "pigeons", amount: 10 } as const;
    expect(check(r.state, again)).not.toBeNull();
  });
});

describe("the wheel after an activity", () => {
  it("spins every player of the first and the last team, nobody in the middle", () => {
    const r = run(start(), advance, placings(["rats", "moles", "pigeons"]));
    const spins = r.state.pendingSpins;
    const first = spins.filter((s) => s.trigger.kind === "firstPlace").map((s) => s.playerId);
    const last = spins.filter((s) => s.trigger.kind === "lastPlace").map((s) => s.playerId);
    expect(first).toEqual(["kari", "ola", "per"]);
    expect(last).toEqual(["ida", "jonas", "maja"]);
    expect(advanceBlockers(r.state)).toContain("Spin the wheel first");
  });

  it("spins the winning team first, then the losing team, each with its team", () => {
    // The last team is entered first: the spin still starts with the winners.
    const r = run(start(), advance, {
      type: "recordActivity",
      placings: { pigeons: 3, moles: 2, rats: 1 },
    });
    const after = run(r, spin).state.moments.flatMap((m) => (m.kind === "spin" ? [m] : []));
    expect(after.map((m) => m.trigger.kind)).toEqual([
      ...Array<string>(3).fill("firstPlace"),
      ...Array<string>(3).fill("lastPlace"),
    ]);
    expect(after.map((m) => m.companyId)).toEqual([
      ...Array<string>(3).fill("rats"),
      ...Array<string>(3).fill("pigeons"),
    ]);
  });

  it("spins nobody when every team ties", () => {
    const r = run(start(), advance, {
      type: "recordActivity",
      placings: { rats: 1, moles: 1, pigeons: 1 },
    });
    expect(r.state.pendingSpins).toEqual([]);
  });

  it("never lands on a status the player already has", () => {
    const r = run(start(), give("kari", "alcoholic"));
    const weights = slotWeights(r.state, "kari", { kind: "firstPlace" });
    expect(weights.find((w) => w.value === "alcoholic")?.weight).toBe(0);
    expect(weights.find((w) => w.value === "gambler")?.weight).toBeGreaterThan(0);
  });

  it("pays a gym arc in the next three results, and the lottery at once", () => {
    let r = run(
      start(),
      { type: "forceSpin", playerIds: ["kari", "ola"] },
      { type: "forceSlot", playerId: "kari", slot: "gym" },
      { type: "forceSlot", playerId: "ola", slot: "lottery" },
      spin,
    );
    expect(cash(r.state, "rats")).toBe(1_000 + 150);
    expect(
      slotWeights(r.state, "kari", { kind: "lastPlace" }).find((w) => w.value === "gym")?.weight,
    ).toBe(0);
    for (let i = 0; i < 5; i++) {
      r = run(r, advance, skip, advance);
      r = run(
        r,
        { type: "setRoundType", round: r.state.round + 1, roundType: "standard" },
        advance,
      );
    }
    const gym = r.state.ledger.filter((e) => e.kind === "gym");
    expect(gym.map((e) => e.round)).toEqual([1, 2, 3]);
    expect(gym.every((e) => e.amount === 30 && e.companyId === "rats")).toBe(true);
  });

  it("cures the most expensive habit with therapy", () => {
    const r = run(
      start(),
      give("kari", "alcoholic"),
      give("kari", "doomscroller"),
      { type: "forceSpin", playerIds: ["kari"] },
      { type: "forceSlot", playerId: "kari", slot: "therapy" },
      spin,
    );
    expect(Object.keys(r.state.players.kari?.statuses ?? {})).toEqual(["alcoholic"]);
  });

  it("makes the next bad slot miss after therapy with nothing to cure", () => {
    let r = run(
      start(),
      { type: "forceSpin", playerIds: ["ola"] },
      { type: "forceSlot", playerId: "ola", slot: "therapy" },
      spin,
    );
    expect(r.state.players.ola?.immune).toBe(true);
    for (let i = 0; i < 30 && r.state.players.ola?.immune; i++) {
      r = run(r, { type: "forceSpin", playerIds: ["ola"] }, spin);
    }
    const missed = r.state.moments.find((m) => m.kind === "spin" && m.immune);
    expect(missed).toMatchObject({ slot: "nothing" });
    expect(r.state.players.ola?.statuses).toEqual({});
  });
});

describe("statuses", () => {
  it("cost from the next results, and a gambler plays the slot machine", () => {
    let r = run(start(), give("kari", "alcoholic"), give("ola", "gambler"), advance, skip, advance);
    expect(cash(r.state, "rats")).toBe(1_000);
    r = run(r, advance, advance, skip, advance);
    const slots = r.state.moments.filter((m) => m.kind === "slots");
    expect(slots).toHaveLength(1);
    const won = slots[0]?.kind === "slots" ? slots[0].amount : 0;
    expect(cash(r.state, "rats")).toBe(1_000 - 30 + won);
  });

  it("charge a doomscroller's team from the next round's results", () => {
    let r = run(start(), give("kari", "doomscroller"), advance, skip, advance, advance);
    r = run(r, advance, placings(["rats", "moles", "pigeons"]));
    expect(r.state.rounds[1]?.companyPlaces).toEqual({ rats: 1, moles: 2, pigeons: 3 });
    r = run(r, spin, advance);
    expect(cash(r.state, "rats")).toBe(1_000 + 300 - 40);
  });

  it("cost about three rounds to cure", () => {
    let r = run(start(), give("kari", "sugarBaby"));
    expect(availableActions(r.state).companies.rats).toContain("treat");
    r = run(r, { type: "treat", playerId: "kari", status: "sugarBaby" });
    expect(cash(r.state, "rats")).toBe(850);
    expect(r.state.players.kari?.statuses).toEqual({});
  });
});

describe("firing", () => {
  it("is free and sends the player where the team says, statuses and all, to spin", () => {
    let r = run(start(), give("kari", "alcoholic"));
    r = run(r, { type: "fire", companyId: "rats", playerId: "kari", to: "pigeons" });
    expect(cash(r.state, "rats")).toBe(1_000);
    expect(r.state.players.kari?.companyId).toBe("pigeons");
    expect(r.state.players.kari?.statuses.alcoholic).toBeDefined();
    expect(r.state.pendingSpins).toEqual([
      { playerId: "kari", trigger: { kind: "fired", by: "rats" } },
    ]);
    const again = { type: "fire", companyId: "rats", playerId: "ola", to: "moles" } as const;
    expect(check(r.state, again)).not.toBeNull();
  });

  it("keeps teams at two or more and at most two apart", () => {
    const config = threeTeams();
    config.companies = [
      { id: "rats", name: "Rat Capital", members: ["kari", "ola"], ceo: "ola" },
      {
        id: "moles",
        name: "Mole Industries",
        members: ["nora", "emil", "sara", "per"],
        ceo: "sara",
      },
      { id: "pigeons", name: "Pigeon Partners", members: ["ida", "jonas", "maja"], ceo: "maja" },
    ];
    const { state } = start(config);
    const dest = (id: string) =>
      fireDestinations(
        state,
        state.companies[id] ?? { id, name: id, ticker: id, cash: 0, ceoId: null },
      ).map((c) => c.id);
    expect(dest("rats")).toEqual([]);
    expect(dest("moles")).toEqual(["rats", "pigeons"]);
  });

  it("lets the team in last place pick where the fired go", () => {
    let r = start();
    expect(lastPlaced(r.state)).toEqual([]);
    r = run(r, advance, placings(["rats", "moles", "pigeons"]), spin, advance, advance);
    expect(lastPlaced(r.state)).toEqual(["pigeons"]);
    // A bet during trading does not change who is last.
    r = run(r, { type: "bet", companyId: "rats", on: "moles", amount: 1_200 });
    expect(lastPlaced(r.state)).toEqual(["pigeons"]);
  });

  it("ousts the CEO in a coup, and the team needs a new one before going on", () => {
    let r = run(start(), { type: "fire", companyId: "rats", playerId: "per", to: "moles" }, spin);
    expect(r.state.companies.rats?.ceoId).toBeNull();
    expect(r.state.moments.find((m) => m.kind === "fired")).toMatchObject({ coup: true });
    expect(advanceBlockers(r.state)).toEqual(["Rat Capital must pick a CEO"]);
    expect(check(r.state, { type: "setCeo", companyId: "rats", playerId: "per" })).toMatch(
      /not in Rat Capital/,
    );
    r = run(r, { type: "setCeo", companyId: "rats", playerId: "ola" });
    expect(r.state.companies.rats?.ceoId).toBe("ola");
    expect(advanceBlockers(r.state)).toEqual([]);
  });

  it("is a must for every team in a layoff round", () => {
    const config = { ...threeTeams(), rounds: [{ type: "layoffs" as const }] };
    let r = start(config);
    expect(advanceBlockers(r.state)[0]).toMatch(/must fire someone \(layoffs\)/);
    r = run(
      r,
      { type: "fire", companyId: "rats", playerId: "kari", to: "moles" },
      { type: "fire", companyId: "moles", playerId: "nora", to: "pigeons" },
      { type: "fire", companyId: "pigeons", playerId: "ida", to: "rats" },
      spin,
    );
    expect(advanceBlockers(r.state)).toEqual([]);
    expect(members(r.state, "rats").map((p) => p.id)).toEqual(["ola", "per", "ida"]);
  });
});

describe("GM powers", () => {
  it("change a later round's type, and this one only before the activity", () => {
    let r = start();
    expect(check(r.state, { type: "setRoundType", round: 0, roundType: "layoffs" })).toBeNull();
    r = run(r, advance);
    expect(check(r.state, { type: "setRoundType", round: 0, roundType: "layoffs" })).toMatch(
      /before the activity/,
    );
    r = run(r, { type: "setRoundType", round: 4, roundType: "standard" });
    expect(r.state.roundTypes[4]).toBe("standard");
  });

  it("give each round the next activity on the list, unless the GM names it", () => {
    const config = { ...threeTeams(), rounds: [], activities: ["Beer pong", "Flip cup", "Quiz"] };
    const play: Action[] = [advance, placings(["rats", "moles", "pigeons"]), spin, advance];
    let r = start(config);
    expect(currentRecord(r.state).activityName).toBe("Beer pong");
    // Swapped for the quiz: beer pong is still to play, so it comes next.
    r = run(r, { type: "setActivityName", name: "Quiz" }, ...play, advance);
    expect(currentRecord(r.state).activityName).toBe("Beer pong");
    r = run(r, ...play, { type: "setActivityName", name: "Stafett", round: 2 }, advance);
    expect(currentRecord(r.state).activityName).toBe("Stafett");
    r = run(r, ...play, advance);
    expect(currentRecord(r.state).activityName).toBe("Flip cup");
    expect(check(r.state, { type: "setActivityName", name: "X", round: 9 })).toMatch(/next one/);
  });

  it("pick each next round as the game goes, until a final round", () => {
    const config = { ...threeTeams(), rounds: [] };
    let r = start(config);
    const play: Action[] = [advance, placings(["rats", "moles", "pigeons"]), spin, advance];
    expect(check(r.state, { type: "setRoundType", round: 2, roundType: "final" })).toMatch(
      /next one/,
    );
    r = run(r, ...play, { type: "setRoundType", round: 1, roundType: "layoffs" }, advance);
    expect(r.state.round).toBe(1);
    expect(r.state.roundTypes).toEqual(["standard", "layoffs"]);
    r = run(r, { type: "setRoundType", round: 1, roundType: "final" }, ...play, advance);
    expect(r.state.screen).toBe("end");
  });
});
