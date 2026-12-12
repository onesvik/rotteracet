import type { Balance } from "./balance";
import { placeUnplaced } from "./drama";
import { resolveRecap } from "./economy";
import { resolveMarket } from "./market";
import {
  activePlayers,
  addCash,
  addPoints,
  allCompanies,
  businessValue,
  companyOf,
  companyValue,
  currentRecord,
  currentType,
  getPlayer,
  longValue,
  members,
  RuleError,
  shortValue,
  stockIds,
  tierFor,
} from "./queries";
import { rng } from "./rng";
import type { ActivityMode, GameConfig, PlayerState, RoundRecord, State, StatusId } from "./types";
import { SCREENS, STATUSES, TIERS } from "./types";

export function createState(config: GameConfig, balance: Balance, seed: string): State {
  validateConfig(config);
  const state: State = {
    config,
    balance,
    seed,
    round: 0,
    screen: "roundStart",
    roundTypes: config.rounds.map((r) => r.type),
    activityModes: config.rounds.map((r) => r.mode ?? "individual"),
    playerOrder: config.players.map((p) => p.id),
    companyOrder: config.companies.map((c) => c.id),
    players: {},
    companies: {},
    prices: Object.fromEntries(config.companies.map((c) => [c.id, [balance.stocks.startPrice]])),
    nudges: {},
    forcedBankruptcies: {},
    forcedSlots: {},
    rounds: [],
    ledger: [],
    points: [],
    moments: [],
    pendingSpins: [],
    pendingBabies: [],
    pendingCeos: [],
    unplaced: [],
    coup: null,
    nextId: 1,
  };
  for (const p of config.players) {
    state.players[p.id] = {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      companyId: config.companies.find((c) => c.members.includes(p.id))?.id ?? null,
      statuses: startingStatuses(p.statuses ?? [], balance),
      immune: false,
      trophies: [],
      babyChance: balance.baby.chance,
      hadBaby: false,
      hushRound: null,
      removed: false,
    };
  }
  const tickers = new Set<string>();
  for (const c of config.companies) {
    state.companies[c.id] = {
      id: c.id,
      name: c.name,
      ticker: uniqueTicker(c.ticker?.trim().toUpperCase() || tickerFrom(c.name), tickers),
      cash: config.startingCash,
      holdings: {},
      shorts: {},
      businesses: [],
      office: "garage",
      tier: "startup",
      ceoId: c.ceoId ?? c.members[0] ?? null,
      scandalCeoId: null,
      bonusSplit: null,
      revenueBoost: 0,
    };
  }
  enterRoundStart(state);
  return state;
}

/** A ticker from a company's name: "Rat Capital" → "RATC". */
function tickerFrom(name: string): string {
  const letters = name.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return letters.slice(0, 4) || "CO";
}

function uniqueTicker(ticker: string, taken: Set<string>): string {
  let unique = ticker;
  for (let i = 2; taken.has(unique); i++) unique = `${ticker}${i}`;
  taken.add(unique);
  return unique;
}

/**
 * Statuses a player starts the game with. They count as gained before round 1, so their
 * costs and effects already work in round 1; timed ones get their longest run.
 */
function startingStatuses(ids: readonly StatusId[], balance: Balance): PlayerState["statuses"] {
  const statuses: PlayerState["statuses"] = {};
  for (const id of new Set(ids)) {
    const roundsLeft =
      id === "burnout"
        ? balance.wheel.burnoutRounds[1]
        : id === "gym"
          ? balance.wheel.gymRounds
          : null;
    statuses[id] = { level: 1, since: -1, roundsLeft };
  }
  return statuses;
}

function validateConfig(config: GameConfig): void {
  const ids = new Set(config.players.map((p) => p.id));
  if (ids.size !== config.players.length) throw new RuleError("Player ids must be unique");
  if (config.players.length < 2) throw new RuleError("A game needs at least 2 players");
  if (config.companies.length < 2) throw new RuleError("A game needs at least 2 companies");
  if (config.rounds.length < 1) throw new RuleError("A game needs at least 1 round");
  for (const p of config.players) {
    const unknown = p.statuses?.find((s) => !STATUSES.includes(s));
    if (unknown !== undefined) throw new RuleError(`${p.name} has an unknown status ${unknown}`);
  }
  const seen = new Set<string>();
  for (const c of config.companies) {
    if (c.members.length === 0) throw new RuleError(`Company ${c.name} has no players`);
    if (c.ceoId !== undefined && !c.members.includes(c.ceoId)) {
      throw new RuleError(`The CEO of ${c.name} is not a member`);
    }
    for (const id of c.members) {
      if (!ids.has(id)) throw new RuleError(`Company ${c.name} has an unknown member ${id}`);
      if (seen.has(id)) throw new RuleError(`Player ${id} is in more than one company`);
      seen.add(id);
    }
  }
  if (seen.size !== ids.size) throw new RuleError("Every player must be in a company");
}

function emptyRecord(state: State): RoundRecord {
  return {
    type: currentType(state),
    activityName: state.config.rounds[state.round]?.activity ?? null,
    activityMode: state.activityModes[state.round] ?? "individual",
    activity: null,
    companyPlaces: {},
    companyScores: {},
    moves: null,
    holderDeltas: {},
    payouts: {},
    businessOutcomes: [],
    startValues: Object.fromEntries(allCompanies(state).map((c) => [c.id, companyValue(state, c)])),
    revenue: {},
    growth: {},
    fired: [],
    coups: [],
  };
}

function enterRoundStart(state: State): void {
  state.rounds[state.round] = emptyRecord(state);
  state.moments.push({
    kind: "roundStart",
    roundType: currentType(state),
    round: state.round,
    screen: state.screen,
  });

  // Doomscrollers from earlier rounds scroll through a reel together.
  const scrollers = activePlayers(state).filter((p) => {
    const doom = p.statuses.doomscroller;
    return doom !== undefined && doom.since < state.round;
  });
  if (scrollers.length > 0) {
    state.moments.push({
      kind: "doomscroll",
      playerIds: scrollers.map((p) => p.id),
      round: state.round,
      screen: state.screen,
    });
  }

  // Hush money paid last round is in today's paper.
  for (const p of activePlayers(state)) {
    if (p.hushRound !== state.round - 1) continue;
    const company = companyOf(state, p.id);
    if (company?.ceoId === p.id) company.scandalCeoId = p.id;
    state.moments.push({
      kind: "scandal",
      playerId: p.id,
      companyId: company?.id ?? null,
      round: state.round,
      screen: state.screen,
    });
  }

  // Secret baby: only a CEO, at most once per player, more likely every round it misses.
  for (const company of allCompanies(state)) {
    if (company.ceoId === null) continue;
    const ceo = getPlayer(state, company.ceoId);
    if (ceo.hadBaby) continue;
    if (rng(state.seed, "baby", state.round, ceo.id).chance(babyChance(state, ceo.id))) {
      startBaby(state, ceo.id);
    } else {
      ceo.babyChance += state.balance.baby.step;
    }
  }
}

/** A CEO's chance of a secret baby this round. A sugar baby makes it much likelier. */
export function babyChance(state: State, playerId: string): number {
  const p = getPlayer(state, playerId);
  return p.babyChance + (p.statuses.sugarBaby?.level ?? 0) * state.balance.baby.sugarBaby;
}

export function startBaby(state: State, playerId: string): void {
  const p = getPlayer(state, playerId);
  p.hadBaby = true;
  p.babyChance = state.balance.baby.chance;
  state.pendingBabies.push(playerId);
  state.moments.push({
    kind: "secretBaby",
    playerId,
    round: state.round,
    screen: state.screen,
    gmOnly: true,
  });
}

/** Moves to the next screen and runs what that screen resolves. */
export function advance(state: State): void {
  if (state.screen === "end") throw new RuleError("The game is over");
  if (state.screen === "decisions") placeUnplaced(state);
  const index = SCREENS.indexOf(state.screen);
  const next = SCREENS[index + 1];
  if (next === undefined) {
    if (state.round + 1 >= state.roundTypes.length) {
      settle(state);
      return;
    }
    state.round++;
    state.screen = "roundStart";
    enterRoundStart(state);
    return;
  }
  state.screen = next;
  if (next === "market") resolveMarket(state);
  if (next === "recap") resolveRecap(state);
  if (next === "standings") resolveStandings(state);
}

/**
 * Standings screen: career points for the company result, the CEO seat and the bonus
 * pool; tier changes; timed statuses run down.
 */
export function resolveStandings(state: State): void {
  const { balance } = state;
  const record = currentRecord(state);

  const growth = allCompanies(state).map((c) => {
    const start = record.startValues[c.id] ?? 0;
    const value = companyValue(state, c);
    const change = start > 0 ? (value - start) / start : value > start ? 1 : 0;
    record.growth[c.id] = change;
    return { company: c, change };
  });
  growth.sort((a, b) => b.change - a.change);
  growth.forEach(({ company, change }) => {
    const place = growth.findIndex((g) => g.change === change);
    const points = balance.points.company[place] ?? 0;
    if (points <= 0) return;
    for (const p of members(state, company.id)) {
      addPoints(state, p.id, "company", points, ordinal(place + 1));
    }
  });

  for (const company of allCompanies(state)) {
    if (company.ceoId !== null) addPoints(state, company.ceoId, "ceo", balance.points.ceo);
    if (company.bonusSplit) {
      for (const [id, amount] of Object.entries(company.bonusSplit)) {
        if (state.players[id]?.companyId === company.id) addPoints(state, id, "bonus", amount);
      }
      company.bonusSplit = null;
    }

    const tier = tierFor(state, companyValue(state, company));
    if (tier !== company.tier) {
      const up = TIERS.indexOf(tier) > TIERS.indexOf(company.tier);
      state.moments.push({
        kind: "tierChange",
        companyId: company.id,
        from: company.tier,
        to: tier,
        round: state.round,
        screen: state.screen,
      });
      company.tier = tier;
      if (up && company.ceoId !== null) {
        state.pendingSpins.push({
          playerId: company.ceoId,
          trigger: { kind: "tierUp", companyId: company.id, tier },
        });
      }
    }
  }

  for (const p of activePlayers(state)) {
    for (const [id, status] of Object.entries(p.statuses)) {
      if (status.roundsLeft === null) continue;
      status.roundsLeft--;
      if (status.roundsLeft <= 0) delete p.statuses[id as keyof typeof p.statuses];
    }
  }
}

/**
 * End of game: every company sells its positions and side businesses. The founder stake
 * stays, counted in the company's value at its final price.
 */
export function settle(state: State): void {
  for (const company of allCompanies(state)) {
    const positions = stockIds(state).reduce(
      (sum, s) => sum + longValue(state, company, s) + shortValue(company, s),
      0,
    );
    addCash(state, company.id, "settlement", positions, "stocks");
    addCash(
      state,
      company.id,
      "settlement",
      company.businesses.reduce((sum, b) => sum + businessValue(state, b), 0),
      "businesses",
    );
    company.holdings = {};
    company.shorts = {};
    company.businesses = [];
  }
  state.pendingSpins = [];
  state.pendingBabies = [];
  state.pendingCeos = [];
  placeUnplaced(state);
  state.coup = null;
  state.screen = "end";
  state.moments.push({ kind: "gameOver", round: state.round, screen: "end" });
}

/** Places run from 1; ties share a place. Turns values into places, best (lowest) first. */
function placesBy(values: Map<string, number>): Map<string, number> {
  const sorted = [...values.values()].sort((a, b) => a - b);
  return new Map([...values].map(([id, v]) => [id, sorted.indexOf(v) + 1]));
}

/**
 * Activity placings. Team: the GM places companies, and everyone who played gets the
 * company's points. Individual: the GM places players; a gym arc climbs a place; companies
 * are placed by their players' average place.
 */
export function recordActivity(
  state: State,
  mode: ActivityMode,
  placings: Record<string, number>,
  sittingOut: string[],
): void {
  const { balance } = state;
  const record = currentRecord(state);
  const n = Object.keys(placings).length;
  const activity = record.activityName ? `: ${record.activityName}` : "";

  let companyPlaces: Map<string, number>;
  /** Players who took part, with the place that counts for them. */
  const players = new Map<string, number>();

  if (mode === "team") {
    companyPlaces = new Map(Object.entries(placings));
    for (const [companyId, place] of companyPlaces) {
      for (const p of members(state, companyId)) {
        if (!sittingOut.includes(p.id)) players.set(p.id, place);
      }
    }
  } else {
    for (const [id, place] of Object.entries(placings)) {
      const p = getPlayer(state, id);
      const gym = p.statuses.gym ? 1 : 0;
      players.set(id, Math.min(n, Math.max(1, place - gym)));
    }
    const averages = new Map<string, number>();
    for (const company of allCompanies(state)) {
      const places = members(state, company.id).flatMap((p) => players.get(p.id) ?? []);
      if (places.length > 0) {
        averages.set(company.id, places.reduce((a, b) => a + b, 0) / places.length);
      }
    }
    companyPlaces = placesBy(averages);
  }

  const entrants = companyPlaces.size;
  for (const [companyId, place] of companyPlaces) {
    record.companyPlaces[companyId] = place;
    record.companyScores[companyId] =
      entrants > 1 ? Math.max(0, (entrants - place) / (entrants - 1)) : 1;
  }
  record.activity = { name: record.activityName, mode, placings, sittingOut };

  const table = mode === "team" ? balance.points.team : balance.points.individual;
  for (const [id, place] of players) {
    const points = table[place - 1] ?? 0;
    if (points <= 0) continue;
    const name = `${ordinal(place)} place${activity}`;
    addPoints(state, id, mode === "team" ? "team" : "activity", points, name);
    getPlayer(state, id).trophies.push({ round: state.round, name });
  }
  for (let place = 1; place <= table.length; place++) {
    const winners = [...players].filter(([, pl]) => pl === place).map(([id]) => id);
    if (winners.length === 0) continue;
    state.moments.push({
      kind: "trophy",
      name: `${ordinal(place)} place`,
      winners,
      cash: 0,
      points: Math.round((table[place - 1] ?? 0) * balance.roundTypes[currentType(state)].points),
      round: state.round,
      screen: state.screen,
    });
  }

  // Last place spins the failure wheel, first place the success wheel. A losing team
  // spins everyone who played; a winning team spins its CEO.
  const placesUsed = [...(mode === "team" ? companyPlaces : players).values()];
  const first = Math.min(...placesUsed);
  const last = Math.max(...placesUsed);
  if (last <= first) return;
  for (const [id, place] of players) {
    if (place === last) state.pendingSpins.push({ playerId: id, trigger: { kind: "lastPlace" } });
  }
  const winners =
    mode === "team"
      ? [...companyPlaces].flatMap(([companyId, place]) => {
          const ceo = state.companies[companyId]?.ceoId;
          return place === first && ceo ? [ceo] : [];
        })
      : [...players].filter(([, place]) => place === first).map(([id]) => id);
  for (const id of winners) {
    state.pendingSpins.push({ playerId: id, trigger: { kind: "firstPlace" } });
  }
}

export function ordinal(n: number): string {
  if (n % 100 >= 11 && n % 100 <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}
