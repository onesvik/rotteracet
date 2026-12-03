import { useState } from "react";
import { activePlayers, currentRecord, members } from "../../engine";
import { money } from "../../ui/format";
import { useGame } from "../context";
import { Card, NumberInput, PlayerChips, PlayerName } from "../widgets";

export function Activity({ live }: { live: boolean }) {
  const { state } = useGame();
  const record = currentRecord(state);
  return (
    <>
      {live ? <ActivityName key={state.round} /> : null}
      {live && record.activity === null ? <Placings /> : <Result />}
      <Trophies />
      {live && <AwardTrophy />}
    </>
  );
}

function ActivityName() {
  const { state, dispatch } = useGame();
  const saved = currentRecord(state).activityName ?? "";
  const [name, setName] = useState(saved);
  const save = () => {
    if (name.trim() !== saved) dispatch({ type: "setActivityName", name });
  };
  return (
    <Card title="Activity">
      <input
        placeholder="e.g. Beer pong"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
        }}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") save();
        }}
      />
    </Card>
  );
}

function Placings() {
  const { state, dispatch } = useGame();
  const [mode, setMode] = useState<"player" | "company">("player");
  const [places, setPlaces] = useState<Record<string, number>>({});
  const entrants =
    mode === "player"
      ? activePlayers(state).map((p) => ({
          id: p.id,
          label: <PlayerName state={state} id={p.id} />,
        }))
      : Object.values(state.companies)
          .filter((c) => members(state, c.id).length > 0)
          .map((c) => ({ id: c.id, label: <strong>{c.name}</strong> }));
  const n = entrants.length;
  const placed = Object.keys(places).length;

  const tap = (id: string) => {
    setPlaces((current) => {
      if (id in current) return without(current, id);
      return { ...current, [id]: Math.max(0, ...Object.values(current)) + 1 };
    });
  };

  return (
    <Card
      title="Placings"
      actions={
        <div className="segmented">
          {(["player", "company"] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={mode === m ? "on" : ""}
              onClick={() => {
                setMode(m);
                setPlaces({});
              }}
            >
              {m === "player" ? "Per player" : "Per company"}
            </button>
          ))}
        </div>
      }
    >
      <p className="muted">Tap in finishing order, or set a place by hand. Ties share a place.</p>
      <ul className="plain placings">
        {entrants.map((e) => {
          const doom = mode === "player" ? state.players[e.id]?.statuses.doomscroller : undefined;
          return (
            <li key={e.id} className="row">
              <button
                type="button"
                className={`chip ${e.id in places ? "on" : ""}`}
                onClick={() => {
                  tap(e.id);
                }}
              >
                {e.label}
              </button>
              <select
                aria-label="Place"
                value={places[e.id] ?? ""}
                onChange={(ev) => {
                  const value = Number(ev.target.value);
                  setPlaces((current) =>
                    value ? { ...current, [e.id]: value } : without(current, e.id),
                  );
                }}
              >
                <option value="">—</option>
                {Array.from({ length: n }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1}
                  </option>
                ))}
              </select>
              {doom && <small className="muted">📱 drops {doom.level} place(s)</small>}
            </li>
          );
        })}
      </ul>
      <div className="row">
        <button
          type="button"
          className="primary"
          disabled={placed < 2}
          onClick={() => dispatch({ type: "recordActivity", mode, placings: places })}
        >
          Record placings
        </button>
        <button
          type="button"
          onClick={() => {
            setPlaces({});
          }}
        >
          Clear
        </button>
        <button type="button" onClick={() => dispatch({ type: "skipActivity" })}>
          Skip the activity
        </button>
        {placed > 0 && placed < n && <small className="muted">{n - placed} not placed</small>}
      </div>
    </Card>
  );
}

function Result() {
  const { state } = useGame();
  const activity = currentRecord(state).activity;
  if (activity === null) return null;
  if (activity === "skipped") return <Card title="Placings">Skipped this round.</Card>;
  const rows = Object.entries(activity.placings).sort((a, b) => a[1] - b[1]);
  return (
    <Card title={`Placings${activity.name ? `: ${activity.name}` : ""}`}>
      <ol className="plain">
        {rows.map(([id, place]) => (
          <li key={id}>
            <strong>{place}.</strong>{" "}
            {activity.mode === "player" ? (
              <PlayerName state={state} id={id} />
            ) : (
              state.companies[id]?.name
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}

function Trophies() {
  const { state } = useGame();
  const trophies = state.moments.filter((m) => m.kind === "trophy" && m.round === state.round);
  if (trophies.length === 0) return null;
  return (
    <Card title="🏆 Trophies this round">
      <ul className="plain">
        {trophies.map((m, i) =>
          m.kind === "trophy" ? (
            <li key={i}>
              <strong>{m.name}</strong>:{" "}
              {m.winners.map((id) => state.players[id]?.name ?? id).join(", ")}{" "}
              <small className="muted">
                {money(m.cash)} · {m.xp} XP
              </small>
            </li>
          ) : null,
        )}
      </ul>
    </Card>
  );
}

function AwardTrophy() {
  const { state, dispatch } = useGame();
  const [name, setName] = useState("");
  const [winners, setWinners] = useState<string[]>([]);
  const [cash, setCash] = useState(1_000);
  const [xp, setXp] = useState(0);
  return (
    <Card title="Award a trophy">
      <div className="form">
        <label>
          Name
          <input
            placeholder="Best trash talk"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
            }}
          />
        </label>
        <PlayerChips state={state} selected={winners} onChange={setWinners} />
        <label>
          Cash
          <NumberInput value={cash} onChange={setCash} min={0} />
        </label>
        <label>
          XP
          <NumberInput value={xp} onChange={setXp} min={0} step={50} />
        </label>
        <button
          type="button"
          disabled={!name.trim() || winners.length === 0}
          onClick={() => {
            if (dispatch({ type: "awardTrophy", name: name.trim(), winners, cash, xp })) {
              setName("");
              setWinners([]);
            }
          }}
        >
          Award
        </button>
      </div>
    </Card>
  );
}

function without(places: Record<string, number>, id: string): Record<string, number> {
  return Object.fromEntries(Object.entries(places).filter(([key]) => key !== id));
}
