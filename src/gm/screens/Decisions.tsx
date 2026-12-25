import { useState, type ReactNode } from "react";
import { roundTypes } from "../../content/rounds";
import { statusInfo } from "../../content/wheel";
import {
  allCompanies,
  betPayout,
  cureCost,
  currentRecord,
  currentType,
  firable,
  fireDestinations,
  leaderboard,
  members,
  STATUSES,
  type CompanyState,
} from "../../engine";
import { Avatar } from "../../ui/Avatar";
import { describeAction } from "../../ui/describe";
import { money } from "../../ui/format";
import { orderedBy, ordersIn } from "../../ui/orders";
import { statusEffect, TREATMENT } from "../../ui/statusEffect";
import { useGame } from "../context";
import { Statuses } from "../Leaderboard";
import { Card, NumberInput, PlayerName } from "../widgets";

/**
 * Before the game: each team agrees and someone shouts what it wants; the GM taps the team
 * and then the order. A team that says nothing does nothing.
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
        {company ? (
          <OrderPanel key={company.id} company={company} />
        ) : (
          <Card>
            <p className="muted">
              Tap the team that is talking. A team that says nothing does nothing.
            </p>
          </Card>
        )}
      </div>
      <div className="gm-col">
        <Orders />
      </div>
    </div>
  );
}

/** Every team as a big button: who it is, what it has, and what it still must do. */
function WhoOrders({
  selected,
  onSelect,
}: {
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const { game, state, available } = useGame();
  const layoffs = currentType(state) === "layoffs";
  const record = currentRecord(state);
  const standings = new Map(leaderboard(state).map((s) => [s.companyId, s]));
  const orders = ordersIn(game, state.round);
  return (
    <Card title="Who is ordering?">
      <div className="who-list">
        {allCompanies(state).map((c) => {
          const on = c.id === selected;
          const mustFire =
            layoffs &&
            !record.fired.includes(c.id) &&
            (available.companies[c.id] ?? []).includes("fire");
          const standing = standings.get(c.id);
          const bet = record.bets[c.id];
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
                <strong>{c.name}</strong>
                {standing && <small className="muted">#{standing.rank}</small>}
              </span>
              <span className={c.cash < 0 ? "bad" : ""}>{money(c.cash)}</span>
              <span className="who-members">
                {members(state, c.id).map((p) => (
                  <span key={p.id}>
                    <Avatar avatar={p.avatar} /> {p.name} <Statuses state={state} id={p.id} />
                  </span>
                ))}
              </span>
              <span className="who-badges">
                {mustFire && <small className="badge warn">must fire</small>}
                {bet && (
                  <small className="badge">
                    🎯 {money(bet.stake)} on {state.companies[bet.on]?.name}
                  </small>
                )}
                {record.fired.includes(c.id) && <small className="badge">🔥 fired</small>}
                {count > 0 && <small className="badge">🧾 {count} this round</small>}
              </span>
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
        <p className="muted">None yet. A team that says nothing does nothing.</p>
      ) : (
        <ol className="history" reversed>
          {orders.map((order, i) => <li key={i}>{describeAction(order, state)}</li>).reverse()}
        </ol>
      )}
    </Card>
  );
}

/** One team's legal orders, all visible at once: bet, fire, cure. */
function OrderPanel({ company: c }: { company: CompanyState }) {
  const { state, available } = useGame();
  const can = available.companies[c.id] ?? [];
  const staff = members(state, c.id);
  return (
    <Card
      className="order"
      title={c.name}
      actions={
        <span>
          Cash <strong className={c.cash < 0 ? "bad" : ""}>{money(c.cash)}</strong>
        </span>
      }
    >
      <p className="row wrap small">
        {staff.map((p) => (
          <span key={p.id}>
            <PlayerName state={state} id={p.id} /> <Statuses state={state} id={p.id} />
          </span>
        ))}
      </p>
      <div className="order-groups">
        <BetGroup company={c} open={can.includes("bet")} />
        {can.includes("fire") && <FireGroup company={c} />}
        {can.includes("treat") && <CureGroup company={c} />}
      </div>
    </Card>
  );
}

const SHARES = [0.1, 0.25, 0.5, 1];

/** Pick the team to bet on, then the stake: a share of the cash or an exact amount. */
function BetGroup({ company: c, open }: { company: CompanyState; open: boolean }) {
  const { state, dispatch } = useGame();
  const bet = currentRecord(state).bets[c.id];
  const others = allCompanies(state).filter((o) => o.id !== c.id);
  const [on, setOn] = useState<string | null>(others.length === 1 ? (others[0]?.id ?? null) : null);
  const [exact, setExact] = useState(0);
  const max = state.balance.bets.maxStake;
  const cap = Math.max(0, max === null ? c.cash : Math.min(max, c.cash));
  const part = (share: number) => Math.floor(cap * share);
  const place = (amount: number) => {
    if (on && dispatch({ type: "bet", companyId: c.id, on, amount })) setExact(0);
  };
  if (bet) {
    return (
      <Group title="🎯 Bet">
        <p>
          {money(bet.stake)} on {state.companies[bet.on]?.name}: pays{" "}
          {money(bet.stake * betPayout(state))} if it wins.
        </p>
      </Group>
    );
  }
  if (!open) return null;
  return (
    <Group title={`🎯 Bet · a win pays ${betPayout(state)}×`}>
      <div className="segmented">
        {others.map((o) => (
          <button
            key={o.id}
            type="button"
            className={o.id === on ? "on" : ""}
            aria-pressed={o.id === on}
            onClick={() => {
              setOn(o.id);
            }}
          >
            {o.name}
          </button>
        ))}
      </div>
      <div className="segmented">
        {SHARES.map((share) => (
          <button
            key={share}
            type="button"
            disabled={!on || part(share) <= 0}
            aria-label={`Bet ${money(part(share))}`}
            onClick={() => {
              place(part(share));
            }}
          >
            {share === 1 ? "All" : `${share * 100}%`}
            <small className="muted">{money(part(share))}</small>
          </button>
        ))}
      </div>
      <label className="row">
        Exactly
        <NumberInput value={exact} onChange={setExact} min={0} step={10} label="Exact stake" />
        <button
          type="button"
          disabled={!on || exact <= 0 || exact > cap}
          onClick={() => {
            place(exact);
          }}
        >
          Bet {money(exact)}
        </button>
      </label>
    </Group>
  );
}

/** Pick who goes, then where to. Free; the fired player spins with good odds. */
function FireGroup({ company: c }: { company: CompanyState }) {
  const { state, dispatch } = useGame();
  const [who, setWho] = useState<string | null>(null);
  const destinations = fireDestinations(state, c);
  return (
    <Group title="🔥 Fire · free, one a round">
      <div className="segmented wrap">
        {firable(state, c).map((p) => (
          <button
            key={p.id}
            type="button"
            className={p.id === who ? "on" : ""}
            aria-pressed={p.id === who}
            onClick={() => {
              setWho(p.id === who ? null : p.id);
            }}
          >
            <PlayerName state={state} id={p.id} /> <Statuses state={state} id={p.id} />
          </button>
        ))}
      </div>
      {who && (
        <div className="stack">
          {destinations.map((to) => (
            <button
              key={to.id}
              type="button"
              className="danger"
              onClick={() => {
                dispatch({ type: "fire", companyId: c.id, playerId: who, to: to.id });
              }}
            >
              Fire {state.players[who]?.name} to {to.name}
            </button>
          ))}
        </div>
      )}
    </Group>
  );
}

/** Every habit in the team with its cure and price. */
function CureGroup({ company: c }: { company: CompanyState }) {
  const { state, dispatch } = useGame();
  const sick = members(state, c.id).flatMap((p) =>
    STATUSES.filter((s) => p.statuses[s]).map((status) => ({ player: p, status })),
  );
  return (
    <Group title="🩺 Cure">
      {sick.map(({ player: p, status: s }) => {
        const cost = cureCost(state, s);
        return (
          <button
            key={`${p.id}/${s}`}
            type="button"
            disabled={c.cash < cost}
            title={statusEffect(s)}
            onClick={() => dispatch({ type: "treat", playerId: p.id, status: s })}
          >
            <span>
              {statusInfo[s].emoji} {p.name}: {TREATMENT[s]}
            </span>
            <small>{money(cost)}</small>
          </button>
        );
      })}
    </Group>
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
