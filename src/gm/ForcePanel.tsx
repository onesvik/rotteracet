import { useState, type ReactNode } from "react";
import { businesses } from "../content/businesses";
import { avatars, roundTypes } from "../content/rounds";
import { stocks } from "../content/stocks";
import { slots, statusInfo } from "../content/wheel";
import {
  allCompanies,
  ROUND_TYPES,
  SLOTS,
  STATUSES,
  TICKERS,
  WHEELS,
  type Nudge,
  type RoundType,
  type SlotId,
  type StatusId,
  type Ticker,
  type WheelId,
} from "../engine";
import { useGame } from "./context";
import { ConfirmButton, NumberInput, PlayerChips, PlayerSelect } from "./widgets";

/** GM powers: make things happen on purpose. Every one is an action in the log. */
export function ForcePanel() {
  return (
    <div className="force">
      <Power title="🍾 Give a status">
        <GiveStatus />
      </Power>
      <Power title="🎡 Spin the wheel">
        <ForceSpin />
      </Power>
      <Power title="🎯 Pick the wheel result">
        <ForceSlot />
      </Power>
      <Power title="⚖️ Money">
        <AdjustCash />
      </Power>
      <Power title="⚖️ Career points">
        <AdjustPoints />
      </Power>
      <Power title="🔀 Move a player or change CEO">
        <MovePlayer />
      </Power>
      <Power title="📈 Stock move">
        <Nudge />
      </Power>
      <Power title="💥 Side business bankrupt">
        <Bankrupt />
      </Power>
      <Power title="🤫 Secret baby">
        <Baby />
      </Power>
      <Power title="📅 Round type">
        <RoundTypeForm />
      </Power>
      <Power title="🧘 Cure a status">
        <Cure />
      </Power>
      <Power title="✏️ Edit or remove a player">
        <EditPlayer />
      </Power>
      <Power title="🏁 End the game early">
        <EndGame />
      </Power>
    </div>
  );
}

function Power({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="power">
      <summary>{title}</summary>
      <div className="form">{children}</div>
    </details>
  );
}

function GiveStatus() {
  const { state, dispatch } = useGame();
  const [ids, setIds] = useState<string[]>([]);
  const [status, setStatus] = useState<StatusId>("alcoholic");
  const [trigger, setTrigger] = useState("");
  return (
    <>
      <PlayerChips state={state} selected={ids} onChange={setIds} />
      <select
        value={status}
        onChange={(e) => {
          setStatus(e.target.value as StatusId);
        }}
      >
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {statusInfo[s].emoji} {statusInfo[s].label}
          </option>
        ))}
      </select>
      <input
        placeholder="Trigger, e.g. Spilled beer on the CEO (optional)"
        value={trigger}
        onChange={(e) => {
          setTrigger(e.target.value);
        }}
      />
      <button
        type="button"
        disabled={ids.length === 0}
        onClick={() => {
          if (
            dispatch({
              type: "forceStatus",
              playerIds: ids,
              status,
              trigger: trigger.trim() || null,
            })
          ) {
            setIds([]);
            setTrigger("");
          }
        }}
      >
        Give
      </button>
    </>
  );
}

function ForceSpin() {
  const { state, dispatch } = useGame();
  const [ids, setIds] = useState<string[]>([]);
  const [wheel, setWheel] = useState<WheelId>("failure");
  return (
    <>
      <PlayerChips state={state} selected={ids} onChange={setIds} />
      <div className="segmented">
        {WHEELS.map((w) => (
          <button
            key={w}
            type="button"
            className={wheel === w ? "on" : ""}
            onClick={() => {
              setWheel(w);
            }}
          >
            {w === "failure" ? "😵 Failure wheel" : "🤑 Success wheel"}
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={ids.length === 0}
        onClick={() => {
          if (dispatch({ type: "forceSpin", playerIds: ids, wheel })) setIds([]);
        }}
      >
        Add to the spin queue
      </button>
    </>
  );
}

function ForceSlot() {
  const { state, dispatch } = useGame();
  const [id, setId] = useState("");
  const [slot, setSlot] = useState<SlotId>("lottery");
  const rigged = Object.entries(state.forcedSlots);
  return (
    <>
      <p className="small muted">The wheel still spins but lands here on the player's next spin.</p>
      <PlayerSelect state={state} value={id} onChange={setId} />
      <select
        value={slot}
        onChange={(e) => {
          setSlot(e.target.value as SlotId);
        }}
      >
        {SLOTS.map((s) => (
          <option key={s} value={s}>
            {slots[s].emoji} {slots[s].label}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={!id}
        onClick={() => dispatch({ type: "forceSlot", playerId: id, slot })}
      >
        Rig
      </button>
      {rigged.length > 0 && (
        <small className="muted">
          Rigged:{" "}
          {rigged
            .map(([pid, s]) => `${state.players[pid]?.name ?? pid} → ${slots[s].label}`)
            .join(", ")}
        </small>
      )}
    </>
  );
}

function AdjustCash() {
  const { state, dispatch } = useGame();
  const [ids, setIds] = useState<string[]>([]);
  const [amount, setAmount] = useState(0);
  const [reason, setReason] = useState("");
  return (
    <>
      <p className="small muted">
        A correction, shown in the recap as ⚖️ GM. For prizes, use a trophy.
      </p>
      <div className="chips">
        {allCompanies(state).map((c) => {
          const on = ids.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              className={`chip ${on ? "on" : ""}`}
              aria-pressed={on}
              onClick={() => {
                setIds(on ? ids.filter((x) => x !== c.id) : [...ids, c.id]);
              }}
            >
              {c.name}
            </button>
          );
        })}
      </div>
      <label>
        Cash (negative takes)
        <NumberInput value={amount} onChange={setAmount} step={1_000} />
      </label>
      <input
        placeholder="Reason"
        value={reason}
        onChange={(e) => {
          setReason(e.target.value);
        }}
      />
      <button
        type="button"
        disabled={ids.length === 0 || !reason.trim() || amount === 0}
        onClick={() => {
          if (dispatch({ type: "adjustCash", companyIds: ids, amount, reason: reason.trim() })) {
            setIds([]);
            setAmount(0);
            setReason("");
          }
        }}
      >
        Adjust
      </button>
    </>
  );
}

function AdjustPoints() {
  const { state, dispatch } = useGame();
  const [ids, setIds] = useState<string[]>([]);
  const [amount, setAmount] = useState(0);
  const [reason, setReason] = useState("");
  return (
    <>
      <p className="small muted">A correction to the MVP race. For prizes, use a trophy.</p>
      <PlayerChips state={state} selected={ids} onChange={setIds} />
      <label>
        Points (negative takes)
        <NumberInput value={amount} onChange={setAmount} step={1} />
      </label>
      <input
        placeholder="Reason"
        value={reason}
        onChange={(e) => {
          setReason(e.target.value);
        }}
      />
      <button
        type="button"
        disabled={ids.length === 0 || !reason.trim() || amount === 0}
        onClick={() => {
          if (dispatch({ type: "adjustPoints", playerIds: ids, amount, reason: reason.trim() })) {
            setIds([]);
            setAmount(0);
            setReason("");
          }
        }}
      >
        Adjust
      </button>
    </>
  );
}

/** For when the table agrees on something the rules do not cover. */
function MovePlayer() {
  const { state, dispatch } = useGame();
  const [id, setId] = useState("");
  const p = state.players[id];
  return (
    <>
      <PlayerSelect state={state} value={id} onChange={setId} />
      {p && (
        <div className="row wrap">
          {allCompanies(state).map((c) =>
            c.id === p.companyId ? (
              c.ceoId === p.id ? (
                <span key={c.id} className="muted small">
                  👑 CEO of {c.name}
                </span>
              ) : (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => dispatch({ type: "pickCeo", companyId: c.id, playerId: p.id })}
                >
                  👑 Make CEO of {c.name}
                </button>
              )
            ) : (
              <button
                key={c.id}
                type="button"
                onClick={() => dispatch({ type: "movePlayer", playerId: p.id, companyId: c.id })}
              >
                Move to {c.name}
              </button>
            ),
          )}
        </div>
      )}
    </>
  );
}

function Nudge() {
  const { state, available, dispatch } = useGame();
  const [ticker, setTicker] = useState<Ticker>("GOOS");
  if (!available.nudgeOpen)
    return <p className="muted small">Too late: this round's market has run.</p>;
  const current = state.nudges[ticker] ?? null;
  return (
    <>
      <select
        value={ticker}
        onChange={(e) => {
          setTicker(e.target.value as Ticker);
        }}
      >
        {TICKERS.map((t) => (
          <option key={t} value={t}>
            {stocks[t].emoji} {t} {stocks[t].name}
          </option>
        ))}
      </select>
      <div className="segmented">
        {([null, "boom", "crash", "flat"] as (Nudge | null)[]).map((n) => (
          <button
            key={n ?? "auto"}
            type="button"
            className={current === n ? "on" : ""}
            onClick={() => dispatch({ type: "nudge", ticker, nudge: n })}
          >
            {n ?? "auto"}
          </button>
        ))}
      </div>
    </>
  );
}

function Bankrupt() {
  const { state, dispatch } = useGame();
  const owned = allCompanies(state).flatMap((c) => c.businesses.map((b) => ({ c, b })));
  const [id, setId] = useState("");
  const [reason, setReason] = useState("");
  if (owned.length === 0) return <p className="muted small">No company owns a side business.</p>;
  const marked = Object.keys(state.forcedBankruptcies);
  return (
    <>
      <p className="small muted">It goes bankrupt in this round's market.</p>
      <select
        value={id}
        onChange={(e) => {
          setId(e.target.value);
        }}
      >
        <option value="">Pick a business</option>
        {owned.map(({ c, b }) => (
          <option key={b.id} value={b.id}>
            {c.name}: {businesses[b.type].emoji} {businesses[b.type].name}
            {marked.includes(b.id) ? " (marked)" : ""}
          </option>
        ))}
      </select>
      <input
        placeholder="Reason (optional; one from the list otherwise)"
        value={reason}
        onChange={(e) => {
          setReason(e.target.value);
        }}
      />
      <button
        type="button"
        disabled={!id}
        onClick={() => {
          if (dispatch({ type: "forceBankrupt", businessId: id, reason: reason.trim() || null })) {
            setReason("");
          }
        }}
      >
        Mark bankrupt
      </button>
    </>
  );
}

function Baby() {
  const { state, dispatch } = useGame();
  const ceos = allCompanies(state).flatMap((c) => (c.ceoId ? [c.ceoId] : []));
  const [id, setId] = useState("");
  if (ceos.length === 0) return <p className="muted small">Only a CEO can have a secret baby.</p>;
  return (
    <>
      <PlayerSelect state={state} value={id} onChange={setId} ids={ceos} placeholder="Pick a CEO" />
      <button
        type="button"
        disabled={!id}
        onClick={() => dispatch({ type: "forceBaby", playerId: id })}
      >
        Start the choice
      </button>
    </>
  );
}

function RoundTypeForm() {
  const { state, dispatch } = useGame();
  const first = state.screen === "roundStart" ? state.round : state.round + 1;
  const rounds = Array.from({ length: state.roundTypes.length - first }, (_, i) => first + i);
  const [round, setRound] = useState(first);
  const [type, setType] = useState<RoundType>("recession");
  if (rounds.length === 0) return <p className="muted small">No rounds left to change.</p>;
  return (
    <>
      <select
        value={round}
        onChange={(e) => {
          setRound(Number(e.target.value));
        }}
      >
        {rounds.map((r) => {
          const t = state.roundTypes[r] ?? "standard";
          return (
            <option key={r} value={r}>
              Round {r + 1} ({roundTypes[t].label})
            </option>
          );
        })}
      </select>
      <select
        value={type}
        onChange={(e) => {
          setType(e.target.value as RoundType);
        }}
      >
        {ROUND_TYPES.map((t) => (
          <option key={t} value={t}>
            {roundTypes[t].emoji} {roundTypes[t].label}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => dispatch({ type: "setRoundType", round, roundType: type })}
      >
        Change
      </button>
    </>
  );
}

function Cure() {
  const { state, dispatch } = useGame();
  const [id, setId] = useState("");
  const statuses = Object.keys(state.players[id]?.statuses ?? {}) as StatusId[];
  return (
    <>
      <PlayerSelect state={state} value={id} onChange={setId} />
      {id && statuses.length === 0 && <small className="muted">No statuses.</small>}
      <div className="row wrap">
        {statuses.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => dispatch({ type: "cure", playerId: id, status: s })}
          >
            Cure {statusInfo[s].emoji} {statusInfo[s].label}
          </button>
        ))}
      </div>
    </>
  );
}

function EditPlayer() {
  const { state, dispatch } = useGame();
  const [id, setId] = useState("");
  const p = state.players[id];
  const [name, setName] = useState("");
  const pick = (next: string) => {
    setId(next);
    setName(state.players[next]?.name ?? "");
  };
  return (
    <>
      <PlayerSelect state={state} value={id} onChange={pick} />
      {p && (
        <>
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
            }}
          />
          <button
            type="button"
            disabled={!name.trim() || name.trim() === p.name}
            onClick={() => dispatch({ type: "editPlayer", playerId: id, name })}
          >
            Rename
          </button>
          <div className="emoji-grid">
            {avatars.map((a) => (
              <button
                key={a}
                type="button"
                className={p.avatar === a ? "on" : ""}
                onClick={() => dispatch({ type: "editPlayer", playerId: id, avatar: a })}
              >
                {a}
              </button>
            ))}
          </div>
          <ConfirmButton
            className="danger"
            confirm={`Remove ${p.name} for good`}
            onConfirm={() => {
              if (dispatch({ type: "removePlayer", playerId: id })) setId("");
            }}
          >
            Remove {p.name} (leaves; the company keeps everything)
          </ConfirmButton>
        </>
      )}
    </>
  );
}

function EndGame() {
  const { dispatch } = useGame();
  return (
    <>
      <p className="small muted">
        Every company sells its stocks and side businesses, and the winner and MVP show.
      </p>
      <ConfirmButton
        className="danger"
        confirm="End it now"
        onConfirm={() => dispatch({ type: "endGame" })}
      >
        End the game
      </ConfirmButton>
    </>
  );
}
