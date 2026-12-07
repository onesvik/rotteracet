import { useEffect, useState } from "react";
import type { Moment, State } from "../engine";
import { Avatar } from "../ui/Avatar";
import { money, signedMoney } from "../ui/format";
import { SLOT_MS } from "./recapBeats";
import { RESULT_INDEX, slotFaces, slotStrip } from "./slotFaces";
import { clunk, reveal, tick } from "./sound";

type SlotsMoment = Extract<Moment, { kind: "slots" }>;

/** Symbol height in em; matches .slot-reel in tv.css. */
const SYMBOL_EM = 1.6;
/** When each reel stops, left to right. */
const STOP_MS = [1400, 2000, 2700];
const RESULT_MS = 3000;

/** Every gambling addict's forced spin, one after another. */
export function SlotMachines({
  state,
  spins,
  onDone,
}: {
  state: State;
  spins: SlotsMoment[];
  onDone: () => void;
}) {
  const [index, setIndex] = useState(0);
  const spin = spins[index];
  useEffect(() => {
    const timer = setTimeout(() => {
      if (index + 1 >= spins.length) onDone();
      else setIndex(index + 1);
    }, SLOT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [index, spins.length, onDone]);
  if (!spin) return null;
  return (
    <div className="slots-layer">
      <Machine key={index} state={state} spin={spin} />
    </div>
  );
}

function Machine({ state, spin }: { state: State; spin: SlotsMoment }) {
  const p = state.players[spin.playerId];
  const faces = slotFaces(state.seed, spin.round, spin.playerId, spin.multiplier);
  const strips = faces.map((face, i) => slotStrip(state.seed, spin.round, spin.playerId, i, face));
  const [rolling, setRolling] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setRolling(true);
    });
    const ticker = setInterval(tick, 90);
    const timers = [
      ...STOP_MS.map((ms, i) =>
        setTimeout(() => {
          clunk();
          if (i === STOP_MS.length - 1) clearInterval(ticker);
        }, ms),
      ),
      setTimeout(() => {
        setDone(true);
        reveal(
          spin.multiplier >= 5
            ? "gold"
            : spin.multiplier >= 2
              ? "pink"
              : spin.multiplier >= 1
                ? "blue"
                : "grey",
        );
      }, RESULT_MS),
    ];
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(ticker);
      timers.forEach(clearTimeout);
    };
  }, [spin]);

  const net = spin.stake * (spin.multiplier - 1);
  const result =
    spin.multiplier >= 5
      ? `JACKPOT! ${signedMoney(net)}`
      : spin.multiplier >= 2
        ? `Win! ${signedMoney(net)}`
        : spin.multiplier >= 1
          ? "Money back"
          : `Lost ${money(spin.stake)}`;

  return (
    <div className={`machine ${done ? `result-x${spin.multiplier}` : ""}`}>
      <div className="machine-head">
        {p && <Avatar avatar={p.avatar} size="1.6em" />}
        <strong>{p?.name}</strong>
        <span className="muted">
          bets {money(spin.stake)} of {state.companies[spin.companyId]?.name}&apos;s money
        </span>
      </div>
      <div className="machine-reels">
        {strips.map((strip, i) => (
          <div key={i} className="slot-reel">
            <div
              className="slot-strip"
              style={{
                transform: rolling
                  ? `translateY(-${(RESULT_INDEX - 0.3) * SYMBOL_EM}em)`
                  : "translateY(0)",
                transitionDuration: `${STOP_MS[i] ?? 2000}ms`,
              }}
            >
              {strip.map((symbol, j) => (
                <span key={j}>{symbol}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className={`machine-result ${done ? "shown" : ""}`}>{done ? result : "…"}</div>
    </div>
  );
}
