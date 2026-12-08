import { businesses as businessContent } from "../content/businesses";
import { stocks as stockContent } from "../content/stocks";
import { interpolate } from "./interpolate";
import { addCash, allCompanies, businessValue, currentRecord, currentType, price } from "./queries";
import { rng } from "./rng";
import type { Rumour, State, Ticker } from "./types";
import { TICKERS } from "./types";
import { pickMembers } from "./wheel";

function cents(value: number): number {
  return Math.max(0.01, Math.round(value * 100) / 100);
}

/**
 * The price a stock lands on this round before any GM nudge: the arc's value at this
 * point of the game, plus seeded noise within the stock's volatility, plus the round
 * type's push on the whole market.
 */
export function plannedPrice(state: State, ticker: Ticker): number {
  const { stocks, roundTypes } = state.balance;
  const progress = (state.round + 1) / state.roundTypes.length;
  const arc = interpolate(stocks.arcs[state.arcs[ticker]], progress);
  const r = rng(state.seed, "stock", state.round, ticker);
  const noise = (r.next() + r.next() - 1) * stocks.volatility[ticker];
  const push = roundTypes[currentType(state)].market;
  return cents(stocks.price[ticker] * arc * (1 + noise) * push);
}

/** The price this round's market will show, nudge included. */
export function nextPrice(state: State, ticker: Ticker): number {
  const from = price(state, ticker);
  switch (state.nudges[ticker]) {
    case "boom":
      return cents(from * (1 + state.balance.stocks.nudge));
    case "crash":
      return cents(from * (1 - state.balance.stocks.nudge));
    case "flat":
      return from;
    case undefined:
      return plannedPrice(state, ticker);
  }
}

/** For the GM: every stock's coming move this round. */
export function previewMarket(state: State): Record<Ticker, { from: number; to: number }> {
  return Object.fromEntries(
    TICKERS.map((t) => [t, { from: price(state, t), to: nextPrice(state, t) }]),
  ) as Record<Ticker, { from: number; to: number }>;
}

/**
 * The newspaper's rumours: hints about this round's planned moves, right most of the time.
 * The paper writes about the stocks that are about to move the most, so reading it pays.
 */
export function writeRumours(state: State): Rumour[] {
  const { rumoursMin, rumoursMax, rumourAccuracy } = state.balance.stocks;
  const r = rng(state.seed, "rumours", state.round);
  const count = r.int(rumoursMin, rumoursMax);
  const move = (t: Ticker) => Math.abs(plannedPrice(state, t) / price(state, t) - 1);
  const movers = [...TICKERS].sort((a, b) => move(b) - move(a)).slice(0, count);
  return r.shuffle(movers).map((ticker) => {
    const up = plannedPrice(state, ticker) >= price(state, ticker);
    const truthful = r.chance(rumourAccuracy);
    const direction = up === truthful ? "up" : "down";
    return { ticker, direction, text: r.pick(stockContent[ticker].rumours[direction]) };
  });
}

/** Market screen: move every price, then roll every side business. */
export function resolveMarket(state: State): void {
  const record = currentRecord(state);
  record.moves = {};
  // Each company's biggest crash and biggest rise this round; one spin each.
  const crashes = new Map<string, { ticker: Ticker; drop: number }>();
  const booms = new Map<string, { ticker: Ticker; rise: number }>();
  for (const ticker of TICKERS) {
    const from = price(state, ticker);
    const to = nextPrice(state, ticker);
    state.prices[ticker].push(to);
    record.moves[ticker] = { from, to };

    const deltas: Record<string, number> = {};
    const change = to / from - 1;
    for (const company of allCompanies(state)) {
      const shares = company.holdings[ticker] ?? 0;
      if (shares <= 0) continue;
      deltas[company.id] = Math.round(shares * (to - from));
      if (change <= -state.balance.stocks.crashSpin) {
        const worst = crashes.get(company.id);
        if (!worst || -change > worst.drop) crashes.set(company.id, { ticker, drop: -change });
      } else if (change >= state.balance.stocks.boomSpin) {
        const best = booms.get(company.id);
        if (!best || change > best.rise) booms.set(company.id, { ticker, rise: change });
      }
    }
    record.holderDeltas[ticker] = deltas;
  }
  // One or two members lose their head over a crash; one member spins for a boom.
  for (const [companyId, crash] of crashes) {
    for (const playerId of pickMembers(state, companyId, `crash/${crash.ticker}`, 1, 2)) {
      state.pendingSpins.push({ playerId, trigger: { kind: "stockCrash", ...crash } });
    }
  }
  for (const [companyId, boom] of booms) {
    for (const playerId of pickMembers(state, companyId, `boom/${boom.ticker}`, 1, 1)) {
      state.pendingSpins.push({ playerId, trigger: { kind: "stockBoom", ...boom } });
    }
  }
  state.nudges = {};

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
