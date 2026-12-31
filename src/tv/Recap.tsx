import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { recapLabel } from "../content/recap";
import { members, type State } from "../engine";
import { Avatar } from "../ui/Avatar";
import { CompanyName } from "../ui/CompanyName";
import { money, signedMoney } from "../ui/format";
import { Doomscroll } from "./Doomscroll";
import { BEAT_MS, HIT_MS, isDoomscroll, valueAfter, type RecapModel } from "./recapBeats";
import { SlotMachines } from "./Slots";
import { coin, pop } from "./sound";

/**
 * The recap as a standings table, one beat at a time: the beat's name pops up, a moment
 * later its icon drops onto every team it hits and the cash counts. When every beat has
 * landed, the standings show: the rows slide into their new places, with who went up or down.
 */
export function RecapTv({
  model,
  state,
  revealed,
  onNext,
}: {
  model: RecapModel;
  state: State;
  revealed: number;
  /** Moves on to the next beat: after the doomscroll reel, which has no set length. */
  onNext: () => void;
}) {
  const { beats } = model;
  const finished = revealed > beats.length;
  const current = !finished && revealed > 0 ? beats[revealed - 1] : undefined;
  const label = current ? recapLabel(current.kind, current.note) : null;

  // Slot machines and the doomscroll reel play before their money lands.
  const [layerDone, setLayerDone] = useState<number | null>(null);
  const doomscroll = isDoomscroll(current);
  const layered = current?.kind === "slots" || doomscroll;
  const playingSlots = layered && layerDone !== revealed;
  const slotSpins = state.moments.flatMap((m) =>
    m.kind === "slots" && m.round === state.round ? [m] : [],
  );
  const endLayer = useCallback(() => {
    setLayerDone(revealed);
  }, [revealed]);

  // Each beat shows, then its money lands. The rows keep their places until the standings.
  const [landedBeat, setLandedBeat] = useState(0);
  useEffect(() => {
    if (!current || playingSlots) return;
    const afterSlots = layered;
    const timers = [
      setTimeout(
        () => {
          setLandedBeat(revealed);
        },
        afterSlots ? 300 : HIT_MS,
      ),
      // The reel has no set length: move on once its money has landed.
      ...(doomscroll ? [setTimeout(onNext, 300 + BEAT_MS - HIT_MS)] : []),
    ];
    return () => {
      timers.forEach(clearTimeout);
    };
  }, [current, playingSlots, layered, doomscroll, onNext, revealed]);
  const upTo = (beat: number) =>
    finished ? beats.length : Math.max(0, beat === revealed ? revealed : revealed - 1);
  const worth = valueAfter(model, upTo(landedBeat));
  const hit = current && landedBeat === revealed && !playingSlots ? current : undefined;

  const beat = label ? revealed : -1;
  useEffect(() => {
    if (beat >= 0) pop();
  }, [beat]);

  const ids = Object.keys(model.from);
  // The new order, and who went up or down, only show with the standings at the end.
  const startRank = rankOf(model.from);
  const rank = finished ? rankOf(model.to) : startRank;
  const order = [...ids].sort(
    (a, b) => (rank[a] ?? 0) - (rank[b] ?? 0) || (startRank[a] ?? 0) - (startRank[b] ?? 0),
  );
  const flip = useFlip(order);

  return (
    <div className="recap">
      <div className="recap-step">
        {label ? (
          <span key={revealed} className="beat-icon">
            <span className="beat-emoji">{label.emoji}</span> {label.label}
          </span>
        ) : finished ? (
          <span className="beat-icon">🏁 Standings</span>
        ) : (
          <span className="muted">💸 Payday</span>
        )}
      </div>
      <ol className="standing-rows">
        {order.map((id) => {
          const c = state.companies[id];
          if (!c) return null;
          const hits = hit?.entries.filter((e) => e.companyId === id && e.amount !== 0) ?? [];
          const entry =
            hits.length > 0
              ? {
                  amount: hits.reduce((sum, e) => sum + e.amount, 0),
                  playerIds: hits.flatMap((e) => e.playerIds),
                }
              : undefined;
          const value = worth[id] ?? 0;
          const change = value - (model.from[id] ?? 0);
          const moved = (startRank[id] ?? 0) - (rank[id] ?? 0);
          return (
            <li
              key={id}
              ref={flip(id)}
              className={`standing-row ${entry ? `hit-${entry.amount >= 0 ? "good" : "bad"}` : ""}`}
            >
              <span className="standing-pos">{rank[id]}</span>
              <span className="standing-team">
                <strong>
                  <CompanyName company={c} />
                </strong>
                <span className="standing-members">
                  {entry && entry.playerIds.length > 0 ? (
                    <span key={`why-${revealed}`} className="standing-why">
                      {entry.playerIds.map((p) => state.players[p]?.name).join(", ")}
                    </span>
                  ) : (
                    members(state, id).map((p) => (
                      <Avatar key={p.id} avatar={p.avatar} size="1.3em" />
                    ))
                  )}
                </span>
              </span>
              <span className={`standing-move ${moved > 0 ? "good" : moved < 0 ? "bad" : ""}`}>
                {moved > 0 ? `▲${moved}` : moved < 0 ? `▼${-moved}` : ""}
              </span>
              <span className={`standing-round ${change >= 0 ? "good" : "bad"}`}>
                {change !== 0 && signedMoney(change)}
              </span>
              <span className="standing-cash">
                <CountUp value={value} />
                {entry && label && (
                  <>
                    <span key={`drop-${revealed}`} className="drop">
                      {label.emoji}
                    </span>
                    <span
                      key={`fly-${revealed}`}
                      className={`fly ${entry.amount >= 0 ? "good" : "bad"}`}
                    >
                      {signedMoney(entry.amount)}
                    </span>
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ol>
      {playingSlots && current?.kind === "slots" && slotSpins.length > 0 && (
        <SlotMachines state={state} spins={slotSpins} onDone={endLayer} />
      )}
      {playingSlots && doomscroll && current && (
        <div className="slots-layer">
          <Doomscroll
            playerIds={current.entries.flatMap((e) => e.playerIds)}
            index={state.round}
            state={state}
            onDone={endLayer}
          />
        </div>
      )}
    </div>
  );
}

function rankOf(worth: Record<string, number>): Record<string, number> {
  const sorted = Object.entries(worth).sort((a, b) => b[1] - a[1]);
  return Object.fromEntries(
    sorted.map(([id, w]) => [id, sorted.findIndex(([, x]) => x === w) + 1]),
  );
}

/** Tweens a number to its new value, with a coin sound while it moves. */
function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const begin = from.current;
    if (begin === value) return;
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 900);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = begin + (value - begin) * eased;
      from.current = next;
      setShown(next);
      coin(value > begin);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [value]);
  return <>{money(shown)}</>;
}

/** Slides cards from their old place to their new one when the order changes. */
function useFlip(order: string[]) {
  const nodes = useRef(new Map<string, HTMLElement>());
  const rects = useRef(new Map<string, DOMRect>());
  const key = order.join(",");
  useLayoutEffect(() => {
    for (const [id, node] of nodes.current) {
      const next = node.getBoundingClientRect();
      const prev = rects.current.get(id);
      if (prev && (prev.left !== next.left || prev.top !== next.top)) {
        node.animate(
          [
            { transform: `translate(${prev.left - next.left}px, ${prev.top - next.top}px)` },
            { transform: "none" },
          ],
          { duration: 900, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
        );
      }
      rects.current.set(id, next);
    }
  }, [key]);
  return (id: string) => (node: HTMLElement | null) => {
    if (node) nodes.current.set(id, node);
    else nodes.current.delete(id);
  };
}
