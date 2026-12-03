import { useEffect, useMemo, useRef, useState } from "react";
import { businesses } from "../content/businesses";
import { tiers } from "../content/rounds";
import { slots, triggerText } from "../content/wheel";
import type { State } from "../engine";
import { Avatar } from "../ui/Avatar";
import { money, signedMoney } from "../ui/format";
import type { Show } from "./queue";
import { buildStrip, reelEase, STOP_INDEX } from "./reel";
import { explosion, reveal, sting, tick } from "./sound";

/** Card width in px, gap included. Matches .reel-card in tv.css. */
const CARD = 150;
const SPIN_MS = 5200;
const ROW_DELAY_MS = 600;
const STORY_MS = 7000;
const MOMENT_MS = 5000;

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
  const [phase, setPhase] = useState<"spinning" | "stories">("spinning");
  const finishNow = useRef(false);

  useEffect(() => {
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
  }, [rows]);

  useEffect(() => {
    if (phase !== "stories") return;
    const timer = setTimeout(onDone, STORY_MS + rows.length * 1000);
    return () => {
      clearTimeout(timer);
    };
  }, [phase, onDone, rows.length]);

  useSkip(skip, () => {
    if (phase === "stories" || stopped >= rows.length) onDone();
    else finishNow.current = true;
  });

  const nameOf = (id: string) => state.players[id]?.name ?? id;
  return (
    <div className={`reel ${rows.length > 3 ? "compact" : ""}`}>
      <div className="reel-window" ref={window}>
        <div className="reel-marker" />
        {rows.map((row, i) => {
          const p = state.players[row.moment.playerId];
          const landed = i < stopped;
          return (
            <div key={i} className="reel-row">
              <div className="reel-who">
                {p && <Avatar avatar={p.avatar} size="1.6em" />}
                <strong>{p?.name}</strong>
                <span className="muted">{triggerText(row.moment.trigger, nameOf)}</span>
                <span className={`wheel-tag ${row.moment.wheel}`}>
                  {row.moment.wheel === "success" ? "Success wheel" : "Failure wheel"}
                </span>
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
              {triggerText(m.trigger, nameOf)}. <strong>{nameOf(m.playerId)}</strong>{" "}
              <strong className={`tier-text-${slots[m.slot].tier}`}>{slots[m.slot].phrase}</strong>{" "}
              and {m.habit}. {slots[m.slot].emoji}
              {m.amount !== 0 && <strong className="good"> {signedMoney(m.amount)}</strong>}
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
    case "parent":
      return {
        emoji: "👶",
        title: `${name(m.playerId)} is now a parent`,
        text: "Salary −20% for the rest of the game. Leaves early for kindergarten.",
        tone: "bad",
        playerId: m.playerId,
      };
    case "bankrupt":
      return {
        emoji: "💥",
        title: `${name(m.playerId)}'s ${businesses[m.business].noun} went bankrupt`,
        text: `${m.reason} ${money(m.price)} gone.`,
        tone: "boom",
        playerId: m.playerId,
      };
    case "fired":
      return {
        emoji: "🔥",
        title: `${name(m.by)} fired ${name(m.playerId)}`,
        text: `${name(m.playerId)} leaves ${company(m.companyId)} with equity and severance, and is now a free agent.`,
        tone: "bad",
        playerId: m.playerId,
      };
    case "hired":
      return {
        emoji: "🤝",
        title: `${company(m.companyId)} hired ${name(m.playerId)}`,
        text: m.signOn > 0 ? `Sign-on bonus ${money(m.signOn)}.` : undefined,
        tone: "good",
        playerId: m.playerId,
      };
    case "offerDeclined":
      return {
        emoji: "🙅",
        title: `${name(m.playerId)} said no to ${company(m.companyId)}`,
        text: `Turned down ${money(m.signOn)}.`,
        tone: "bad",
        playerId: m.playerId,
      };
    case "vote":
      return {
        emoji: m.passed ? "🗳️" : "🛡️",
        title: m.passed ? "The CEO is out" : "The CEO survives",
        text: `${name(m.challengerId)} called the vote in ${company(m.companyId)}: ${m.yes} yes, ${m.no} no.`,
        tone: m.passed ? "bad" : "good",
      };
    case "newCeo":
      return {
        emoji: "👑",
        title: `${name(m.playerId)} is the new CEO`,
        text: company(m.companyId),
        tone: "good",
        playerId: m.playerId,
      };
    case "newCSuite":
      return {
        emoji: "💼",
        title: `${name(m.playerId)} is now ${m.title}`,
        text: company(m.companyId),
        tone: "good",
        playerId: m.playerId,
      };
    case "demoted":
      return {
        emoji: "📉",
        title: `${name(m.playerId)} drops to lvl ${m.to}`,
        text: `Down from lvl ${m.from}.`,
        tone: "bad",
        playerId: m.playerId,
      };
    case "tierChange":
      return {
        emoji: tiers[m.to].emoji,
        title: `${company(m.companyId)} is now a ${tiers[m.to].label.toLowerCase()}`,
        text: `Was a ${tiers[m.from].label.toLowerCase()}.`,
        tone: "good",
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
