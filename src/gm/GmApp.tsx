import { useCallback, useEffect, useRef, useState } from "react";
import { GameSession, keepData, saves } from "../storage";
import { openChannel, type Channel, type Message } from "../sync/channel";
import { Game } from "./Game";
import { Home } from "./Home";
import { Setup } from "./Setup";
import "./gm.css";

type View =
  | { kind: "home" }
  | { kind: "setup"; fromParty: boolean }
  | { kind: "loading"; id: string }
  | { kind: "game"; session: GameSession; name: string };

export function GmApp() {
  const [view, setView] = useState<View>({ kind: "home" });
  const loadingId = view.kind === "loading" ? view.id : null;
  const channel = useRef<Channel | null>(null);
  const latest = useRef<Message>({ type: "game", game: null, paused: false });

  // The TV asks for the game when it opens; the dev view asks the GM to open one.
  useEffect(() => {
    const ch = openChannel((message) => {
      if (message.type === "hello") ch.post(latest.current);
      if (message.type === "open") setView({ kind: "loading", id: message.id });
    });
    channel.current = ch;
    return () => {
      ch.close();
      channel.current = null;
    };
  }, []);

  const broadcast = useCallback((message: Message) => {
    if (message.type === "game") latest.current = message;
    channel.current?.post(message);
  }, []);

  const inGame = view.kind === "game";
  useEffect(() => {
    if (!inGame) broadcast({ type: "game", game: null, paused: false });
  }, [inGame, broadcast]);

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
          onNew={(fromParty) => {
            setView({ kind: "setup", fromParty });
          }}
        />
      );
    case "setup":
      return <Setup fromParty={view.fromParty} onStart={open} onCancel={home} />;
    case "loading":
      return <main className="screen muted">Loading…</main>;
    case "game":
      return (
        <Game
          key={view.session.id}
          session={view.session}
          name={view.name}
          onExit={home}
          broadcast={broadcast}
        />
      );
  }
}
