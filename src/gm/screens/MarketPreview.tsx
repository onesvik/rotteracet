import { stocks } from "../../content/stocks";
import { previewMarket, TICKERS, type Nudge } from "../../engine";
import { signedPercent, stockPrice } from "../../ui/format";
import { useGame } from "../context";
import { Card } from "../widgets";

const NUDGES: { value: Nudge | null; label: string }[] = [
  { value: null, label: "Auto" },
  { value: "boom", label: "🚀 Boom" },
  { value: "crash", label: "💥 Crash" },
  { value: "flat", label: "➖ Flat" },
];

/** The GM's secret view of this round's coming moves, with a nudge per stock. */
export function MarketPreview() {
  const { state, available, dispatch } = useGame();
  const preview = previewMarket(state);
  return (
    <Card title="📈 Coming market moves (only you see this)">
      <table className="table">
        <tbody>
          {TICKERS.map((t) => {
            const { from, to } = preview[t];
            const change = to / from - 1;
            const nudge = state.nudges[t] ?? null;
            return (
              <tr key={t}>
                <td>
                  {stocks[t].emoji} <strong>{t}</strong>{" "}
                  <small className="muted">{stocks[t].name}</small>
                </td>
                <td className="num">{stockPrice(from)}</td>
                <td className="num">→ {stockPrice(to)}</td>
                <td className={`num ${change >= 0 ? "good" : "bad"}`}>{signedPercent(change)}</td>
                {available.nudgeOpen && (
                  <td>
                    <div className="segmented">
                      {NUDGES.map((n) => (
                        <button
                          key={n.label}
                          type="button"
                          className={nudge === n.value ? "on" : ""}
                          onClick={() => dispatch({ type: "nudge", ticker: t, nudge: n.value })}
                        >
                          {n.label}
                        </button>
                      ))}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
