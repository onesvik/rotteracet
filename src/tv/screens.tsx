import { businesses } from "../content/businesses";
import { activityModes, offices, pointSources, roundTypes, tiers } from "../content/rounds";
import { partLabels } from "../content/news";
import {
  allCompanies,
  availableActions,
  bonusPool,
  BUSINESS_TYPES,
  businessPrice,
  companyValue,
  currentRecord,
  currentType,
  leaderboard,
  members,
  mvpRace,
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
import { money, quarter, signedMoney, signedPercent, stockPrice } from "../ui/format";
import { headlines } from "../ui/news";
import { orderedBy, ordersIn } from "../ui/orders";
import { Chart } from "./Chart";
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
  const scandals = state.moments.filter((m) => m.kind === "scandal" && m.round === state.round);
  return (
    <div className="tv-split">
      <div className="banner">
        <div className="big-emoji">{roundTypes[type].emoji}</div>
        <h1>{quarter(state.round)}</h1>
        <h2>{roundTypes[type].label}</h2>
        <p>{roundTypes[type].about}</p>
        <UpNext state={state} />
      </div>
      <article className="paper">
        <header>
          <span>The Daily Rat</span>
          <small>{quarter(state.round)}</small>
        </header>
        {scandals.map((m, i) =>
          m.kind === "scandal" ? (
            <h3 key={i} className="headline scandal">
              🗞️ SCANDAL: {state.players[m.playerId]?.name}
              {m.companyId && ` of ${companyName(state, m.companyId)}`} paid hush money to hide a
              secret baby
            </h3>
          ) : null,
        )}
        {headlines(state, state.round - 1).map((h) => (
          <p key={h.companyId} className="rumour">
            <strong>
              ${h.ticker}{" "}
              <span className={h.change >= 0 ? "up" : "down"}>{signedPercent(h.change)}</span>
            </strong>
            : {h.why}
          </p>
        ))}
        {state.round === 0 && (
          <p className="rumour">
            Every company at the table is now on the stock market. Go long on the companies you
            believe in, short the ones you do not.
          </p>
        )}
      </article>
    </div>
  );
}

/** The activity announced on round start, so the companies can trade on it. */
function UpNext({ state }: { state: State }) {
  const record = currentRecord(state);
  const mode = activityModes[record.activityMode];
  return (
    <p className="up-next">
      <small>Up next after the decisions</small>
      <strong>
        {mode.emoji} {record.activityName ?? `${mode.label} activity`}
      </strong>
      <small>{mode.label}</small>
    </p>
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
          The best companies earn the most revenue. Places 1–3 win career points. Last place spins
          the failure wheel, first place the success wheel.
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
                {m.points > 0 && <> · +{m.points} points</>}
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

const COMPANY_ICONS: Record<CompanyActionKind, string> = {
  buyStock: "📈 Buy stock",
  sellStock: "📉 Sell stock",
  buyBusiness: "🥙 Side business",
  sellBusiness: "🏷️ Sell business",
  moveOffice: "🏢 Move office",
  treat: "🩺 Treatment",
  fire: "🔥 Fire someone",
  splitBonus: "🎁 Split the bonus",
  offer: "💼 Poach a player",
};

export function DecisionsTv({ game, state }: { game: Game; state: State }) {
  const available = availableActions(state);
  const type = currentType(state);
  if (state.coup) return <CoupTv state={state} />;
  const orders = ordersIn(game, state.round);
  const latest = orders[orders.length - 1];
  const by = latest ? orderedBy(latest, state) : null;
  const news = headlines(state, state.round - 1);
  const shared = SHARED_ACTIONS.filter((k) =>
    Object.values(available.companies).some((kinds) => kinds.includes(k)),
  );
  return (
    <div className="decisions">
      {type !== "standard" && (
        <p className="rule">
          {roundTypes[type].emoji} {roundTypes[type].label}: {roundTypes[type].about}
        </p>
      )}
      <p className="latest-order" key={orders.length}>
        {latest ? (
          <>🧾 {describeAction(latest, state)}</>
        ) : (
          <span className="muted">Agree in your company, then the CEO tells the game master.</span>
        )}
      </p>
      <div className="ticker">
        {stockIds(state).map((t) => {
          const history = state.prices[t] ?? [];
          const now = price(state, t);
          const before = history[history.length - 2] ?? now;
          const why = news.find((h) => h.companyId === t)?.why;
          return (
            <div key={t}>
              <strong>${state.companies[t]?.ticker}</strong> {stockPrice(now)}{" "}
              <small className={now >= before ? "good" : "bad"}>
                {signedPercent(now / before - 1)}
              </small>
              <div className="stock-about">
                {companyName(state, t)}
                {why ? `: ${why}` : ""}
              </div>
            </div>
          );
        })}
      </div>
      {shared.length > 0 && (
        <div className="shared">
          <strong>Every company:</strong>
          {shared.map((k) => (
            <span key={k} className="chip">
              {COMPANY_ICONS[k]}
            </span>
          ))}
          <span className="muted">
            {BUSINESS_TYPES.map(
              (b) =>
                `${businesses[b].emoji} ${businesses[b].name} ${money(businessPrice(state, b))}`,
            ).join(" · ")}
            {" · "}
            {OFFICES.map(
              (o) => `${offices[o].emoji} ${money(state.balance.offices[o].rent)}/round`,
            ).join(" · ")}
          </span>
        </div>
      )}
      <div className="tv-companies">
        {allCompanies(state).map((c) => {
          const kinds = (available.companies[c.id] ?? []).filter(
            (k) => !SHARED_ACTIONS.includes(k),
          );
          const coup = members(state, c.id).some((p) =>
            (available.players[p.id] ?? []).includes("stageCoup"),
          );
          return (
            // A new key per order restarts the glow, so the company sees it was entered.
            <CompanyCard
              key={c.id === by ? `${c.id}:${orders.length}` : c.id}
              state={state}
              id={c.id}
              className={c.id === by ? "hit-good" : ""}
            >
              <div className="tv-money">
                <span className={c.cash < 0 ? "bad" : ""}>{money(c.cash)}</span>{" "}
                <small className="muted">cash · worth {money(companyValue(state, c))}</small>
              </div>
              <div className="chips small">
                {kinds.map((k) => (
                  <span key={k} className="chip">
                    {COMPANY_ICONS[k]}
                    {k === "splitBonus" && ` (${bonusPool(state, c)} points)`}
                  </span>
                ))}
                {coup && <span className="chip">🗡️ Coup</span>}
              </div>
            </CompanyCard>
          );
        })}
      </div>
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
          const outcomes = record.businessOutcomes.filter((o) => o.type === type);
          return (
            <div key={type} className={`panel ${shown ? "shown" : "hidden"}`}>
              <header>
                <span>
                  {businesses[type].emoji} <strong>{businesses[type].name}</strong>
                </span>
              </header>
              <div className="result outcomes">
                {outcomes.map((o) => (
                  <div key={o.businessId}>
                    {companyName(state, o.companyId)}{" "}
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

/** The round's growth per company, and the career points each member earned. */
export function StandingsTv({ state }: { state: State }) {
  const record = currentRecord(state);
  const points = state.points.filter((e) => e.round === state.round);
  const race = mvpRace(state);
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
                  <span className="num">{money(s.value)}</span>
                  <span className={`num ${growth >= 0 ? "good" : "bad"}`}>
                    {signedPercent(growth)}
                  </span>
                  {change?.kind === "tierChange" && (
                    <span className="chip">
                      {tiers[change.from].emoji} → {tiers[change.to].emoji} {tiers[change.to].label}
                    </span>
                  )}
                </div>
                <div className="tv-members">
                  {members(state, c.id).map((p) => {
                    const mine = points.filter((e) => e.playerId === p.id);
                    const total = mine.reduce((sum, e) => sum + e.amount, 0);
                    return (
                      <span key={p.id} className="tv-member">
                        <Avatar avatar={p.avatar} size="1.5em" />
                        <span>
                          {c.ceoId === p.id && "👑 "}
                          {p.name}
                        </span>
                        {total !== 0 && (
                          <strong className={total > 0 ? "good" : "bad"}>
                            {total > 0 ? "+" : ""}
                            {total}
                          </strong>
                        )}
                        <small>{mine.map((e) => pointSources[e.source].emoji).join("")}</small>
                      </span>
                    );
                  })}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="mvp-race">
        <h3>🏅 MVP race</h3>
        <ol>
          {race.slice(0, 5).map((s) => {
            const p = state.players[s.playerId];
            return (
              <li key={s.playerId}>
                <span className="rank">{s.rank}</span>
                <Avatar avatar={p?.avatar ?? "?"} size="1.4em" /> {p?.name}{" "}
                <span className="num">{s.points}</span>
              </li>
            );
          })}
        </ol>
      </div>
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
  const race = mvpRace(state);
  const mvp = race[0] ? state.players[race[0].playerId] : undefined;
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
          <li key={s.companyId} value={s.rank}>
            {companyName(state, s.companyId)} <span className="muted">{money(s.value)}</span>
          </li>
        ))}
      </ol>
      {mvp && race[0] && (
        <div className="mvp">
          <Avatar avatar={mvp.avatar} size="3em" />
          <div>
            <h2>🏅 MVP: {mvp.name}</h2>
            <p className="muted">
              {race[0].points} career points
              {race[1] && ` · then ${state.players[race[1].playerId]?.name} (${race[1].points})`}
              {race[2] && `, ${state.players[race[2].playerId]?.name} (${race[2].points})`}
            </p>
          </div>
        </div>
      )}
      <p className="muted small">
        Everything was sold at the end. Debt counts against the company.
      </p>
    </div>
  );
}
