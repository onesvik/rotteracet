import { quarter } from "../ui/format";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { roundTypes, screens } from "../content/rounds";
import { replayValid, SCREENS, type Game, type State } from "../engine";
import { openChannel, type Channel, type Cue } from "../sync/channel";
import { Fit } from "./Fit";
import { Overlay } from "./Overlay";
import { RecapTv } from "./Recap";
import { beatMs, buildRecap, type RecapModel } from "./recapBeats";
import { updateQueue, type Queue, type Show } from "./queue";
import {
  ActivityTv,
  DecisionsTv,
  EndTv,
  LeaderboardTv,
  MarketTv,
  revealSteps,
  RoundStartTv,
  StandingsTv,
} from "./screens";
import { onSoundChange, soundReady, unlockSound } from "./sound";
import "@fontsource/jetbrains-mono/latin-500.css";
import "@fontsource/jetbrains-mono/latin-700.css";
import "@fontsource/playfair-display/latin-400-italic.css";
import "@fontsource/playfair-display/latin-700.css";
import "@fontsource/playfair-display/latin-900.css";
import "@fontsource/source-serif-4/latin-400.css";
import "@fontsource/source-serif-4/latin-400-italic.css";
import "@fontsource/source-serif-4/latin-600.css";
import "@fontsource/unifrakturmaguntia/latin-400.css";
import "./tv.css";

interface Feed {
  game: Game;
  state: State;
  paused: boolean;
}

/** Time between reveal steps, per screen. */
const REVEAL_MS: Partial<Record<State["screen"], number>> = { market: 1800 };

const screenKey = (state: State) => `${state.seed}:${state.round}:${state.screen}`;

export function TvApp() {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [queue, setQueue] = useState<Queue | null>(null);
  const [reveal, setReveal] = useState({ key: "", count: 0 });
  const [skip, setSkip] = useState(0);
  const sound = useSyncExternalStore(onSoundChange, soundReady);

  const keyRef = useRef("");
  const seedRef = useRef<string | null>(null);
  const overlayRef = useRef(false);
  const channelRef = useRef<Channel | null>(null);

  const onCue = useCallback((cue: Cue) => {
    if (overlayRef.current) setSkip((n) => n + 1);
    if (cue === "next" && overlayRef.current) return;
    setReveal((r) => {
      const key = keyRef.current;
      const count = r.key === key ? r.count : 0;
      return { key, count: cue === "all" ? Number.MAX_SAFE_INTEGER : count + 1 };
    });
  }, []);

  // The GM window owns the game; the TV replays the log it is sent.
  useEffect(() => {
    const channel = openChannel((message) => {
      if (message.type === "cue") onCue(message.cue);
      if (message.type !== "game") return;
      if (!message.game) {
        seedRef.current = null;
        setFeed(null);
        setQueue(null);
        return;
      }
      const { state } = replayValid(message.game);
      // A different game starts with an empty queue: its history is not replayed.
      const fresh = seedRef.current !== message.game.seed;
      seedRef.current = message.game.seed;
      keyRef.current = screenKey(state);
      setFeed({ game: message.game, state, paused: message.paused });
      setQueue((q) => updateQueue(fresh ? null : q, state.moments));
    });
    channelRef.current = channel;
    channel.post({ type: "hello" });
    return () => {
      channel.close();
    };
  }, [onCue]);

  const state = feed?.state;
  const key = state ? screenKey(state) : "";
  // Rebuilt on every change in the recap: spins and corrections there change the beats.
  const recap = useMemo(
    () => (feed && feed.state.screen === "recap" ? buildRecap(feed.game, feed.state) : null),
    [feed],
  );
  const total = state ? revealSteps(state, recap) : 0;
  const revealed = reveal.key === key ? Math.min(reveal.count, total) : 0;

  // Reveal steps one by one; the GM can jump ahead with a cue.
  useEffect(() => {
    if (!state || revealed >= total) return;
    const timer = setTimeout(
      () => {
        setReveal((r) => ({ key, count: (r.key === key ? r.count : 0) + 1 }));
      },
      revealed === 0
        ? 800
        : recap
          ? beatMs(recap.beats[revealed - 1])
          : (REVEAL_MS[state.screen] ?? 2000),
    );
    return () => {
      clearTimeout(timer);
    };
  }, [state, key, revealed, total, recap]);

  // Overlays wait while the market or recap is still revealing, and while paused.
  const show: Show | undefined = queue?.shows[0];
  const held = !feed || feed.paused || revealed < total;
  const current = show && !held ? show : undefined;
  useEffect(() => {
    overlayRef.current = current !== undefined;
  });

  // Lets the menu window show wheel results as soon as they are no longer a secret.
  const played = queue && queue.shows.length === 0 ? queue.seen : null;
  useEffect(() => {
    if (played !== null) channelRef.current?.post({ type: "played", moments: played });
  }, [played]);

  const done = useCallback((at: number) => {
    setQueue((q) => (q ? { ...q, shows: q.shows.filter((s) => s.at !== at) } : q));
  }, []);

  return (
    <main className="tv-root backdrop" onClick={unlockSound}>
      {!feed ? (
        <Waiting />
      ) : feed.paused ? (
        <Fit screen="paused" center>
          <Paused state={feed.state} />
        </Fit>
      ) : (
        <>
          <TvHeader state={feed.state} />
          <Fit screen={key}>
            <Screen feed={feed} revealed={revealed} recap={recap} />
          </Fit>
          {current && (
            <Overlay
              key={current.at}
              show={current}
              state={feed.state}
              skip={skip}
              onDone={() => {
                done(current.at);
              }}
            />
          )}
        </>
      )}
      {!sound && <div className="sound-hint">🔇 Click anywhere for sound</div>}
    </main>
  );
}

function Screen({
  feed,
  revealed,
  recap,
}: {
  feed: Feed;
  revealed: number;
  recap: RecapModel | null;
}) {
  const { state } = feed;
  switch (state.screen) {
    case "roundStart":
      return <RoundStartTv state={state} />;
    case "activity":
      return <ActivityTv state={state} />;
    case "decisions":
      return <DecisionsTv game={feed.game} state={state} />;
    case "market":
      return <MarketTv state={state} revealed={revealed} />;
    case "recap":
      return recap && <RecapTv model={recap} state={state} revealed={revealed} />;
    case "standings":
      return <StandingsTv state={state} />;
    case "end":
      return <EndTv state={state} />;
  }
}

function TvHeader({ state }: { state: State }) {
  if (state.screen === "end") {
    return (
      <header className="tv-header">
        <span>🐀 Rotteracet</span>
        <span>🏁 Game over</span>
      </header>
    );
  }
  const type = state.roundTypes[state.round] ?? "standard";
  const now = SCREENS.indexOf(state.screen);
  return (
    <header className="tv-header">
      <span>
        🐀 {quarter(state.round)} · {state.round + 1}/{state.roundTypes.length}
      </span>
      <ol className="phases" aria-label="This round">
        {SCREENS.map((s, i) => (
          <li key={s} className={i < now ? "done" : i === now ? "now" : ""}>
            <span>
              {i < now && "✓ "}
              {screens[s].label}
            </span>
          </li>
        ))}
      </ol>
      <span className="round-type">
        {roundTypes[type].emoji} {roundTypes[type].label}
      </span>
    </header>
  );
}

function Waiting() {
  return (
    <div className="tv-center">
      <div className="logo">🐀</div>
      <h1>Rotteracet</h1>
      <p className="muted">Waiting for the game master to open a game.</p>
    </div>
  );
}

function Paused({ state }: { state: State }) {
  return (
    <div className="tv-center">
      <div className="logo">🐀</div>
      <h1>Rotteracet</h1>
      <LeaderboardTv state={state} />
    </div>
  );
}
