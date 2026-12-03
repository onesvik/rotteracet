import { useState } from "react";
import { businesses } from "../../content/businesses";
import { lifestyles, roles, roundTypes, tiers } from "../../content/rounds";
import { stocks } from "../../content/stocks";
import { statusInfo } from "../../content/wheel";
import {
  activePlayers,
  bonusPool,
  businessPrice,
  businessValue,
  companyValue,
  currentRecord,
  currentType,
  CURABLE,
  LIFESTYLES,
  members,
  minimumOffer,
  price,
  roleOf,
  salaryOf,
  TICKERS,
  treatmentCost,
  type CompanyActionKind,
  type CompanyState,
  type PlayerActionKind,
  type PlayerState,
  type State,
  type Ticker,
} from "../../engine";
import { money } from "../../ui/format";
import { useGame } from "../context";
import { Statuses } from "../Leaderboard";
import { Card, ConfirmButton, NumberInput, PlayerName, PlayerSelect } from "../widgets";
import { MarketPreview } from "./MarketPreview";

const PLAYER_LABELS: Record<PlayerActionKind, string> = {
  buyStock: "📈 Buy stock",
  sellStock: "📉 Sell stock",
  buyBusiness: "🥙 Buy business",
  sellBusiness: "🏷️ Sell business",
  setLifestyle: "🏠 Move",
  treat: "🧘 Treatment",
  callVote: "🗳️ Call a vote",
};

const COMPANY_LABELS: Record<CompanyActionKind, string> = {
  splitBonus: "🎁 Split bonus",
  investTreasury: "📈 Invest treasury",
  divestTreasury: "📉 Sell treasury stock",
  fire: "🔥 Fire",
  hire: "🤝 Hire free agent",
  offer: "💼 Make an offer",
};

export function Decisions({ live }: { live: boolean }) {
  const { state } = useGame();
  const type = currentType(state);
  const free = activePlayers(state).filter((p) => p.companyId === null);
  return (
    <>
      {type !== "standard" && (
        <p className="note">
          {roundTypes[type].emoji} {roundTypes[type].label}: {roundTypes[type].about}
        </p>
      )}
      <h2>Companies</h2>
      <div className="grid">
        {Object.values(state.companies).map((c) => (
          <CompanyCard key={c.id} company={c} live={live} />
        ))}
      </div>
      <h2>Players</h2>
      <div className="grid">
        {activePlayers(state).map((p) => (
          <PlayerCard key={p.id} player={p} live={live} />
        ))}
      </div>
      {free.length > 0 && (
        <p className="muted">
          Free agents: {free.map((p) => p.name).join(", ")}. They earn no salary until hired.
        </p>
      )}
      {live && <MarketPreview />}
    </>
  );
}

function holdingsLine(state: State, holdings: Partial<Record<Ticker, number>>) {
  const owned = TICKERS.filter((t) => (holdings[t] ?? 0) > 0);
  if (owned.length === 0) return null;
  return owned
    .map((t) => `${stocks[t].emoji} ${t} ${money((holdings[t] ?? 0) * price(state, t))}`)
    .join(" · ");
}

function PlayerCard({ player: p, live }: { player: PlayerState; live: boolean }) {
  const { state, available, dispatch } = useGame();
  const [open, setOpen] = useState<PlayerActionKind | null>(null);
  const done = currentRecord(state).done.includes(p.id);
  const role = roleOf(state, p.id);
  const company = p.companyId ? state.companies[p.companyId] : null;
  const kinds = available.players[p.id] ?? [];
  return (
    <Card
      className={done ? "done" : ""}
      title={
        <>
          <PlayerName state={state} id={p.id} /> <Statuses state={state} id={p.id} />
        </>
      }
      actions={
        live && (
          <label className="row">
            <input
              type="checkbox"
              checked={done}
              onChange={(e) =>
                dispatch({ type: "markDone", playerId: p.id, done: e.target.checked })
              }
            />
            Done
          </label>
        )
      }
    >
      <p className="muted small">
        {roles[role ?? "free"]}
        {company ? ` at ${company.name}` : ""} · Lvl {p.level} · salary{" "}
        {money(salaryOf(state, p.id))} · {lifestyles[p.lifestyle].emoji}{" "}
        {lifestyles[p.lifestyle].label}
      </p>
      <p>
        Cash <strong className={p.cash < 0 ? "bad" : ""}>{money(p.cash)}</strong>
      </p>
      {holdingsLine(state, p.holdings) && (
        <p className="small">{holdingsLine(state, p.holdings)}</p>
      )}
      {p.businesses.length > 0 && (
        <p className="small">
          {p.businesses
            .map((b) => `${businesses[b.type].emoji} ${businesses[b.type].name}`)
            .join(" · ")}
        </p>
      )}
      {live && (
        <div className="row wrap">
          {kinds.map((kind) => (
            <button
              key={kind}
              type="button"
              className={open === kind ? "on" : ""}
              onClick={() => {
                setOpen(open === kind ? null : kind);
              }}
            >
              {PLAYER_LABELS[kind]}
            </button>
          ))}
        </div>
      )}
      {live && open && kinds.includes(open) && (
        <div className="subform">
          <PlayerForm
            kind={open}
            player={p}
            onDone={() => {
              setOpen(null);
            }}
          />
        </div>
      )}
    </Card>
  );
}

function PlayerForm({
  kind,
  player: p,
  onDone,
}: {
  kind: PlayerActionKind;
  player: PlayerState;
  onDone: () => void;
}) {
  const { state, dispatch } = useGame();
  const run = (ok: boolean) => {
    if (ok) onDone();
  };
  switch (kind) {
    case "buyStock":
      return (
        <TradeForm
          tickers={TICKERS}
          cash={p.cash}
          verb="Buy"
          onSubmit={(ticker, amount) => {
            run(dispatch({ type: "buyStock", playerId: p.id, ticker, amount }));
          }}
        />
      );
    case "sellStock":
      return (
        <SellForm
          holdings={p.holdings}
          onSubmit={(ticker, amount) => {
            run(dispatch({ type: "sellStock", playerId: p.id, ticker, amount }));
          }}
        />
      );
    case "buyBusiness":
      return (
        <div className="stack">
          {(Object.keys(businesses) as (keyof typeof businesses)[]).map((b) => {
            const cost = businessPrice(state, p.id, b);
            const odds = state.balance.businesses[b];
            return (
              <button
                key={b}
                type="button"
                disabled={p.cash < cost}
                onClick={() => {
                  run(dispatch({ type: "buyBusiness", playerId: p.id, business: b }));
                }}
              >
                {businesses[b].emoji} {businesses[b].name} for {money(cost)}{" "}
                <small className="muted">
                  {Math.round(odds.incomeChance * 100)}% {money(odds.income)} ·{" "}
                  {Math.round(odds.failChance * 100)}% bankrupt
                </small>
              </button>
            );
          })}
        </div>
      );
    case "sellBusiness":
      return (
        <div className="stack">
          {p.businesses.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                run(dispatch({ type: "sellBusiness", playerId: p.id, businessId: b.id }));
              }}
            >
              Sell {businesses[b.type].emoji} {businesses[b.type].name} for{" "}
              {money(businessValue(state, b))}
            </button>
          ))}
        </div>
      );
    case "setLifestyle": {
      const salary = salaryOf(state, p.id);
      const { living } = state.balance;
      return (
        <div className="stack">
          {LIFESTYLES.filter((l) => l !== p.lifestyle).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => {
                run(dispatch({ type: "setLifestyle", playerId: p.id, lifestyle: l }));
              }}
            >
              {lifestyles[l].emoji} {lifestyles[l].label}:{" "}
              {money(living.rent[l] + living.salaryShare[l] * salary + living.food[l])} a round, +
              {state.balance.xp.lifestyle[l]} XP
            </button>
          ))}
        </div>
      );
    }
    case "treat":
      return (
        <div className="stack">
          {CURABLE.filter((s) => p.statuses[s]).map((s) => {
            const cost = treatmentCost(state, p.id, s) ?? 0;
            return (
              <button
                key={s}
                type="button"
                disabled={p.cash < cost}
                onClick={() => {
                  run(dispatch({ type: "treat", playerId: p.id, status: s }));
                }}
              >
                {s === "sugarBaby"
                  ? "Break up with the sugar baby"
                  : `Treat ${statusInfo[s].label.toLowerCase()}`}{" "}
                {statusInfo[s].emoji} for {money(cost)}
              </button>
            );
          })}
        </div>
      );
    case "callVote": {
      const company = p.companyId ? state.companies[p.companyId] : null;
      if (!company?.ceoId) return null;
      return (
        <button
          type="button"
          onClick={() => {
            run(dispatch({ type: "callVote", companyId: company.id, challengerId: p.id }));
          }}
        >
          Vote against {state.players[company.ceoId]?.name} for{" "}
          {money(state.balance.drama.voteCost)} (once per company per game)
        </button>
      );
    }
  }
}

function TradeForm({
  tickers,
  cash,
  verb,
  onSubmit,
}: {
  tickers: readonly Ticker[];
  cash: number;
  verb: string;
  onSubmit: (ticker: Ticker, amount: number) => void;
}) {
  const { state } = useGame();
  const [ticker, setTicker] = useState<Ticker>(tickers[0] ?? "BRNG");
  const [amount, setAmount] = useState(Math.min(1_000, Math.max(0, cash)));
  return (
    <div className="form">
      <select
        value={ticker}
        onChange={(e) => {
          setTicker(e.target.value as Ticker);
        }}
      >
        {tickers.map((t) => (
          <option key={t} value={t}>
            {stocks[t].emoji} {t} {stocks[t].name} (${price(state, t).toFixed(2)})
          </option>
        ))}
      </select>
      <NumberInput value={amount} onChange={setAmount} min={1} label="Amount" />
      <div className="segmented">
        {[0.1, 0.25, 0.5, 1].map((share) => (
          <button
            key={share}
            type="button"
            onClick={() => {
              setAmount(Math.floor(Math.max(0, cash) * share));
            }}
          >
            {share === 1 ? "All" : `${share * 100}%`}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="primary"
        disabled={amount <= 0 || amount > cash}
        onClick={() => {
          onSubmit(ticker, amount);
        }}
      >
        {verb} {money(amount)}
      </button>
      <small className="muted stock-about">{stocks[ticker].about}</small>
    </div>
  );
}

function SellForm({
  holdings,
  onSubmit,
}: {
  holdings: Partial<Record<Ticker, number>>;
  onSubmit: (ticker: Ticker, amount: number | "all") => void;
}) {
  const { state } = useGame();
  const owned = TICKERS.filter((t) => (holdings[t] ?? 0) > 0);
  const [ticker, setTicker] = useState<Ticker>(owned[0] ?? "BRNG");
  const value = Math.round((holdings[ticker] ?? 0) * price(state, ticker));
  const [amount, setAmount] = useState(value);
  return (
    <div className="form">
      <select
        value={ticker}
        onChange={(e) => {
          const t = e.target.value as Ticker;
          setTicker(t);
          setAmount(Math.round((holdings[t] ?? 0) * price(state, t)));
        }}
      >
        {owned.map((t) => (
          <option key={t} value={t}>
            {stocks[t].emoji} {t}: {money((holdings[t] ?? 0) * price(state, t))}
          </option>
        ))}
      </select>
      <NumberInput value={amount} onChange={setAmount} min={1} label="Amount" />
      <button
        type="button"
        disabled={amount <= 0 || amount > value}
        onClick={() => {
          onSubmit(ticker, amount);
        }}
      >
        Sell {money(amount)}
      </button>
      <button
        type="button"
        className="primary"
        onClick={() => {
          onSubmit(ticker, "all");
        }}
      >
        Sell all
      </button>
    </div>
  );
}

function CompanyCard({ company: c, live }: { company: CompanyState; live: boolean }) {
  const { state, available } = useGame();
  const [open, setOpen] = useState<CompanyActionKind | null>(null);
  const kinds = available.companies[c.id] ?? [];
  const staff = members(state, c.id);
  const mustFire =
    currentType(state) === "recession" &&
    c.ceoId !== null &&
    staff.length > 1 &&
    !currentRecord(state).fired.includes(c.id);
  return (
    <Card
      title={
        <>
          {tiers[c.tier].emoji} {c.name}
        </>
      }
    >
      <p className="small muted">
        {tiers[c.tier].label} · value {money(companyValue(state, c))} · treasury {money(c.treasury)}
      </p>
      <p className="small">
        {staff.map((p, i) => {
          const role = roleOf(state, p.id) ?? "free";
          return (
            <span key={p.id}>
              {i > 0 && " · "}
              <PlayerName state={state} id={p.id} />
              {role !== "employee" && ` (${roles[role]})`}
            </span>
          );
        })}
      </p>
      {holdingsLine(state, c.holdings) && (
        <p className="small">Treasury stocks: {holdingsLine(state, c.holdings)}</p>
      )}
      {c.ceoId === null && (
        <p className="small muted">
          Startup phase: no CEO yet, so CEO actions are locked. The first to lvl{" "}
          {state.balance.levels.ceo} takes over.
        </p>
      )}
      {c.bonusSplit && <p className="small">🎁 Bonus split set; paid in the recap.</p>}
      {mustFire && <p className="note">Recession: {c.name} must fire someone.</p>}
      {live && (
        <div className="row wrap">
          {kinds.map((kind) => (
            <button
              key={kind}
              type="button"
              className={open === kind ? "on" : ""}
              onClick={() => {
                setOpen(open === kind ? null : kind);
              }}
            >
              {COMPANY_LABELS[kind]}
            </button>
          ))}
        </div>
      )}
      {live && open && kinds.includes(open) && (
        <div className="subform">
          <CompanyForm
            kind={open}
            company={c}
            onDone={() => {
              setOpen(null);
            }}
          />
        </div>
      )}
    </Card>
  );
}

function CompanyForm({
  kind,
  company: c,
  onDone,
}: {
  kind: CompanyActionKind;
  company: CompanyState;
  onDone: () => void;
}) {
  const { dispatch } = useGame();
  const run = (ok: boolean) => {
    if (ok) onDone();
  };
  switch (kind) {
    case "splitBonus":
      return (
        <BonusForm
          company={c}
          onSubmit={(split) => {
            run(dispatch({ type: "splitBonus", companyId: c.id, split }));
          }}
        />
      );
    case "investTreasury":
      return (
        <TradeForm
          tickers={TICKERS}
          cash={c.treasury}
          verb="Invest"
          onSubmit={(ticker, amount) => {
            run(dispatch({ type: "investTreasury", companyId: c.id, ticker, amount }));
          }}
        />
      );
    case "divestTreasury":
      return (
        <SellForm
          holdings={c.holdings}
          onSubmit={(ticker, amount) => {
            run(dispatch({ type: "divestTreasury", companyId: c.id, ticker, amount }));
          }}
        />
      );
    case "fire":
      return <FireForm company={c} onDone={onDone} />;
    case "hire":
    case "offer":
      return <SignForm kind={kind} company={c} onDone={onDone} />;
  }
}

function BonusForm({
  company: c,
  onSubmit,
}: {
  company: CompanyState;
  onSubmit: (split: Record<string, number>) => void;
}) {
  const { state } = useGame();
  const pool = bonusPool(state, c);
  const staff = members(state, c.id);
  const [split, setSplit] = useState<Record<string, number>>(() =>
    Object.fromEntries(staff.map((p) => [p.id, Math.floor(pool / staff.length)])),
  );
  const total = Object.values(split).reduce((sum, x) => sum + x, 0);
  return (
    <div className="stack">
      <p className="small">
        Pool {money(pool)} · split {money(total)}
        {total > pool && <span className="bad"> (too much)</span>}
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
          />
        </label>
      ))}
      <button
        type="button"
        className="primary"
        disabled={total > pool}
        onClick={() => {
          onSubmit(split);
        }}
      >
        Set the split
      </button>
    </div>
  );
}

function FireForm({ company: c, onDone }: { company: CompanyState; onDone: () => void }) {
  const { state, dispatch } = useGame();
  const [target, setTarget] = useState("");
  const ids = members(state, c.id)
    .filter((p) => p.id !== c.ceoId)
    .map((p) => p.id);
  const severance = Math.min(
    Math.max(0, c.treasury),
    (state.players[target]?.level ?? 0) * state.balance.drama.severancePerLevel,
  );
  return (
    <div className="form">
      <PlayerSelect state={state} value={target} onChange={setTarget} ids={ids} />
      {target && <small className="muted">Severance {money(severance)} from the treasury</small>}
      <ConfirmButton
        disabled={!target}
        confirm={`Fire ${state.players[target]?.name ?? ""}`}
        onConfirm={() => {
          if (dispatch({ type: "fire", companyId: c.id, playerId: target })) onDone();
        }}
      >
        Fire
      </ConfirmButton>
    </div>
  );
}

function SignForm({
  kind,
  company: c,
  onDone,
}: {
  kind: "hire" | "offer";
  company: CompanyState;
  onDone: () => void;
}) {
  const { state, dispatch } = useGame();
  const [target, setTarget] = useState("");
  const [signOn, setSignOn] = useState(0);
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
