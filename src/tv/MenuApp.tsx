import { useEffect, useState } from "react";
import { businesses } from "../content/businesses";
import { offices, roundTypes } from "../content/rounds";
import { statusInfo } from "../content/wheel";
import {
  allCompanies,
  availableActions,
  BUSINESS_TYPES,
  businessPrice,
  businessValue,
  CURABLE,
  currentType,
  firable,
  members,
  OFFICES,
  offerable,
  longValue,
  price,
  replayValid,
  SCREENS,
  severance,
  treatmentCost,
  type CompanyState,
  type Game,
  type State,
  type StatusId,
} from "../engine";
import { openChannel } from "../sync/channel";
import { money, quarter, stockPrice } from "../ui/format";
import { statusEffect, TREATMENT } from "../ui/statusEffect";
import { Fit } from "./Fit";
import { playTimes } from "./queue";
import "./tv.css";
import { CompanyName } from "../ui/CompanyName";

/**
 * The menu: what every company can order, and what each one can do on its own. An
 * optional window of its own, next to the TV or instead of it, that never shows anything
 * before the TV does.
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

function Menu({ state }: { state: State }) {
  const open = state.screen === "decisions";
  const type = currentType(state);
  const companies = allCompanies(state);
  return (
    <main className="tv-root">
      <header className="tv-header">
        <span>📋 What you can do</span>
        {state.screen !== "end" && (
          <span>
            {quarter(state.round)} · round {state.round + 1} of {state.roundTypes.length} ·{" "}
            {roundTypes[type].emoji} {roundTypes[type].label}
          </span>
        )}
        <span className={open ? "good" : ""}>
          {open
            ? "🟢 Open: the CEO tells the game master"
            : state.screen === "end"
              ? "🏁 Game over"
              : "🔒 Opens on the decisions screen"}
        </span>
      </header>
      <Fit screen={`${state.seed}:${state.round}:${open}`}>
        <div className="menu">
          <Shared state={state} />
          {open && (
            <div className={`menu-companies cols-${companies.length}`}>
              {companies.map((c) => (
                <CompanyMenu key={c.id} state={state} company={c} />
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
  // After the decisions the new prices are already known here, but not yet on the TV.
  const showPrices = SCREENS.findIndex((s) => s === state.screen) < SCREENS.indexOf("market");
  return (
    <div className="menu-shared">
      <section>
        <h3>📈 Stocks</h3>
        <p className="muted">
          Every company is a stock. Go long on another company (you win when its price rises) or
          short it (you win when it falls), never your own. Your own price counts in your value
          through the founder stake. Moves are capped at ±{percent(balance.stocks.cap)} a round.
          Every position is sold after the market, so each round is a fresh bet. Brokerage:{" "}
          {percent(balance.stocks.fee)} of every buy.
        </p>
        <ul>
          {allCompanies(state).map((c) => (
            <li key={c.id}>
              <span>
                <strong>${c.ticker}</strong> {c.name}
              </span>
              {showPrices && state.screen !== "end" && (
                <span>{stockPrice(price(state, c.id))}</span>
              )}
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
                <span>{money(businessPrice(state, b))}</span>
              </li>
            );
          })}
        </ul>
      </section>
      <section>
        <h3>🏢 Offices</h3>
        <p className="muted">Rent every round. Moving costs {money(balance.moveFee)}.</p>
        <ul>
          {OFFICES.map((o) => {
            const office = balance.offices[o];
            return (
              <li key={o}>
                <span>
                  {offices[o].emoji} <strong>{offices[o].label}</strong>
                  <br />
                  <small className="muted">
                    {office.revenue > 1 ? `Revenue +${percent(office.revenue - 1)}` : "No bonus"}
                    {o === "tower" &&
                      `, bad wheel slots ${percent(1 - balance.towerWheel)} less likely`}
                  </small>
                </span>
                <span>{money(office.rent)}</span>
              </li>
            );
          })}
        </ul>
      </section>
      <section>
        <h3>👑 Who decides</h3>
        <ul className="menu-roles">
          <li>
            <strong>The CEO</strong> has the last word on everything the company orders.
          </li>
          <li>
            <strong>Anyone else</strong> can stage a coup in any round. A majority of the company
            makes them CEO; if it fails, they spin the failure wheel.
          </li>
          <li>
            <strong>CEO crisis:</strong> when the stock falls {percent(balance.ceo.crisisDrop)}{" "}
            below where the CEO took over, investors lose faith:{" "}
            {percent(balance.ceo.crisisRevenue)} less revenue and the stock slips every round until
            the CEO is replaced. A new CEO gets a fresh start; throwing out a CEO who is doing fine
            spooks the market.
          </li>
          <li>
            <strong>The CEO counts double:</strong> a CEO's statuses hit the stock twice as hard.
          </li>
          <li>
            <strong>📰 Cover of Forbes</strong> (success wheel, CEO only): the stock jumps, then the
            CEO takes {percent(balance.ceo.forbesPay)} of the cash, then{" "}
            {percent(2 * balance.ceo.forbesPay)}, and more every round until thrown out.
          </li>
          <li>
            <strong>Transfer window:</strong> buy a player from another company.
          </li>
        </ul>
      </section>
    </div>
  );
}

function CompanyMenu({ state, company: c }: { state: State; company: CompanyState }) {
  const available = availableActions(state);
  const can = available.companies[c.id] ?? [];
  const staff = members(state, c.id);
  const coup = staff.some((p) => (available.players[p.id] ?? []).includes("stageCoup"));
  const rent = state.balance.offices[c.office].rent;
  const owned = [
    ...Object.keys(c.holdings).map(
      (t) => `📈 $${state.companies[t]?.ticker ?? t} ${money(longValue(state, c, t))}`,
    ),
    ...Object.keys(c.shorts).map(
      (t) => `📉 $${state.companies[t]?.ticker ?? t} short ${money(c.shorts[t] ?? 0)}`,
    ),
    ...c.businesses.map((b) => `${businesses[b.type].emoji} ${money(businessValue(state, b))}`),
  ];
  const moves = can.includes("moveOffice") ? OFFICES.filter((o) => o !== c.office) : [];
  const fire = can.includes("fire") ? firable(state, c) : [];
  const poach = can.includes("offer") ? offerable(state, c) : [];
  return (
    <div className="tv-company menu-company">
      <header>
        <h3>
          <CompanyName company={c} />
        </h3>
      </header>
      <div className="menu-money">
        <strong className={c.cash < 0 ? "bad" : ""}>{money(c.cash)}</strong>
        <span className="muted">
          {offices[c.office].emoji} {money(-rent)} a round
        </span>
      </div>
      {owned.length > 0 && <div className="menu-line">Can sell: {owned.join(" · ")}</div>}
      {moves.length > 0 && (
        <div className="menu-line">
          Move to:{" "}
          {moves
            .map(
              (o) =>
                `${offices[o].emoji} ${offices[o].label} (${money(state.balance.offices[o].rent)} a round)`,
            )
            .join(" · ")}
        </div>
      )}
      <ul className="menu-members">
        {staff.map((p) => {
          const statuses = Object.keys(p.statuses) as StatusId[];
          return (
            <li key={p.id}>
              <strong>
                {c.ceoId === p.id && "👑 "}
                {p.name}
              </strong>
              {statuses.map((s) => {
                const cost = CURABLE.includes(s) ? treatmentCost(state, p.id, s) : null;
                return (
                  <div key={s} className="menu-line menu-status">
                    <span>
                      {statusInfo[s].emoji} {statusInfo[s].label}: {statusEffect(state, p.id, s)}
                    </span>
                    {cost !== null && can.includes("treat") && (
                      <span className={c.cash >= cost ? "good" : "muted"}>
                        {TREATMENT[s]} {money(cost)}
                      </span>
                    )}
                  </div>
                );
              })}
            </li>
          );
        })}
      </ul>
      <div className="chips small">
        {fire.length > 0 && (
          <span className="chip">🔥 Fire someone ({money(severance(state, c))} severance)</span>
        )}
        {poach.length > 0 && <span className="chip">💼 Buy a player from another company</span>}
        {coup && <span className="chip">🗡️ Coup</span>}
      </div>
    </div>
  );
}
