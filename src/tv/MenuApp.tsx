import { useEffect, useState } from "react";
import { businesses } from "../content/businesses";
import { lifestyles, roundTypes, tiers } from "../content/rounds";
import { stocks } from "../content/stocks";
import { statusInfo } from "../content/wheel";
import {
  activePlayers,
  availableActions,
  bonusPool,
  BUSINESS_TYPES,
  businessPrice,
  businessValue,
  CURABLE,
  currentType,
  LIFESTYLES,
  livingCosts,
  members,
  price,
  replayValid,
  roleOf,
  SCREENS,
  TICKERS,
  treatmentCost,
  type CompanyActionKind,
  type Game,
  type PlayerState,
  type State,
  type StatusId,
} from "../engine";
import { openChannel } from "../sync/channel";
import { money, stockPrice } from "../ui/format";
import { statusEffect, TREATMENT } from "../ui/statusEffect";
import { Fit } from "./Fit";
import { PlayerCard } from "./PlayerCard";
import { playTimes } from "./queue";
import "./tv.css";

/**
 * The menu: what everyone can order, and what each player can. An optional window of its
 * own, next to the TV or instead of it, that never shows anything before the TV does.
 */
export function MenuApp() {
  const state = useMenuState();
  if (!state) {
    return (
      <main className="tv-root">
        <div className="tv-center">
          <div className="logo">📋</div>
          <h1>Menu</h1>
          <p className="muted">Waiting for the game master to open a game.</p>
        </div>
      </main>
    );
  }
  return <Menu state={state} />;
}

/** With more players than this, each company gets its own page, so the text stays readable. */
const ONE_PAGE = 8;
const PAGE_MS = 15_000;

interface Page {
  label: string;
  players: PlayerState[];
}

function pagesOf(state: State): Page[] {
  const everyone = activePlayers(state);
  if (everyone.length <= ONE_PAGE) return [{ label: "Everyone", players: everyone }];
  return [
    ...Object.values(state.companies).map((c) => ({
      label: `${tiers[c.tier].emoji} ${c.name}`,
      players: members(state, c.id),
    })),
    { label: "Free agents", players: everyone.filter((p) => p.companyId === null) },
  ].filter((page) => page.players.length > 0);
}

/** One row for up to five players, else two even rows. */
const columnsFor = (players: number) =>
  Math.min(5, Math.max(3, players <= 5 ? players : Math.ceil(players / 2)));

function Menu({ state }: { state: State }) {
  const open = state.screen === "decisions";
  const type = currentType(state);
  const pages = pagesOf(state);
  const [turn, setTurn] = useState(0);
  const turning = open && pages.length > 1;
  useEffect(() => {
    if (!turning) return;
    const timer = setTimeout(() => {
      setTurn((n) => n + 1);
    }, PAGE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [turning, turn]);
  const at = turn % pages.length;
  const players = pages[at]?.players ?? [];
  return (
    <main
      className="tv-root"
      onClick={() => {
        setTurn((n) => n + 1);
      }}
    >
      <header className="tv-header">
        <span>📋 What you can do</span>
        {state.screen !== "end" && (
          <span>
            Round {state.round + 1} of {state.roundTypes.length} · {roundTypes[type].emoji}{" "}
            {roundTypes[type].label}
          </span>
        )}
        <span className={open ? "good" : ""}>
          {open
            ? "🟢 Open: tell the game master"
            : state.screen === "end"
              ? "🏁 Game over"
              : "🔒 Opens on the decisions screen"}
        </span>
      </header>
      <Fit screen={`${state.seed}:${state.round}:${open}:${at}`}>
        <div className="menu">
          <Shared state={state} />
          {turning && (
            <div className="menu-pages">
              {pages.map((page, i) => (
                <span key={page.label} className={`chip ${i === at ? "on" : ""}`}>
                  {page.label}
                </span>
              ))}
            </div>
          )}
          {open && (
            <div className={`tv-grid menu-players cols-${columnsFor(players.length)}`}>
              {players.map((p) => (
                <PlayerMenu key={p.id} state={state} player={p} />
              ))}
            </div>
          )}
        </div>
      </Fit>
    </main>
  );
}

/**
 * The game as the menu may show it. Wheel results wait until the TV's reels have stopped:
 * by its own clock, or sooner when the TV says it has played everything.
 */
function useMenuState(): State | null {
  const [state, setState] = useState<State | null>(null);
  useEffect(() => {
    let seed: string | null = null;
    let seen = 0;
    /** When the TV's reels have stopped, and when it has played everything. */
    let revealAt = 0;
    let idleAt = 0;
    let waiting: State | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = () => {
      clearTimeout(timer);
      if (waiting) setState(waiting);
      waiting = null;
    };
    const receive = (game: Game) => {
      const next = replayValid(game).state;
      const now = Date.now();
      if (game.seed !== seed || next.moments.length < seen) {
        // Another game, or an undo: nothing here is news.
        revealAt = 0;
        idleAt = 0;
      } else {
        const { reelsStop, end } = playTimes(next.moments, seen);
        const start = Math.max(idleAt, now);
        if (reelsStop > 0) revealAt = start + reelsStop;
        idleAt = start + end;
      }
      seed = game.seed;
      seen = next.moments.length;
      waiting = next;
      clearTimeout(timer);
      if (revealAt > now) timer = setTimeout(show, revealAt - now);
      else show();
    };
    const channel = openChannel((message) => {
      if (message.type === "played" && message.moments >= seen) {
        revealAt = 0;
        idleAt = 0;
        show();
      }
      if (message.type !== "game") return;
      if (message.game) {
        receive(message.game);
        return;
      }
      clearTimeout(timer);
      seed = null;
      waiting = null;
      setState(null);
    });
    channel.post({ type: "hello" });
    return () => {
      clearTimeout(timer);
      channel.close();
    };
  }, []);
  return state;
}

const percent = (share: number) => `${Math.round(share * 100)}%`;

function Shared({ state }: { state: State }) {
  const { balance } = state;
  const { living, xp, drama } = balance;
  // After the decisions the new prices are already known here, but not yet on the TV.
  const showPrices = SCREENS.findIndex((s) => s === state.screen) <= SCREENS.indexOf("decisions");
  return (
    <div className="menu-shared">
      <section>
        <h3>📈 Stocks</h3>
        <p className="muted">Any amount of cash. Sell whenever the menu is open.</p>
        <ul>
          {TICKERS.map((t) => (
            <li key={t}>
              <span>
                {stocks[t].emoji} <strong>{t}</strong> {stocks[t].name}
              </span>
              {showPrices && state.screen !== "end" && <span>{stockPrice(price(state, t))}</span>}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3>🥙 Side businesses</h3>
        <p className="muted">Sells for {percent(balance.businessResale)} of the price.</p>
        <ul>
          {BUSINESS_TYPES.map((b) => {
            const odds = balance.businesses[b];
            return (
              <li key={b}>
                <span>
                  {businesses[b].emoji} <strong>{businesses[b].name}</strong>
                  <br />
                  <small className="muted">
                    Each round: {percent(odds.incomeChance)} chance of {money(odds.income)},{" "}
                    {percent(odds.failChance)} bankrupt
                  </small>
                </span>
                <span>{money(odds.price)}</span>
              </li>
            );
          })}
        </ul>
      </section>
      <section>
        <h3>🏠 Home</h3>
        <p className="muted">Rent and food every round. Moving is free.</p>
        <ul>
          {LIFESTYLES.map((l) => (
            <li key={l}>
              <span>
                {lifestyles[l].emoji} <strong>{lifestyles[l].label}</strong>
                {xp.lifestyle[l] > 0 && <small className="good"> +{xp.lifestyle[l]} XP</small>}
              </span>
              <span>
                {money(living.rent[l] + living.food[l])}
                <small className="muted"> + {percent(living.salaryShare[l])} of salary</small>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3>💼 By role</h3>
        <ul className="menu-roles">
          <li>
            <strong>CEO</strong> Invest the treasury, fire. Board meeting: split the bonus. Transfer
            window: hire and poach.
          </li>
          <li>
            <strong>C-suite</strong> Side businesses {percent(balance.cSuiteBusinessDiscount)}{" "}
            cheaper.
          </li>
          <li>
            <strong>Everyone but the CEO</strong> Board meeting: call a no-confidence vote for{" "}
            {money(drama.voteCost)}, once per company per game.
          </li>
        </ul>
      </section>
    </div>
  );
}

function PlayerMenu({ state, player: p }: { state: State; player: PlayerState }) {
  const available = availableActions(state);
  const can = available.players[p.id] ?? [];
  const role = roleOf(state, p.id);
  const company = p.companyId ? state.companies[p.companyId] : null;
  const { rent, food } = livingCosts(state, p.id);
  const statuses = Object.keys(p.statuses) as StatusId[];
  const owned = [
    ...TICKERS.filter((t) => (p.holdings[t] ?? 0) > 0).map(
      (t) => `${stocks[t].emoji} ${t} ${money((p.holdings[t] ?? 0) * price(state, t))}`,
    ),
    ...p.businesses.map((b) => `${businesses[b.type].emoji} ${money(businessValue(state, b))}`),
  ];
  const companyCan = role === "ceo" && company ? (available.companies[company.id] ?? []) : [];
  const companyLabel = (kind: CompanyActionKind) => {
    if (!company) return null;
    switch (kind) {
      case "splitBonus":
        return `🎁 Split ${money(bonusPool(state, company))} bonus`;
      case "investTreasury":
        return `📈 Invest treasury (${money(company.treasury)})`;
      case "divestTreasury":
        return "📉 Sell treasury stock";
      case "fire":
        return "🔥 Fire someone";
      case "hire":
        return "🤝 Hire a free agent";
      case "offer":
        return "💼 Poach a player";
    }
  };
  return (
    <PlayerCard state={state} id={p.id}>
      <div className="menu-money">
        <strong className={p.cash < 0 ? "bad" : ""}>{money(p.cash)}</strong>
        <span className="muted">
          {lifestyles[p.lifestyle].emoji} {money(-(rent + food))} a round
        </span>
      </div>
      {owned.length > 0 && <div className="menu-line">Can sell: {owned.join(" · ")}</div>}
      {role === "cSuite" && (
        <div className="menu-line">
          Buys for less:{" "}
          {BUSINESS_TYPES.map(
            (b) => `${businesses[b].emoji} ${money(businessPrice(state, p.id, b))}`,
          ).join(" · ")}
        </div>
      )}
      {statuses.map((s) => {
        const cost = CURABLE.includes(s) ? treatmentCost(state, p.id, s) : null;
        return (
          <div key={s} className="menu-line menu-status">
            <span>
              {statusInfo[s].emoji} {statusInfo[s].label}: {statusEffect(state, p.id, s)}
            </span>
            {cost !== null && (
              <span className={p.cash >= cost ? "good" : "muted"}>
                {TREATMENT[s]} {money(cost)}
                {p.cash < cost && " (too expensive)"}
              </span>
            )}
          </div>
        );
      })}
      {(companyCan.length > 0 || can.includes("callVote")) && (
        <div className="chips small">
          {companyCan.map((kind) => (
            <span key={kind} className="chip">
              {companyLabel(kind)}
            </span>
          ))}
          {can.includes("callVote") && (
            <span className="chip">
              🗳️ No-confidence vote {money(state.balance.drama.voteCost)}
            </span>
          )}
        </div>
      )}
    </PlayerCard>
  );
}
