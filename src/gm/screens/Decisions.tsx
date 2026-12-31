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
  lastPlaced,
  leaderboard,
  members,
  STATUSES,
  type CompanyState,
} from "../../engine";
import { describeAction } from "../../ui/describe";
import { money } from "../../ui/format";
import { ordersIn } from "../../ui/orders";
import { statusEffect, TREATMENT } from "../../ui/statusEffect";
import { useGame } from "../context";
import { Card, NumberInput, PlayerName } from "../widgets";

/**
 * Trading: each team agrees and someone shouts what it wants; the GM picks the team on the
 * left and taps the order. A team that says nothing does nothing.
 */
export function Decisions({ live }: { live: boolean }) {
  const { state } = useGame();
  const [selected, setSelected] = useState<string | null>(null);
  const type = currentType(state);
  const company = state.companies[selected ?? ""] ?? allCompanies(state)[0];
  const rule = type !== "standard" && (
    <p className="note round-rule">
      {roundTypes[type].emoji} {roundTypes[type].about}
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
    <div className="gm-trading">
      <TeamTabs selected={company?.id ?? null} onSelect={setSelected} />
      <div className="gm-col">
        {rule}
        {company && <OrderPanel key={company.id} company={company} />}
        <Orders />
      </div>
    </div>
  );
}

/** The teams, in standing order: cash and what each has done or still must do. */
function TeamTabs({
  selected,
  onSelect,
}: {
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const { state, available } = useGame();
  const layoffs = currentType(state) === "layoffs";
  const record = currentRecord(state);
  return (
    <nav className="team-tabs" aria-label="Teams">
      {leaderboard(state).map(({ companyId, rank }) => {
        const c = state.companies[companyId];
        if (!c) return null;
        const on = c.id === selected;
        const mustFire =
          layoffs &&
          !record.fired.includes(c.id) &&
          (available.companies[c.id] ?? []).includes("fire");
        return (
          <button
            key={c.id}
            type="button"
            className={`team-tab ${on ? "on" : ""}`}
            aria-pressed={on}
            onClick={() => {
              onSelect(c.id);
            }}
          >
            <span className="team-tab-head">
              <small className="muted">{rank}.</small>
              <strong>{c.name}</strong>
              <span className={`team-tab-cash ${c.cash < 0 ? "bad" : ""}`}>{money(c.cash)}</span>
            </span>
            <span className="team-tab-marks">
              {mustFire && <span className="badge warn">🔥 must fire</span>}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

/** Everything entered this round, newest first, to read back to the room. */
function Orders() {
  const { game, state } = useGame();
  const orders = ordersIn(game, state.round);
  if (orders.length === 0) return null;
  return (
    <Card title={`🧾 Orders this round (${orders.length})`}>
      <ol className="history" reversed>
        {orders.map((order, i) => <li key={i}>{describeAction(order, state)}</li>).reverse()}
      </ol>
    </Card>
  );
}

/** One team's orders: bet, fire and cure side by side. */
function OrderPanel({ company: c }: { company: CompanyState }) {
  const { available } = useGame();
  const can = available.companies[c.id] ?? [];
  return (
    <Card className="order">
      <div className="order-groups">
        <BetGroup company={c} open={can.includes("bet")} />
        <FireGroup company={c} open={can.includes("fire")} />
        <CureGroup company={c} />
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
        <p className="done">
          ✓ Placed <small>Pays {money(bet.stake * betPayout(state))} on a win</small>
        </p>
      </Group>
    );
  }
  if (!open) {
    return (
      <Group title="🎯 Bet">
        <p className="muted">No cash to bet.</p>
      </Group>
    );
  }
  return (
    <Group title={`🎯 Bet · pays ${betPayout(state)}×`}>
      <div className="pick-list">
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
      {on && (
        <>
          <div className="stake-grid">
            {SHARES.map((share) => (
              <button
                key={share}
                type="button"
                disabled={part(share) <= 0}
                aria-label={`Bet ${money(part(share))}`}
                onClick={() => {
                  place(part(share));
                }}
              >
                <strong>{money(part(share))}</strong>
                <small>{share === 1 ? "All" : `${share * 100}%`}</small>
              </button>
            ))}
          </div>
          <div className="row">
            <NumberInput value={exact} onChange={setExact} min={0} step={10} label="Exact stake" />
            <button
              type="button"
              disabled={exact <= 0 || exact > cap}
              onClick={() => {
                place(exact);
              }}
            >
              Bet {money(exact)}
            </button>
          </div>
        </>
      )}
    </Group>
  );
}

/** Pick who goes, then where to; the team in last place decides where. */
function FireGroup({ company: c, open }: { company: CompanyState; open: boolean }) {
  const { state, dispatch } = useGame();
  const [who, setWho] = useState<string | null>(null);
  const done = state.moments.find(
    (m) => m.kind === "fired" && m.round === state.round && m.companyId === c.id,
  );
  if (done?.kind === "fired") {
    return (
      <Group title="🔥 Fire">
        <p className="done">✓ {done.coup ? "Coup done" : "Done"} this round</p>
      </Group>
    );
  }
  if (!open) {
    return (
      <Group title="🔥 Fire">
        <p className="muted">No one can go: the teams would get too uneven.</p>
      </Group>
    );
  }
  const pickers = lastPlaced(state);
  const name = state.players[who ?? ""]?.name ?? "";
  return (
    <Group title="🔥 Fire · one a round">
      <div className="pick-list">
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
            <PlayerName state={state} id={p.id} />
          </button>
        ))}
      </div>
      {who && (
        <>
          <p className="muted small">
            {c.ceoId === who ? "🗡️ A coup: the employees oust the CEO. " : ""}
            {pickers.length > 0
              ? `${pickers.map((id) => state.companies[id]?.name ?? id).join(" and ")} (last place) ${pickers.length > 1 ? "decide" : "decides"} where ${name} goes:`
              : `Every team is level: you decide where ${name} goes:`}
          </p>
          <div className="pick-list">
            {fireDestinations(state, c).map((to) => (
              <button
                key={to.id}
                type="button"
                className="danger"
                onClick={() => {
                  dispatch({ type: "fire", companyId: c.id, playerId: who, to: to.id });
                }}
              >
                → {to.name}
              </button>
            ))}
          </div>
        </>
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
      {sick.length === 0 && <p className="muted">No habits.</p>}
      <div className="pick-list">
        {sick.map(({ player: p, status: s }) => {
          const cost = cureCost(state, s);
          return (
            <button
              key={`${p.id}/${s}`}
              type="button"
              className="priced"
              disabled={c.cash < cost}
              title={`${TREATMENT[s]}: ${statusEffect(s)}`}
              onClick={() => dispatch({ type: "treat", playerId: p.id, status: s })}
            >
              <span>
                {statusInfo[s].emoji} {p.name}
              </span>
              <small>{money(cost)}</small>
            </button>
          );
        })}
      </div>
    </Group>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="order-group">
      <h4>{title}</h4>
      {children}
    </div>
  );
}
