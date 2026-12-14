import { businesses as businessContent } from "../content/businesses";
import {
  activePlayers,
  addCash,
  allCompanies,
  businessValue,
  ceoBehind,
  ceoCrisis,
  companyOf,
  longValue,
  currentRecord,
  currentType,
  members,
  price,
  shortValue,
  stockIds,
} from "./queries";
import { rng } from "./rng";
import type { PricePart, PriceReason, RoundRecord, State, StockMove } from "./types";
import { PRICE_PARTS, STATUSES } from "./types";
import { pickMembers } from "./wheel";

function cents(value: number): number {
  return Math.max(0.01, Math.round(value * 100) / 100);
}

/** Places run from 1; ties share a place. Higher value is a better (lower) place. */
function rankBy(values: Map<string, number>): Map<string, number> {
  const sorted = [...values.values()].sort((a, b) => b - a);
  return new Map([...values].map(([id, v]) => [id, sorted.indexOf(v) + 1]));
}

/**
 * The activity's push: a small fixed reward for the place, plus surprise. The market
 * expects the companies to finish in the order of their price before the activity, so a
 * last-ranked company that wins jumps far more than a favourite that wins.
 */
function activityReasons(state: State, record: RoundRecord): Map<string, PriceReason> {
  const { place, surprise } = state.balance.stocks;
  const placed = Object.entries(record.companyPlaces);
  const reasons = new Map<string, PriceReason>();
  if (placed.length < 2) return reasons;
  const expected = rankBy(new Map(placed.map(([id]) => [id, price(state, id)])));
  const n = placed.length;
  for (const [id, actual] of placed) {
    const exp = expected.get(id) ?? actual;
    const score = (n - actual) / (n - 1);
    const amount = place * (2 * score - 1) + (surprise * (exp - actual)) / (n - 1);
    reasons.set(id, { part: "activity", place: actual, expected: exp, entrants: n, amount });
  }
  return reasons;
}

/**
 * Each member's statuses, per level, divided by the company's size. The CEO's count
 * `ceoStatus` times: a drunk CEO makes the front page.
 */
function statusReasons(state: State, companyId: string): PriceReason[] {
  const { statuses: weights, ceoStatus } = state.balance.stocks;
  const staff = members(state, companyId);
  if (staff.length === 0) return [];
  const ceoId = state.companies[companyId]?.ceoId ?? null;
  const reasons: PriceReason[] = [];
  for (const status of STATUSES) {
    const weight = weights[status] ?? 0;
    const levels = staff.reduce(
      (sum, p) => sum + (p.statuses[status]?.level ?? 0) * (p.id === ceoId ? ceoStatus : 1),
      0,
    );
    const count = staff.filter((p) => p.statuses[status]).length;
    if (weight === 0 || levels === 0) continue;
    reasons.push({ part: "statuses", status, count, amount: (weight * levels) / staff.length });
  }
  return reasons;
}

/**
 * What the company did, or what happened to it, since the last market: a spin in last
 * round's recap moves this round's price. Plus a CEO crisis, for as long as it lasts.
 */
function eventReasons(state: State, companyId: string): PriceReason[] {
  const { events } = state.balance.stocks;
  const reasons: PriceReason[] = [];
  const add = (event: keyof typeof events, playerId: string | null) => {
    reasons.push({ part: "events", event, playerId, amount: events[event] });
  };
  const playerCompany = (id: string) => companyOf(state, id)?.id ?? null;
  const company = state.companies[companyId];
  if (company && ceoCrisis(company)) add("crisis", company.ceoId);
  // A celebrity CEO lifts the stock every round on the cover, while the pay grows.
  if (company && company.forbes !== null) add("forbes", company.ceoId);
  const from = state.rounds[state.round - 1]?.marketMark ?? 0;
  // A new CEO who replaces one in crisis is a fresh start; replacing one who was doing
  // fine is turmoil (the coup event).
  const fresh = state.moments
    .slice(from)
    .some((m) => m.kind === "newCeo" && m.companyId === companyId && m.crisis);
  if (fresh) add("freshStart", null);
  for (const m of state.moments.slice(from)) {
    switch (m.kind) {
      case "officeMove":
        if (m.companyId === companyId && m.to !== "garage" && m.to !== m.from) {
          add(m.to === "tower" ? "tower" : "office", null);
        }
        break;
      case "bankrupt":
        if (m.companyId === companyId) add("bankrupt", m.playerId);
        break;
      case "coup":
        if (m.companyId === companyId && m.passed && !fresh) add("coup", m.challengerId);
        break;
      case "fired":
        if (m.companyId === companyId && currentType(state) === "recession") {
          add("fired", m.playerId);
        }
        break;
      case "scandal":
        if (m.companyId === companyId) add("scandal", m.playerId);
        break;
      case "parent":
        if (playerCompany(m.playerId) === companyId) add("parent", m.playerId);
        break;
      case "spin":
        if (playerCompany(m.playerId) !== companyId || m.immune) break;
        if (m.slot === "viral") add("viral", m.playerId);
        if (m.slot === "lottery") add("lottery", m.playerId);
        break;
      default:
        break;
    }
  }
  return reasons;
}

/**
 * Every company's coming move with the information known now. Before the activity is
 * played its part is zero, so the GM's preview fills in as the round goes.
 */
export function planMoves(state: State): Record<string, StockMove> {
  const record = currentRecord(state);
  const { stocks, roundTypes } = state.balance;
  const activity = activityReasons(state, record);
  const { swing } = roundTypes[currentType(state)];
  const cap = stocks.cap * (swing > 1 ? 1.5 : 1);
  const moves: Record<string, StockMove> = {};
  for (const company of allCompanies(state)) {
    const from = price(state, company.id);
    const r = rng(state.seed, "stock", state.round, company.id);
    const noise = (r.next() + r.next() - 1) * stocks.noise;
    const reasons: PriceReason[] = [
      ...(activity.has(company.id) ? [activity.get(company.id) as PriceReason] : []),
      ...statusReasons(state, company.id),
      ...eventReasons(state, company.id),
      { part: "market", amount: noise },
    ];
    // A bull market blows up what the company did: the activity and events, not the noise.
    for (const reason of reasons) {
      if (reason.part === "activity" || reason.part === "events") reason.amount *= swing;
    }
    const parts = Object.fromEntries(PRICE_PARTS.map((p) => [p, 0])) as Record<PricePart, number>;
    for (const reason of reasons) parts[reason.part] += reason.amount;
    const nudge = state.nudges[company.id];
    if (nudge) {
      const sum = PRICE_PARTS.reduce((s, p) => s + parts[p], 0);
      const push = stocks.nudge * swing;
      const amount = nudge === "boom" ? push : nudge === "crash" ? -push : -sum;
      reasons.push({ part: "gm", nudge, amount });
      parts.gm += amount;
    }
    const total = PRICE_PARTS.reduce((s, p) => s + parts[p], 0);
    const capped = Math.max(-cap, Math.min(cap, total));
    moves[company.id] = { from, to: cents(from * (1 + capped)), parts, reasons };
  }
  return moves;
}

/** For the GM: every stock's coming move this round, with what is known so far. */
export function previewMarket(state: State): Record<string, StockMove> {
  return planMoves(state);
}

/**
 * Market screen: roll every side business, move every price, then sell every long and
 * short at the new prices. A position lives for one market.
 */
export function resolveMarket(state: State): void {
  rollBusinesses(state);
  movePrices(state);
  closePositions(state);
  // Investors lose faith in a CEO whose stock fell well behind the market, for good.
  for (const company of allCompanies(state)) {
    if (company.ceoId !== null && ceoBehind(state, company) >= state.balance.ceo.crisisDrop) {
      company.crisis = true;
    }
  }
  currentRecord(state).marketMark = state.moments.length;
}

function closePositions(state: State): void {
  const record = currentRecord(state);
  for (const company of allCompanies(state)) {
    let total = 0;
    for (const stock of stockIds(state)) {
      const ticker = state.companies[stock]?.ticker ?? stock;
      const long = longValue(state, company, stock);
      const short = shortValue(company, stock);
      if (long > 0) addCash(state, company.id, "stockTrade", long, `${ticker} closed`);
      if (short > 0) addCash(state, company.id, "stockTrade", short, `${ticker} short closed`);
      total += long + short;
    }
    if (total > 0) record.payouts[company.id] = total;
    company.holdings = {};
    company.shorts = {};
  }
}

function movePrices(state: State): void {
  const record = currentRecord(state);
  const { stocks } = state.balance;
  const moves = planMoves(state);
  record.moves = moves;
  // Each holder's biggest loss and biggest gain this round; one spin each.
  const crashes = new Map<string, { stock: string; drop: number }>();
  const booms = new Map<string, { stock: string; rise: number }>();
  for (const [stock, move] of Object.entries(moves)) {
    (state.prices[stock] ??= [move.from]).push(move.to);
    const change = move.to / move.from - 1;
    const deltas: Record<string, number> = {};
    for (const company of allCompanies(state)) {
      const shares = company.holdings[stock] ?? 0;
      const short = company.shorts[stock] ?? 0;
      if (shares <= 0 && short <= 0) continue;
      let delta = 0;
      if (shares > 0) delta += shares * (move.to - move.from);
      if (short > 0) {
        company.shorts[stock] = short * (1 - change);
        delta -= short * change;
      }
      deltas[company.id] = Math.round(delta);
      const before = shares * move.from + short;
      const swing = before > 0 ? delta / before : 0;
      if (swing <= -stocks.crashSpin) {
        const worst = crashes.get(company.id);
        if (!worst || -swing > worst.drop) crashes.set(company.id, { stock, drop: -swing });
      } else if (swing >= stocks.boomSpin) {
        const best = booms.get(company.id);
        if (!best || swing > best.rise) booms.set(company.id, { stock, rise: swing });
      }
    }
    record.holderDeltas[stock] = deltas;
  }
  // One or two members lose their head over a crash; one member spins for a boom.
  for (const [companyId, crash] of crashes) {
    for (const playerId of pickMembers(state, companyId, `crash/${crash.stock}`, 1, 2)) {
      state.pendingSpins.push({ playerId, trigger: { kind: "stockCrash", ...crash } });
    }
  }
  for (const [companyId, boom] of booms) {
    for (const playerId of pickMembers(state, companyId, `boom/${boom.stock}`, 1, 1)) {
      state.pendingSpins.push({ playerId, trigger: { kind: "stockBoom", ...boom } });
    }
  }
  // A company whose own stock crashes: its CEO spins.
  for (const company of allCompanies(state)) {
    const move = moves[company.id];
    if (!move || company.ceoId === null) continue;
    const drop = 1 - move.to / move.from;
    if (drop >= stocks.ownCrashSpin && activePlayers(state).some((p) => p.id === company.ceoId)) {
      state.pendingSpins.push({
        playerId: company.ceoId,
        trigger: { kind: "stockCrash", stock: company.id, drop, own: true },
      });
    }
  }
  state.nudges = {};
}

function rollBusinesses(state: State): void {
  const record = currentRecord(state);
  for (const company of allCompanies(state)) {
    for (const business of [...company.businesses]) {
      const odds = state.balance.businesses[business.type];
      const r = rng(state.seed, "business", state.round, business.id);
      const roll = r.next();
      const forced = business.id in state.forcedBankruptcies;
      const base = { companyId: company.id, businessId: business.id, type: business.type };
      if (forced || roll < odds.failChance) {
        const playerId = pickMembers(state, company.id, `bankrupt/${business.id}`, 1, 1)[0];
        const name = playerId ? (state.players[playerId]?.name ?? company.name) : company.name;
        const reason = (
          state.forcedBankruptcies[business.id] ??
          r.pick(businessContent[business.type].bankruptcyReasons)
        ).replaceAll("{name}", name);
        company.businesses = company.businesses.filter((b) => b.id !== business.id);
        record.businessOutcomes.push({
          ...base,
          outcome: "bankrupt",
          amount: -businessValue(state, business),
          reason,
          playerId: playerId ?? null,
        });
        state.moments.push({
          kind: "bankrupt",
          companyId: company.id,
          playerId: playerId ?? null,
          business: business.type,
          reason,
          price: business.price,
          round: state.round,
          screen: state.screen,
        });
        if (playerId) {
          state.pendingSpins.push({
            playerId,
            trigger: { kind: "bankrupt", business: business.type },
          });
        }
      } else if (roll < odds.failChance + odds.incomeChance) {
        addCash(state, company.id, "business", odds.income, business.type);
        record.businessOutcomes.push({
          ...base,
          outcome: "income",
          amount: odds.income,
          reason: null,
          playerId: null,
        });
      } else {
        record.businessOutcomes.push({
          ...base,
          outcome: "quiet",
          amount: 0,
          reason: null,
          playerId: null,
        });
      }
    }
  }
  state.forcedBankruptcies = {};
}
