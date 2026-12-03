import { describe, expect, it } from "vitest";
import type { Action } from "./actions";
import { nextAutoAction } from "./autoplay";
import { defaultBalance } from "./balance";
import { demoConfig } from "./demo";
import { babyChance } from "./flow";
import { act, apply, newGame, replay, undo } from "./game";
import { leaderboard, livingCosts, netWorth, price, roleOf, salaryOf } from "./queries";
import { recapSteps } from "./recap";
import { availableActions, check } from "./rules";
import type { Game, Screen, State } from "./types";

function start(seed = "test") {
  const game = newGame(demoConfig(), seed);
  return { game, state: replay(game) };
}

/** Runs the auto GM until `stop` returns true or the game ends. */
function playUntil(
  run: { game: Game; state: State },
  stop: (state: State) => boolean = () => false,
) {
  let { game, state } = run;
  for (let i = 0; i < 2_000 && !stop(state); i++) {
    const action = nextAutoAction(state);
    if (!action) break;
    ({ game, state } = act(game, state, action));
  }
  return { game, state };
}

function at(round: number, screen: Screen) {
  return (state: State) => state.round === round && state.screen === screen;
}

function run(game: Game, state: State, ...actions: Action[]) {
  for (const action of actions) ({ game, state } = act(game, state, action));
  return { game, state };
}

describe("a full game", () => {
  const { game, state } = playUntil(start());

  it("reaches the end", () => {
    expect(state.screen).toBe("end");
    expect(state.round).toBe(9);
  });

  it("replays to the same state", () => {
    expect(replay(game)).toEqual(state);
  });

  it("keeps cash equal to starting cash plus the ledger", () => {
    for (const p of Object.values(state.players)) {
      const ledger = state.ledger.filter((e) => e.playerId === p.id);
      expect(p.cash).toBe(10_000 + ledger.reduce((sum, e) => sum + e.amount, 0));
    }
  });

  it("only moves money in whole dollars", () => {
    expect(state.ledger.every((e) => Number.isInteger(e.amount))).toBe(true);
  });

  it("settles everything into cash", () => {
    for (const p of Object.values(state.players)) {
      expect(p.holdings).toEqual({});
      expect(p.businesses).toEqual([]);
      expect(netWorth(state, p.id)).toBe(p.cash);
    }
    expect(leaderboard(state)[0]?.rank).toBe(1);
  });

  it("taxes salaries and the richest players", () => {
    const steps = state.rounds.flatMap((_, round) => recapSteps(state, round));
    expect(steps.some((s) => s.kind === "incomeTax")).toBe(true);
    expect(steps.some((s) => s.kind === "wealthTax")).toBe(true);
    expect(
      steps.flatMap((s) => (s.kind.endsWith("Tax") ? s.entries : [])).every((e) => e.amount < 0),
    ).toBe(true);
  });

  it("makes a CEO in every company", () => {
    expect(state.moments.filter((m) => m.kind === "newCeo").length).toBeGreaterThanOrEqual(2);
  });
});

describe("flow", () => {
  it("blocks the activity screen until placings are entered", () => {
    const { game, state } = playUntil(start(), at(0, "activity"));
    expect(check(state, { type: "advance" })).toMatch(/placings/);
    const skipped = run(game, state, { type: "skipActivity" });
    expect(check(skipped.state, { type: "advance" })).toBeNull();
  });

  it("spins last place on the failure wheel and first place on the success wheel", () => {
    const { game, state } = playUntil(start(), at(0, "activity"));
    const placed = run(game, state, {
      type: "recordActivity",
      mode: "player",
      placings: { kari: 1, ola: 2, per: 3, nora: 4, emil: 5, sara: 6 },
    });
    expect(placed.state.pendingSpins).toEqual([
      { playerId: "sara", trigger: { kind: "lastPlace" } },
      { playerId: "kari", trigger: { kind: "firstPlace" } },
    ]);
    expect(availableActions(placed.state).canAdvance).toBe(false);
    const spun = run(placed.game, placed.state, { type: "spin" });
    const spins = spun.state.moments.filter((m) => m.kind === "spin");
    expect(spins.map((m) => [m.playerId, m.wheel])).toEqual([
      ["sara", "failure"],
      ["kari", "success"],
    ]);
    expect(availableActions(spun.state).canAdvance).toBe(true);
  });

  it("spins only the CEO of a winning company", () => {
    const { game, state } = playUntil(
      start(),
      (s) => s.screen === "activity" && Object.values(s.companies).every((c) => c.ceoId !== null),
    );
    const [winner, loser] = Object.values(state.companies);
    if (!winner?.ceoId || !loser) throw new Error("Need two companies with CEOs");
    const placed = run(game, state, {
      type: "recordActivity",
      mode: "company",
      placings: { [winner.id]: 1, [loser.id]: 2 },
    });
    const successSpins = placed.state.pendingSpins.filter((s) => s.trigger.kind === "firstPlace");
    expect(successSpins).toEqual([{ playerId: winner.ceoId, trigger: { kind: "firstPlace" } }]);
  });

  it("pays placing prizes as trophies", () => {
    const { game, state } = playUntil(start(), at(0, "activity"));
    const placed = run(game, state, {
      type: "recordActivity",
      mode: "player",
      placings: { kari: 1, ola: 1, per: 3, nora: 4, emil: 5, sara: 6 },
    });
    expect(placed.state.players.kari?.cash).toBe(15_000);
    expect(placed.state.players.ola?.cash).toBe(15_000);
    expect(placed.state.players.per?.cash).toBe(11_000);
  });

  it("requires a firing in a recession", () => {
    const { state } = playUntil(start(), at(5, "decisions"));
    expect(state.roundTypes[5]).toBe("recession");
    const withCeo = Object.values(state.companies).filter((c) => c.ceoId !== null);
    if (withCeo.length > 0) {
      expect(check(state, { type: "advance" })).toMatch(/must fire/);
    }
  });

  it("undoes the last action", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const bought = run(game, state, {
      type: "buyStock",
      playerId: "kari",
      ticker: "GPTX",
      amount: 1_000,
    });
    expect(bought.state.players.kari?.holdings.GPTX).toBeGreaterThan(0);
    expect(undo(bought.game).state).toEqual(state);
  });

  it("rejects what the rules do not allow", () => {
    const { state } = start();
    expect(() =>
      apply(state, { type: "buyStock", playerId: "kari", ticker: "GPTX", amount: 100 }),
    ).toThrow(/cannot buyStock/);
  });
});

describe("market", () => {
  it("moves a nudged stock by the nudge size", () => {
    const { game, state } = playUntil(start(), at(0, "roundStart"));
    const from = price(state, "BRNG");
    const nudged = run(game, state, { type: "nudge", ticker: "BRNG", nudge: "boom" });
    const after = playUntil(nudged, at(0, "market"));
    expect(price(after.state, "BRNG")).toBeCloseTo(from * 1.45, 2);
  });

  it("spins the wheel for holders when a stock crashes", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const bought = run(
      game,
      state,
      { type: "buyStock", playerId: "kari", ticker: "GOOS", amount: 5_000 },
      { type: "nudge", ticker: "GOOS", nudge: "crash" },
      { type: "advance" },
    );
    expect(bought.state.pendingSpins).toContainEqual({
      playerId: "kari",
      trigger: { kind: "stockCrash", ticker: "GOOS", drop: expect.closeTo(0.45, 2) as number },
    });
    const recap = playUntil(bought, at(0, "recap"));
    const stocks = recapSteps(recap.state, 0).find((s) => s.kind === "stocks");
    expect(stocks?.entries[0]?.playerId).toBe("kari");
    expect(stocks?.entries[0]?.amount).toBeLessThan(0);
  });

  it("spins the success wheel for holders when a stock booms", () => {
    const balance = structuredClone(defaultBalance);
    balance.stocks.boomSpin = 0.4;
    const game0 = newGame(demoConfig(), "test", balance);
    const { game, state } = playUntil({ game: game0, state: replay(game0) }, at(0, "decisions"));
    const bought = run(
      game,
      state,
      { type: "buyStock", playerId: "kari", ticker: "GOOS", amount: 5_000 },
      { type: "nudge", ticker: "GOOS", nudge: "boom" },
      { type: "advance" },
    );
    expect(bought.state.pendingSpins).toContainEqual({
      playerId: "kari",
      trigger: { kind: "stockBoom", ticker: "GOOS", rise: expect.closeTo(0.45, 2) as number },
    });
  });

  it("bankrupts a forced business with a reason", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const bought = run(
      game,
      state,
      { type: "adjust", playerIds: ["ola"], cash: 20_000, xp: 0, reason: "test" },
      { type: "buyBusiness", playerId: "ola", business: "kebab" },
    );
    const id = bought.state.players.ola?.businesses[0]?.id ?? "";
    const forced = run(
      bought.game,
      bought.state,
      { type: "forceBankrupt", businessId: id, reason: "Too much garlic." },
      { type: "advance" },
    );
    expect(forced.state.players.ola?.businesses).toEqual([]);
    expect(forced.state.moments).toContainEqual(
      expect.objectContaining({ kind: "bankrupt", playerId: "ola", reason: "Too much garlic." }),
    );
  });
});

describe("wheel", () => {
  it("lands where the GM forced it", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const forced = run(
      game,
      state,
      { type: "forceSlot", playerId: "per", slot: "gambler" },
      { type: "forceSpin", playerIds: ["per"], wheel: "failure" },
      { type: "spin" },
    );
    expect(forced.state.players.per?.statuses.gambler?.level).toBe(1);
  });

  it("lands only on the success wheel's slots after a success", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const success = Object.keys(state.balance.wheel.weights.success);
    let current = { game, state };
    for (let i = 0; i < 20; i++) {
      current = run(current.game, current.state, {
        type: "forceSpin",
        playerIds: ["per"],
        wheel: "success",
      });
      current = run(current.game, current.state, { type: "spin" });
    }
    const landed = current.state.moments.flatMap((m) =>
      m.kind === "spin" && m.trigger.kind === "gm" ? [m.slot] : [],
    );
    expect(landed).toHaveLength(20);
    for (const slot of landed) expect(success).toContain(slot);
  });

  it("spins a new CEO on the success wheel", () => {
    const { state } = playUntil(start());
    const newCeos = state.moments.filter((m) => m.kind === "newCeo").map((m) => m.playerId);
    const ceoSpins = state.moments.flatMap((m) =>
      m.kind === "spin" && m.trigger.kind === "newCeo" ? [m.playerId] : [],
    );
    expect(newCeos.length).toBeGreaterThan(0);
    expect(ceoSpins).toEqual(newCeos);
  });

  it("charges a status from the next round, not the one it was gained in", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const drunk = run(game, state, {
      type: "forceStatus",
      playerIds: ["per"],
      status: "alcoholic",
      trigger: null,
    });
    const round0 = playUntil(drunk, at(0, "career"));
    expect(recapSteps(round0.state, 0).some((s) => s.note === "alcoholic")).toBe(false);
    const round1 = playUntil(round0, at(1, "recap"));
    const step = recapSteps(round1.state, 1).find((s) => s.note === "alcoholic");
    expect(step?.entries).toContainEqual({
      playerId: "per",
      amount: -Math.round(1_000 + 0.05 * salaryOf(round1.state, "per")),
    });
  });

  it("charges a sugar baby a base plus a share of salary, from the next round", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const taken = run(game, state, {
      type: "forceStatus",
      playerIds: ["per"],
      status: "sugarBaby",
      trigger: null,
    });
    const recap = playUntil(taken, at(1, "recap"));
    const salary = salaryOf(recap.state, "per");
    expect(salary).toBeGreaterThan(0);
    const step = recapSteps(recap.state, 1).find((s) => s.note === "sugarBaby");
    expect(step?.entries).toContainEqual({
      playerId: "per",
      amount: -Math.round(2_000 + 0.1 * salary),
    });
  });

  it("makes a secret baby likelier with a sugar baby", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const taken = run(game, state, {
      type: "forceStatus",
      playerIds: ["per"],
      status: "sugarBaby",
      trigger: null,
    });
    const base = taken.state.players.per?.babyChance ?? 0;
    expect(babyChance(taken.state, "per")).toBeCloseTo(base + 0.1);
  });

  it("lets a player break up with a sugar baby for a year of living costs", () => {
    const { game, state } = playUntil(start(), at(1, "decisions"));
    const taken = run(
      game,
      state,
      { type: "adjust", playerIds: ["per"], cash: 500_000, xp: 0, reason: "test" },
      { type: "forceStatus", playerIds: ["per"], status: "sugarBaby", trigger: null },
    );
    const { rent, food } = livingCosts(taken.state, "per");
    const before = taken.state.players.per?.cash ?? 0;
    const broken = run(taken.game, taken.state, {
      type: "treat",
      playerId: "per",
      status: "sugarBaby",
    });
    expect(broken.state.players.per?.statuses.sugarBaby).toBeUndefined();
    expect(broken.state.players.per?.cash).toBe(before - 12 * (rent + food));
  });

  it("makes rent grow with salary", () => {
    const { state } = playUntil(start(), at(1, "recap"));
    const salary = salaryOf(state, "kari");
    const rent = state.ledger.find(
      (e) => e.round === 1 && e.playerId === "kari" && e.kind === "rent",
    );
    const lifestyle = state.players.kari?.lifestyle ?? "studio";
    const share = { studio: 0.05, apartment: 0.1, penthouse: 0.2 }[lifestyle];
    const base = { studio: 1_500, apartment: 4_000, penthouse: 10_000 }[lifestyle];
    expect(rent?.amount).toBe(-Math.round(base + share * salary));
  });

  it("makes a repeated status worse", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const twice = run(
      game,
      state,
      { type: "forceStatus", playerIds: ["per"], status: "alcoholic", trigger: null },
      { type: "forceStatus", playerIds: ["per"], status: "alcoholic", trigger: null },
    );
    expect(twice.state.players.per?.statuses.alcoholic?.level).toBe(2);
  });
});

describe("leadership", () => {
  function withCeo(seed: string) {
    const played = playUntil(
      start(seed),
      (s) => Object.values(s.companies).some((c) => c.ceoId !== null) && s.screen === "decisions",
    );
    const company = Object.values(played.state.companies).find((c) => c.ceoId !== null);
    if (!company?.ceoId) throw new Error("No CEO in this game");
    return { ...played, company, ceoId: company.ceoId };
  }

  it("removes the CEO when a majority votes against them", () => {
    const { game, state, company, ceoId } = withCeo("vote");
    const board = run(game, state, {
      type: "setRoundType",
      round: state.round + 1,
      roundType: "boardMeeting",
    });
    const next = playUntil(board, at(state.round + 1, "decisions"));
    const others = Object.values(next.state.players).filter(
      (p) => p.companyId === company.id && p.id !== ceoId,
    );
    const challenger = others[0];
    if (!challenger) throw new Error("No challenger");
    const voted = run(
      next.game,
      next.state,
      { type: "callVote", companyId: company.id, challengerId: challenger.id },
      ...others.map((p) => ({ type: "castVote" as const, voterId: p.id, inFavour: true })),
      { type: "closeVote" },
    );
    const levelBefore = next.state.players[ceoId]?.level ?? 0;
    expect(roleOf(voted.state, ceoId)).toBe("employee");
    expect(voted.state.players[ceoId]?.level).toBe(Math.max(1, levelBefore - 20));
    expect(voted.state.pendingSpins).toContainEqual({
      playerId: ceoId,
      trigger: { kind: "votedOut" },
    });
    expect(
      check(voted.state, { type: "callVote", companyId: company.id, challengerId: challenger.id }),
    ).not.toBeNull();
  });

  it("exposes hush money in the next paper and cuts revenue", () => {
    const { game, state, company, ceoId } = withCeo("baby");
    const hushed = run(
      game,
      state,
      { type: "forceBaby", playerId: ceoId },
      { type: "babyChoice", playerId: ceoId, choice: "hush" },
    );
    expect(hushed.state.moments.some((m) => m.kind === "secretBaby" && m.gmOnly)).toBe(true);
    const next = playUntil(hushed, at(state.round + 1, "roundStart"));
    expect(next.state.moments).toContainEqual(
      expect.objectContaining({ kind: "scandal", playerId: ceoId, round: state.round + 1 }),
    );
    expect(next.state.companies[company.id]?.scandalCeoId).toBe(ceoId);
  });

  it("pays a fired player and makes them a free agent", () => {
    const { game, state, company, ceoId } = withCeo("fire");
    const target = Object.values(state.players).find(
      (p) => p.companyId === company.id && p.id !== ceoId,
    );
    if (!target) throw new Error("No one to fire");
    const fired = run(game, state, { type: "fire", companyId: company.id, playerId: target.id });
    expect(fired.state.players[target.id]?.companyId).toBeNull();
    expect(
      fired.state.ledger.filter((e) => e.playerId === target.id && e.kind === "equity").length,
    ).toBe(1);
    expect(fired.state.pendingSpins).toContainEqual({
      playerId: target.id,
      trigger: { kind: "fired", by: ceoId },
    });
  });
});
