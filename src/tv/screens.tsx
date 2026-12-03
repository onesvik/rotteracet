import { useEffect, useMemo, useState } from "react";
import { businesses } from "../content/businesses";
import { recapLabel } from "../content/recap";
import { lifestyles, roles, roundTypes, tiers } from "../content/rounds";
import { stocks } from "../content/stocks";
import { titleFor } from "../content/titles";
import {
  activePlayers,
  bonusPool,
  BUSINESS_TYPES,
  businessPrice,
  companyValue,
  currentRecord,
  currentType,
  leaderboard,
  members,
  netWorth,
  price,
  recapSteps,
  replayValid,
  roleOf,
  TICKERS,
  xpToReach,
  type BusinessType,
  type CompanyActionKind,
  type Game,
  type PlayerActionKind,
  type State,
} from "../engine";
import { availableActions } from "../engine";
import { Avatar } from "../ui/Avatar";
import { money, signedMoney, signedPercent, stockPrice } from "../ui/format";
import { Chart } from "./Chart";
import { PlayerCard } from "./PlayerCard";

/** How many reveal steps a screen has; the TV shows them one by one. */
export function revealSteps(state: State): number {
  if (state.screen === "market") return TICKERS.length + marketBusinessTypes(state).length;
  if (state.screen === "recap") return recapSteps(state, state.round).length + 1;
  return 0;
}

function marketBusinessTypes(state: State): BusinessType[] {
  const outcomes = currentRecord(state).businessOutcomes;
  return BUSINESS_TYPES.filter((t) => outcomes.some((o) => o.type === t));
}

// ---------------------------------------------------------------------------

export function RoundStartTv({ state }: { state: State }) {
  const type = currentType(state);
  const record = currentRecord(state);
  const scandals = state.moments.filter((m) => m.kind === "scandal" && m.round === state.round);
  return (
    <div className="tv-split">
      <div className="banner">
        <div className="big-emoji">{roundTypes[type].emoji}</div>
        <h1>Round {state.round + 1}</h1>
        <h2>{roundTypes[type].label}</h2>
        <p>{roundTypes[type].about}</p>
      </div>
      <article className="paper">
        <header>
          <span>The Daily Rat</span>
          <small>Month {state.round + 1}</small>
        </header>
        {scandals.map((m, i) =>
          m.kind === "scandal" ? (
            <h3 key={i} className="headline scandal">
              🗞️ SCANDAL: {state.players[m.playerId]?.name} paid hush money to hide a secret baby
            </h3>
          ) : null,
        )}
        {record.rumours.map((r) => (
          <p key={r.ticker} className="rumour">
            <span>{stocks[r.ticker].emoji}</span> {r.text}
          </p>
        ))}
      </article>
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
  if (activity === null) {
    return (
      <div className="banner">
        <div className="big-emoji">🏆</div>
        <h2 className="muted">Up next</h2>
        <h1>{name}</h1>
        <p>
          Places 1–3 win cash and XP. Last place spins the failure wheel. First place spins the
          success wheel.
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
    if (activity.mode === "player") {
      const p = state.players[id];
      return (
        <span className="entrant">
          {p && <Avatar avatar={p.avatar} size="2.4em" />}
          <strong>{p?.name}</strong>
        </span>
      );
    }
    return (
      <span className="entrant">
        <span>
          {members(state, id).map((p) => (
            <Avatar key={p.id} avatar={p.avatar} size="1.6em" />
          ))}
        </span>
        <strong>{state.companies[id]?.name}</strong>
      </span>
    );
  };
  return (
    <div className="activity">
      <h1>{name}</h1>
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
      {trophies.length > 0 && (
        <div className="shelf">
          {trophies.map((m, i) =>
            m.kind === "trophy" ? (
              <div key={i} className="trophy">
                🏆 <strong>{m.name}</strong>:{" "}
                {m.winners.map((id) => state.players[id]?.name).join(", ")}
                {m.cash > 0 && <> · {money(m.cash)}</>}
              </div>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

const PLAYER_ICONS: Record<PlayerActionKind, string> = {
  buyStock: "📈 Buy stock",
  sellStock: "📉 Sell stock",
  buyBusiness: "🥙 Side business",
  sellBusiness: "🏷️ Sell business",
  setLifestyle: "🏠 Move",
  treat: "🧘 Treatment",
  callVote: "🗳️ No-confidence vote",
};

const COMPANY_ICONS: Record<CompanyActionKind, string> = {
  splitBonus: "🎁 Split the bonus",
  investTreasury: "📈 Invest the treasury",
  divestTreasury: "📉 Sell treasury stock",
  fire: "🔥 Fire someone",
  hire: "🤝 Hire a free agent",
  offer: "💼 Poach a player",
};

export function DecisionsTv({ state }: { state: State }) {
  const available = availableActions(state);
  const type = currentType(state);
  const done = currentRecord(state).done;
  if (state.vote) return <VoteTv state={state} />;
  return (
    <div className="decisions">
      {type !== "standard" && (
        <p className="rule">
          {roundTypes[type].emoji} {roundTypes[type].label}: {roundTypes[type].about}
        </p>
      )}
      <div className="ticker">
        {TICKERS.map((t) => {
          const history = state.prices[t];
          const now = price(state, t);
          const before = history[history.length - 2] ?? now;
          return (
            <div key={t}>
              {stocks[t].emoji} <strong>{t}</strong> {stockPrice(now)}{" "}
              <small className={now >= before ? "good" : "bad"}>
                {signedPercent(now / before - 1)}
              </small>
              <div className="stock-about">{stocks[t].about}</div>
            </div>
          );
        })}
      </div>
      <div className="muted">
        {BUSINESS_TYPES.map(
          (b) =>
            `${businesses[b].emoji} ${businesses[b].name} ${money(state.balance.businesses[b].price)}`,
        ).join(" · ")}
      </div>
      <div className="companies">
        {Object.values(state.companies).map((c) => {
          const kinds = available.companies[c.id] ?? [];
          const ceo = c.ceoId ? state.players[c.ceoId] : null;
          return (
            <div key={c.id} className="tv-company">
              <header>
                <h3>
                  {tiers[c.tier].emoji} {c.name}
                </h3>
                <span className="muted">
                  Treasury {money(c.treasury)} · CEO{" "}
                  {ceo ? (
                    <>
                      <Avatar avatar={ceo.avatar} /> {ceo.name}
                    </>
                  ) : (
                    "none yet"
                  )}
                </span>
              </header>
              <div className="chips">
                {kinds.map((k) => (
                  <span key={k} className="chip">
                    {COMPANY_ICONS[k]}
                    {k === "splitBonus" && ` (${money(bonusPool(state, c))})`}
                  </span>
                ))}
                {ceo === null && <span className="muted">Startup phase: CEO actions locked</span>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="tv-grid">
        {activePlayers(state).map((p) => (
          <PlayerCard
            key={p.id}
            state={state}
            id={p.id}
            className={done.includes(p.id) ? "done" : ""}
          >
            <div className="tv-money">
              {money(p.cash)} <small>{lifestyles[p.lifestyle].emoji}</small>
              {done.includes(p.id) && <span className="tick"> ✓</span>}
            </div>
            <div className="chips small">
              {(available.players[p.id] ?? []).map((k) => (
                <span key={k} className="chip">
                  {k === "buyBusiness"
                    ? `${PLAYER_ICONS[k]} (from ${money(Math.min(...BUSINESS_TYPES.map((b) => businessPrice(state, p.id, b))))})`
                    : PLAYER_ICONS[k]}
                </span>
              ))}
            </div>
          </PlayerCard>
        ))}
      </div>
    </div>
  );
}

function VoteTv({ state }: { state: State }) {
  const vote = state.vote;
  if (!vote) return null;
  const company = state.companies[vote.companyId];
  const challenger = state.players[vote.challengerId];
  const ceo = company?.ceoId ? state.players[company.ceoId] : null;
  const staff = members(state, vote.companyId);
  return (
    <div className="vote">
      <h1>🗳️ No-confidence vote in {company?.name}</h1>
      <div className="versus">
        <div>
          {challenger && <Avatar avatar={challenger.avatar} size="5em" />}
          <h2>{challenger?.name}</h2>
          <p className="muted">Challenger</p>
        </div>
        <div className="vs">vs</div>
        <div>
          {ceo && <Avatar avatar={ceo.avatar} size="5em" />}
          <h2>{ceo?.name}</h2>
          <p className="muted">CEO</p>
        </div>
      </div>
      <p>Show of hands. A majority of all {staff.length} members removes the CEO.</p>
      <div className="votes">
        {staff.map((p) => (
          <span key={p.id}>
            <Avatar avatar={p.avatar} size="1.6em" /> {p.name}{" "}
            {vote.votes[p.id] === true ? "👍" : vote.votes[p.id] === false ? "👎" : "…"}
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
  return (
    <div className="market">
      <div className="panels">
        {TICKERS.map((t, i) => {
          const move = record.moves?.[t];
          if (!move) return null;
          const shown = i < revealed;
          const change = move.to / move.from - 1;
          const holders = Object.entries(record.holderDeltas[t] ?? {});
          return (
            <div key={t} className={`panel ${shown ? "shown" : "hidden"}`}>
              <header>
                <span>
                  {stocks[t].emoji} <strong>{t}</strong> <small>{stocks[t].name}</small>
                </span>
                {shown && (
                  <span className={`change ${change >= 0 ? "good" : "bad"}`}>
                    {signedPercent(change)}
                  </span>
                )}
              </header>
              <div className="stock-about">{stocks[t].about}</div>
              {shown ? (
                <>
                  <Chart prices={state.prices[t]} />
                  <div className="muted small">
                    {stockPrice(move.from)} → {stockPrice(move.to)}
                  </div>
                  <div className="holders">
                    {holders.map(([id, delta]) => (
                      <span key={id}>
                        <Avatar avatar={state.players[id]?.avatar ?? "?"} />{" "}
                        <span className={delta >= 0 ? "good" : "bad"}>{signedMoney(delta)}</span>
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <div className="face-down">?</div>
              )}
            </div>
          );
        })}
        {types.map((type, i) => {
          const shown = TICKERS.length + i < revealed;
          const outcomes = record.businessOutcomes.filter((o) => o.type === type);
          return (
            <div key={type} className={`panel ${shown ? "shown" : "hidden"}`}>
              <header>
                <span>
                  {businesses[type].emoji} <strong>{businesses[type].name}</strong>
                </span>
              </header>
              {shown ? (
                <div className="outcomes">
                  {outcomes.map((o) => (
                    <div key={o.businessId}>
                      <Avatar avatar={state.players[o.playerId]?.avatar ?? "?"} />{" "}
                      {o.outcome === "income" && (
                        <span className="good">💰 {signedMoney(o.amount)}</span>
                      )}
                      {o.outcome === "quiet" && <span className="muted">😐 quiet</span>}
                      {o.outcome === "bankrupt" && <span className="bad">💥 bankrupt</span>}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="face-down">?</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

/**
 * The state when the decisions screen ended, before the market moved: the baseline for
 * this round's change in net worth and rank.
 */
function useBeforeMarket(game: Game): State {
  // In the recap, the second-to-last advance in the log is the one into the market.
  const advances = game.actions.flatMap((a, i) => (a.type === "advance" ? [i] : []));
  const index = advances[advances.length - 2] ?? 0;
  return useMemo(
    () => replayValid({ ...game, actions: game.actions.slice(0, index) }).state,
    // Later actions in the recap (spins, corrections) do not move the baseline.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game.seed, index],
  );
}

export function RecapTv({ game, state, revealed }: { game: Game; state: State; revealed: number }) {
  const steps = recapSteps(state, state.round);
  const before = useBeforeMarket(game);
  const finished = revealed > steps.length;
  const current = !finished && revealed > 0 ? steps[revealed - 1] : undefined;
  const shownSteps = steps.slice(0, revealed);
  const running = (id: string) =>
    shownSteps.reduce((sum, s) => sum + (s.entries.find((e) => e.playerId === id)?.amount ?? 0), 0);
  const beforeWorth = (id: string) => (before.players[id] ? netWorth(before, id) : 0);
  const beforeRank = new Map(leaderboard(before).map((s) => [s.playerId, s.rank]));
  const board = finished
    ? leaderboard(state)
    : leaderboard(before).filter(
        (s) => state.players[s.playerId] && !state.players[s.playerId]?.removed,
      );
  const label = current ? recapLabel(current.kind, current.note) : null;
  const slotsMoments = state.moments.filter((m) => m.kind === "slots" && m.round === state.round);
  return (
    <div className="recap">
      <div className="recap-step">
        {label ? (
          <span key={revealed} className="pop">
            {label.emoji} {label.label}
          </span>
        ) : finished ? (
          <span className="pop">🏁 Standings</span>
        ) : (
          <span className="muted">💸 Payday</span>
        )}
        {current?.kind === "slots" &&
          slotsMoments.map((m, i) =>
            m.kind === "slots" ? (
              <small key={i} className="slot-line">
                🎰 {state.players[m.playerId]?.name} bet {money(m.stake)}: ×{m.multiplier}
              </small>
            ) : null,
          )}
      </div>
      <div className="tv-grid">
        {board.map((s) => {
          const id = s.playerId;
          const amount = current?.entries.find((e) => e.playerId === id)?.amount;
          // During the steps: the money moved so far. At the end: the change in net worth.
          const total = finished ? s.netWorth - beforeWorth(id) : running(id);
          const rankBefore = beforeRank.get(id) ?? s.rank;
          return (
            <PlayerCard key={id} state={state} id={id}>
              <div className="tv-money">
                {finished ? money(s.netWorth) : money(beforeWorth(id))}
                {finished && rankBefore !== s.rank && (
                  <span className={rankBefore > s.rank ? "good" : "bad"}>
                    {" "}
                    {rankBefore > s.rank ? "▲" : "▼"}
                    {Math.abs(rankBefore - s.rank)}
                  </span>
                )}
              </div>
              <div className="small">
                This round <span className={total >= 0 ? "good" : "bad"}>{signedMoney(total)}</span>
              </div>
              {amount !== undefined && (
                <div key={revealed} className={`fly ${amount >= 0 ? "good" : "bad"}`}>
                  {signedMoney(amount)}
                </div>
              )}
            </PlayerCard>
          );
        })}
      </div>
      {finished && <Highlights state={state} before={before} />}
    </div>
  );
}

function Highlights({ state, before }: { state: State; before: State }) {
  const changes = activePlayers(state)
    .filter((p) => before.players[p.id])
    .map((p) => ({ p, delta: netWorth(state, p.id) - netWorth(before, p.id) }))
    .sort((a, b) => b.delta - a.delta);
  const best = changes[0];
  const worst = changes[changes.length - 1];
  const smirnoff = state.ledger
    .filter((e) => e.round === state.round && e.kind === "status" && e.note === "alcoholic")
    .sort((a, b) => a.amount - b.amount)[0];
  return (
    <div className="highlights">
      {best && best.delta > 0 && (
        <span>
          📈 Biggest win: {best.p.name} {signedMoney(best.delta)}
        </span>
      )}
      {worst && worst !== best && worst.delta < 0 && (
        <span>
          📉 Biggest loss: {worst.p.name} {signedMoney(worst.delta)}
        </span>
      )}
      {smirnoff && (
        <span>
          🍾 Most on Smirnoff Ice: {state.players[smirnoff.playerId]?.name}{" "}
          {money(-smirnoff.amount)}
        </span>
      )}
      {Object.values(state.companies).map((c) => {
        const was = before.companies[c.id];
        const delta = was ? companyValue(state, c) - companyValue(before, was) : 0;
        return (
          <span key={c.id}>
            {tiers[c.tier].emoji} {c.name} {money(companyValue(state, c))}{" "}
            <small className={delta >= 0 ? "good" : "bad"}>{signedMoney(delta)}</small>
          </span>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------

function progressIn(state: State, xp: number, level: number): number {
  const from = xpToReach(state.balance, level);
  const to = xpToReach(state.balance, level + 1);
  return to > from ? Math.min(1, Math.max(0, (xp - from) / (to - from))) : 1;
}

export function CareerTv({ state }: { state: State }) {
  const record = currentRecord(state);
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setGrown(true);
    }, 300);
    return () => {
      clearTimeout(timer);
    };
  }, [state.round]);
  const players = activePlayers(state).sort((a, b) => b.level - a.level || b.xp - a.xp);
  return (
    <div className="career">
      {players.map((p) => {
        const c = record.career[p.id];
        if (!c) return null;
        const up = c.levelAfter > c.levelBefore;
        const down = c.levelAfter < c.levelBefore;
        const width = grown
          ? progressIn(state, p.xp, c.levelAfter)
          : progressIn(state, c.xpBefore, c.levelBefore);
        const role = roleOf(state, p.id);
        return (
          <div key={p.id} className="career-row">
            <Avatar avatar={p.avatar} size="2em" />
            <div className="career-name">
              <strong>{p.name}</strong>
              <small className="muted">
                {titleFor(c.levelAfter)}
                {role && role !== "employee" && ` · ${roles[role]}`}
              </small>
            </div>
            <div className="bar">
              <div
                className={`fill ${grown && up ? "up" : ""}`}
                style={{ width: `${width * 100}%` }}
              />
            </div>
            <div className={`xp ${c.xpGain >= 0 ? "good" : "bad"}`}>
              {c.xpGain >= 0 ? "+" : ""}
              {c.xpGain} XP
            </div>
            <div className={`lvl ${grown && up ? "level-up" : ""} ${down ? "bad" : ""}`}>
              Lvl {grown ? c.levelAfter : c.levelBefore}
              {grown && up && " 🎉"}
              {grown && down && " 📉"}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------

export function EndTv({ state }: { state: State }) {
  const board = leaderboard(state);
  const winner = board[0] ? state.players[board[0].playerId] : undefined;
  const mostTrophies = activePlayers(state).sort(
    (a, b) => b.trophies.length - a.trophies.length,
  )[0];
  return (
    <div className="end">
      {winner && (
        <div className="winner">
          <Avatar avatar={winner.avatar} size="6em" />
          <h1>{winner.name} wins</h1>
          <h2>{money(board[0]?.netWorth ?? 0)}</h2>
        </div>
      )}
      <ol className="final">
        {board.slice(1).map((s) => (
          <li key={s.playerId} value={s.rank}>
            <Avatar avatar={state.players[s.playerId]?.avatar ?? "?"} />{" "}
            {state.players[s.playerId]?.name} <span className="muted">{money(s.netWorth)}</span>
          </li>
        ))}
      </ol>
      {mostTrophies && mostTrophies.trophies.length > 0 && (
        <p className="muted">
          🏆 Most trophies: {mostTrophies.name} ({mostTrophies.trophies.length})
        </p>
      )}
      <p className="muted small">
        Everything was sold, equity paid out, and a pension paid per level. Debt counts against you.
      </p>
    </div>
  );
}

export function StandingsTv({ state }: { state: State }) {
  return (
    <ol className="standings">
      {leaderboard(state).map((s) => {
        const p = state.players[s.playerId];
        if (!p) return null;
        return (
          <li key={p.id}>
            <span className="rank">{s.rank}</span>
            <Avatar avatar={p.avatar} size="1.6em" />
            <span className="grow">
              {p.name} <small className="muted">Lvl {p.level}</small>
            </span>
            <span className="num">{money(s.netWorth)}</span>
          </li>
        );
      })}
    </ol>
  );
}
