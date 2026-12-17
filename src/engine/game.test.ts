import { describe, expect, it } from "vitest";
import type { Action } from "./actions";
import { nextAutoAction } from "./autoplay";
import { defaultBalance } from "./balance";
import { demoConfig, partyConfig } from "./demo";
import { babyChance } from "./flow";
import { act, apply, newGame, replay, undo } from "./game";
import {
  ceoCrisis,
  companyValue,
  founderValue,
  forbesPay,
  leaderboard,
  members,
  price,
  statusCost,
  treatmentCost,
} from "./queries";
import { recapSteps } from "./recap";
import { slotWeights } from "./wheel";
import { advanceBlockers, availableActions, check, draftTurn } from "./rules";
import type { Game, GameConfig, RoundType, Screen, State, StatusId } from "./types";
import { STATUSES } from "./types";

function start(seed = "test", config: GameConfig = demoConfig()) {
  const game = newGame(config, seed);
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

/** Like playUntil, but skips every activity, so no spins get in the way. */
function quietUntil(run: { game: Game; state: State }, stop: (state: State) => boolean) {
  let { game, state } = run;
  for (let i = 0; i < 2_000 && !stop(state); i++) {
    let action = nextAutoAction(state);
    if (!action) break;
    if (action.type === "recordActivity") action = { type: "skipActivity" };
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

const cash = (state: State, companyId: string) => state.companies[companyId]?.cash ?? 0;

function company(state: State, id: string) {
  const c = state.companies[id];
  if (!c) throw new Error(`No company ${id}`);
  return c;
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
    for (const c of Object.values(state.companies)) {
      const ledger = state.ledger.filter((e) => e.companyId === c.id);
      expect(c.cash).toBe(100_000 + ledger.reduce((sum, e) => sum + e.amount, 0));
    }
  });

  it("only moves money in whole dollars", () => {
    expect(state.ledger.every((e) => Number.isInteger(e.amount))).toBe(true);
  });

  it("settles everything into cash", () => {
    for (const c of Object.values(state.companies)) {
      expect(c.holdings).toEqual({});
      expect(c.shorts).toEqual({});
      expect(c.businesses).toEqual([]);
      // Only the founder stake is left, at the company's final price.
      expect(companyValue(state, c)).toBe(c.cash + founderValue(state, c));
    }
    expect(leaderboard(state)[0]?.rank).toBe(1);
  });

  it("pays revenue and corporate tax every round", () => {
    for (let round = 0; round < 10; round++) {
      const kinds = recapSteps(state, round).map((s) => s.kind);
      expect(kinds).toContain("revenue");
      expect(kinds).toContain("corporateTax");
      expect(kinds).toContain("rent");
    }
  });

  it("keeps every player in a company", () => {
    for (const p of Object.values(state.players)) expect(p.companyId).not.toBeNull();
  });
});

describe("activities", () => {
  it("is announced on round start and played after the decisions", () => {
    const { game, state } = start();
    expect(state.screen).toBe("roundStart");
    const named = run(
      game,
      state,
      { type: "setActivityName", name: "Beer pong" },
      { type: "setActivityMode", mode: "team" },
      { type: "advance" },
    );
    expect(named.state.screen).toBe("decisions");
    expect(named.state.rounds[0]?.activityName).toBe("Beer pong");
    expect(named.state.rounds[0]?.activityMode).toBe("team");
    const played = playUntil(named, at(0, "market"));
    expect(played.state.rounds[0]?.activity).not.toBeNull();
    expect(check(played.state, { type: "setActivityName", name: "Quiz" })).toMatch(/before/);
  });

  it("blocks the activity screen until placings are entered", () => {
    const { game, state } = playUntil(start(), at(0, "activity"));
    expect(check(state, { type: "advance" })).toMatch(/placings/);
    const skipped = run(game, state, { type: "skipActivity" });
    expect(check(skipped.state, { type: "advance" })).toBeNull();
  });

  it("places companies by their players' average in an individual activity", () => {
    const { game, state } = playUntil(start(), at(0, "activity"));
    const placed = run(game, state, {
      type: "recordActivity",
      mode: "individual",
      placings: { kari: 1, nora: 2, ola: 3, emil: 4, per: 5, sara: 6 },
    });
    const record = placed.state.rounds[0];
    // Rats average 3, moles 4.
    expect(record?.companyPlaces).toEqual({ rats: 1, moles: 2 });
    expect(placed.state.players.kari?.trophies).toEqual([
      { round: 0, name: expect.stringMatching(/^1st place/) as string },
    ]);
    expect(placed.state.players.emil?.trophies).toEqual([]);
    expect(placed.state.pendingSpins).toEqual([
      { playerId: "sara", trigger: { kind: "lastPlace" } },
      { playerId: "kari", trigger: { kind: "firstPlace" } },
    ]);
  });

  it("gives a team's trophy to everyone who played, and spins the losing team", () => {
    const { game, state } = playUntil(start(), at(0, "activity"));
    const placed = run(game, state, {
      type: "recordActivity",
      mode: "team",
      placings: { moles: 1, rats: 2 },
      sittingOut: ["emil"],
    });
    expect(placed.state.players.nora?.trophies).toHaveLength(1);
    expect(placed.state.players.sara?.trophies).toHaveLength(1);
    expect(placed.state.players.emil?.trophies).toHaveLength(0);
    expect(placed.state.pendingSpins).toEqual([
      { playerId: "kari", trigger: { kind: "lastPlace" } },
      { playerId: "ola", trigger: { kind: "lastPlace" } },
      { playerId: "per", trigger: { kind: "lastPlace" } },
      { playerId: "nora", trigger: { kind: "firstPlace" } },
    ]);
  });

  it("pays more revenue to the company that placed first", () => {
    const { game, state } = playUntil(start(), at(0, "activity"));
    const placed = run(game, state, {
      type: "recordActivity",
      mode: "team",
      placings: { moles: 1, rats: 2 },
    });
    const recap = playUntil(placed, at(0, "recap"));
    const revenue = recap.state.rounds[0]?.revenue ?? {};
    const base = defaultBalance.company.baseRevenue.startup;
    const spread = defaultBalance.roundTypes.standard.spread;
    expect(revenue.moles).toBe(Math.round(base * (1 + spread)));
    expect(revenue.rats).toBe(Math.round(base * (1 - spread)));
  });

  it("pays trophy cash to the winner's company", () => {
    const { game, state } = playUntil(start(), at(0, "activity"));
    const before = cash(state, "rats");
    const awarded = run(game, state, {
      type: "awardTrophy",
      name: "Best trash talk",
      winners: ["ola"],
      cash: 5_000,
    });
    expect(cash(awarded.state, "rats")).toBe(before + 5_000);
  });
});

describe("decisions", () => {
  it("lets a company buy stock with its own cash, and undoes it", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const bought = run(game, state, {
      type: "buyStock",
      companyId: "rats",
      stock: "moles",
      side: "long",
      amount: 10_000,
    });
    expect(bought.state.companies.rats?.holdings.moles).toBeGreaterThan(0);
    expect(cash(bought.state, "rats")).toBe(cash(state, "rats") - 10_000);
    expect(undo(bought.game).state).toEqual(state);
  });

  it("takes brokerage on every buy and sell", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const fee = defaultBalance.stocks.fee;
    const bought = run(game, state, {
      type: "buyStock",
      companyId: "rats",
      stock: "moles",
      side: "long",
      amount: 10_000,
    });
    const shares = bought.state.companies.rats?.holdings.moles ?? 0;
    expect(Math.round(shares * price(bought.state, "moles"))).toBe(10_000 * (1 - fee));
    const sold = run(bought.game, bought.state, {
      type: "sellStock",
      companyId: "rats",
      stock: "moles",
      side: "long",
      amount: "all",
    });
    expect(cash(sold.state, "rats")).toBe(
      cash(state, "rats") - 10_000 + Math.round(10_000 * (1 - fee) * (1 - fee)),
    );
    const brokerage = sold.state.ledger.filter((e) => e.kind === "brokerage");
    expect(brokerage.map((e) => e.amount)).toEqual([
      -10_000 * fee,
      -Math.round(10_000 * (1 - fee) * fee),
    ]);
  });

  it("rejects what the rules do not allow", () => {
    const { state } = start();
    expect(() =>
      apply(state, {
        type: "buyStock",
        companyId: "rats",
        stock: "moles",
        side: "long",
        amount: 100,
      }),
    ).toThrow(/cannot buyStock/);
  });

  it("never lets a company trade its own stock", () => {
    const { state } = playUntil(start(), at(0, "decisions"));
    expect(
      check(state, {
        type: "buyStock",
        companyId: "rats",
        stock: "rats",
        side: "short",
        amount: 100,
      }),
    ).toMatch(/own stock/);
  });

  it("charges office rent and a moving fee, and raises revenue", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const moved = run(game, state, { type: "moveOffice", companyId: "rats", office: "tower" });
    const { moveFee, offices, company } = defaultBalance;
    expect(cash(moved.state, "rats")).toBe(cash(state, "rats") - moveFee);
    const recap = playUntil(moved, at(0, "recap"));
    const rent = recap.state.ledger.find((e) => e.companyId === "rats" && e.kind === "rent");
    expect(rent?.amount).toBe(-offices.tower.rent);
    const score = recap.state.rounds[0]?.companyScores.rats ?? 0.5;
    const spread = defaultBalance.roundTypes.standard.spread;
    expect(recap.state.rounds[0]?.revenue.rats).toBe(
      Math.round(
        company.baseRevenue.startup * (1 - spread + 2 * spread * score) * offices.tower.revenue,
      ),
    );
  });

  it("pays treatment from the company's cash", () => {
    const { game, state } = playUntil(start(), at(1, "decisions"));
    const drunk = run(game, state, {
      type: "forceStatus",
      playerIds: ["per"],
      status: "alcoholic",
      trigger: null,
    });
    const cost = treatmentCost(drunk.state, "per", "alcoholic") ?? 0;
    const treated = run(drunk.game, drunk.state, {
      type: "treat",
      playerId: "per",
      status: "alcoholic",
    });
    expect(treated.state.players.per?.statuses.alcoholic).toBeUndefined();
    expect(cash(treated.state, "rats")).toBe(cash(drunk.state, "rats") - cost);
  });
});

describe("players moving", () => {
  it("sends a fired player to the smallest company and makes them spin", () => {
    const { game, state } = playUntil(start("fire", partyConfig()), at(0, "decisions"));
    // 5–5–5: one firing makes 4–6–5, inside the gap of 2.
    const fired = run(game, state, { type: "fire", companyId: "rats", playerId: "ola" });
    expect(fired.state.players.ola?.companyId).not.toBe("rats");
    expect(fired.state.pendingSpins).toContainEqual({
      playerId: "ola",
      trigger: { kind: "fired", by: "kari" },
    });
    // Severance grows with what the company is worth.
    const severance = fired.state.ledger.find((e) => e.kind === "severance");
    const value = companyValue(state, company(state, "rats"));
    expect(severance).toMatchObject({
      companyId: "rats",
      amount: -Math.round(value * defaultBalance.company.severance),
      playerId: "ola",
    });
  });

  it("does not let a company fire when sizes would drift too far apart", () => {
    const { state } = playUntil(start("fire"), at(0, "decisions"));
    // 3–3 with a gap of 2 would be fine, but a company needs at least 2 players.
    const tight = structuredClone(state);
    tight.balance.company.maxSizeGap = 1;
    expect(check(tight, { type: "fire", companyId: "rats", playerId: "ola" })).toMatch(
      /cannot fire/,
    );
  });

  it("drafts every player fired in a recession, the company worth least first", () => {
    const { state, game } = playUntil(start("recession", partyConfig()), at(3, "decisions"));
    expect(state.roundTypes[3]).toBe("recession");
    expect(check(state, { type: "advance" })).toMatch(/must fire/);
    // One sentence for all of them, not a line per company.
    const firing = advanceBlockers(state).filter((b) => b.includes("must fire"));
    expect(firing).toHaveLength(1);
    for (const c of Object.values(state.companies)) expect(firing[0]).toContain(c.name);
    expect(firing[0]).toMatch(/, .+ and .+ must fire someone/);
    const sizes = (s: State) =>
      Object.keys(s.companies)
        .map((id) => members(s, id).length)
        .sort();
    const before = sizes(state);
    // Every company fires; nobody is placed yet.
    let current = { game, state };
    for (const id of Object.keys(state.companies)) {
      const target = members(current.state, id).find(
        (p) => p.id !== current.state.companies[id]?.ceoId,
      );
      current = run(current.game, current.state, {
        type: "fire",
        companyId: id,
        playerId: target?.id ?? "",
      });
    }
    expect(current.state.unplaced).toHaveLength(3);
    current = playUntil(current, (s) => s.pendingSpins.length === 0);
    const order = leaderboard(current.state)
      .map((s) => s.companyId)
      .reverse();
    expect(draftTurn(current.state)).toBe(order[0]);
    expect(check(current.state, { type: "advance" })).toMatch(/picks in the draft/);
    // Nobody takes back their own, and the turn moves on.
    const own = current.state.unplaced.find((u) => u.from === order[0]);
    expect(
      check(current.state, {
        type: "draftPick",
        companyId: order[0] ?? "",
        playerId: own?.playerId ?? "",
      }),
    ).toMatch(/cannot take/);
    expect(
      check(current.state, {
        type: "draftPick",
        companyId: order[1] ?? "",
        playerId: current.state.unplaced[0]?.playerId ?? "",
      }),
    ).toMatch(/not .* turn/);
    const done = playUntil(current, at(3, "market"));
    expect(done.state.unplaced).toEqual([]);
    expect(sizes(done.state)).toEqual(before);
    expect(done.state.rounds[3]?.drafted).toEqual(order);
    const joined = done.state.moments.filter((m) => m.kind === "joined" && m.round === 3);
    expect(
      joined.every((m) => m.kind === "joined" && m.reason === "draft" && m.from !== m.companyId),
    ).toBe(true);
  });

  it("makes a company pick a new CEO when its CEO leaves", () => {
    const { game, state } = playUntil(start("ceo", partyConfig()), at(4, "decisions"));
    const ceo = state.companies.rats?.ceoId ?? "";
    const moved = run(game, state, { type: "movePlayer", playerId: ceo, companyId: "moles" });
    expect(moved.state.companies.rats?.ceoId).toBeNull();
    expect(check(moved.state, { type: "advance" })).toMatch(/new CEO/);
    const picked = run(moved.game, moved.state, {
      type: "pickCeo",
      companyId: "rats",
      playerId: "ola",
    });
    expect(picked.state.companies.rats?.ceoId).toBe("ola");
    expect(check(picked.state, { type: "advance" })).toBeNull();
  });
});

describe("coups", () => {
  it("makes the challenger CEO on a majority, and spins both", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const coup = run(
      game,
      state,
      { type: "stageCoup", challengerId: "ola" },
      { type: "castVote", voterId: "per", inFavour: true },
      { type: "closeVote" },
    );
    expect(coup.state.companies.rats?.ceoId).toBe("ola");
    expect(coup.state.pendingSpins).toEqual([
      { playerId: "kari", trigger: { kind: "ousted", by: "ola" } },
      { playerId: "ola", trigger: { kind: "tookOver", companyId: "rats" } },
    ]);
    expect(check(coup.state, { type: "stageCoup", challengerId: "per" })).not.toBeNull();
  });

  it("keeps the CEO on a tie or a missing vote, and spins the challenger", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const coup = run(
      game,
      state,
      { type: "stageCoup", challengerId: "ola" },
      { type: "castVote", voterId: "per", inFavour: false },
      { type: "closeVote" },
    );
    expect(coup.state.companies.rats?.ceoId).toBe("kari");
    expect(coup.state.pendingSpins).toEqual([
      { playerId: "ola", trigger: { kind: "failedCoup", ceo: "kari" } },
    ]);
  });

  it("allows a coup in any round, once per company", () => {
    const { state } = playUntil(start(), at(3, "decisions"));
    expect(availableActions(state).players.ola).toContain("stageCoup");
    expect(availableActions(state).players.kari).not.toContain("stageCoup");
  });

  it("plays the board meetings of old saves as standard rounds", () => {
    const config = demoConfig();
    config.rounds = config.rounds.map((r, i) =>
      i === 2 ? { ...r, type: "boardMeeting" as RoundType } : r,
    );
    expect(start("test", config).state.roundTypes[2]).toBe("standard");
  });
});

/** Crashes the rats and booms the moles until the rats are in a CEO crisis. */
function ratsInCrisis() {
  let current = playUntil(start(), at(0, "decisions"));
  for (let round = 0; round < 4 && !ceoCrisis(company(current.state, "rats")); round++) {
    current = run(
      current.game,
      current.state,
      { type: "nudge", stock: "rats", nudge: "crash" },
      { type: "nudge", stock: "moles", nudge: "boom" },
    );
    current = quietUntil(current, at(round + 1, "decisions"));
  }
  return current;
}

describe("CEO", () => {
  it("falls into a crisis when the stock falls well behind the market, and stays in it", () => {
    const crisis = ratsInCrisis();
    const { state } = crisis;
    expect(ceoCrisis(company(state, "rats"))).toBe(true);
    expect(ceoCrisis(company(state, "moles"))).toBe(false);
    // Even a boom does not end it; the crisis pushes the price down and cuts revenue.
    const boomed = run(crisis.game, state, { type: "nudge", stock: "rats", nudge: "boom" });
    const recap = quietUntil(boomed, at(state.round, "recap"));
    expect(ceoCrisis(company(recap.state, "rats"))).toBe(true);
    const events = (recap.state.rounds[state.round]?.moves?.rats?.reasons ?? []).flatMap((r) =>
      r.part === "events" ? [r.event] : [],
    );
    expect(events).toContain("crisis");
    const revenue = recap.state.rounds[state.round]?.revenue ?? {};
    expect(revenue.rats).toBeLessThan(revenue.moles ?? 0);
  });

  it("ends a crisis with a new CEO, and gives the stock a fresh start", () => {
    const { game, state } = ratsInCrisis();
    const coup = run(
      game,
      state,
      { type: "stageCoup", challengerId: "ola" },
      { type: "castVote", voterId: "per", inFavour: true },
      { type: "closeVote" },
    );
    const rats = company(coup.state, "rats");
    expect(ceoCrisis(rats)).toBe(false);
    expect(rats.ceoBase).toBe(price(coup.state, "rats"));
    const market = quietUntil(coup, at(coup.state.round, "market"));
    const reasons = market.state.rounds[coup.state.round]?.moves?.rats?.reasons ?? [];
    const events = reasons.flatMap((r) => (r.part === "events" ? [r.event] : []));
    expect(events).toContain("freshStart");
    expect(events).not.toContain("coup");
  });

  it("calls a coup against a CEO who is doing fine turmoil", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const coup = run(
      game,
      state,
      { type: "stageCoup", challengerId: "ola" },
      { type: "castVote", voterId: "per", inFavour: true },
      { type: "closeVote" },
    );
    const market = quietUntil(coup, at(0, "market"));
    const events = (market.state.rounds[0]?.moves?.rats?.reasons ?? []).flatMap((r) =>
      r.part === "events" ? [r.event] : [],
    );
    expect(events).toContain("coup");
    expect(events).not.toContain("freshStart");
  });

  it("counts the CEO's statuses double in the price", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const drunkCeo = run(game, state, {
      type: "forceStatus",
      playerIds: ["kari"],
      status: "alcoholic",
      trigger: null,
    });
    const drunkMember = run(game, state, {
      type: "forceStatus",
      playerIds: ["ola"],
      status: "alcoholic",
      trigger: null,
    });
    const part = (s: State) => quietUntil({ game, state: s }, at(0, "market")).state;
    const ceoMove = part(drunkCeo.state).rounds[0]?.moves?.rats?.parts.statuses ?? 0;
    const memberMove = part(drunkMember.state).rounds[0]?.moves?.rats?.parts.statuses ?? 0;
    expect(ceoMove).toBeCloseTo(2 * memberMove, 6);
    expect(memberMove).toBeLessThan(0);
  });

  it("puts only a CEO on the cover of Forbes: the stock rises and the pay grows", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const rigged = run(
      game,
      state,
      { type: "forceSlot", playerId: "kari", slot: "forbes" },
      { type: "forceSpin", playerIds: ["kari"], wheel: "success" },
    );
    const spun = playUntil(rigged, (s) => s.pendingSpins.length === 0);
    expect(spun.state.companies.rats?.forbes).toBe(0);
    const recap = quietUntil(spun, at(0, "recap"));
    const events = (recap.state.rounds[0]?.moves?.rats?.reasons ?? []).flatMap((r) =>
      r.part === "events" ? [r.event] : [],
    );
    expect(events).toContain("forbes");
    const pay = recap.state.ledger.filter((e) => e.kind === "ceoPay");
    expect(pay).toHaveLength(1);
    expect(recap.state.companies.rats?.forbes).toBe(1);
    expect(forbesPay(recap.state, company(recap.state, "rats"))).toBe(
      Math.round(Math.max(0, company(recap.state, "rats").cash) * 2 * defaultBalance.ceo.forbesPay),
    );
    // A coup ends the pay.
    const next = quietUntil(recap, at(1, "decisions"));
    const coup = run(
      next.game,
      next.state,
      { type: "stageCoup", challengerId: "ola" },
      { type: "castVote", voterId: "per", inFavour: true },
      { type: "closeVote" },
    );
    expect(coup.state.companies.rats?.forbes).toBeNull();
  });

  it("never lands a non-CEO on the cover of Forbes", () => {
    const { state } = playUntil(start(), at(0, "decisions"));
    const weights = slotWeights(state, "ola", { kind: "firstPlace" });
    expect(weights.find((w) => w.value === "forbes")?.weight).toBe(0);
    expect(
      slotWeights(state, "kari", { kind: "firstPlace" }).find((w) => w.value === "forbes")?.weight,
    ).toBeGreaterThan(0);
  });
});

describe("market", () => {
  it("adds a GM boom on top of the other parts, and a flat nudge holds the price", () => {
    const { game, state } = playUntil(start(), at(0, "roundStart"));
    const from = price(state, "moles");
    const nudged = run(
      game,
      state,
      { type: "nudge", stock: "moles", nudge: "boom" },
      { type: "nudge", stock: "rats", nudge: "flat" },
    );
    const after = playUntil(nudged, at(0, "market"));
    const move = after.state.rounds[0]?.moves?.moles;
    expect(move?.parts.gm).toBe(defaultBalance.stocks.nudge);
    const total = Object.values(move?.parts ?? {}).reduce((a, b) => a + b, 0);
    const capped = Math.min(defaultBalance.stocks.cap, Math.max(-defaultBalance.stocks.cap, total));
    expect(price(after.state, "moles")).toBeCloseTo(from * (1 + capped), 2);
    expect(price(after.state, "rats")).toBe(price(state, "rats"));
  });

  it("counts the founder stake at the company's own price", () => {
    const { state } = start();
    const rats = state.companies.rats;
    if (!rats) throw new Error("missing");
    const { founderShares, startPrice } = defaultBalance.stocks;
    expect(companyValue(state, rats)).toBe(rats.cash + founderShares * startPrice);
  });

  it("pays a short when the price falls, and closes it after the market", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const shorted = run(
      game,
      state,
      { type: "buyStock", companyId: "rats", stock: "moles", side: "short", amount: 10_000 },
      { type: "nudge", stock: "moles", nudge: "crash" },
    );
    const put = shorted.state.companies.rats?.shorts.moles ?? 0;
    const after = playUntil(shorted, at(0, "market"));
    const move = after.state.rounds[0]?.moves?.moles;
    const change = (move?.to ?? 1) / (move?.from ?? 1) - 1;
    expect(change).toBeLessThan(0);
    expect(change).toBeGreaterThanOrEqual(-defaultBalance.stocks.cap - 0.001);
    expect(after.state.companies.rats?.shorts).toEqual({});
    expect(after.state.rounds[0]?.payouts.rats).toBe(Math.round(put * (1 - change)));
    expect(after.state.companies.rats?.cash).toBe(
      (shorted.state.companies.rats?.cash ?? 0) + Math.round(put * (1 - change)),
    );
  });

  it("pushes the price down for statuses, divided by the company's size", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const drunk = run(game, state, {
      type: "forceStatus",
      playerIds: ["per"],
      status: "alcoholic",
      trigger: null,
    });
    const after = quietUntil(drunk, at(0, "market"));
    const size = members(after.state, "rats").length;
    const weight = defaultBalance.stocks.statuses.alcoholic ?? 0;
    expect(after.state.rounds[0]?.moves?.rats?.reasons).toContainEqual(
      expect.objectContaining({ part: "statuses", status: "alcoholic", amount: weight / size }),
    );
  });

  it("moves an underdog that wins more than a favourite that wins", () => {
    const config = demoConfig();
    const { game, state } = playUntil(start("test", config), at(0, "activity"));
    // Rats are the favourite: a higher price before the activity.
    state.prices.rats = [120];
    const won = (winner: string, loser: string) =>
      run(game, state, {
        type: "recordActivity",
        mode: "team",
        placings: { [winner]: 1, [loser]: 2 },
      }).state;
    const favourite = playUntil({ game, state: won("rats", "moles") }, at(0, "market"));
    const underdog = playUntil({ game, state: won("moles", "rats") }, at(0, "market"));
    const part = (s: State, id: string) => s.rounds[0]?.moves?.[id]?.parts.activity ?? 0;
    expect(part(underdog.state, "moles")).toBeGreaterThan(part(favourite.state, "rats"));
    expect(part(favourite.state, "rats")).toBeGreaterThan(0);
  });

  it("spins one or two members of a company whose stock crashes", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const crashed = playUntil(
      run(
        game,
        state,
        { type: "buyStock", companyId: "rats", stock: "moles", side: "long", amount: 20_000 },
        { type: "nudge", stock: "moles", nudge: "crash" },
      ),
      at(0, "market"),
    );
    const spins = crashed.state.pendingSpins.filter(
      (s) => s.trigger.kind === "stockCrash" && !s.trigger.own,
    );
    expect(spins.length).toBeGreaterThanOrEqual(1);
    expect(spins.length).toBeLessThanOrEqual(2);
    for (const s of spins) expect(crashed.state.players[s.playerId]?.companyId).toBe("rats");
    const recap = playUntil(crashed, at(0, "recap"));
    const stocks = recapSteps(recap.state, 0).find((s) => s.kind === "stocks");
    expect(stocks?.entries[0]?.companyId).toBe("rats");
    expect(stocks?.entries[0]?.amount).toBeLessThan(0);
  });

  it("bankrupts a forced business with a reason and spins one member", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const bought = run(game, state, { type: "buyBusiness", companyId: "rats", business: "kebab" });
    const id = bought.state.companies.rats?.businesses[0]?.id ?? "";
    const forced = playUntil(
      run(bought.game, bought.state, {
        type: "forceBankrupt",
        businessId: id,
        reason: "Too much garlic.",
      }),
      at(0, "market"),
    );
    expect(forced.state.companies.rats?.businesses).toEqual([]);
    expect(forced.state.moments).toContainEqual(
      expect.objectContaining({ kind: "bankrupt", companyId: "rats", reason: "Too much garlic." }),
    );
    const spins = forced.state.pendingSpins.filter((s) => s.trigger.kind === "bankrupt");
    expect(spins).toHaveLength(1);
  });
});

describe("wheel and statuses", () => {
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
      current = run(
        current.game,
        current.state,
        { type: "forceSpin", playerIds: ["per"], wheel: "success" },
        { type: "spin" },
      );
    }
    const landed = current.state.moments.flatMap((m) =>
      m.kind === "spin" && m.trigger.kind === "gm" ? [m.slot] : [],
    );
    expect(landed).toHaveLength(20);
    for (const slot of landed) expect(success).toContain(slot);
  });

  it("charges the company for a status from the next round", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const drunk = run(game, state, {
      type: "forceStatus",
      playerIds: ["per"],
      status: "alcoholic",
      trigger: null,
    });
    const round0 = quietUntil(drunk, at(0, "standings"));
    expect(recapSteps(round0.state, 0).some((s) => s.note === "alcoholic")).toBe(false);
    const round1 = quietUntil(round0, at(1, "recap"));
    const step = recapSteps(round1.state, 1).find((s) => s.note === "alcoholic");
    expect(step?.entries).toEqual([
      {
        companyId: "rats",
        amount: -statusCost(round1.state, "per", "alcoholic"),
        playerIds: ["per"],
      },
    ]);
  });

  it("costs a doomscroller's company a share of its revenue, and starts a reel break", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const scroller = run(game, state, {
      type: "forceStatus",
      playerIds: ["per"],
      status: "doomscroller",
      trigger: null,
    });
    const round0 = quietUntil(scroller, at(0, "standings"));
    expect(recapSteps(round0.state, 0).some((s) => s.note === "doomscroller")).toBe(false);
    expect(round0.state.moments.some((m) => m.kind === "doomscroll")).toBe(false);

    const round1 = quietUntil(round0, at(1, "recap"));
    const breaks = round1.state.moments.filter((m) => m.kind === "doomscroll");
    expect(breaks).toEqual([expect.objectContaining({ round: 1, playerIds: ["per"] })]);
    const revenue = round1.state.rounds[1]?.revenue.rats ?? 0;
    const step = recapSteps(round1.state, 1).find((s) => s.note === "doomscroller");
    expect(step?.entries).toEqual([
      {
        companyId: "rats",
        amount: -Math.round(revenue * defaultBalance.statuses.doomscroll),
        playerIds: ["per"],
      },
    ]);
  });

  it("lets a player start with every status, working from round 1", () => {
    const config = demoConfig();
    config.players = config.players.map((p) =>
      p.id === "per" ? { ...p, statuses: [...STATUSES] } : p,
    );
    const first = quietUntil(start("test", config), at(0, "standings"));
    expect(Object.keys(first.state.players.per?.statuses ?? {}).sort()).toEqual(
      [...STATUSES].sort(),
    );
    expect(first.state.moments.filter((m) => m.kind === "doomscroll")).toEqual([
      expect.objectContaining({ round: 0, playerIds: ["per"] }),
    ]);
    const notes = recapSteps(first.state, 0).map((s) => s.note);
    expect(notes).toContain("doomscroller");
    expect(notes).toContain("alcoholic");
    expect(first.state.companies.rats?.holdings.moles).toBeGreaterThan(0);
    expect(quietUntil(first, (s) => s.screen === "end").state.screen).toBe("end");
  });

  it("refuses an unknown starting status", () => {
    const config = demoConfig();
    config.players = config.players.map((p) => ({ ...p, statuses: ["vegan" as StatusId] }));
    expect(() => start("test", config)).toThrow(/unknown status vegan/);
  });

  it("makes a crypto bro's company buy another company's stock every round", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const bro = run(game, state, {
      type: "forceStatus",
      playerIds: ["per"],
      status: "cryptoBro",
      trigger: null,
    });
    const recap = quietUntil(bro, at(1, "recap"));
    expect(recap.state.companies.rats?.holdings.moles).toBeGreaterThan(0);
  });

  it("follows a player to a new company", () => {
    const { game, state } = playUntil(start("move", partyConfig()), at(0, "decisions"));
    const moved = run(
      game,
      state,
      { type: "forceStatus", playerIds: ["ola"], status: "alcoholic", trigger: null },
      { type: "forceSlot", playerId: "ola", slot: "touchedGrass" },
      { type: "fire", companyId: "rats", playerId: "ola" },
      { type: "spin" },
    );
    const to = moved.state.players.ola?.companyId ?? "";
    const recap = quietUntil(moved, at(1, "recap"));
    const step = recapSteps(recap.state, 1).find((s) => s.note === "alcoholic");
    expect(step?.entries.map((e) => e.companyId)).toEqual([to]);
  });

  it("makes a secret baby likelier with a sugar baby", () => {
    const { game, state } = playUntil(start(), at(0, "decisions"));
    const taken = run(game, state, {
      type: "forceStatus",
      playerIds: ["kari"],
      status: "sugarBaby",
      trigger: null,
    });
    const base = taken.state.players.kari?.babyChance ?? 0;
    expect(babyChance(taken.state, "kari")).toBeCloseTo(base + 0.1);
  });

  it("exposes hush money in the next paper and cuts revenue", () => {
    const { game, state } = playUntil(start("baby"), at(0, "decisions"));
    const hushed = run(
      game,
      state,
      { type: "forceBaby", playerId: "kari" },
      { type: "babyChoice", playerId: "kari", choice: "hush" },
    );
    expect(hushed.state.moments.some((m) => m.kind === "secretBaby" && m.gmOnly)).toBe(true);
    expect(cash(hushed.state, "rats")).toBe(
      cash(state, "rats") - defaultBalance.company.baseRevenue.startup,
    );
    const next = playUntil(hushed, at(1, "roundStart"));
    expect(next.state.moments).toContainEqual(
      expect.objectContaining({ kind: "scandal", playerId: "kari", round: 1 }),
    );
    expect(next.state.companies.rats?.scandalCeoId).toBe("kari");
  });
});

describe("balance", () => {
  it("stores a copy of the numbers with each game", () => {
    const { game } = start();
    expect(game.balance).toEqual(defaultBalance);
    expect(game.balance).not.toBe(defaultBalance);
  });
});
