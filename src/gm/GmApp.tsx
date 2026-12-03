import { useEffect, useState } from "react";
import { GameSession, keepData, saves } from "../storage";
import { Game } from "./Game";
import { Home } from "./Home";
import { Setup } from "./Setup";
import "./gm.css";

type View =
  | { kind: "home" }
  | { kind: "setup" }
  | { kind: "loading"; id: string }
  | { kind: "game"; session: GameSession; name: string };

export function GmApp() {
  const [view, setView] = useState<View>({ kind: "home" });
  const loadingId = view.kind === "loading" ? view.id : null;

  useEffect(() => {
    if (loadingId === null) return;
    let alive = true;
    void keepData();
    void Promise.all([GameSession.open(saves, loadingId), saves.db.games.get(loadingId)]).then(
      ([session, saved]) => {
        if (!alive) return;
        setView(session ? { kind: "game", session, name: saved?.name ?? "" } : { kind: "home" });
      },
    );
    return () => {
      alive = false;
    };
  }, [loadingId]);

  const open = (id: string) => {
    setView({ kind: "loading", id });
  };
  const home = () => {
    setView({ kind: "home" });
  };

  switch (view.kind) {
    case "home":
      return (
        <Home
          onOpen={open}
          onNew={() => {
            setView({ kind: "setup" });
          }}
        />
      );
    case "setup":
      return <Setup onStart={open} onCancel={home} />;
    case "loading":
      return <main className="screen muted">Loading…</main>;
    case "game":
      return <Game key={view.session.id} session={view.session} name={view.name} onExit={home} />;
  }
}
