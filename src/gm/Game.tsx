import { quarter } from "../ui/format";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { roundTypes, screens } from "../content/rounds";
import {
  availableActions,
  currentRecord,
  RuleError,
  SCREENS,
  type Action,
  type RoundScreen,
} from "../engine";
import type { GameSession } from "../storage";
import type { Message } from "../sync/channel";
import { GameContext, useGame, type GameContextValue } from "./context";
import { describeAction } from "../ui/describe";
import { ForcePanel } from "./ForcePanel";
import { Leaderboard } from "./Leaderboard";
import { Pending } from "./Pending";
import { Activity } from "./screens/Activity";
import { Decisions } from "./screens/Decisions";
import { End, NextRound, Recap } from "./screens/Results";

export function Game({
  session,
  name,
  onExit,
  broadcast,
}: {
  session: GameSession;
  name: string;
  onExit: () => void;
  broadcast: (message: Message) => void;
}) {
  const { game, state } = useSyncExternalStore(session.subscribe, session.snapshot);
  const [paused, setPaused] = useState(false);

  // The TV replays the log it gets, so every change sends the whole game.
  useEffect(() => {
    broadcast({ type: "game", game, paused });
  }, [broadcast, game, paused]);
  const [error, setError] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<"force" | "history" | null>(null);
  const [look, setLook] = useState<{ round: number; screen: RoundScreen } | null>(null);

  const dispatch = useCallback(
    (action: Action) => {
      try {
        session.dispatch(action);
        setError(null);
        return true;
      } catch (e) {
        if (e instanceof RuleError) {
          setError(e.message);
          return false;
        }
        throw e;
      }
    },
    [session],
  );

  const undo = useCallback(() => {
    session.undo();
    setError(null);
  }, [session]);

  // Ctrl/Cmd+Z undoes, except while typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing =
        e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey && !typing) {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [undo]);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => {
      setError(null);
    }, 5000);
    return () => {
      clearTimeout(timer);
    };
  }, [error]);

  const available = useMemo(() => availableActions(state), [state]);
  const context: GameContextValue = useMemo(
    () => ({ game, state, available, dispatch }),
    [game, state, available, dispatch],
  );

  const lastAction = game.actions[game.actions.length - 1];
  const undoLabel = useMemo(
    () => (lastAction ? describeAction(lastAction, state) : null),
    [lastAction, state],
  );

  const over = state.screen === "end";
  const looking =
    look && look.round === state.round && look.screen !== state.screen ? look.screen : null;
  const shown = looking ?? state.screen;
  const index = state.screen === "end" ? SCREENS.length : SCREENS.indexOf(state.screen);
  const type = state.roundTypes[state.round] ?? "standard";
  const nextLabel =
    state.screen === "recap"
      ? type === "final"
        ? "Finish the game"
        : "Start the next round"
      : `Next: ${screens[SCREENS[index + 1] ?? "end"].label}`;
  const activity = over ? null : currentRecord(state).activityName;

  return (
    <GameContext value={context}>
      <div className="gm">
        <div className="gm-head">
          <header className="gm-top">
            <div className="title">
              <strong>{name}</strong>
              <small className="muted">
                {over
                  ? "Game over"
                  : `${quarter(state.round)} · Round ${state.round + 1} · ${roundTypes[type].emoji} ${roundTypes[type].label}`}
                {activity && shown !== "activity" ? ` · ${activity}` : ""}
              </small>
            </div>
            {!over && (
              <nav className="stepper" aria-label="Screens">
                {SCREENS.map((s, i) => (
                  <button
                    key={s}
                    type="button"
                    className={`${s === shown ? "on" : ""} ${i < index ? "past" : ""}`}
                    disabled={i > index}
                    title={i < index ? "Look back (nothing changes)" : undefined}
                    onClick={() => {
                      setLook(i < index ? { round: state.round, screen: s } : null);
                    }}
                  >
                    {screens[s].emoji} <span>{screens[s].label}</span>
                  </button>
                ))}
              </nav>
            )}
            {!over && (
              <button
                type="button"
                className="primary next"
                disabled={!available.canAdvance}
                title={available.blockers.join(" · ") || undefined}
                onClick={() => {
                  setLook(null);
                  dispatch({ type: "advance" });
                }}
              >
                {nextLabel} →
              </button>
            )}
          </header>
          <div className="gm-tools">
            <button
              type="button"
              disabled={!session.canUndo()}
              title={undoLabel ? `Undo: ${undoLabel} (Ctrl+Z)` : "Nothing to undo"}
              onClick={undo}
            >
              ↩️ Undo
            </button>
            <button
              type="button"
              className={drawer === "history" ? "on" : ""}
              title="Everything entered this game, newest first"
              onClick={() => {
                setDrawer(drawer === "history" ? null : "history");
              }}
            >
              📜 Log
            </button>
            <button
              type="button"
              className={drawer === "force" ? "on" : ""}
              title="Make things happen: statuses, spins, money, players, the round type"
              onClick={() => {
                setDrawer(drawer === "force" ? null : "force");
              }}
            >
              ⚡ Force
            </button>
            {paused && (
              <button
                type="button"
                className="on"
                title="The TV shows the logo and the leaderboard"
                onClick={() => {
                  setPaused(false);
                }}
              >
                ▶️ Resume TV
              </button>
            )}
            <details className="tv-menu">
              <summary title="Control the TV window">⋯</summary>
              <div
                className="tv-menu-items"
                onClick={(e) => {
                  e.currentTarget.closest("details")?.removeAttribute("open");
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setPaused(!paused);
                  }}
                >
                  {paused ? "▶️ Resume the TV" : "⏸️ Pause the TV"}
                  <small>Shows the logo and the leaderboard</small>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    broadcast({ type: "cue", cue: "next" });
                  }}
                >
                  ⏭️ Next step
                  <small>Skip the animation, or show the next line</small>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    broadcast({ type: "cue", cue: "all" });
                  }}
                >
                  ⏩ Show all
                  <small>Everything on this screen at once</small>
                </button>
              </div>
            </details>
            <button
              type="button"
              className="tools-home"
              onClick={onExit}
              title="Back to the start page (the game is saved)"
            >
              🏠 Home
            </button>
          </div>
        </div>
        {looking && (
          <div className="blockers look">
            👀 Looking back at {screens[looking].label}. Nothing here can change.{" "}
            <button
              type="button"
              onClick={() => {
                setLook(null);
              }}
            >
              Back to {screens[state.screen].label}
            </button>
          </div>
        )}
        {/* Only the results need the standings beside them. */}
        <div className={`gm-body ${shown === "recap" ? "" : "wide"}`}>
          <main className="gm-main">
            {!looking && <Pending />}
            <ScreenPanel screen={shown} live={!looking} onExit={onExit} />
          </main>
          {shown === "recap" && (
            <aside className="gm-side">
              <Leaderboard state={state} />
            </aside>
          )}
        </div>
        {drawer && (
          <aside className="drawer">
            <header className="card-head">
              <h3>{drawer === "force" ? "⚡ Force" : "📜 History"}</h3>
              <button
                type="button"
                onClick={() => {
                  setDrawer(null);
                }}
              >
                ✕
              </button>
            </header>
            {drawer === "force" ? <ForcePanel /> : <History />}
          </aside>
        )}
        {error && (
          <button
            type="button"
            className="toast"
            onClick={() => {
              setError(null);
            }}
          >
            ⛔ {error}
          </button>
        )}
      </div>
    </GameContext>
  );
}

function ScreenPanel({
  screen,
  live,
  onExit,
}: {
  screen: RoundScreen | "end";
  live: boolean;
  onExit: () => void;
}) {
  switch (screen) {
    case "activity":
      return <Activity live={live} />;
    case "decisions":
      return <Decisions live={live} />;
    case "recap":
      return (
        <>
          <Recap />
          {live && <NextRound />}
        </>
      );
    case "end":
      return <End onExit={onExit} />;
  }
}

/** The action log, newest first. */
function History() {
  const { game, state } = useGame();
  const lines = useMemo(
    () => game.actions.map((action) => describeAction(action, state)).reverse(),
    [game, state],
  );
  return (
    <ol className="history" reversed>
      {lines.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </ol>
  );
}
