import { useEffect, useState } from "react";
import { saves, type Profile, type SavedGame } from "../storage";
import { Avatar } from "../ui/Avatar";
import { money } from "../ui/format";
import { ProfileForm } from "./ProfileForm";
import { Card, ConfirmButton } from "./widgets";

function download(name: string, json: string) {
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name.replace(/[^\w-]+/g, "-")}.rotteracet.json`;
  a.click();
  URL.revokeObjectURL(url);
}

const date = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export function Home({ onOpen, onNew }: { onOpen: (id: string) => void; onNew: () => void }) {
  const [games, setGames] = useState<SavedGame[] | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const refresh = () => {
    setVersion((v) => v + 1);
  };

  useEffect(() => {
    let alive = true;
    void Promise.all([saves.listGames(), saves.listProfiles()]).then(([g, p]) => {
      if (!alive) return;
      setGames(g);
      setProfiles(p);
    });
    return () => {
      alive = false;
    };
  }, [version]);

  const unfinished = games?.find((g) => g.finishedAt === null);
  const nameOf = (id: string) => profiles.find((p) => p.id === id)?.name ?? "?";

  return (
    <main className="home-gm">
      <h1>🐀 Rotteracet</h1>
      <div className="row wrap">
        {unfinished && (
          <button
            type="button"
            className="primary big"
            onClick={() => {
              onOpen(unfinished.id);
            }}
          >
            ▶️ Resume “{unfinished.name}”
          </button>
        )}
        <button type="button" className={unfinished ? "big" : "primary big"} onClick={onNew}>
          ➕ New game
        </button>
        <a className="button big" href="#/tv" target="rotteracet-tv">
          📺 Open the TV window
        </a>
        <a className="button big" href="#/menu" target="rotteracet-menu">
          📋 Open the menu window
        </a>
      </div>
      {message && <p className="note">{message}</p>}

      <Card
        title="Saved games"
        actions={
          <label className="button">
            📥 Import
            <input
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void file
                  .text()
                  .then((text) => saves.importGame(text))
                  .then((saved) => {
                    setMessage(`Imported “${saved.name}”.`);
                    refresh();
                  })
                  .catch((error: unknown) => {
                    setMessage(error instanceof Error ? error.message : "Import failed");
                  });
              }}
            />
          </label>
        }
      >
        {games?.length === 0 && <p className="muted">No games yet.</p>}
        <ul className="plain">
          {games?.map((g) => (
            <li key={g.id} className="row wrap saved">
              <span className="grow">
                <strong>{g.name}</strong>{" "}
                <small className="muted">
                  {date(g.updatedAt)} ·{" "}
                  {g.finishedAt
                    ? `won by ${g.result?.[0] ? `${nameOf(g.result[0].playerId)} (${money(g.result[0].netWorth)})` : "?"}`
                    : `${g.game.actions.length} actions, not finished`}
                </small>
              </span>
              <button
                type="button"
                onClick={() => {
                  onOpen(g.id);
                }}
              >
                Open
              </button>
              <button
                type="button"
                onClick={() => {
                  void saves.exportGame(g.id).then((json) => {
                    download(g.name, json);
                  });
                }}
              >
                📤 Export
              </button>
              <ConfirmButton
                confirm="Delete for good"
                onConfirm={() => {
                  void saves.deleteGame(g.id).then(refresh);
                }}
              >
                🗑️
              </ConfirmButton>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Players">
        <ul className="plain">
          {profiles.map((p) => (
            <ProfileRow key={p.id} profile={p} onChange={refresh} />
          ))}
        </ul>
        <details>
          <summary>➕ Add a player</summary>
          <ProfileForm
            submitLabel="Add"
            onSubmit={async (name, avatar) => {
              await saves.createProfile(name, avatar);
              refresh();
            }}
          />
        </details>
      </Card>
    </main>
  );
}

function ProfileRow({ profile: p, onChange }: { profile: Profile; onChange: () => void }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <li>
        <ProfileForm
          initial={{ name: p.name, avatar: p.avatar }}
          submitLabel="Save"
          onSubmit={async (name, avatar) => {
            await saves.updateProfile(p.id, { name, avatar });
            setEditing(false);
            onChange();
          }}
        />
      </li>
    );
  }
  return (
    <li className="row wrap">
      <Avatar avatar={p.avatar} size="1.6em" />
      <span className="grow">
        <strong>{p.name}</strong>{" "}
        <small className="muted">
          {p.gamesPlayed} games · {p.wins} wins
          {p.bestNetWorth !== null && ` · best ${money(p.bestNetWorth)}`}
        </small>
      </span>
      <button
        type="button"
        onClick={() => {
          setEditing(true);
        }}
      >
        ✏️
      </button>
      <ConfirmButton
        confirm={`Delete ${p.name}`}
        onConfirm={() => {
          void saves.deleteProfile(p.id).then(onChange);
        }}
      >
        🗑️
      </ConfirmButton>
    </li>
  );
}
