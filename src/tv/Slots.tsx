import { useEffect, useState } from "react";
import { slotCombos } from "../content/wheel";
import type { Moment, SlotCombo, State } from "../engine";
import { Avatar } from "../ui/Avatar";
import { signedMoney } from "../ui/format";
import { SLOT_MS } from "./recapBeats";
import { RESULT_INDEX, slotFaces, slotStrip } from "./slotFaces";
import { clunk, reveal, tick } from "./sound";

type SlotsMoment = Extract<Moment, { kind: "slots" }>;

/** Symbol height in em; matches .slot-reel in tv.css. */
const SYMBOL_EM = 1.6;
/** When each reel stops, left to right. */
const STOP_MS = [2400, 3500, 4800];
const RESULT_MS = 5200;
/** The machine slides in before its reels start. */
const ENTER_MS = 900;

/** How a combination looks when it lands: lost, won, or the jackpot. */
function outcome(combo: SlotCombo, amount: number): "loss" | "win" | "jackpot" {
  if (combo === "jackpot") return "jackpot";
  return amount > 0 ? "win" : "loss";
}

/** Every gambler's spin, one after another. */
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
  const faces = slotFaces(state.seed, spin.round, spin.playerId, spin.combo);
  const strips = faces.map((face, i) => slotStrip(state.seed, spin.round, spin.playerId, i, face));
  const [rolling, setRolling] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let ticker: ReturnType<typeof setInterval> | undefined;
    const timers = [
      setTimeout(() => {
        setRolling(true);
        ticker = setInterval(tick, 90);
      }, ENTER_MS),
      ...STOP_MS.map((ms, i) =>
        setTimeout(() => {
          clunk();
          if (i === STOP_MS.length - 1) clearInterval(ticker);
        }, ENTER_MS + ms),
      ),
      setTimeout(() => {
        setDone(true);
        const result = outcome(spin.combo, spin.amount);
        reveal(result === "jackpot" ? "gold" : result === "win" ? "pink" : "grey");
      }, ENTER_MS + RESULT_MS),
    ];
    return () => {
      clearInterval(ticker);
      timers.forEach(clearTimeout);
    };
  }, [spin]);

  const kind = outcome(spin.combo, spin.amount);
  const label = slotCombos[spin.combo].label;
  const result =
    kind === "jackpot"
      ? `${label}! ${signedMoney(spin.amount)}`
      : `${label}: ${signedMoney(spin.amount)}`;
  const total = state.balance.slots.reduce((sum, c) => sum + c.weight, 0);

  return (
    <div className="machine-wrap">
      <div className={`machine ${done ? `result-${kind}` : ""}`}>
        <div className="machine-head">
          {p && <Avatar avatar={p.avatar} size="1.6em" />}
          <strong>{p?.name}</strong>
          <span className="muted">
            plays with {state.companies[spin.companyId]?.name}&apos;s money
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
      <table className="paytable">
        <tbody>
          {state.balance.slots.map((c) => (
            <tr key={c.combo} className={done && c.combo === spin.combo ? "hit" : ""}>
              <td>{slotCombos[c.combo].reels}</td>
              <td>{slotCombos[c.combo].label}</td>
              <td className={c.amount > 0 ? "good" : "bad"}>{signedMoney(c.amount)}</td>
              <td className="muted">{Math.round((c.weight / total) * 100)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
