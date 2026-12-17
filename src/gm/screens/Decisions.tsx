import { useState, type ReactNode } from "react";
import { businesses } from "../../content/businesses";
import { offices, roundTypes, tiers } from "../../content/rounds";
import { statusInfo } from "../../content/wheel";
import {
  allCompanies,
  ceoCrisis,
  ceoVsMarket,
  forbesPay,
  BUSINESS_TYPES,
  businessPrice,
  businessValue,
  currentRecord,
  currentType,
  CURABLE,
  firable,
  leaderboard,
  members,
  OFFICES,
  draftable,
  draftTurn,
  longValue,
  price,
  severance,
  treatmentCost,
  type CompanyState,
  type Side,
} from "../../engine";
import { describeAction } from "../../ui/describe";
import { money, signedPercent, stockPrice } from "../../ui/format";
import { orderedBy, ordersIn } from "../../ui/orders";
import { Avatar } from "../../ui/Avatar";
import { statusEffect, TREATMENT } from "../../ui/statusEffect";
import { useGame } from "../context";
import { Statuses } from "../Leaderboard";
import { Card, ConfirmButton, NumberInput, PlayerName } from "../widgets";
import { MarketPreview } from "./MarketPreview";

/**
 * Each company discusses and the CEO says what it wants; the GM taps the company and then
 * the order. Nobody has to be ticked off: a company that says nothing does nothing.
 */
export function Decisions({ live }: { live: boolean }) {
  const { state } = useGame();
  const [selected, setSelected] = useState<string | null>(null);
  const type = currentType(state);
  const company = selected ? state.companies[selected] : undefined;
  const rule = type !== "standard" && (
    <p className="note round-rule">
      {roundTypes[type].emoji} {roundTypes[type].label}: {roundTypes[type].about}
    </p>
  );
  if (!live) {
    return (
      <>
        {rule}
        <Orders />
      </>
    );
  }
  return (
    <div className="gm-decisions">
      <div className="gm-col">
        <WhoOrders selected={selected} onSelect={setSelected} />
        {rule}
      </div>
      <div className="gm-col">
        <Draft />
        {company ? (
          <OrderPanel key={company.id} company={company} />
        ) : (
          <Card>
            <p className="muted">
              Tap the company whose CEO is talking. A company that says nothing does nothing.
            </p>
          </Card>
        )}
      </div>
      <div className="gm-col">
        <Orders />
        <MarketPreview />
      </div>
    </div>
  );
}

/** Every company as a big button: who it is, what it has, and what it still must do. */
function WhoOrders({
  selected,
  onSelect,
}: {
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const { game, state, available } = useGame();
  const recession = currentType(state) === "recession";
  const fired = currentRecord(state).fired;
  const standings = new Map(leaderboard(state).map((s) => [s.companyId, s]));
  const orders = ordersIn(game, state.round);
  return (
    <Card
      title="Who is ordering?"
      actions={
        <a className="button" href="#/menu" target="rotteracet-menu" title="Open the menu window">
          📋 Menu
        </a>
      }
    >
      <div className="who-list">
        {allCompanies(state).map((c) => {
          const on = c.id === selected;
          const mustFire =
            recession &&
            !fired.includes(c.id) &&
            (available.companies[c.id] ?? []).includes("fire");
          const standing = standings.get(c.id);
          const count = orders.filter((o) => orderedBy(o, state) === c.id).length;
          return (
            <button
              key={c.id}
              type="button"
              className={`who-company ${on ? "on" : ""}`}
              aria-pressed={on}
              onClick={() => {
                onSelect(on ? null : c.id);
              }}
            >
              <span className="who-head">
                <strong>
                  {tiers[c.tier].emoji} {c.name}
                </strong>
                {standing && <small className="muted">#{standing.rank}</small>}
              </span>
              <span>
                <span className={c.cash < 0 ? "bad" : ""}>{money(c.cash)}</span>{" "}
                <small className="muted">cash · worth {money(standing?.value ?? 0)}</small>
              </span>
              <span className="who-members">
                {members(state, c.id).map((p) => (
                  <span key={p.id}>
                    {c.ceoId === p.id && "👑"}
                    <Avatar avatar={p.avatar} /> {p.name} <Statuses state={state} id={p.id} />
                  </span>
                ))}
              </span>
              <span className="who-badges">
                {mustFire && <small className="badge warn">must fire</small>}
                {ceoCrisis(c) && <small className="badge bad">🚨 CEO crisis</small>}
                {c.forbes !== null && <small className="badge bad">📰 Forbes CEO</small>}
                {count > 0 && <small className="badge">🧾 {count} this round</small>}
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

/**
 * Recession draft, once every firing is in: the company worth least takes a fired player
 * first. A company never takes back its own.
 */
function Draft() {
  const { state, dispatch } = useGame();
  const turn = draftTurn(state);
  if (!turn) return null;
  const ids = draftable(state, turn);
  return (
    <Card title={`📋 Draft: ${state.companies[turn]?.name ?? turn} picks`}>
      <p className="small muted">The company worth least picks first. Tap who they take.</p>
      <div className="chips">
        {state.unplaced.map((u) => (
          <button
            key={u.playerId}
            type="button"
            className="chip big-chip"
            disabled={!ids.includes(u.playerId)}
            onClick={() => dispatch({ type: "draftPick", companyId: turn, playerId: u.playerId })}
          >
            <span>
              <PlayerName state={state} id={u.playerId} />{" "}
              <Statuses state={state} id={u.playerId} />
            </span>
            <small className="muted">from {state.companies[u.from]?.name ?? u.from}</small>
          </button>
        ))}
      </div>
    </Card>
  );
}

/** Everything entered this round, newest first, to read back to the room. */
function Orders() {
  const { game, state } = useGame();
  const orders = ordersIn(game, state.round);
  return (
    <Card title={`🧾 Orders this round (${orders.length})`}>
      {orders.length === 0 ? (
        <p className="muted">None yet. A company that says nothing does nothing.</p>
      ) : (
        <ol className="history" reversed>
          {orders.map((order, i) => <li key={i}>{describeAction(order, state)}</li>).reverse()}
        </ol>
      )}
    </Card>
  );
}

/** One company's legal orders, all visible at once. */
function OrderPanel({ company: c }: { company: CompanyState }) {
  const { state, available, dispatch } = useGame();
  const can = available.companies[c.id] ?? [];
  const staff = members(state, c.id);
  const sick = staff.flatMap((p) =>
    CURABLE.filter((s) => p.statuses[s]).map((status) => ({ player: p, status })),
  );
  const challengers = staff.filter((p) => (available.players[p.id] ?? []).includes("stageCoup"));
  return (
    <Card
      className="order"
      title={
        <>
          {tiers[c.tier].emoji} {c.name}{" "}
          <small className="muted">
            {offices[c.office].emoji} {offices[c.office].label} · CEO{" "}
            {c.ceoId ? (state.players[c.ceoId]?.name ?? "?") : "none"} (
            {signedPercent(ceoVsMarket(state, c))} vs the market)
            {ceoCrisis(c) && <span className="bad"> · 🚨 crisis</span>}
            {c.forbes !== null && (
              <span className="bad"> · 📰 Forbes pay {money(forbesPay(state, c))} next recap</span>
            )}
          </small>
        </>
      }
      actions={
        <span>
          Cash <strong className={c.cash < 0 ? "bad" : ""}>{money(c.cash)}</strong>
        </span>
      }
    >
      <p className="row wrap small">
        {staff.map((p) => (
          <span key={p.id}>
            {c.ceoId === p.id && "👑"}
            <PlayerName state={state} id={p.id} /> <Statuses state={state} id={p.id} />
          </span>
        ))}
      </p>
      <StockTable
        company={c}
        onBuy={(stock, side, amount) =>
          dispatch({ type: "buyStock", companyId: c.id, stock, side, amount })
        }
      />
      <div className="order-groups">
        {can.includes("fire") && (
          <Group title={`🔥 Fire · severance ${money(severance(state, c))}`}>
            {firable(state, c).map((p) => (
              <ConfirmButton
                key={p.id}
                confirm={`Fire ${p.name}`}
                onConfirm={() => dispatch({ type: "fire", companyId: c.id, playerId: p.id })}
              >
                <PlayerName state={state} id={p.id} />
              </ConfirmButton>
            ))}
          </Group>
        )}
        <Group title="🥙 Side businesses">
          {BUSINESS_TYPES.map((b) => {
            const cost = businessPrice(state, b);
            return (
              <button
                key={b}
                type="button"
                disabled={c.cash < cost}
                onClick={() => dispatch({ type: "buyBusiness", companyId: c.id, business: b })}
              >
                <span>
                  {businesses[b].emoji} {businesses[b].name}
                </span>
                <small>{money(cost)}</small>
              </button>
            );
          })}
          {c.businesses.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => dispatch({ type: "sellBusiness", companyId: c.id, businessId: b.id })}
            >
              <span>
                Sell {businesses[b.type].emoji} {businesses[b.type].name}
              </span>
              <small>+{money(businessValue(state, b))}</small>
            </button>
          ))}
        </Group>
        <Group title={`🏢 Office · move ${money(state.balance.moveFee)}`}>
          {OFFICES.map((o) => {
            const { rent, revenue } = state.balance.offices[o];
            return (
              <button
                key={o}
                type="button"
                className={o === c.office ? "on" : ""}
                disabled={o === c.office || !can.includes("moveOffice")}
                onClick={() => dispatch({ type: "moveOffice", companyId: c.id, office: o })}
              >
                <span>
                  {offices[o].emoji} {offices[o].label}
                  {o === c.office && " · here now"}
                </span>
                <small>
                  {money(rent)} a round
                  {revenue > 1 && `, +${Math.round((revenue - 1) * 100)}%`}
                </small>
              </button>
            );
          })}
        </Group>
        {(sick.length > 0 || challengers.length > 0) && (
          <Group title="🩺 Treatment · 🗡️ Coup">
            {sick.map(({ player: p, status: s }) => {
              const cost = treatmentCost(state, p.id, s) ?? 0;
              return (
                <button
                  key={`${p.id}/${s}`}
                  type="button"
                  disabled={c.cash < cost}
                  title={statusEffect(state, p.id, s)}
                  onClick={() => dispatch({ type: "treat", playerId: p.id, status: s })}
                >
                  <span>
                    {statusInfo[s].emoji} {p.name}: {TREATMENT[s] ?? `Treat ${statusInfo[s].label}`}
                  </span>
                  <small>{money(cost)}</small>
                </button>
              );
            })}
            {challengers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => dispatch({ type: "stageCoup", challengerId: p.id })}
              >
                <span>
                  🗡️ <PlayerName state={state} id={p.id} /> challenges{" "}
                  {c.ceoId ? (state.players[c.ceoId]?.name ?? "the CEO") : "the CEO"}
                </span>
              </button>
            ))}
          </Group>
        )}
      </div>
    </Card>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="order-group">
      <h4>{title}</h4>
      <div className="stack">{children}</div>
    </div>
  );
}

const SHARES = [0.1, 0.25, 0.5, 1];

/**
 * One row per other company's stock, with long or short picked on the row. A tap on a share
 * buys at once; with an exact amount typed in, the button uses that instead. Every position
 * is sold after the market, so there is nothing to sell here.
 */
function StockTable({
  company,
  onBuy,
}: {
  company: CompanyState;
  onBuy: (stock: string, side: Side, amount: number) => boolean;
}) {
  const { state } = useGame();
  const cash = company.cash;
  const stocks = allCompanies(state).filter((o) => o.id !== company.id);
  const [exact, setExact] = useState(0);
  const [sides, setSides] = useState<Record<string, Side>>({});
  const run = (ok: boolean) => {
    if (ok) setExact(0);
  };
  const part = (share: number) => Math.floor(Math.max(0, cash) * share);
  return (
    <table className="table stock-table">
      <thead>
        <tr>
          <th>Stock</th>
          <th>Side</th>
          <th>
            <label className="row">
              Buy ({Math.round(state.balance.stocks.fee * 100)}% fee) or exactly
              <NumberInput
                value={exact}
                onChange={setExact}
                min={0}
                step={1_000}
                label="Exact amount"
              />
            </label>
          </th>
          <th className="num">This round</th>
        </tr>
      </thead>
      <tbody>
        {stocks.map((stock) => {
          const t = stock.id;
          const side = sides[t] ?? "long";
          const label = `${side === "long" ? "Long" : "Short"} ${stock.ticker}`;
          const long = longValue(state, company, t);
          const short = Math.round(company.shorts[t] ?? 0);
          return (
            <tr key={t}>
              <td title={stock.name}>
                <strong>{stock.ticker}</strong>{" "}
                <small className="muted">{stockPrice(price(state, t))}</small>
              </td>
              <td>
                <div className="segmented">
                  {(["long", "short"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={s === side ? "on" : ""}
                      aria-pressed={s === side}
                      onClick={() => {
                        setSides({ ...sides, [t]: s });
                      }}
                    >
                      {s === "long" ? "📈 Long" : "📉 Short"}
                    </button>
                  ))}
                </div>
              </td>
              <td>
                {exact > 0 ? (
                  <button
                    type="button"
                    disabled={exact > cash}
                    onClick={() => {
                      run(onBuy(t, side, exact));
                    }}
                  >
                    {label}: {money(exact)}
                  </button>
                ) : (
                  <div className="segmented">
                    {SHARES.map((share) => (
                      <button
                        key={share}
                        type="button"
                        disabled={part(share) <= 0}
                        aria-label={`${label}: buy ${money(part(share))}`}
                        onClick={() => {
                          run(onBuy(t, side, part(share)));
                        }}
                      >
                        {share === 1 ? "All" : `${share * 100}%`}
                        <small className="muted">{money(part(share))}</small>
                      </button>
                    ))}
                  </div>
                )}
              </td>
              <td className="num">
                {long > 0 && <div>📈 {money(long)}</div>}
                {short > 0 && <div>📉 {money(short)}</div>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
