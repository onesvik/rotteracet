import { useState, type ReactNode } from "react";
import { businesses } from "../../content/businesses";
import { offices, roundTypes, tiers } from "../../content/rounds";
import { statusInfo } from "../../content/wheel";
import {
  allCompanies,
  bonusPool,
  BUSINESS_TYPES,
  businessPrice,
  businessValue,
  currentRecord,
  currentType,
  CURABLE,
  firable,
  members,
  OFFICES,
  offerable,
  longValue,
  price,
  severance,
  treatmentCost,
  type CompanyState,
  type Side,
} from "../../engine";
import { describeAction } from "../../ui/describe";
import { money, stockPrice } from "../../ui/format";
import { ordersIn } from "../../ui/orders";
import { statusEffect, TREATMENT } from "../../ui/statusEffect";
import { useGame } from "../context";
import { Statuses } from "../Leaderboard";
import { Card, ConfirmButton, NumberInput, PlayerName, PlayerSelect } from "../widgets";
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
  return (
    <>
      {type !== "standard" && (
        <p className="note">
          {roundTypes[type].emoji} {roundTypes[type].label}: {roundTypes[type].about}
        </p>
      )}
      {live && <WhoOrders selected={selected} onSelect={setSelected} />}
      {live && company && <OrderPanel key={company.id} company={company} />}
      <Orders />
      {live && <MarketPreview />}
    </>
  );
}

function WhoOrders({
  selected,
  onSelect,
}: {
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const { state, available } = useGame();
  const recession = currentType(state) === "recession";
  const fired = currentRecord(state).fired;
  return (
    <Card
      title="Which company wants to do something?"
      actions={
        <a className="button" href="#/menu" target="rotteracet-menu">
          📋 Open the menu window
        </a>
      }
    >
      <div className="chips">
        {allCompanies(state).map((c) => {
          const on = c.id === selected;
          const mustFire =
            recession &&
            !fired.includes(c.id) &&
            (available.companies[c.id] ?? []).includes("fire");
          return (
            <button
              key={c.id}
              type="button"
              className={`chip big-chip ${on ? "on" : ""}`}
              aria-pressed={on}
              onClick={() => {
                onSelect(on ? null : c.id);
              }}
            >
              <span>
                {tiers[c.tier].emoji} <strong>{c.name}</strong>
              </span>
              <small className="muted">{money(c.cash)}</small>
              {mustFire && <small className="warn">must fire</small>}
            </button>
          );
        })}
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
            {c.ceoId ? (state.players[c.ceoId]?.name ?? "?") : "none"}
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
        onSell={(stock, side, amount) =>
          dispatch({ type: "sellStock", companyId: c.id, stock, side, amount })
        }
      />
      <div className="order-groups">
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
                Buy {businesses[b].emoji} {businesses[b].name} <small>{money(cost)}</small>
              </button>
            );
          })}
          {c.businesses.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => dispatch({ type: "sellBusiness", companyId: c.id, businessId: b.id })}
            >
              Sell {businesses[b.type].emoji} {businesses[b.type].name}{" "}
              <small>+{money(businessValue(state, b))}</small>
            </button>
          ))}
        </Group>
        <Group title="🏢 Office">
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
                {offices[o].emoji} {offices[o].label}{" "}
                <small>
                  {money(rent)} a round
                  {revenue > 1 && `, +${Math.round((revenue - 1) * 100)}% revenue`}
                  {o !== c.office && `, move ${money(state.balance.moveFee)}`}
                </small>
              </button>
            );
          })}
        </Group>
        {sick.length > 0 && (
          <Group title="🩺 Treatment">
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
                  {statusInfo[s].emoji} {p.name}: {TREATMENT[s] ?? `Treat ${statusInfo[s].label}`}{" "}
                  <small>{money(cost)}</small>
                </button>
              );
            })}
          </Group>
        )}
        {can.includes("fire") && (
          <Group title="🔥 Fire">
            {firable(state, c).map((p) => (
              <ConfirmButton
                key={p.id}
                confirm={`Fire ${p.name}`}
                onConfirm={() => dispatch({ type: "fire", companyId: c.id, playerId: p.id })}
              >
                <PlayerName state={state} id={p.id} />{" "}
                <small>severance {money(severance(state, c))}</small>
              </ConfirmButton>
            ))}
          </Group>
        )}
        {can.includes("splitBonus") && (
          <Group title="🎁 Bonus points">
            <BonusForm company={c} />
          </Group>
        )}
        {c.bonusSplit && <p className="small">🎁 Bonus split set; points on the standings.</p>}
        {can.includes("offer") && (
          <Group title="💼 Make an offer">
            <OfferForm company={c} />
          </Group>
        )}
        {challengers.length > 0 && (
          <Group title="🗡️ Coup">
            {challengers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => dispatch({ type: "stageCoup", challengerId: p.id })}
              >
                <PlayerName state={state} id={p.id} /> challenges the CEO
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
 * A long and a short row per other company's stock. A tap on a share buys or sells at
 * once; with an exact amount typed in, the buttons use that instead.
 */
function StockTable({
  company,
  onBuy,
  onSell,
}: {
  company: CompanyState;
  onBuy: (stock: string, side: Side, amount: number) => boolean;
  onSell: (stock: string, side: Side, amount: number | "all") => boolean;
}) {
  const { state } = useGame();
  const cash = company.cash;
  const rows = allCompanies(state)
    .filter((o) => o.id !== company.id)
    .flatMap((o) => (["long", "short"] as const).map((side) => ({ stock: o, side })));
  const [exact, setExact] = useState(0);
  const run = (ok: boolean) => {
    if (ok) setExact(0);
  };
  const part = (share: number) => Math.floor(Math.max(0, cash) * share);
  return (
    <table className="table stock-table">
      <thead>
        <tr>
          <th>
            <label className="row">
              Exact amount
              <NumberInput
                value={exact}
                onChange={setExact}
                min={0}
                step={1_000}
                label="Exact amount"
              />
            </label>
          </th>
          <th>Buy ({Math.round(state.balance.stocks.fee * 100)}% brokerage)</th>
          <th>Owns</th>
          <th>Sell</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ stock, side }) => {
          const t = stock.id;
          const label = `${side === "long" ? "Long" : "Short"} ${stock.ticker}`;
          const value =
            side === "long" ? longValue(state, company, t) : Math.round(company.shorts[t] ?? 0);
          const owns = value > 0;
          return (
            <tr key={`${t}/${side}`}>
              <td>
                {side === "long" ? "📈" : "📉"} <strong>{label}</strong>{" "}
                <small className="muted">
                  {stock.name} {stockPrice(price(state, t))}
                </small>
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
                    Buy {money(exact)}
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
              <td className="num">{owns ? money(value) : ""}</td>
              <td>
                {owns && (
                  <div className="segmented">
                    {exact > 0 ? (
                      <button
                        type="button"
                        disabled={exact > value}
                        onClick={() => {
                          run(onSell(t, side, exact));
                        }}
                      >
                        Sell {money(exact)}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={value < 2}
                        onClick={() => {
                          run(onSell(t, side, Math.floor(value / 2)));
                        }}
                      >
                        Half
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        run(onSell(t, side, "all"));
                      }}
                    >
                      All
                    </button>
                  </div>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** The CEO hands out the board meeting's career points; keeping them all is allowed. */
function BonusForm({ company: c }: { company: CompanyState }) {
  const { state, dispatch } = useGame();
  const pool = bonusPool(state, c);
  const staff = members(state, c.id);
  const [split, setSplit] = useState<Record<string, number>>({});
  const total = Object.values(split).reduce((sum, x) => sum + x, 0);
  const submit = (next: Record<string, number>) =>
    dispatch({ type: "splitBonus", companyId: c.id, split: next });
  return (
    <>
      <p className="small">
        {pool} points to give · {total} given
        {total > pool && <span className="bad"> (too many)</span>}
      </p>
      {staff.map((p) => (
        <label key={p.id} className="row">
          <PlayerName state={state} id={p.id} />
          <NumberInput
            value={split[p.id] ?? 0}
            onChange={(value) => {
              setSplit({ ...split, [p.id]: value });
            }}
            min={0}
            step={1}
          />
        </label>
      ))}
      <div className="row">
        <button
          type="button"
          className="primary"
          disabled={total > pool}
          onClick={() => submit(split)}
        >
          Set the split
        </button>
        {c.ceoId && (
          <button type="button" onClick={() => submit({ [c.ceoId ?? ""]: pool })}>
            👑 CEO keeps it all
          </button>
        )}
      </div>
    </>
  );
}

/** An offer for another company's player. The player answers on the spot. */
function OfferForm({ company: c }: { company: CompanyState }) {
  const { state, dispatch } = useGame();
  const [target, setTarget] = useState("");
  const [amount, setAmount] = useState(0);
  const send = (accepted: boolean) => {
    if (dispatch({ type: "offer", companyId: c.id, playerId: target, amount, accepted })) {
      setTarget("");
      setAmount(0);
    }
  };
  const from = target ? state.players[target]?.companyId : null;
  return (
    <div className="form">
      <PlayerSelect
        state={state}
        value={target}
        onChange={setTarget}
        ids={offerable(state, c).map((p) => p.id)}
      />
      <label>
        Cash to their company
        <NumberInput value={amount} onChange={setAmount} min={0} step={1_000} />
      </label>
      <small className="muted">
        From {c.name}'s cash ({money(c.cash)})
        {from ? ` to ${state.companies[from]?.name ?? "?"}` : ""}
      </small>
      <button
        type="button"
        className="primary"
        disabled={!target}
        onClick={() => {
          send(true);
        }}
      >
        👍 They said yes
      </button>
      <button
        type="button"
        disabled={!target}
        onClick={() => {
          send(false);
        }}
      >
        👎 They said no
      </button>
    </div>
  );
}
