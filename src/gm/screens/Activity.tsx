import { useState } from "react";
import {
  allCompanies,
  currentRecord,
  members,
  ordinal,
  plannedActivity,
  prizeFor,
} from "../../engine";
import { money } from "../../ui/format";
import { useGame } from "../context";
import { Card, CompanyName, PlayerChips } from "../widgets";

export function Activity({ live }: { live: boolean }) {
  const { state } = useGame();
  const record = currentRecord(state);
  return live && record.activity === null ? <Placings key={state.round} /> : <Result />;
}

/**
 * Names this round's activity, or the next round's (`next`). Suggests the evening's
 * activities. Give it a `key` per round, so it starts from that round's name.
 */
export function ActivityInput({ next = false }: { next?: boolean }) {
  const { state, dispatch } = useGame();
  const round = next ? state.round + 1 : state.round;
  const saved = (next ? plannedActivity(state, round) : currentRecord(state).activityName) ?? "";
  const [name, setName] = useState(saved);
  const save = () => {
    if (name.trim() === saved) return;
    dispatch({ type: "setActivityName", name, ...(next ? { round } : {}) });
  };
  const list = state.config.activities ?? [];
  return (
    <>
      <input
        aria-label={next ? "Next activity" : "Activity"}
        placeholder="e.g. Beer pong"
        list="evening-activities"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
        }}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") save();
        }}
      />
      <datalist id="evening-activities">
        {list.map((a) => (
          <option key={a} value={a} />
        ))}
      </datalist>
    </>
  );
}

/**
 * Tap the teams in finishing order; "Tie" puts the last one level with the one before.
 * Each group of tied teams is one place.
 */
function Placings() {
  const { state, dispatch } = useGame();
  const [groups, setGroups] = useState<string[][]>([]);
  const [sittingOut, setSittingOut] = useState<string[]>([]);
  const entrants = allCompanies(state).filter((c) => members(state, c.id).length > 0);
  const n = entrants.length;
  const placed = groups.flat().length;
  const smallest = Math.min(...entrants.map((c) => members(state, c.id).length));
  const bigger = entrants.filter((c) => members(state, c.id).length > smallest);

  /** The place a group finishes in: ties share it, and the next place skips past them. */
  const placeOf = (id: string): number | null => {
    let before = 0;
    for (const group of groups) {
      if (group.includes(id)) return before + 1;
      before += group.length;
    }
    return null;
  };
  const tap = (id: string) => {
    setGroups((current) =>
      current.flat().includes(id)
        ? current.map((g) => g.filter((x) => x !== id)).filter((g) => g.length > 0)
        : [...current, [id]],
    );
  };
  const tie = () => {
    setGroups((current) => {
      const last = current.at(-1);
      const before = current.at(-2);
      if (!last || !before || last.length !== 1) return current;
      return [...current.slice(0, -2), [...before, ...last]];
    });
  };
  const record = () => {
    const placings = Object.fromEntries(
      groups.flatMap((group, i) => group.map((id) => [id, i + 1])),
    );
    dispatch({
      type: "recordActivity",
      placings,
      ...(sittingOut.length > 0 ? { sittingOut } : {}),
    });
  };

  return (
    <Card className="placings-card">
      <div className="activity-title">
        🏆 <ActivityInput />
      </div>
      <div className="placing-grid">
        {entrants.map((e) => {
          const place = placeOf(e.id);
          return (
            <button
              key={e.id}
              type="button"
              className={`placing ${place ? "on" : ""}`}
              aria-pressed={place !== null}
              onClick={() => {
                tap(e.id);
              }}
            >
              <strong>{e.name}</strong>
              {place ? (
                <span className="placing-place">
                  {ordinal(place)} <small>{money(prizeFor(state, place, n))}</small>
                </span>
              ) : (
                <span className="muted">Tap for {ordinal(placed + 1)}</span>
              )}
            </button>
          );
        })}
      </div>
      <div className="row wrap">
        <button
          type="button"
          className="primary big"
          disabled={placed < Math.min(2, n)}
          onClick={record}
        >
          Record placings
        </button>
        <button
          type="button"
          disabled={groups.length < 2 || groups.at(-1)?.length !== 1}
          title="Put the last team on the same place as the one before"
          onClick={tie}
        >
          = Tie
        </button>
        <button
          type="button"
          disabled={placed === 0}
          onClick={() => {
            setGroups([]);
          }}
        >
          Clear
        </button>
        <button type="button" className="quiet" onClick={() => dispatch({ type: "skipActivity" })}>
          Skip the activity
        </button>
      </div>
      {bigger.length > 0 && (
        <details className="sit-outs">
          <summary>🪑 Someone sits out? (each team fields {smallest})</summary>
          {bigger.map((c) => (
            <div key={c.id} className="row wrap">
              <strong>{c.name}</strong>
              <SitOut
                ids={members(state, c.id).map((m) => m.id)}
                sittingOut={sittingOut}
                onChange={setSittingOut}
              />
            </div>
          ))}
        </details>
      )}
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
    <PlayerChips
      state={state}
      ids={ids}
      selected={sittingOut.filter((id) => ids.includes(id))}
      onChange={(picked) => {
        onChange([...sittingOut.filter((id) => !ids.includes(id)), ...picked]);
      }}
    />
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
    <Card title="Placings">
      {activity.sittingOut.length > 0 && (
        <p className="muted">
          Sat out: {activity.sittingOut.map((id) => state.players[id]?.name ?? id).join(", ")}
        </p>
      )}
      <ol className="plain">
        {rows.map(([id, place]) => (
          <li key={id}>
            <strong>{place}.</strong> <CompanyName state={state} id={id} />
          </li>
        ))}
      </ol>
    </Card>
  );
}
