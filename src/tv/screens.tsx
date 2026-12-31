import { roundTypes } from "../content/rounds";
import { statusInfo } from "../content/wheel";
import {
  allCompanies,
  availableActions,
  betPayout,
  cashHistory,
  cureCost,
  currentRecord,
  currentType,
  leaderboard,
  members,
  ordinal,
  prizeFor,
  STATUSES,
  type Game,
  type State,
  type StatusId,
} from "../engine";
import { Avatar } from "../ui/Avatar";
import { CompanyName } from "../ui/CompanyName";
import { describeAction } from "../ui/describe";
import { money, quarter, signedMoney } from "../ui/format";
import { orderedBy, ordersIn } from "../ui/orders";
import { endHighlights } from "./endStats";
import { CompanyCard } from "./PlayerCard";
import type { RecapModel } from "./recapBeats";

/** How many reveal steps a screen has; the TV shows them one by one. */
export function revealSteps(state: State, recap: RecapModel | null): number {
  if (state.screen === "recap" && recap) return recap.beats.length + 1;
  return 0;
}

const companyName = (state: State, id: string) => state.companies[id]?.name ?? id;

/** The prize for each place this round, with every team playing. */
function prizes(state: State): number[] {
  const n = allCompanies(state).length;
  return Array.from({ length: n }, (_, i) => prizeFor(state, i + 1, n));
}

// ---------------------------------------------------------------------------

export function ActivityTv({ state }: { state: State }) {
  const record = currentRecord(state);
  const activity = record.activity;
  const name = record.activityName ?? "Activity";
  if (activity === null) {
    return (
      <div className="banner">
        <div className="big-emoji">🏆</div>
        <h2 className="muted">Up next</h2>
        <h1>{name}</h1>
        <p>
          Team against team. Prizes:{" "}
          {prizes(state)
            .map((p, i) => `${i + 1}. ${money(p)}`)
            .join(" · ")}
          .
        </p>
        <p>The winning team and the losing team spin the wheel.</p>
      </div>
    );
  }
  if (activity === "skipped") {
    return (
      <div className="banner">
        <h1>No activity this round</h1>
        <p>Bets are paid back.</p>
      </div>
    );
  }
  const entrants = Object.entries(record.companyPlaces).sort((a, b) => a[1] - b[1]);
  const at = (place: number) => entrants.filter(([, p]) => p === place).map(([id]) => id);
  const label = (id: string) => (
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
  return (
    <div className="activity">
      <h1>🏆 {name}</h1>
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
    </div>
  );
}

// ---------------------------------------------------------------------------

export function DecisionsTv({ game, state }: { game: Game; state: State }) {
  const available = availableActions(state);
  const type = currentType(state);
  const record = currentRecord(state);
  const orders = ordersIn(game, state.round);
  const latest = orders[orders.length - 1];
  const by = latest ? orderedBy(latest, state) : null;
  // Placed by the cash the round started with, so a bet does not reshuffle the cards.
  const start = (id: string) => record.startCash[id] ?? state.companies[id]?.cash ?? 0;
  const standings = [...allCompanies(state)]
    .sort((a, b) => start(b.id) - start(a.id))
    .map((company, _, sorted) => ({
      company,
      rank: sorted.findIndex((o) => start(o.id) === start(company.id)) + 1,
    }));
  return (
    <div className="trading">
      <div className="trading-banner">
        <div>
          <p className="floor-label">Up next</p>
          <strong>🏆 {record.activityName ?? "Activity"}</strong>
        </div>
        {type !== "standard" && (
          <p className="rule-box">
            <strong>
              {roundTypes[type].emoji} {roundTypes[type].label}:
            </strong>{" "}
            {roundTypes[type].about}
          </p>
        )}
      </div>
      <div className="trading-body">
        <div
          className="trading-teams"
          style={{
            gridTemplateColumns: `repeat(${teamColumns(allCompanies(state).length)}, minmax(0, 1fr))`,
          }}
        >
          {standings.map(({ company: c, rank }) => {
            const kinds = available.companies[c.id] ?? [];
            const mustFire =
              type === "layoffs" && !record.fired.includes(c.id) && kinds.includes("fire");
            return (
              // A new key per order restarts the glow, so the team sees it was entered.
              <CompanyCard
                key={c.id === by ? `${c.id}:${orders.length}` : c.id}
                state={state}
                id={c.id}
                className={c.id === by ? "hit-good" : ""}
              >
                <strong className={`trading-cash ${c.cash < 0 ? "bad" : ""}`}>
                  <small>{ordinal(rank)}</small> {money(c.cash)}
                </strong>
                {mustFire && (
                  <div className="tags">
                    <span className="tag must">🔥 Must fire someone</span>
                  </div>
                )}
              </CompanyCard>
            );
          })}
        </div>
      </div>
      <div className="trading-bottom">
        <section className="trading-orders">
          <p className="floor-label">Orders</p>
          {latest ? (
            <div className="floor-box just-in" key={orders.length}>
              <small>Just in</small>
              <p>🧾 {describeAction(latest, state)}</p>
            </div>
          ) : (
            <p className="floor-box muted">Agree in your team, then tell the game master.</p>
          )}
          <ol className="order-feed">
            {orders
              .slice(-6, -1)
              .reverse()
              .map((order, i) => (
                <li key={orders.length - i}>{describeAction(order, state)}</li>
              ))}
          </ol>
        </section>
        <Rules state={state} full={state.round === 0} />
      </div>
    </div>
  );
}

/** Four teams sit two by two; up to three share a row, more fill rows of three. */
function teamColumns(n: number): number {
  return n === 4 ? 2 : Math.min(n, 3);
}

/** What each habit does, short enough to read from the sofa. */
const HABIT: Record<StatusId, string> = {
  alcoholic: "−$30 a round",
  sugarBaby: "−$50 a round",
  doomscroller: "−$40 a round",
  gambler: "Slot machine every round",
};

/** The rules, one row each: in full in the first round, shorter after that. */
function Rules({ state, full }: { state: State; full: boolean }) {
  return (
    <section className="trading-rules">
      <p className="floor-label">Rules</p>
      <div className="rule-rows">
        <div className="floor-box rule-row">
          <strong>🏆 Prizes</strong>
          <ol className="prize-list">
            {prizes(state).map((p, i) => (
              <li key={i}>
                <span>{ordinal(i + 1)}</span> <strong>{money(p)}</strong>
              </li>
            ))}
          </ol>
        </div>
        <div className="floor-box rule-row">
          <strong>🎯 Bet</strong>
          <p>
            {full
              ? `Bet on another team. It wins: ${betPayout(state)}× back. It doesn't: the stake is lost.`
              : `A winning bet pays ${betPayout(state)}×.`}
          </p>
        </div>
        <div className="floor-box rule-row">
          <strong>🔥 Fire</strong>
          <p>
            {full
              ? "The CEO can fire one person each round. Employees can agree to kick out the CEO. The team in last place decides where the fired person ends up."
              : "The CEO fires one a round, or the employees oust the CEO. The team in last place picks where they go."}
          </p>
        </div>
        <div className="floor-box rule-row">
          <strong>🩺 Habits</strong>
          <Habits state={state} />
        </div>
      </div>
    </section>
  );
}

/** Each habit: what it costs the team, and what curing it costs. */
function Habits({ state }: { state: State }) {
  return (
    <div className="habits">
      <table>
        <tbody>
          {STATUSES.map((s) => (
            <tr key={s}>
              <td>
                {statusInfo[s].emoji} {statusInfo[s].label}
              </td>
              <td className="muted">{HABIT[s]}</td>
              <td className="num">Cure {money(cureCost(state, s))}</td>
            </tr>
          ))}
          <tr>
            <td>💪 Gym arc</td>
            <td className="muted">
              +{money(state.balance.wheel.gym.perRound)} a round for{" "}
              {state.balance.wheel.gym.rounds} rounds
            </td>
            <td />
          </tr>
        </tbody>
      </table>
    </div>
  );
}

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
                <span>{p.name}</span>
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
            <strong>📈 The evening</strong>
            <small className="muted">
              {quarter(0)} → {quarter(state.round)}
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
    </div>
  );
}

/** Line colours for the end chart, one per team in table order. */
const LINE_COLORS = ["#e8b923", "#5e98d9", "#e04fbf", "#6cc070", "#e0483e", "#8c4fe0"];

/** Every team's cash over the whole game in one chart. */
function EndChart({ state }: { state: State }) {
  const teams = allCompanies(state);
  const series = teams.map((c) => cashHistory(state, c.id));
  const all = series.flat();
  const length = Math.max(...series.map((s) => s.length));
  if (all.length === 0 || length < 2) return null;
  const width = 100;
  const height = 50;
  const min = Math.min(...all);
  const span = Math.max(...all) - min || 1;
  const y = (p: number) => height - 3 - ((p - min) / span) * (height - 6);
  const x = (i: number) => (i / (length - 1)) * width;
  const start = state.config.startingCash;
  return (
    <div className="end-chart">
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        {series.map((cash, i) => (
          <polyline
            key={teams[i]?.id}
            points={cash.map((p, j) => `${x(j).toFixed(1)},${y(p).toFixed(1)}`).join(" ")}
            fill="none"
            stroke={LINE_COLORS[i % LINE_COLORS.length]}
            strokeWidth="1.2"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <div className="legend">
        {teams.map((c, i) => (
          <span key={c.id} style={{ color: LINE_COLORS[i % LINE_COLORS.length] }}>
            ${c.ticker} {signedMoney(c.cash - start)}
          </span>
        ))}
      </div>
    </div>
  );
}
