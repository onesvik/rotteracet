import { useState, type ReactNode } from "react";
import { activePlayers, isCeo, type State } from "../engine";
import { Avatar } from "../ui/Avatar";

export function Card({
  title,
  actions,
  children,
  className = "",
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {(title ?? actions) && (
        <header className="card-head">
          {title && <h3>{title}</h3>}
          {actions && <div className="row">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function PlayerName({ state, id }: { state: State; id: string }) {
  const p = state.players[id];
  if (!p) return <span>{id}</span>;
  return (
    <span className="player-name">
      <Avatar avatar={p.avatar} /> {p.name}
      {isCeo(state, id) && <span title="CEO"> 👑</span>}
    </span>
  );
}

export function CompanyName({ state, id }: { state: State; id: string }) {
  const c = state.companies[id];
  return <strong className="company-name">{c?.name ?? id}</strong>;
}

/** Toggle chips for picking one or more players. */
export function PlayerChips({
  state,
  selected,
  onChange,
  ids = activePlayers(state).map((p) => p.id),
}: {
  state: State;
  selected: string[];
  onChange: (ids: string[]) => void;
  ids?: string[];
}) {
  return (
    <div className="chips">
      {ids.map((id) => {
        const on = selected.includes(id);
        return (
          <button
            key={id}
            type="button"
            className={`chip ${on ? "on" : ""}`}
            aria-pressed={on}
            onClick={() => {
              onChange(on ? selected.filter((s) => s !== id) : [...selected, id]);
            }}
          >
            <PlayerName state={state} id={id} />
          </button>
        );
      })}
      {ids.length > 1 && (
        <button
          type="button"
          className="chip link"
          onClick={() => {
            onChange(selected.length === ids.length ? [] : ids);
          }}
        >
          {selected.length === ids.length ? "None" : "All"}
        </button>
      )}
    </div>
  );
}

export function PlayerSelect({
  state,
  value,
  onChange,
  ids = activePlayers(state).map((p) => p.id),
  placeholder = "Pick a player",
}: {
  state: State;
  value: string;
  onChange: (id: string) => void;
  ids?: string[];
  placeholder?: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
      }}
    >
      <option value="">{placeholder}</option>
      {ids.map((id) => {
        const p = state.players[id];
        // An option only holds text, so a photo avatar is left out.
        const emoji = p && !p.avatar.startsWith("data:") ? `${p.avatar} ` : "";
        return (
          <option key={id} value={id}>
            {emoji}
            {p?.name}
          </option>
        );
      })}
    </select>
  );
}

/** A whole-number input. Empty or invalid reads as 0. */
export function NumberInput({
  value,
  onChange,
  min,
  step = 100,
  label,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  step?: number;
  label?: string;
}) {
  return (
    <input
      type="number"
      inputMode="numeric"
      aria-label={label}
      value={Number.isFinite(value) ? value : 0}
      min={min}
      step={step}
      onChange={(e) => {
        const parsed = Math.round(Number(e.target.value));
        onChange(Number.isFinite(parsed) ? parsed : 0);
      }}
    />
  );
}

/** A button that asks once more before it acts, for things that are hard to undo. */
export function ConfirmButton({
  children,
  confirm,
  onConfirm,
  className = "",
  disabled,
}: {
  children: ReactNode;
  confirm: string;
  onConfirm: () => void;
  className?: string;
  disabled?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  if (asking) {
    return (
      <span className="row">
        <button
          type="button"
          className={`danger ${className}`}
          onClick={() => {
            setAsking(false);
            onConfirm();
          }}
        >
          {confirm}
        </button>
        <button
          type="button"
          onClick={() => {
            setAsking(false);
          }}
        >
          Cancel
        </button>
      </span>
    );
  }
  return (
    <button
      type="button"
      className={className}
      disabled={disabled}
      onClick={() => {
        setAsking(true);
      }}
    >
      {children}
    </button>
  );
}
