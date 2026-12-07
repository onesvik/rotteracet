import { useEffect, useState } from "react";
import { activityModes, roundPresets, roundTypes } from "../content/rounds";
import { arcLabels, stocks } from "../content/stocks";
import {
  ARCS,
  ROUND_TYPES,
  TICKERS,
  type ActivityMode,
  type ArcId,
  type RoundType,
} from "../engine";
import { party } from "../party";
import { newId, saves, type Profile } from "../storage";
import { Avatar } from "../ui/Avatar";
import { loadParty } from "./loadParty";
import { ProfileForm } from "./ProfileForm";
import {
  ceoOf,
  cleanTicker,
  draftProblems,
  emptyDraft,
  movePlayer,
  setCeo,
  setCompanyCount,
  shuffleCompanies,
  tickerOf,
  toConfig,
  togglePlayer,
  type SetupDraft,
} from "./draft";
import { Card, NumberInput } from "./widgets";

export function Setup({
  fromParty,
  onStart,
  onCancel,
}: {
  /** Fill everything from the party folder on open. */
  fromParty: boolean;
  onStart: (id: string) => void;
  onCancel: () => void;
}) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [draft, setDraft] = useState<SetupDraft>(emptyDraft);
  const [starting, setStarting] = useState(false);
  const [loading, setLoading] = useState(fromParty && party !== null);

  /** Profiles and setup from the party folder. Resolves to null when there is none. */
  const partySetup = () => (party ? loadParty(party) : Promise.resolve(null));

  const fillFromParty = async () => {
    setLoading(true);
    try {
      const loaded = await partySetup();
      if (loaded) {
        setProfiles(loaded.profiles);
        setDraft(loaded.draft);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let alive = true;
    if (fromParty && party) {
      void partySetup()
        .then((loaded) => {
          if (!alive || !loaded) return;
          setProfiles(loaded.profiles);
          setDraft(loaded.draft);
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    } else {
      void saves.listProfiles().then((p) => {
        if (alive) setProfiles(p);
      });
    }
    return () => {
      alive = false;
    };
    // Load once, when the setup opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const problems = draftProblems(draft);
  const byId = new Map(profiles.map((p) => [p.id, p]));
  const setCompany = (id: string, change: Partial<SetupDraft["companies"][number]>) => {
    setDraft({
      ...draft,
      companies: draft.companies.map((c) => (c.id === id ? { ...c, ...change } : c)),
    });
  };
  const setRound = (i: number, change: Partial<SetupDraft["rounds"][number]>) => {
    setDraft({
      ...draft,
      rounds: draft.rounds.map((r, j) => (j === i ? { ...r, ...change } : r)),
    });
  };

  const start = async () => {
    setStarting(true);
    try {
      const saved = await saves.createGame(
        draft.name || `Game ${new Date().toLocaleDateString()}`,
        toConfig(draft, profiles),
      );
      onStart(saved.id);
    } finally {
      setStarting(false);
    }
  };

  return (
    <main className="setup">
      <header className="row">
        <h1 className="grow">New game</h1>
        {party && (
          <button type="button" disabled={loading} onClick={() => void fillFromParty()}>
            {loading ? "Loading the party…" : "🎉 Fill from the party folder"}
          </button>
        )}
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </header>

      <Card title="Game">
        <div className="form">
          <label>
            Name
            <input
              placeholder="Friday at Kari's"
              value={draft.name}
              onChange={(e) => {
                setDraft({ ...draft, name: e.target.value });
              }}
            />
          </label>
          <label>
            Starting cash per company ($)
            <NumberInput
              value={draft.startingCash}
              min={0}
              step={10_000}
              onChange={(startingCash) => {
                setDraft({ ...draft, startingCash });
              }}
            />
          </label>
        </div>
      </Card>

      <Card title={`Players (${draft.playerIds.length})`}>
        <div className="chips">
          {profiles.map((p) => {
            const on = draft.playerIds.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                className={`chip ${on ? "on" : ""}`}
                aria-pressed={on}
                onClick={() => {
                  setDraft(togglePlayer(draft, p.id));
                }}
              >
                <Avatar avatar={p.avatar} /> {p.name}
                {on && draft.statuses?.[p.id] && (
                  <span title={`Starts with ${draft.statuses[p.id]?.join(", ") ?? ""}`}> 🧪</span>
                )}
              </button>
            );
          })}
        </div>
        <details>
          <summary>➕ New player</summary>
          <ProfileForm
            submitLabel="Add and pick"
            onSubmit={async (name, avatar) => {
              const profile = await saves.createProfile(name, avatar);
              setProfiles((list) => [...list, profile]);
              setDraft((d) => togglePlayer(d, profile.id));
            }}
          />
        </details>
      </Card>

      <Card
        title="Companies (👑 picks the CEO)"
        actions={
          <>
            <div className="segmented">
              {[2, 3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={draft.companies.length === n ? "on" : ""}
                  onClick={() => {
                    setDraft(setCompanyCount(draft, n));
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setDraft(shuffleCompanies(draft, newId()));
              }}
            >
              🎲 Shuffle
            </button>
          </>
        }
      >
        <div className="grid">
          {draft.companies.map((c) => (
            <div key={c.id} className="company-draft">
              <div className="row">
                <input
                  className="grow"
                  aria-label="Company name"
                  placeholder={`Company ${c.id.slice(1)} name`}
                  value={c.name}
                  onChange={(e) => {
                    setCompany(c.id, { name: e.target.value });
                  }}
                />
                <input
                  className="ticker-input"
                  aria-label="Ticker"
                  placeholder={tickerOf({ ...c, ticker: "" }) || "TICK"}
                  value={c.ticker ?? ""}
                  onChange={(e) => {
                    setCompany(c.id, { ticker: cleanTicker(e.target.value) });
                  }}
                />
              </div>
              <ul className="plain">
                {c.members.map((id) => (
                  <li key={id} className="row">
                    <button
                      type="button"
                      className={`ceo-pick ${ceoOf(c) === id ? "on" : ""}`}
                      aria-pressed={ceoOf(c) === id}
                      title="CEO"
                      onClick={() => {
                        setDraft(setCeo(draft, c.id, id));
                      }}
                    >
                      👑
                    </button>
                    <span className="grow">
                      <Avatar avatar={byId.get(id)?.avatar ?? "?"} /> {byId.get(id)?.name}
                    </span>
                    <select
                      aria-label="Move to"
                      value={c.id}
                      onChange={(e) => {
                        setDraft(movePlayer(draft, id, e.target.value));
                      }}
                    >
                      {draft.companies.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name || `Company ${x.id.slice(1)}`}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Card>

      <Card
        title={`Rounds (${draft.rounds.length})`}
        actions={roundPresets.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setDraft({ ...draft, rounds: preset.rounds() });
            }}
          >
            {preset.label}
          </button>
        ))}
      >
        <ol className="rounds">
          {draft.rounds.map((r, i) => (
            <li key={i} className="row">
              <select
                aria-label="Round type"
                value={r.type}
                onChange={(e) => {
                  setRound(i, { type: e.target.value as RoundType });
                }}
              >
                {ROUND_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {roundTypes[t].emoji} {roundTypes[t].label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Activity type"
                value={r.mode ?? "individual"}
                onChange={(e) => {
                  setRound(i, { mode: e.target.value as ActivityMode });
                }}
              >
                {(["individual", "team"] as const).map((m) => (
                  <option key={m} value={m}>
                    {activityModes[m].emoji} {activityModes[m].label}
                  </option>
                ))}
              </select>
              <input
                aria-label="Activity"
                placeholder="Activity (optional)"
                value={r.activity ?? ""}
                onChange={(e) => {
                  setRound(i, { activity: e.target.value });
                }}
              />
              <button
                type="button"
                aria-label="Remove round"
                onClick={() => {
                  setDraft({ ...draft, rounds: draft.rounds.filter((_, j) => j !== i) });
                }}
              >
                ✕
              </button>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={() => {
            setDraft({ ...draft, rounds: [...draft.rounds, { type: "standard" }] });
          }}
        >
          ➕ Add a round
        </button>
      </Card>

      <Card>
        <details>
          <summary>📈 Stock arcs (random unless you pick; players never see them)</summary>
          <div className="form">
            {TICKERS.map((t) => (
              <label key={t}>
                {stocks[t].emoji} {t}
                <select
                  value={draft.arcs[t] ?? ""}
                  onChange={(e) => {
                    const arcs = { ...draft.arcs };
                    if (e.target.value) arcs[t] = e.target.value as ArcId;
                    else delete arcs[t];
                    setDraft({ ...draft, arcs });
                  }}
                >
                  <option value="">Random</option>
                  {ARCS.map((a) => (
                    <option key={a} value={a}>
                      {arcLabels[a]}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </details>
      </Card>

      <footer className="row wrap">
        <button
          type="button"
          className="primary big"
          disabled={problems.length > 0 || starting}
          onClick={() => void start()}
        >
          ▶️ Start the game
        </button>
        {problems.map((p) => (
          <span key={p} className="muted">
            ⛔ {p}
          </span>
        ))}
      </footer>
    </main>
  );
}
