import { useEffect, useState } from "react";
import { party } from "../party";
import { newId, saves, type Profile } from "../storage";
import { Avatar } from "../ui/Avatar";
import { loadParty } from "./loadParty";
import { ProfileForm } from "./ProfileForm";
import {
  cleanTicker,
  draftProblems,
  emptyDraft,
  movePlayer,
  MIN_COMPANIES,
  setCompanyCount,
  shuffleCompanies,
  tickerOf,
  toConfig,
  toggleCeo,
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
  /** The player being dragged between teams, and the team under the pointer. */
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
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
              step={100}
              onChange={(startingCash) => {
                setDraft({ ...draft, startingCash });
              }}
            />
          </label>
          <label>
            Activities, one per line (each round gets the next one not played yet)
            <textarea
              rows={6}
              placeholder={"Beer pong\nFlip cup"}
              value={draft.activities.join("\n")}
              onChange={(e) => {
                setDraft({ ...draft, activities: e.target.value.split("\n") });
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
        title="Teams"
        actions={
          <>
            <div className="segmented" role="group" aria-label="Number of companies">
              <button
                type="button"
                aria-label="Fewer companies"
                disabled={draft.companies.length <= MIN_COMPANIES}
                onClick={() => {
                  setDraft(setCompanyCount(draft, draft.companies.length - 1));
                }}
              >
                −
              </button>
              <span className="count">{draft.companies.length}</span>
              <button
                type="button"
                aria-label="More companies"
                onClick={() => {
                  setDraft(setCompanyCount(draft, draft.companies.length + 1));
                }}
              >
                +
              </button>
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
            <div
              key={c.id}
              className={`company-draft ${dragging && over === c.id ? "drop-over" : ""}`}
              onDragOver={(e) => {
                if (!dragging) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setOver(c.id);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragging && !c.members.includes(dragging)) {
                  setDraft(movePlayer(draft, dragging, c.id));
                }
                setDragging(null);
                setOver(null);
              }}
            >
              <div className="row">
                <input
                  className="grow"
                  aria-label="Team name"
                  placeholder={`Team ${c.id.slice(1)} name`}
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
              <ul className="plain team-drop">
                {c.members.map((id) => (
                  <li
                    key={id}
                    className={`draggable ${dragging === id ? "dragging" : ""}`}
                    draggable
                    title="Drag to another team"
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", id);
                      e.dataTransfer.effectAllowed = "move";
                      setDragging(id);
                    }}
                    onDragEnd={() => {
                      setDragging(null);
                      setOver(null);
                    }}
                  >
                    <span aria-hidden>⠿</span>
                    <Avatar avatar={byId.get(id)?.avatar ?? "?"} />
                    <span className="grow">{byId.get(id)?.name}</span>
                    <button
                      type="button"
                      className={`ceo-toggle ${c.ceo === id ? "on" : ""}`}
                      aria-pressed={c.ceo === id}
                      title={c.ceo === id ? "CEO (tap to undo)" : "Make CEO"}
                      onClick={() => {
                        setDraft(toggleCeo(draft, id));
                      }}
                    >
                      👑{c.ceo === id ? " CEO" : ""}
                    </button>
                  </li>
                ))}
                {c.members.length === 0 && <li className="muted small">Drag players here</li>}
              </ul>
            </div>
          ))}
        </div>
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
