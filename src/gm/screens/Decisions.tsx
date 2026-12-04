import { useState, type ReactNode } from "react";
import { businesses } from "../../content/businesses";
import { lifestyles, roles, roundTypes, tiers } from "../../content/rounds";
import { stocks } from "../../content/stocks";
import { statusInfo } from "../../content/wheel";
import {
  activePlayers,
  bonusPool,
  BUSINESS_TYPES,
  businessPrice,
  businessValue,
  currentRecord,
  currentType,
  CURABLE,
  LIFESTYLES,
  livingCosts,
  members,
  minimumOffer,
  price,
  roleOf,
  salaryOf,
  TICKERS,
  treatmentCost,
  type CompanyState,
  type PlayerState,
  type Ticker,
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
 * Players say what they want; the GM taps the player and then the order. Nobody has to be
 * ticked off: whoever says nothing does nothing.
 */
export function Decisions({ live }: { live: boolean }) {
  const { state } = useGame();
  const [selected, setSelected] = useState<string | null>(null);
  const type = currentType(state);
  const player = activePlayers(state).find((p) => p.id === selected);
  return (
    <>
      {type !== "standard" && (
        <p className="note">
          {roundTypes[type].emoji} {roundTypes[type].label}: {roundTypes[type].about}
        </p>
      )}
      {live && <WhoOrders selected={selected} onSelect={setSelected} />}
      {live && player && <OrderPanel key={player.id} player={player} />}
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
  const { state } = useGame();
  const recession = currentType(state) === "recession";
  const fired = currentRecord(state).fired;
  const free = activePlayers(state).filter((p) => p.companyId === null);
  const chips = (players: PlayerState[]) =>
    players.map((p) => {
      const role = roleOf(state, p.id);
      const on = p.id === selected;
      return (
        <button
          key={p.id}
          type="button"
          className={`chip ${on ? "on" : ""}`}
          aria-pressed={on}
          onClick={() => {
            onSelect(on ? null : p.id);
          }}
        >
          <PlayerName state={state} id={p.id} />
          {role === "ceo" && <small className="muted">CEO</small>}
        </button>
      );
    });
  return (
    <Card
      title="Who wants to do something?"
      actions={
        <a className="button" href="#/menu" target="rotteracet-menu">
          📋 Open the menu window
        </a>
      }
    >
      <div className="who">
        {Object.values(state.companies).map((c) => {
          const staff = members(state, c.id);
          if (staff.length === 0) return null;
          const mustFire =
            recession && c.ceoId !== null && staff.length > 1 && !fired.includes(c.id);
          const ceoFirst = [
            ...staff.filter((p) => p.id === c.ceoId),
            ...staff.filter((p) => p.id !== c.ceoId),
          ];
          return (
            <div key={c.id} className="who-row">
              <span>
                {tiers[c.tier].emoji} {c.name}
                {mustFire && <small className="warn"> must fire someone</small>}
              </span>
              <div className="chips">{chips(ceoFirst)}</div>
            </div>
          );
        })}
        {free.length > 0 && (
          <div className="who-row">
            <span>Free agents</span>
            <div className="chips">{chips(free)}</div>
          </div>
        )}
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
        <p className="muted">None yet. Whoever says nothing does nothing.</p>
      ) : (
        <ol className="history" reversed>
          {orders.map((order, i) => <li key={i}>{describeAction(order, state)}</li>).reverse()}
        </ol>
      )}
    </Card>
  );
}

/** One player's legal orders, all visible at once. */
function OrderPanel({ player: p }: { player: PlayerState }) {
  const { state, available, dispatch } = useGame();
  const can = available.players[p.id] ?? [];
  const role = roleOf(state, p.id);
  const company = p.companyId ? (state.companies[p.companyId] ?? null) : null;
  const ceo = company?.ceoId ? state.players[company.ceoId] : null;
  const sick = CURABLE.filter((s) => p.statuses[s]);
  return (
    <Card
      className="order"
      title={
        <>
          <PlayerName state={state} id={p.id} /> <Statuses state={state} id={p.id} />{" "}
          <small className="muted">
            {roles[role ?? "free"]}
            {company ? ` at ${company.name}` : ""} · Lvl {p.level} · salary{" "}
            {money(salaryOf(state, p.id))}
          </small>
        </>
      }
      actions={
        <span>
          Cash <strong className={p.cash < 0 ? "bad" : ""}>{money(p.cash)}</strong>
        </span>
      }
    >
      <StockTable
        cash={p.cash}
        holdings={p.holdings}
        onBuy={(ticker, amount) => dispatch({ type: "buyStock", playerId: p.id, ticker, amount })}
        onSell={(ticker, amount) => dispatch({ type: "sellStock", playerId: p.id, ticker, amount })}
      />
      <div className="order-groups">
        <Group title="🥙 Side businesses">
          {BUSINESS_TYPES.map((b) => {
            const cost = businessPrice(state, p.id, b);
            return (
              <button
                key={b}
                type="button"
                disabled={p.cash < cost}
                onClick={() => dispatch({ type: "buyBusiness", playerId: p.id, business: b })}
              >
                Buy {businesses[b].emoji} {businesses[b].name} <small>{money(cost)}</small>
              </button>
            );
          })}
          {p.businesses.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => dispatch({ type: "sellBusiness", playerId: p.id, businessId: b.id })}
            >
              Sell {businesses[b.type].emoji} {businesses[b.type].name}{" "}
              <small>+{money(businessValue(state, b))}</small>
            </button>
          ))}
        </Group>
        <Group title="🏠 Home">
          {LIFESTYLES.map((l) => {
            const { rent, food } = livingCosts(state, p.id, l);
            return (
              <button
                key={l}
                type="button"
                className={l === p.lifestyle ? "on" : ""}
                disabled={l === p.lifestyle}
                onClick={() => dispatch({ type: "setLifestyle", playerId: p.id, lifestyle: l })}
              >
                {lifestyles[l].emoji} {lifestyles[l].label}{" "}
                <small>
                  {money(rent + food)} a round
                  {state.balance.xp.lifestyle[l] > 0 && `, +${state.balance.xp.lifestyle[l]} XP`}
                </small>
              </button>
            );
          })}
        </Group>
        {sick.length > 0 && (
          <Group title="🧘 Treatment">
            {sick.map((s) => {
              const cost = treatmentCost(state, p.id, s) ?? 0;
              return (
                <button
                  key={s}
                  type="button"
                  disabled={p.cash < cost}
                  title={statusEffect(state, p.id, s)}
                  onClick={() => dispatch({ type: "treat", playerId: p.id, status: s })}
                >
                  {statusInfo[s].emoji} {TREATMENT[s] ?? `Treat ${statusInfo[s].label}`}{" "}
                  <small>{money(cost)}</small>
                </button>
              );
            })}
          </Group>
        )}
        {can.includes("callVote") && company && (
          <Group title="🗳️ Board meeting">
            <button
              type="button"
              onClick={() =>
                dispatch({ type: "callVote", companyId: company.id, challengerId: p.id })
              }
            >
              Vote against {ceo?.name} <small>{money(state.balance.drama.voteCost)}</small>
            </button>
          </Group>
        )}
      </div>
      {role === "ceo" && company && <CompanyOrders company={company} />}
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
 * One row per stock. A tap on a share buys or sells at once; with an exact amount typed
 * in, the buttons use that instead.
 */
function StockTable({
  cash,
  holdings,
  onBuy,
  onSell,
}: {
  cash: number;
  holdings: Partial<Record<Ticker, number>>;
  onBuy: (ticker: Ticker, amount: number) => boolean;
  onSell: (ticker: Ticker, amount: number | "all") => boolean;
}) {
  const { state } = useGame();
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
              <NumberInput value={exact} onChange={setExact} min={0} label="Exact amount" />
            </label>
          </th>
          <th>Buy</th>
          <th>Owns</th>
          <th>Sell</th>
        </tr>
      </thead>
      <tbody>
        {TICKERS.map((t) => {
          const value = Math.round((holdings[t] ?? 0) * price(state, t));
          const owns = (holdings[t] ?? 0) > 0;
          return (
            <tr key={t}>
              <td title={stocks[t].about}>
                {stocks[t].emoji} <strong>{t}</strong>{" "}
                <small className="muted">
                  {stocks[t].name} {stockPrice(price(state, t))}
                </small>
              </td>
              <td>
                {exact > 0 ? (
                  <button
                    type="button"
                    disabled={exact > cash}
                    onClick={() => {
                      run(onBuy(t, exact));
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
                        aria-label={`Buy ${money(part(share))} ${t}`}
                        onClick={() => {
                          run(onBuy(t, part(share)));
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
                          run(onSell(t, exact));
                        }}
                      >
                        Sell {money(exact)}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={value < 2}
                        onClick={() => {
                          run(onSell(t, Math.floor(value / 2)));
                        }}
                      >
                        Half
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        run(onSell(t, "all"));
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

/** What the CEO orders for the company. Shown on the CEO's own panel. */
function CompanyOrders({ company: c }: { company: CompanyState }) {
  const { state, available, dispatch } = useGame();
  const can = available.companies[c.id] ?? [];
  const { severancePerLevel } = state.balance.drama;
  return (
    <div className="company-orders">
      <header className="card-head">
        <h3>
          {tiers[c.tier].emoji} {c.name}
        </h3>
        <span>
          Treasury <strong>{money(c.treasury)}</strong>
        </span>
      </header>
      <div className="order-groups">
        {can.includes("splitBonus") && (
          <Group title="🎁 Bonus">
            <BonusForm company={c} />
          </Group>
        )}
        {c.bonusSplit && <p className="small">🎁 Bonus split set; paid in the recap.</p>}
        {can.includes("fire") && (
          <Group title="🔥 Fire">
            {members(state, c.id)
              .filter((p) => p.id !== c.ceoId)
              .map((p) => (
                <ConfirmButton
                  key={p.id}
                  confirm={`Fire ${p.name}`}
                  onConfirm={() => dispatch({ type: "fire", companyId: c.id, playerId: p.id })}
                >
                  <PlayerName state={state} id={p.id} />{" "}
                  <small>
                    severance{" "}
                    {money(Math.min(Math.max(0, c.treasury), p.level * severancePerLevel))}
                  </small>
                </ConfirmButton>
              ))}
          </Group>
        )}
        {can.includes("hire") && (
          <Group title="🤝 Hire a free agent">
            <SignForm kind="hire" company={c} />
          </Group>
        )}
        {can.includes("offer") && (
          <Group title="💼 Make an offer">
            <SignForm kind="offer" company={c} />
          </Group>
        )}
      </div>
      {(can.includes("investTreasury") || can.includes("divestTreasury")) && (
        <details>
          <summary>📈 Invest the treasury</summary>
          <StockTable
            cash={c.treasury}
            holdings={c.holdings}
            onBuy={(ticker, amount) =>
              dispatch({ type: "investTreasury", companyId: c.id, ticker, amount })
            }
            onSell={(ticker, amount) =>
              dispatch({ type: "divestTreasury", companyId: c.id, ticker, amount })
            }
          />
        </details>
      )}
    </div>
  );
}

function BonusForm({ company: c }: { company: CompanyState }) {
  const { state, dispatch } = useGame();
  const pool = bonusPool(state, c);
  const staff = members(state, c.id);
  const share = Math.floor(pool / staff.length);
  const equal = Object.fromEntries(staff.map((p) => [p.id, share]));
  const [custom, setCustom] = useState<Record<string, number> | null>(null);
  const total = Object.values(custom ?? {}).reduce((sum, x) => sum + x, 0);
  const submit = (split: Record<string, number>) =>
    dispatch({ type: "splitBonus", companyId: c.id, split });
  if (!custom) {
    return (
      <>
        <button type="button" onClick={() => submit(equal)}>
          Split equally <small>{money(share)} each</small>
        </button>
        <button
          type="button"
          onClick={() => {
            setCustom(equal);
          }}
        >
          Another split… <small>{money(pool)} in all</small>
        </button>
      </>
    );
  }
  return (
    <>
      <p className="small">
        Pool {money(pool)} · split {money(total)}
        {total > pool && <span className="bad"> (too much)</span>}
      </p>
      {staff.map((p) => (
        <label key={p.id} className="row">
          <PlayerName state={state} id={p.id} />
          <NumberInput
            value={custom[p.id] ?? 0}
            onChange={(value) => {
              setCustom({ ...custom, [p.id]: value });
            }}
            min={0}
          />
        </label>
      ))}
      <div className="row">
        <button
          type="button"
          className="primary"
          disabled={total > pool}
          onClick={() => submit(custom)}
        >
          Set the split
        </button>
        <button
          type="button"
          onClick={() => {
            setCustom(null);
          }}
        >
          Cancel
        </button>
      </div>
    </>
  );
}

function SignForm({ kind, company: c }: { kind: "hire" | "offer"; company: CompanyState }) {
  const { state, dispatch } = useGame();
  const [target, setTarget] = useState("");
  const [signOn, setSignOn] = useState(0);
  const onDone = () => {
    setTarget("");
    setSignOn(0);
  };
  const ids = activePlayers(state)
    .filter((p) =>
      kind === "hire" ? p.companyId === null : p.companyId !== null && p.companyId !== c.id,
    )
    .map((p) => p.id);
  const minimum = kind === "offer" && target ? minimumOffer(state, target) : 0;
  return (
    <div className="form">
      <PlayerSelect
        state={state}
        value={target}
        onChange={(id) => {
          setTarget(id);
          if (kind === "offer" && id) setSignOn(minimumOffer(state, id));
        }}
        ids={ids}
      />
      <label>
        Sign-on bonus
        <NumberInput value={signOn} onChange={setSignOn} min={minimum} />
      </label>
      <small className="muted">
        From the treasury ({money(c.treasury)})
        {kind === "offer" && target ? `; at least ${money(minimum)}` : ""}
      </small>
      {kind === "hire" ? (
        <button
          type="button"
          className="primary"
          disabled={!target}
          onClick={() => {
            if (dispatch({ type: "hire", companyId: c.id, playerId: target, signOn })) onDone();
          }}
        >
          Hire
        </button>
      ) : (
        <>
          <button
            type="button"
            className="primary"
            disabled={!target}
            onClick={() => {
              if (
                dispatch({
                  type: "offer",
                  companyId: c.id,
                  playerId: target,
                  signOn,
                  accepted: true,
                })
              ) {
                onDone();
              }
            }}
          >
            👍 They said yes
          </button>
          <button
            type="button"
            disabled={!target}
            onClick={() => {
              if (
                dispatch({
                  type: "offer",
                  companyId: c.id,
                  playerId: target,
                  signOn,
                  accepted: false,
                })
              ) {
                onDone();
              }
            }}
          >
            👎 They said no
          </button>
        </>
      )}
    </div>
  );
}
