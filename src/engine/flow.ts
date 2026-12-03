import type { Balance } from "./balance";
import { resolveCareer } from "./career";
import { resolveRecap } from "./economy";
import { resolveMarket, writeRumours } from "./market";
import {
  activePlayers,
  addCash,
  businessValue,
  companyOf,
  currentRecord,
  currentType,
  equityValue,
  getCompany,
  getPlayer,
  holdingsValue,
  members,
  RuleError,
} from "./queries";
import { rng } from "./rng";
import type { GameConfig, RoundRecord, State } from "./types";
import { ARCS, SCREENS, TICKERS } from "./types";

export function createState(config: GameConfig, balance: Balance, seed: string): State {
  validateConfig(config);
  const state: State = {
    config,
    balance,
    seed,
    round: 0,
    screen: "roundStart",
    roundTypes: config.rounds.map((r) => r.type),
    arcs: Object.fromEntries(
      TICKERS.map((t) => [t, config.arcs?.[t] ?? rng(seed, "arc", t).pick(ARCS)]),
    ) as State["arcs"],
    playerOrder: config.players.map((p) => p.id),
    players: {},
    companies: {},
    prices: Object.fromEntries(
      TICKERS.map((t) => [t, [balance.stocks.price[t]]]),
    ) as State["prices"],
    nudges: {},
    forcedBankruptcies: {},
    forcedSlots: {},
    rounds: [],
    ledger: [],
    moments: [],
    pendingSpins: [],
    pendingBabies: [],
    vote: null,
    nextId: 1,
  };
  for (const p of config.players) {
    state.players[p.id] = {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      companyId: config.companies.find((c) => c.members.includes(p.id))?.id ?? null,
      xp: 0,
      level: 1,
      cash: config.startingCash,
      lifestyle: "studio",
      holdings: {},
      businesses: [],
      statuses: {},
      immune: false,
      viral: false,
      trophies: [],
      pendingXp: [],
      babyChance: balance.baby.chance,
      hadBaby: false,
      hushRound: null,
      trialRounds: 0,
      removed: false,
    };
  }
  for (const c of config.companies) {
    state.companies[c.id] = {
      id: c.id,
      name: c.name,
      treasury: balance.company.seedPerMember * c.members.length,
      holdings: {},
      lastRevenue: 0,
      tier: "startup",
      ceoId: null,
      cSuiteIds: [],
      voteUsed: false,
      scandalCeoId: null,
      bonusSplit: null,
    };
  }
  enterRoundStart(state);
  return state;
}

function validateConfig(config: GameConfig): void {
  const ids = new Set(config.players.map((p) => p.id));
  if (ids.size !== config.players.length) throw new RuleError("Player ids must be unique");
  if (config.players.length < 2) throw new RuleError("A game needs at least 2 players");
  if (config.rounds.length < 1) throw new RuleError("A game needs at least 1 round");
  const seen = new Set<string>();
  for (const c of config.companies) {
    for (const id of c.members) {
      if (!ids.has(id)) throw new RuleError(`Company ${c.name} has an unknown member ${id}`);
      if (seen.has(id)) throw new RuleError(`Player ${id} is in more than one company`);
      seen.add(id);
    }
  }
}

function emptyRecord(state: State): RoundRecord {
  return {
    type: currentType(state),
    activityName: state.config.rounds[state.round]?.activity ?? null,
    activity: null,
    scores: {},
    companyScores: {},
    rumours: [],
    moves: null,
    holderDeltas: {},
    businessOutcomes: [],
    companyResults: {},
    career: {},
    fired: [],
    done: [],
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
  for (const company of Object.values(state.companies)) {
    if (company.ceoId === null) continue;
    const ceo = getPlayer(state, company.ceoId);
    if (ceo.hadBaby) continue;
    if (rng(state.seed, "baby", state.round, ceo.id).chance(babyChance(state, ceo.id))) {
      startBaby(state, ceo.id);
    } else {
      ceo.babyChance += state.balance.baby.step;
    }
  }

  currentRecord(state).rumours = writeRumours(state);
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
  if (next === "career") resolveCareer(state);
}

/** End of game: sell everything, pay out equity and pension. Debt stays as negative cash. */
export function settle(state: State): void {
  const players = activePlayers(state);
  const equity = new Map(players.map((p) => [p.id, equityValue(state, p.id)]));
  for (const p of players) {
    addCash(state, p.id, "settlement", holdingsValue(state, p.holdings), "stocks");
    addCash(
      state,
      p.id,
      "settlement",
      p.businesses.reduce((sum, b) => sum + businessValue(state, b), 0),
      "businesses",
    );
    addCash(state, p.id, "equity", equity.get(p.id) ?? 0);
    addCash(state, p.id, "pension", p.level * state.balance.pensionPerLevel);
    p.holdings = {};
    p.businesses = [];
  }
  state.pendingSpins = [];
  state.pendingBabies = [];
  state.vote = null;
  state.screen = "end";
  state.moments.push({ kind: "gameOver", round: state.round, screen: "end" });
}

/**
 * Activity placings. Personal scores run from 1 (first) to 0 (last); a doomscroller
 * drops one place per level. Places 1–3 win prizes and XP; last place spins the wheel.
 */
export function recordActivity(
  state: State,
  mode: "player" | "company",
  placings: Record<string, number>,
): void {
  const { balance } = state;
  const record = currentRecord(state);
  const roundType = balance.roundTypes[currentType(state)];
  const entrants = Object.keys(placings);
  const n = entrants.length;
  const score = (place: number) => (n > 1 ? Math.max(0, (n - place) / (n - 1)) : 1);
  const doom = (playerId: string) => getPlayer(state, playerId).statuses.doomscroller?.level ?? 0;

  // Effective place per player.
  const places = new Map<string, number>();
  if (mode === "player") {
    for (const [id, place] of Object.entries(placings)) {
      places.set(id, Math.min(n, place + doom(id)));
    }
  } else {
    for (const [companyId, place] of Object.entries(placings)) {
      for (const p of members(state, companyId)) places.set(p.id, place);
    }
  }

  for (const [id, place] of places) {
    record.scores[id] =
      mode === "player" ? score(place) : Math.max(0, score(place) - doom(id) / Math.max(1, n - 1));
  }
  for (const company of Object.values(state.companies)) {
    if (mode === "company") {
      const place = placings[company.id];
      if (place !== undefined) record.companyScores[company.id] = score(place);
    } else {
      const scored = members(state, company.id).filter((p) => p.id in record.scores);
      if (scored.length > 0) {
        record.companyScores[company.id] =
          scored.reduce((sum, p) => sum + (record.scores[p.id] ?? 0), 0) / scored.length;
      }
    }
  }

  record.activity = { name: record.activityName, mode, placings };

  const activity = record.activityName ? `: ${record.activityName}` : "";
  for (const [id, place] of places) {
    const cash = Math.round((balance.prizes[place - 1] ?? 0) * roundType.prizes);
    const xp = Math.round((balance.xp.placing[place - 1] ?? 0) * roundType.xp);
    if (cash === 0 && xp === 0) continue;
    const name = `${ordinal(place)} place${activity}`;
    addCash(state, id, "trophy", cash, name);
    const p = getPlayer(state, id);
    p.pendingXp.push({ source: "placing", amount: xp, note: name });
    p.trophies.push({ round: state.round, name });
  }
  for (let place = 1; place <= Math.min(n, balance.prizes.length); place++) {
    const winners = [...places].filter(([, pl]) => pl === place).map(([id]) => id);
    if (winners.length === 0) continue;
    state.moments.push({
      kind: "trophy",
      name: `${ordinal(place)} place`,
      winners,
      cash: Math.round((balance.prizes[place - 1] ?? 0) * roundType.prizes),
      xp: Math.round((balance.xp.placing[place - 1] ?? 0) * roundType.xp),
      round: state.round,
      screen: state.screen,
    });
  }

  const first = Math.min(...places.values());
  const last = Math.max(...places.values());
  if (last > first) {
    for (const [id, place] of places) {
      if (place === last) state.pendingSpins.push({ playerId: id, trigger: { kind: "lastPlace" } });
    }
    // Winning spins the success wheel. A winning company spins only its CEO.
    const winners =
      mode === "player"
        ? [...places].filter(([, place]) => place === first).map(([id]) => id)
        : Object.entries(placings)
            .filter(([, place]) => place === first)
            .flatMap(([companyId]) => getCompany(state, companyId).ceoId ?? []);
    for (const id of winners) {
      state.pendingSpins.push({ playerId: id, trigger: { kind: "firstPlace" } });
    }
  }
}

function ordinal(n: number): string {
  if (n % 100 >= 11 && n % 100 <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}
