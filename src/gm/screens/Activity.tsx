import { useState } from "react";
import { allCompanies, currentRecord, hasOldStatus, members, prizeFor } from "../../engine";
import { money } from "../../ui/format";
import { useGame } from "../context";
import { Card, CompanyName, PlayerChips } from "../widgets";

export function Activity({ live }: { live: boolean }) {
  const { state } = useGame();
  const record = currentRecord(state);
  return (
    <>
      {live ? <ActivityName key={state.round} /> : null}
      {live && record.activity === null ? <Placings /> : <Result />}
    </>
  );
}

/** The activity's name, set before it is played. */
export function ActivityName({ upNext = false }: { upNext?: boolean }) {
  const { state, dispatch } = useGame();
  const record = currentRecord(state);
  const saved = record.activityName ?? "";
  const [name, setName] = useState(saved);
  const save = () => {
    if (name.trim() !== saved) dispatch({ type: "setActivityName", name });
  };
  return (
    <Card title={upNext ? "Activity up next" : "Activity"}>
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
  const [places, setPlaces] = useState<Record<string, number>>({});
  const [sittingOut, setSittingOut] = useState<string[]>([]);
  const entrants = allCompanies(state).filter((c) => members(state, c.id).length > 0);
  const n = entrants.length;
  const placed = Object.keys(places).length;
  const smallest = Math.min(...entrants.map((c) => members(state, c.id).length));

  const tap = (id: string) => {
    setPlaces((current) => {
      if (id in current) return without(current, id);
      return { ...current, [id]: Math.max(0, ...Object.values(current)) + 1 };
    });
  };
  const doomscrollers = (id: string) =>
    members(state, id).filter((p) => hasOldStatus(state, p.id, "doomscroller")).length;

  return (
    <Card title="Placings">
      <p className="muted">
        Tap the teams in finishing order, or set a place by hand. Ties share a place. If the
        activity needs even teams, each fields {smallest}; tap who sits out. Prizes:{" "}
        {Array.from({ length: n }, (_, i) => `${i + 1}. ${money(prizeFor(state, i + 1, n))}`).join(
          " · ",
        )}
        .
      </p>
      <ul className="plain placings">
        {entrants.map((e) => {
          const doom = doomscrollers(e.id);
          return (
            <li key={e.id} className="row">
              <button
                type="button"
                className={`chip ${e.id in places ? "on" : ""}`}
                onClick={() => {
                  tap(e.id);
                }}
              >
                <CompanyName state={state} id={e.id} />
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
              {doom > 0 && <small className="muted">📱 drops {doom}</small>}
              <SitOut
                ids={members(state, e.id).map((m) => m.id)}
                sittingOut={sittingOut}
                onChange={setSittingOut}
              />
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
              placings: places,
              ...(sittingOut.length > 0 ? { sittingOut } : {}),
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

/** Tap the players of one team who sit out. */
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
  const record = currentRecord(state);
  const activity = record.activity;
  if (activity === null) return null;
  if (activity === "skipped") return <Card title="Placings">Skipped this round.</Card>;
  const rows = Object.entries(record.companyPlaces).sort((a, b) => a[1] - b[1]);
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
            <strong>{place}.</strong> <CompanyName state={state} id={id} />
            {(record.doomPull[id] ?? 0) > 0 && (
              <small className="muted">
                {" "}
                📱 placed {activity.placings[id]}, dropped by doomscrolling
              </small>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}

function without(places: Record<string, number>, id: string): Record<string, number> {
  return Object.fromEntries(Object.entries(places).filter(([key]) => key !== id));
}
