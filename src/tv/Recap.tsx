import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { recapLabel } from "../content/recap";
import { type State } from "../engine";
import { money, signedMoney } from "../ui/format";
import { CompanyCard } from "./PlayerCard";
import { valueAfter, type RecapModel } from "./recapBeats";
import { SlotMachines } from "./Slots";
import { coin, pop } from "./sound";

/**
 * The recap, one beat at a time: the beat's icon pops up in the middle, drops onto every
 * company it hits, and each hit company's value counts up or down. At the end the cards
 * slide into their new order.
 */
export function RecapTv({
  model,
  state,
  revealed,
}: {
  model: RecapModel;
  state: State;
  revealed: number;
}) {
  const { beats } = model;
  const finished = revealed > beats.length;
  const current = !finished && revealed > 0 ? beats[revealed - 1] : undefined;
  const label = current ? recapLabel(current.kind, current.note) : null;

  // Slot machines play before their money lands.
  const [slotsDone, setSlotsDone] = useState<number | null>(null);
  const playingSlots = current?.kind === "slots" && slotsDone !== revealed;
  const landed = playingSlots ? revealed - 1 : Math.min(revealed, beats.length);
  const worth = valueAfter(model, landed);
  const hit = current && !playingSlots ? current : undefined;
  const slotSpins = state.moments.flatMap((m) =>
    m.kind === "slots" && m.round === state.round ? [m] : [],
  );
  const endSlots = useCallback(() => {
    setSlotsDone(revealed);
  }, [revealed]);

  const beat = label ? revealed : -1;
  useEffect(() => {
    if (beat >= 0) pop();
  }, [beat]);

  const ids = Object.keys(model.from);
  const startRank = rankOf(model.from);
  const endRank = rankOf(model.to);
  const order = [...ids].sort((a, b) =>
    finished ? (endRank[a] ?? 0) - (endRank[b] ?? 0) : (startRank[a] ?? 0) - (startRank[b] ?? 0),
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
      <div className="tv-companies">
        {order.map((id) => {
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
          const rankChange = (startRank[id] ?? 0) - (endRank[id] ?? 0);
          return (
            <div key={id} ref={flip(id)} className="flip">
              <CompanyCard
                state={state}
                id={id}
                className={entry ? `hit ${entry.amount >= 0 ? "hit-good" : "hit-bad"}` : ""}
              >
                <div className="tv-money">
                  <CountUp value={value} />
                  {finished && rankChange !== 0 && (
                    <span className={rankChange > 0 ? "good" : "bad"}>
                      {" "}
                      {rankChange > 0 ? "▲" : "▼"}
                      {Math.abs(rankChange)}
                    </span>
                  )}
                </div>
                <div className="small">
                  This round{" "}
                  <span className={change >= 0 ? "good" : "bad"}>{signedMoney(change)}</span>
                </div>
                {entry && entry.playerIds.length > 0 && (
                  <div className="small muted">
                    {entry.playerIds.map((p) => state.players[p]?.name).join(", ")}
                  </div>
                )}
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
              </CompanyCard>
            </div>
          );
        })}
      </div>
      <Highlights model={model} state={state} shown={finished} />
      {playingSlots && slotSpins.length > 0 && (
        <SlotMachines state={state} spins={slotSpins} onDone={endSlots} />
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

/** Takes its space from the start, so the cards do not move when it shows. */
function Highlights({ model, state, shown }: { model: RecapModel; state: State; shown: boolean }) {
  const changes = Object.keys(model.to)
    .map((id) => ({ id, delta: (model.to[id] ?? 0) - (model.from[id] ?? 0) }))
    .sort((a, b) => b.delta - a.delta);
  const best = changes[0];
  const worst = changes[changes.length - 1];
  const name = (id: string) => state.companies[id]?.name ?? id;
  const smirnoff = state.ledger
    .filter((e) => e.round === state.round && e.kind === "status" && e.note === "alcoholic")
    .sort((a, b) => a.amount - b.amount)[0];
  return (
    <div className={`highlights ${shown ? "" : "waiting"}`}>
      {best && best.delta > 0 && (
        <span>
          📈 Biggest win: {name(best.id)} {signedMoney(best.delta)}
        </span>
      )}
      {worst && worst !== best && worst.delta < 0 && (
        <span>
          📉 Biggest loss: {name(worst.id)} {signedMoney(worst.delta)}
        </span>
      )}
      {smirnoff && (
        <span>
          🍾 Most on Smirnoff Ice: {state.players[smirnoff.playerId ?? ""]?.name}{" "}
          {money(-smirnoff.amount)}
        </span>
      )}
    </div>
  );
}
