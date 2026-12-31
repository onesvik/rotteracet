import { useEffect, useMemo, useRef, useState } from "react";
import { slots, statusInfo, triggerText } from "../content/wheel";
import { groupOf, type SpinGroup, type State } from "../engine";
import { Avatar } from "../ui/Avatar";
import {
  INTRO_DRUM_MS,
  INTRO_ROW_MS,
  INTRO_TITLE_MS,
  introMs,
  MOMENT_MS,
  ROW_DELAY_MS,
  SPIN_MS,
  STORY_MS,
  type Show,
  type SpinMoment,
} from "./queue";
import { buildStrip, reelEase, STOP_INDEX } from "./reel";
import { drumroll, explosion, pop, reveal, rise, sting, tick, whoosh } from "./sound";

/** The odds each group spins with. */
const GROUP_ODDS: Record<SpinGroup, string> = {
  winners: "Bad odds",
  losers: "Good odds",
  fired: "Best odds",
  gm: "Normal odds",
};

/** The reel's headline: who spins, and why. */
function reelTitle(m: SpinMoment, state: State): string {
  const team = state.companies[m.companyId ?? ""]?.name ?? "";
  switch (groupOf(m.trigger)) {
    case "winners":
      return `🏆 Winners: ${team}`;
    case "losers":
      return `💀 Losers: ${team}`;
    case "fired":
      return `🔥 Fired: ${state.players[m.playerId]?.name ?? ""}`;
    case "gm":
      return "🎡 The game master spins";
  }
}

/** Card width in px, gap included. Matches .reel-card in tv.css. */
const CARD = 150;

export function Overlay({
  show,
  state,
  skip,
  onDone,
}: {
  show: Show;
  state: State;
  /** Goes up by one each time the GM skips. */
  skip: number;
  onDone: () => void;
}) {
  return (
    <div className="overlay">
      {show.kind === "reel" ? (
        <Reel show={show} state={state} skip={skip} onDone={onDone} />
      ) : (
        <MomentCard show={show} state={state} skip={skip} onDone={onDone} />
      )}
    </div>
  );
}

/** Calls onDone when `skip` changes after mount. */
function useSkip(skip: number, onSkip: () => void) {
  const first = useRef(skip);
  const latest = useRef(onSkip);
  useEffect(() => {
    latest.current = onSkip;
  });
  useEffect(() => {
    if (skip !== first.current) latest.current();
  }, [skip]);
}

function Reel({
  show,
  state,
  skip,
  onDone,
}: {
  show: Extract<Show, { kind: "reel" }>;
  state: State;
  skip: number;
  onDone: () => void;
}) {
  const rows = useMemo(
    () =>
      show.spins.map(({ index, moment }) => ({
        moment,
        strip: buildStrip(state.balance, state.seed, index, moment),
      })),
    [show, state.balance, state.seed],
  );
  const window = useRef<HTMLDivElement>(null);
  const tracks = useRef<(HTMLDivElement | null)[]>([]);
  const [stopped, setStopped] = useState(0);
  const [phase, setPhase] = useState<"intro" | "spinning" | "stories">("intro");
  const [entered, setEntered] = useState(0);
  const finishNow = useRef(false);

  // The intro: the title, then the spinners slide in one by one, then a drumroll.
  useEffect(() => {
    if (phase !== "intro") return;
    pop();
    const timers = [
      ...rows.map((_, i) =>
        setTimeout(
          () => {
            setEntered(i + 1);
            rise(i);
          },
          INTRO_TITLE_MS + i * INTRO_ROW_MS,
        ),
      ),
      setTimeout(
        () => {
          drumroll((INTRO_DRUM_MS - 150) / 1000);
        },
        INTRO_TITLE_MS + rows.length * INTRO_ROW_MS,
      ),
      setTimeout(() => {
        whoosh();
        setPhase("spinning");
      }, introMs(rows.length)),
    ];
    return () => {
      timers.forEach(clearTimeout);
    };
  }, [phase, rows]);

  useEffect(() => {
    if (phase !== "spinning") return;
    const width = window.current?.clientWidth ?? 1200;
    const start = performance.now();
    const lastCard = rows.map(() => -1);
    const done = rows.map(() => false);
    let lastTick = 0;
    let frame = 0;
    const loop = (now: number) => {
      let allDone = true;
      for (const [i, row] of rows.entries()) {
        const duration = SPIN_MS + i * ROW_DELAY_MS;
        const progress = finishNow.current ? 1 : reelEase((now - start) / duration);
        const target = (STOP_INDEX + row.strip.landing) * CARD - width / 2;
        const x = progress * target;
        const track = tracks.current[i];
        if (track) track.style.transform = `translateX(${-x}px)`;
        const card = Math.floor((x + width / 2) / CARD);
        if (card !== lastCard[i]) {
          lastCard[i] = card;
          if (now - lastTick > 40 && !finishNow.current) {
            tick();
            lastTick = now;
          }
        }
        if (progress >= 1 && !done[i]) {
          done[i] = true;
          if (!finishNow.current || i === rows.length - 1) reveal(slots[row.moment.slot].tier);
          setStopped((n) => n + 1);
        }
        if (progress < 1) allDone = false;
      }
      if (allDone) {
        setTimeout(() => {
          setPhase("stories");
        }, 500);
      } else {
        frame = requestAnimationFrame(loop);
      }
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [rows, phase]);

  useEffect(() => {
    if (phase !== "stories") return;
    const timer = setTimeout(onDone, STORY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [phase, onDone]);

  useSkip(skip, () => {
    if (phase === "stories" || stopped >= rows.length) {
      onDone();
      return;
    }
    finishNow.current = true;
    setEntered(rows.length);
    setPhase("spinning");
  });

  const nameOf = (id: string) => state.players[id]?.name ?? id;
  const companyOf = (id: string) => state.companies[id]?.name ?? id;
  const first = rows[0]?.moment;
  return (
    <div className={`reel ${rows.length > 3 ? "compact" : ""}`}>
      {first && (
        <header className={`reel-title ${groupOf(first.trigger)}`}>
          <h2>{reelTitle(first, state)}</h2>
          <span className={`wheel-tag ${groupOf(first.trigger)}`}>
            {GROUP_ODDS[groupOf(first.trigger)]}
          </span>
        </header>
      )}
      <div className="reel-window" ref={window}>
        <div className="reel-marker" />
        {rows.map((row, i) => {
          const p = state.players[row.moment.playerId];
          const landed = i < stopped;
          return (
            <div key={i} className={`reel-row ${i < entered ? "in" : ""}`}>
              <div className="reel-who">
                {p && <Avatar avatar={p.avatar} size="1.6em" />}
                <strong>{p?.name}</strong>
                {groupOf(row.moment.trigger) === "fired" && (
                  <span className="muted">
                    {triggerText(row.moment.trigger, nameOf, companyOf)}
                  </span>
                )}
              </div>
              <div className="reel-strip">
                <div
                  className="reel-track"
                  ref={(el) => {
                    tracks.current[i] = el;
                  }}
                >
                  {row.strip.cards.map((slot, c) => (
                    <div
                      key={c}
                      className={`reel-card tier-${slots[slot].tier} ${landed && c === STOP_INDEX ? "landed" : ""}`}
                    >
                      <span className="reel-emoji">{slots[slot].emoji}</span>
                      <span className="reel-label">{slots[slot].label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {phase === "stories" && (
        <ul className="stories">
          {rows.map(({ moment: m }, i) => (
            <li key={i}>
              {triggerText(m.trigger, nameOf, companyOf)}. <strong>{nameOf(m.playerId)}</strong>{" "}
              <strong className={`tier-text-${slots[m.slot].tier}`}>{slots[m.slot].phrase}</strong>{" "}
              and {m.habit}. {slots[m.slot].emoji}
              {m.cured && (
                <strong className="good">
                  {" "}
                  {statusInfo[m.cured].emoji} {statusInfo[m.cured].label} cured.
                </strong>
              )}
              {m.immune && slots[m.slot].kind === "neutral" && (
                <span className="muted"> Therapy kept it away.</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface CardText {
  emoji: string;
  title: string;
  text?: string;
  tone: "good" | "bad" | "boom";
  playerId?: string;
}

function describe(show: Extract<Show, { kind: "moment" }>, state: State): CardText | null {
  const m = show.moment;
  const name = (id: string) => state.players[id]?.name ?? id;
  const company = (id: string) => state.companies[id]?.name ?? id;
  switch (m.kind) {
    case "fired":
      if (m.coup) {
        return {
          emoji: "🗡️",
          title: `Coup! ${company(m.companyId)} ousted CEO ${name(m.playerId)}`,
          text: `${name(m.playerId)} goes to ${company(m.to)}, and spins the wheel.`,
          tone: "boom",
          playerId: m.playerId,
        };
      }
      return {
        emoji: "🔥",
        title: `${company(m.companyId)} fired ${name(m.playerId)}`,
        text: `${name(m.playerId)} goes to ${company(m.to)}, and spins the wheel.`,
        tone: "bad",
        playerId: m.playerId,
      };
    case "ceo":
      return {
        emoji: "👑",
        title: `${name(m.playerId)} is the new CEO of ${company(m.companyId)}`,
        tone: "good",
        playerId: m.playerId,
      };
    case "joined":
      return {
        emoji: "🤝",
        title: `${name(m.playerId)} joins ${company(m.companyId)}`,
        tone: "good",
        playerId: m.playerId,
      };
    default:
      return null;
  }
}

function MomentCard({
  show,
  state,
  skip,
  onDone,
}: {
  show: Extract<Show, { kind: "moment" }>;
  state: State;
  skip: number;
  onDone: () => void;
}) {
  const card = describe(show, state);
  useEffect(() => {
    if (!card) {
      onDone();
      return;
    }
    if (card.tone === "boom") explosion();
    else sting(card.tone === "good");
    const timer = setTimeout(onDone, MOMENT_MS);
    return () => {
      clearTimeout(timer);
    };
    // Play once per show.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);
  useSkip(skip, onDone);
  if (!card) return null;
  const p = card.playerId ? state.players[card.playerId] : undefined;
  return (
    <div className={`moment-card ${card.tone}`}>
      <div className="moment-emoji">{card.emoji}</div>
      {p && <Avatar avatar={p.avatar} size="3em" />}
      <h2>{card.title}</h2>
      {card.text && <p>{card.text}</p>}
    </div>
  );
}
