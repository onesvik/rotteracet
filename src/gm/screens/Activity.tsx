import { useState } from "react";
import { activityModes } from "../../content/rounds";
import {
  activePlayers,
  allCompanies,
  currentRecord,
  members,
  type ActivityMode,
} from "../../engine";
import { money } from "../../ui/format";
import { useGame } from "../context";
import { Card, CompanyName, NumberInput, PlayerChips, PlayerName } from "../widgets";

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

/** The activity's name and type, set before it is played: announced on round start. */
export function ActivityName({ withMode = false }: { withMode?: boolean }) {
  const { state, dispatch } = useGame();
  const record = currentRecord(state);
  const saved = record.activityName ?? "";
  const [name, setName] = useState(saved);
  const save = () => {
    if (name.trim() !== saved) dispatch({ type: "setActivityName", name });
  };
  return (
    <Card
      title={withMode ? "Activity up next" : "Activity"}
      actions={
        withMode ? (
          <div className="segmented">
            {(["individual", "team"] as const).map((m) => (
              <button
                key={m}
                type="button"
                className={record.activityMode === m ? "on" : ""}
                onClick={() => {
                  if (m !== record.activityMode) dispatch({ type: "setActivityMode", mode: m });
                }}
              >
                {activityModes[m].emoji} {activityModes[m].label}
              </button>
            ))}
          </div>
        ) : undefined
      }
    >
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
  const mode = currentRecord(state).activityMode;
  const [places, setPlaces] = useState<Record<string, number>>({});
  const [sittingOut, setSittingOut] = useState<string[]>([]);
  const team = mode === "team";
  const entrants = team
    ? allCompanies(state)
        .filter((c) => members(state, c.id).length > 0)
        .map((c) => ({ id: c.id, label: <CompanyName state={state} id={c.id} /> }))
    : activePlayers(state).map((p) => ({
        id: p.id,
        label: <PlayerName state={state} id={p.id} />,
      }));
  const n = entrants.length;
  const placed = Object.keys(places).length;
  const smallest = Math.min(...allCompanies(state).map((c) => members(state, c.id).length));

  const tap = (id: string) => {
    setPlaces((current) => {
      if (id in current) return without(current, id);
      return { ...current, [id]: Math.max(0, ...Object.values(current)) + 1 };
    });
  };
  const switchTo = (next: ActivityMode) => {
    if (next === mode) return;
    if (dispatch({ type: "setActivityMode", mode: next })) {
      setPlaces({});
      setSittingOut([]);
    }
  };

  return (
    <Card
      title="Placings"
      actions={
        <div className="segmented">
          {(["individual", "team"] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={mode === m ? "on" : ""}
              onClick={() => {
                switchTo(m);
              }}
            >
              {activityModes[m].emoji} {activityModes[m].label}
            </button>
          ))}
        </div>
      }
    >
      <p className="muted">
        Tap in finishing order, or set a place by hand. Ties share a place.
        {team
          ? ` Every company fields ${smallest} players; tap who sits out (no points, no spin).`
          : " Each company is placed by its players' average place."}
      </p>
      <ul className="plain placings">
        {entrants.map((e) => {
          const p = team ? undefined : state.players[e.id];
          const gym = p?.statuses.gym;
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
              {gym && <small className="muted">💪 climbs a place</small>}
              {team && (
                <SitOut
                  ids={members(state, e.id).map((m) => m.id)}
                  sittingOut={sittingOut}
                  onChange={setSittingOut}
                />
              )}
            </li>
          );
        })}
      </ul>
      <div className="row">
        <button
          type="button"
          className="primary"
          disabled={placed < 2}
          onClick={() =>
            dispatch({
              type: "recordActivity",
              mode,
              placings: places,
              ...(team && sittingOut.length > 0 ? { sittingOut } : {}),
            })
          }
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

/** Team activities: tap the players of one company who sit out. */
function SitOut({
  ids,
  sittingOut,
  onChange,
}: {
  ids: string[];
  sittingOut: string[];
  onChange: (ids: string[]) => void;
}) {
  const { state } = useGame();
  return (
    <span className="sit-out">
      🪑
      <PlayerChips
        state={state}
        ids={ids}
        selected={sittingOut.filter((id) => ids.includes(id))}
        onChange={(picked) => {
          onChange([...sittingOut.filter((id) => !ids.includes(id)), ...picked]);
        }}
      />
    </span>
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
      {activity.sittingOut.length > 0 && (
        <p className="muted">
          Sat out: {activity.sittingOut.map((id) => state.players[id]?.name ?? id).join(", ")}
        </p>
      )}
      <ol className="plain">
        {rows.map(([id, place]) => (
          <li key={id}>
            <strong>{place}.</strong>{" "}
            {activity.mode === "individual" ? (
              <PlayerName state={state} id={id} />
            ) : (
              <CompanyName state={state} id={id} />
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
                {m.cash > 0 && `${money(m.cash)} to the company · `}
                {m.points} points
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
  const [cash, setCash] = useState(0);
  const [points, setPoints] = useState(1);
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
          Career points
          <NumberInput value={points} onChange={setPoints} min={0} step={1} />
        </label>
        <label>
          Cash to the company
          <NumberInput value={cash} onChange={setCash} min={0} step={1_000} />
        </label>
        <button
          type="button"
          disabled={!name.trim() || winners.length === 0}
          onClick={() => {
            if (dispatch({ type: "awardTrophy", name: name.trim(), winners, cash, points })) {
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
