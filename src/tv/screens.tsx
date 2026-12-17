import { businesses } from "../content/businesses";
import { activityModes, offices, roundTypes, tiers } from "../content/rounds";
import { editions, partLabels } from "../content/news";
import {
  allCompanies,
  availableActions,
  BUSINESS_TYPES,
  businessPrice,
  ceoCrisis,
  ceoVsMarket,
  companyValue,
  currentRecord,
  currentType,
  draftTurn,
  forbesPay,
  leaderboard,
  members,
  OFFICES,
  price,
  PRICE_PARTS,
  stockIds,
  type BusinessType,
  type CompanyActionKind,
  type Game,
  type State,
} from "../engine";
import { Avatar } from "../ui/Avatar";
import { describeAction } from "../ui/describe";
import { money, quarter, shortMoney, signedMoney, signedPercent, stockPrice } from "../ui/format";
import { headlines } from "../ui/news";
import { orderedBy, ordersIn } from "../ui/orders";
import { groupOutcomes, outcomeKey } from "../ui/outcomes";
import { Chart } from "./Chart";
import { endHighlights } from "./endStats";
import { CompanyCard } from "./PlayerCard";
import type { RecapModel } from "./recapBeats";
import { CompanyName } from "../ui/CompanyName";

/** How many reveal steps a screen has; the TV shows them one by one. */
export function revealSteps(state: State, recap: RecapModel | null): number {
  if (state.screen === "market") {
    const portfolios = portfolioResults(state).length > 0 ? 1 : 0;
    return stockIds(state).length + marketBusinessTypes(state).length + portfolios;
  }
  if (state.screen === "recap" && recap) return recap.beats.length + 1;
  return 0;
}

function marketBusinessTypes(state: State): BusinessType[] {
  const outcomes = currentRecord(state).businessOutcomes;
  return BUSINESS_TYPES.filter((t) => outcomes.some((o) => o.type === t));
}

const companyName = (state: State, id: string) => state.companies[id]?.name ?? id;

/** Each company that held positions this round: what the move made and the cash back. */
function portfolioResults(state: State): { companyId: string; delta: number; payout: number }[] {
  const record = currentRecord(state);
  return Object.entries(record.payouts)
    .map(([companyId, payout]) => ({
      companyId,
      payout,
      delta: Object.values(record.holderDeltas).reduce((sum, d) => sum + (d[companyId] ?? 0), 0),
    }))
    .sort((a, b) => b.delta - a.delta);
}

// ---------------------------------------------------------------------------

export function RoundStartTv({ state }: { state: State }) {
  const type = currentType(state);
  const edition = editions[state.round === 0 ? "opening" : type];
  return (
    <div className="spread">
      <section className="page">
        <header className="page-head">
          <span className="masthead">The Daily Rat</span>
          <small>
            {quarter(state.round)} · Round {state.round + 1} of {state.roundTypes.length}
          </small>
        </header>
        <p className="kicker">
          {roundTypes[type].emoji} {roundTypes[type].label}
        </p>
        <h1 className="page-title">{edition.headline}</h1>
        <p className="deck">{roundTypes[type].about}</p>
        <p className="column">{edition.column}</p>
        <footer className="page-foot">
          <UpNext state={state} />
          <p className="folio">2</p>
        </footer>
      </section>
      <section className="page">
        <header className="page-head">
          <span className="section">Markets</span>
          <small>{state.round === 0 ? "Opening prices" : "Last quarter's moves"}</small>
        </header>
        <Stories state={state} />
        <footer className="page-foot">
          <Scandals state={state} />
          <p className="folio">3</p>
        </footer>
      </section>
    </div>
  );
}

/** One story per stock: last quarter's move and why, or the listing in the first quarter. */
function Stories({ state }: { state: State }) {
  const news = headlines(state, state.round - 1);
  const stories =
    news.length > 0
      ? news.map((h) => ({ id: h.companyId, change: h.change, text: `: ${h.why}` }))
      : stockIds(state).map((id) => ({ id, change: null, text: " lists on the market" }));
  return stories.map((story, i) => (
    <article key={story.id} className={`story ${i === 0 ? "lead" : ""}`}>
      <div>
        <p className={`dateline ${story.change !== null && story.change < 0 ? "down" : ""}`}>
          ${state.companies[story.id]?.ticker} · {stockPrice(price(state, story.id))}
          {story.change !== null && ` · ${signedPercent(story.change)}`}
        </p>
        <h2>
          {companyName(state, story.id)}
          {story.text}
        </h2>
      </div>
      <Chart prices={state.prices[story.id] ?? []} />
    </article>
  ));
}

function Scandals({ state }: { state: State }) {
  return state.moments.map((m, i) =>
    m.kind === "scandal" && m.round === state.round ? (
      <article key={i} className="scandal-box">
        <p className="kicker">Scandal</p>
        <h2>
          {state.players[m.playerId]?.name}
          {m.companyId && ` of ${companyName(state, m.companyId)}`} paid hush money to hide a secret
          baby
        </h2>
      </article>
    ) : null,
  );
}

/** The activity announced on round start, so the companies can trade on it. */
function UpNext({ state }: { state: State }) {
  const record = currentRecord(state);
  const mode = activityModes[record.activityMode];
  return (
    <div className="paper-next">
      <div>
        <small>Up next, after the decisions</small>
        <strong>
          {mode.emoji} {record.activityName ?? `${mode.label} activity`}
        </strong>
      </div>
      <em>{mode.label}</em>
    </div>
  );
}

export function ActivityTv({ state }: { state: State }) {
  const record = currentRecord(state);
  const activity = record.activity;
  const trophies = state.moments.filter(
    (m) => m.kind === "trophy" && m.round === state.round && !m.name.endsWith(" place"),
  );
  const name = record.activityName ?? "Activity";
  const mode = activityModes[record.activityMode];
  if (activity === null) {
    return (
      <div className="banner">
        <div className="big-emoji">{mode.emoji}</div>
        <h2 className="muted">Up next · {mode.label}</h2>
        <h1>{name}</h1>
        <p>
          {record.activityMode === "team"
            ? "Company against company. Every company fields as many players as the smallest one."
            : "Everyone plays for themselves. Each company is placed by its players' average place."}
        </p>
        <p>
          The best companies earn the most revenue, and the market rewards a company that beats its
          price. Last place spins the failure wheel, first place the success wheel.
        </p>
      </div>
    );
  }
  if (activity === "skipped") {
    return (
      <div className="banner">
        <h1>No activity this round</h1>
      </div>
    );
  }
  const entrants = Object.entries(activity.placings).sort((a, b) => a[1] - b[1]);
  const at = (place: number) => entrants.filter(([, p]) => p === place).map(([id]) => id);
  const label = (id: string) => {
    if (activity.mode === "individual") {
      const p = state.players[id];
      return (
        <span className="entrant">
          {p && <Avatar avatar={p.avatar} size="2.4em" />}
          <strong>{p?.name}</strong>
          {p?.companyId && <small className="muted">{companyName(state, p.companyId)}</small>}
        </span>
      );
    }
    return (
      <span className="entrant">
        <span>
          {members(state, id)
            .filter((p) => !activity.sittingOut.includes(p.id))
            .map((p) => (
              <Avatar key={p.id} avatar={p.avatar} size="1.6em" />
            ))}
        </span>
        <strong>{companyName(state, id)}</strong>
      </span>
    );
  };
  const companyPlaces = Object.entries(record.companyPlaces).sort((a, b) => a[1] - b[1]);
  return (
    <div className="activity">
      <h1>
        {mode.emoji} {name}
      </h1>
      <div className="podium">
        {[2, 1, 3].map((place) => (
          <div key={place} className={`step place-${place}`}>
            <div className="on-step">
              {at(place).map((id) => (
                <div key={id}>{label(id)}</div>
              ))}
            </div>
            <div className="block">{place}</div>
          </div>
        ))}
      </div>
      <ol className="rest" start={4}>
        {entrants
          .filter(([, p]) => p > 3)
          .map(([id, p]) => (
            <li key={id}>
              {p}. {label(id)}
            </li>
          ))}
      </ol>
      {activity.mode === "individual" && companyPlaces.length > 0 && (
        <p className="company-places">
          <strong>Companies:</strong>{" "}
          {companyPlaces.map(([id, place]) => (
            <span key={id} className="chip">
              {place}. {companyName(state, id)}
            </span>
          ))}
        </p>
      )}
      {trophies.length > 0 && (
        <div className="shelf">
          {trophies.map((m, i) =>
            m.kind === "trophy" ? (
              <div key={i} className="trophy">
                🏆 <strong>{m.name}</strong>:{" "}
                {m.winners.map((id) => state.players[id]?.name).join(", ")}
                {m.cash > 0 && <> · {money(m.cash)} to the company</>}
              </div>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

/** Open to every company, so they show once instead of on every card. */
const SHARED_ACTIONS: CompanyActionKind[] = [
  "buyStock",
  "sellStock",
  "buyBusiness",
  "sellBusiness",
  "moveOffice",
];

const COMPANY_ACTIONS: Record<CompanyActionKind, { emoji: string; label: string }> = {
  buyStock: { emoji: "📈", label: "Buy stock" },
  sellStock: { emoji: "📉", label: "Sell stock" },
  buyBusiness: { emoji: "🥙", label: "Side business" },
  sellBusiness: { emoji: "🏷️", label: "Sell business" },
  moveOffice: { emoji: "🏢", label: "Move office" },
  treat: { emoji: "🩺", label: "Treatment" },
  fire: { emoji: "🔥", label: "Fire someone" },
};

export function DecisionsTv({ game, state }: { game: Game; state: State }) {
  const available = availableActions(state);
  const type = currentType(state);
  if (state.coup) return <CoupTv state={state} />;
  const orders = ordersIn(game, state.round);
  const latest = orders[orders.length - 1];
  const by = latest ? orderedBy(latest, state) : null;
  const fired = currentRecord(state).fired;
  return (
    <div className="floor">
      <aside className="floor-side">
        <p className="floor-label">Stocks</p>
        <Tickers state={state} />
        <SharedActions state={state} />
      </aside>
      <div className="floor-main">
        <p className="floor-label">Companies</p>
        <div className="tv-companies">
          {allCompanies(state).map((c) => {
            const kinds = (available.companies[c.id] ?? []).filter(
              (k) => !SHARED_ACTIONS.includes(k),
            );
            const coup = members(state, c.id).some((p) =>
              (available.players[p.id] ?? []).includes("stageCoup"),
            );
            const mustFire = type === "recession" && !fired.includes(c.id);
            return (
              // A new key per order restarts the glow, so the company sees it was entered.
              <CompanyCard
                key={c.id === by ? `${c.id}:${orders.length}` : c.id}
                state={state}
                id={c.id}
                className={c.id === by ? "hit-good" : ""}
              >
                <div className="floor-money">
                  <strong className={c.cash < 0 ? "bad" : ""}>{money(c.cash)}</strong>
                  <small className="muted">
                    cash · worth {money(companyValue(state, c))} · {offices[c.office].label}
                    {c.revenueBoost > 0 && " · 📣"}
                  </small>
                </div>
                <div className="tags">
                  {kinds.map((k) =>
                    k === "fire" && mustFire ? (
                      <span key={k} className="tag must">
                        🔥 Must fire someone
                      </span>
                    ) : (
                      <span key={k} className="tag">
                        {COMPANY_ACTIONS[k].emoji} {COMPANY_ACTIONS[k].label}
                      </span>
                    ),
                  )}
                  {coup && <span className="tag">🗡️ Coup</span>}
                </div>
              </CompanyCard>
            );
          })}
        </div>
      </div>
      <aside className="floor-side">
        <p className="floor-label">Orders</p>
        {latest ? (
          <div className="floor-box just-in" key={orders.length}>
            <small>Just in</small>
            <p>🧾 {describeAction(latest, state)}</p>
          </div>
        ) : (
          <p className="floor-box muted">
            Agree in your company, then the CEO tells the game master.
          </p>
        )}
        <ol className="order-feed">
          {orders
            .slice(-5, -1)
            .reverse()
            .map((order, i) => (
              <li key={orders.length - i}>{describeAction(order, state)}</li>
            ))}
        </ol>
        <DraftTv state={state} />
        {type !== "standard" && (
          <p className="floor-box rule-box">
            <strong>
              {roundTypes[type].emoji} {roundTypes[type].label}:
            </strong>{" "}
            {roundTypes[type].about}
          </p>
        )}
        <NextActivity state={state} />
      </aside>
    </div>
  );
}

/** Every stock: its price, the last move and why, and its line so far. */
function Tickers({ state }: { state: State }) {
  const news = headlines(state, state.round - 1);
  return stockIds(state).map((t) => {
    const history = state.prices[t] ?? [];
    const now = price(state, t);
    const before = history[history.length - 2] ?? now;
    const why = news.find((h) => h.companyId === t)?.why;
    return (
      <div key={t} className="floor-box">
        <div className="ticker-line">
          <strong>${state.companies[t]?.ticker}</strong>
          <span>
            {stockPrice(now)}{" "}
            <small className={now >= before ? "good" : "bad"}>
              {signedPercent(now / before - 1)}
            </small>
          </span>
        </div>
        <Chart prices={history} />
        <div className="stock-about">
          {companyName(state, t)}
          {why ? `: ${why}` : ""}
        </div>
      </div>
    );
  });
}

/** What every company may do, with the prices, once instead of on every card. */
function SharedActions({ state }: { state: State }) {
  const available = availableActions(state);
  const shared = SHARED_ACTIONS.filter((k) =>
    Object.values(available.companies).some((kinds) => kinds.includes(k)),
  );
  if (shared.length === 0) return null;
  return (
    <div className="floor-box shared-box">
      <p className="floor-label">Every company can</p>
      <p>{shared.map((k) => COMPANY_ACTIONS[k].label).join(" · ")}</p>
      <p className="muted">
        {BUSINESS_TYPES.map(
          (b) => `${businesses[b].name} ${shortMoney(businessPrice(state, b))}`,
        ).join(" · ")}
      </p>
      <p className="muted">
        {OFFICES.map(
          (o) => `${offices[o].label} ${shortMoney(state.balance.offices[o].rent)}`,
        ).join(" · ")}{" "}
        a round
      </p>
    </div>
  );
}

/** The activity after the decisions, so the companies can trade on it. */
function NextActivity({ state }: { state: State }) {
  const record = currentRecord(state);
  const mode = activityModes[record.activityMode];
  return (
    <div className="floor-box next-box">
      <p className="floor-label">Up next</p>
      <strong>
        {mode.emoji} {record.activityName ?? `${mode.label} activity`}
      </strong>{" "}
      <span className="muted">· {mode.label}</span>
    </div>
  );
}

/** Recession draft: the fired players, and which company picks next. */
function DraftTv({ state }: { state: State }) {
  const turn = draftTurn(state);
  if (!turn) return null;
  return (
    <div className="draft">
      <strong>📋 Draft: {companyName(state, turn)} picks</strong>
      {state.unplaced.map((u) => {
        const p = state.players[u.playerId];
        const own = u.from === turn;
        return (
          <span key={u.playerId} className={`tv-member ${own ? "taken-back" : ""}`}>
            <Avatar avatar={p?.avatar ?? "?"} size="1.5em" /> {p?.name}{" "}
            <small className="muted">
              {own ? "can't go back" : `from ${companyName(state, u.from)}`}
            </small>
          </span>
        );
      })}
    </div>
  );
}

function CoupTv({ state }: { state: State }) {
  const coup = state.coup;
  if (!coup) return null;
  const company = state.companies[coup.companyId];
  const challenger = state.players[coup.challengerId];
  const ceo = company?.ceoId ? state.players[company.ceoId] : null;
  const staff = members(state, coup.companyId);
  return (
    <div className="vote">
      <h1>🗡️ Coup in {company?.name}</h1>
      <div className="versus">
        <div>
          {challenger && <Avatar avatar={challenger.avatar} size="5em" />}
          <h2>{challenger?.name}</h2>
          <p className="muted">Challenger</p>
        </div>
        <div className="vs">vs</div>
        <div>
          {ceo && <Avatar avatar={ceo.avatar} size="5em" />}
          <h2>👑 {ceo?.name}</h2>
          <p className="muted">CEO</p>
        </div>
      </div>
      <p>
        Show of hands. A majority of all {staff.length} members makes {challenger?.name} the new
        CEO. If it fails, {challenger?.name} spins the failure wheel.
      </p>
      <div className="votes">
        {staff.map((p) => (
          <span key={p.id}>
            <Avatar avatar={p.avatar} size="1.6em" /> {p.name}{" "}
            {coup.votes[p.id] === true ? "👍" : coup.votes[p.id] === false ? "👎" : "…"}
          </span>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function MarketTv({ state, revealed }: { state: State; revealed: number }) {
  const record = currentRecord(state);
  const types = marketBusinessTypes(state);
  const portfolios = portfolioResults(state);
  const portfoliosShown = stockIds(state).length + types.length < revealed;
  return (
    <div className="market">
      <div className="panels">
        {stockIds(state).map((t, i) => {
          const move = record.moves?.[t];
          if (!move) return null;
          const shown = i < revealed;
          const change = move.to / move.from - 1;
          const holders = Object.entries(record.holderDeltas[t] ?? {});
          const why = headlines(state, state.round).find((h) => h.companyId === t)?.why;
          return (
            <div key={t} className={`panel ${shown ? "shown" : "hidden"}`}>
              <header>
                <span>
                  <strong>${state.companies[t]?.ticker}</strong>{" "}
                  <small>{companyName(state, t)}</small>
                </span>
                <span className={`result change ${change >= 0 ? "good" : "bad"}`}>
                  {signedPercent(change)}
                </span>
              </header>
              <div className="result">
                {why && <div className="why">{why}</div>}
                <ul className="parts">
                  {PRICE_PARTS.filter((p) => Math.abs(move.parts[p]) >= 0.005).map((p) => (
                    <li key={p}>
                      {partLabels[p]}{" "}
                      <span className={move.parts[p] >= 0 ? "good" : "bad"}>
                        {signedPercent(move.parts[p])}
                      </span>
                    </li>
                  ))}
                </ul>
                <Chart prices={state.prices[t] ?? []} />
                <div className="muted small">
                  {stockPrice(move.from)} → {stockPrice(move.to)}
                </div>
                <div className="holders">
                  {holders.length > 0 && <small className="muted">💼 Positions</small>}
                  {holders.map(([id, delta]) => (
                    <span key={id}>
                      {companyName(state, id)}{" "}
                      <span className={delta >= 0 ? "good" : "bad"}>{signedMoney(delta)}</span>
                    </span>
                  ))}
                </div>
              </div>
              {!shown && <div className="face-down">?</div>}
            </div>
          );
        })}
        {types.map((type, i) => {
          const shown = stockIds(state).length + i < revealed;
          const outcomes = groupOutcomes(record.businessOutcomes.filter((o) => o.type === type));
          return (
            <div key={type} className={`panel ${shown ? "shown" : "hidden"}`}>
              <header>
                <span>
                  {businesses[type].emoji} <strong>{businesses[type].name}</strong>
                </span>
              </header>
              <div className="result outcomes">
                {outcomes.map((o) => (
                  <div key={outcomeKey(o)}>
                    {companyName(state, o.companyId)}
                    {o.count > 1 && <small className="muted"> ×{o.count}</small>}{" "}
                    {o.outcome === "income" && (
                      <span className="good">💰 {signedMoney(o.amount)}</span>
                    )}
                    {o.outcome === "quiet" && <span className="muted">😐 quiet</span>}
                    {o.outcome === "bankrupt" && <span className="bad">💥 bankrupt</span>}
                  </div>
                ))}
              </div>
              {!shown && <div className="face-down">?</div>}
            </div>
          );
        })}
        {portfolios.length > 0 && (
          <div className={`panel ${portfoliosShown ? "shown" : "hidden"}`}>
            <header>
              <span>
                💼 <strong>Portfolios</strong> <small>sold after the market</small>
              </span>
            </header>
            <div className="result outcomes">
              {portfolios.map((p) => (
                <div key={p.companyId}>
                  {companyName(state, p.companyId)}{" "}
                  <span className={p.delta >= 0 ? "good" : "bad"}>{signedMoney(p.delta)}</span>{" "}
                  <small className="muted">→ {money(p.payout)} back</small>
                </div>
              ))}
            </div>
            {!portfoliosShown && <div className="face-down">?</div>}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

/** The round's growth per company, and how each company's CEO is doing. */
export function StandingsTv({ state }: { state: State }) {
  const record = currentRecord(state);
  const tierChange = (id: string) =>
    state.moments.find(
      (m) => m.kind === "tierChange" && m.round === state.round && m.companyId === id,
    );
  return (
    <div className="standings-screen">
      <ol className="growth">
        {leaderboard(state).map((s) => {
          const c = state.companies[s.companyId];
          if (!c) return null;
          const growth = record.growth[c.id] ?? 0;
          const change = tierChange(c.id);
          return (
            <li key={c.id} className="growth-row">
              <span className="rank">{s.rank}</span>
              <div className="grow">
                <div className="growth-head">
                  <strong>
                    <CompanyName company={c} />
                  </strong>
                  <span className="growth-nums">
                    <span className="num">{money(s.value)}</span>
                    <span className={`num ${growth >= 0 ? "good" : "bad"}`}>
                      {signedPercent(growth)}
                    </span>
                  </span>
                </div>
                {change?.kind === "tierChange" && (
                  <div className="tier-change">
                    <span className="chip">
                      {tiers[change.from].emoji} → {tiers[change.to].emoji} {tiers[change.to].label}
                    </span>
                  </div>
                )}
                <div className="tv-members">
                  {members(state, c.id).map((p) => (
                    <span key={p.id} className="tv-member">
                      <Avatar avatar={p.avatar} size="1.5em" />
                      <span>
                        {c.ceoId === p.id && "👑 "}
                        {p.name}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <CeoBoard state={state} />
    </div>
  );
}

/**
 * Every CEO with the stock against the market since they took over, on a meter that fills
 * toward the crisis line: who is in trouble, and how close.
 */
function CeoBoard({ state }: { state: State }) {
  const line = state.balance.ceo.crisisDrop;
  return (
    <div className="ceo-board">
      <h3>👑 CEOs vs the market</h3>
      <ol>
        {allCompanies(state).map((c) => {
          const ceo = c.ceoId ? state.players[c.ceoId] : undefined;
          const vs = ceoVsMarket(state, c);
          const crisis = ceoCrisis(c);
          const fill = crisis ? 1 : Math.min(1, Math.max(0, -vs / line));
          return (
            <li key={c.id} className={crisis ? "crisis" : ""}>
              <div className="ceo-row">
                <Avatar avatar={ceo?.avatar ?? "?"} size="1.4em" />
                <span>
                  {ceo?.name ?? "No CEO"} <small className="muted">${c.ticker}</small>
                </span>
                <span className={`num ${vs >= 0 ? "good" : "bad"}`}>{signedPercent(vs)}</span>
              </div>
              <div className="meter" title={`Crisis at ${signedPercent(-line)}`}>
                <span style={{ width: `${fill * 100}%` }} />
              </div>
              {crisis && <div className="flag">🚨 Investors have lost faith</div>}
              {c.forbes !== null && (
                <div className="flag">📰 Forbes pay {money(forbesPay(state, c))} next</div>
              )}
            </li>
          );
        })}
      </ol>
      <p className="muted small">The bar full: {signedPercent(-line)}, a CEO crisis.</p>
    </div>
  );
}

/** Companies by value, for the pause screen. */
export function LeaderboardTv({ state }: { state: State }) {
  return (
    <ol className="standings">
      {leaderboard(state).map((s) => {
        const c = state.companies[s.companyId];
        if (!c) return null;
        return (
          <li key={c.id}>
            <span className="rank">{s.rank}</span>
            <span className="grow">
              <CompanyName company={c} />{" "}
              <span>
                {members(state, c.id).map((p) => (
                  <Avatar key={p.id} avatar={p.avatar} size="1.2em" />
                ))}
              </span>
            </span>
            <span className="num">{money(s.value)}</span>
          </li>
        );
      })}
    </ol>
  );
}

// ---------------------------------------------------------------------------

export function EndTv({ state }: { state: State }) {
  const board = leaderboard(state);
  const winner = board[0] ? state.companies[board[0].companyId] : undefined;
  const highlights = endHighlights(state);
  return (
    <div className="end">
      {winner && (
        <div className="winner">
          <div className="winner-team">
            {members(state, winner.id).map((p) => (
              <span key={p.id} className="winner-member">
                <Avatar avatar={p.avatar} size="4em" />
                <span>
                  {winner.ceoId === p.id && "👑 "}
                  {p.name}
                </span>
              </span>
            ))}
          </div>
          <h1>
            <CompanyName company={winner} /> wins
          </h1>
          <h2>{money(board[0]?.value ?? 0)}</h2>
        </div>
      )}
      <ol className="final">
        {board.slice(1).map((s) => (
          <li key={s.companyId}>
            {s.rank}. {companyName(state, s.companyId)}{" "}
            <span className="muted">{money(s.value)}</span>
          </li>
        ))}
      </ol>
      <div className="evening">
        <div className="panel shown">
          <header>
            <strong>📈 The stocks</strong>
            <small className="muted">
              {quarter(0)} → {quarter(state.roundTypes.length - 1)}
            </small>
          </header>
          <EndChart state={state} />
        </div>
        {highlights.length > 0 && (
          <ul className="panel shown highlights">
            {highlights.map((h) => (
              <li key={h.title}>
                <span className="emoji">{h.emoji}</span>
                <span>
                  <small className="muted">{h.title}</small>
                  <br />
                  {h.text}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="muted small">
        Everything was sold at the end. Debt counts against the company.
      </p>
    </div>
  );
}

/** Line colours for the end chart, one per company in table order. */
const LINE_COLORS = ["#e8b923", "#5e98d9", "#e04fbf", "#6cc070", "#e0483e", "#8c4fe0"];

/** Every stock over the whole game in one chart, the ticker at the end of each line. */
function EndChart({ state }: { state: State }) {
  const ids = stockIds(state);
  const series = ids.map((id) => state.prices[id] ?? []);
  const all = series.flat();
  const length = Math.max(...series.map((s) => s.length));
  if (all.length === 0 || length < 2) return null;
  const width = 100;
  const height = 50;
  const min = Math.min(...all);
  const span = Math.max(...all) - min || 1;
  const y = (p: number) => height - 3 - ((p - min) / span) * (height - 6);
  const x = (i: number) => (i / (length - 1)) * width;
  return (
    <div className="end-chart">
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        {series.map((prices, i) => (
          <polyline
            key={ids[i]}
            points={prices.map((p, j) => `${x(j).toFixed(1)},${y(p).toFixed(1)}`).join(" ")}
            fill="none"
            stroke={LINE_COLORS[i % LINE_COLORS.length]}
            strokeWidth="1.2"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <div className="legend">
        {ids.map((id, i) => (
          <span key={id} style={{ color: LINE_COLORS[i % LINE_COLORS.length] }}>
            ${state.companies[id]?.ticker} {stockPrice(price(state, id))}
          </span>
        ))}
      </div>
    </div>
  );
}
