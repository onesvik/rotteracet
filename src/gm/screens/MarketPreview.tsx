import { partLabels } from "../../content/news";
import { PRICE_PARTS, previewMarket, stockIds, type Nudge } from "../../engine";
import { Card, CompanyName } from "../widgets";
import { signedPercent, stockPrice } from "../../ui/format";
import { useGame } from "../context";

const NUDGES: { value: Nudge | null; label: string }[] = [
  { value: null, label: "Auto" },
  { value: "boom", label: "🚀 Boom" },
  { value: "crash", label: "💥 Crash" },
  { value: "flat", label: "➖ Flat" },
];

/**
 * The GM's secret view of this round's coming moves, with what is known so far (the
 * activity part fills in once it is played), and a nudge per company's stock.
 */
export function MarketPreview() {
  const { state, available, dispatch } = useGame();
  const preview = previewMarket(state);
  return (
    <Card className="secret" title="📈 Coming market (only you see this)">
      <ul className="preview-list">
        {stockIds(state).map((t) => {
          const move = preview[t];
          if (!move) return null;
          const { from, to, parts } = move;
          const change = to / from - 1;
          const nudge = state.nudges[t] ?? null;
          return (
            <li key={t} className="preview-row">
              <span>
                <CompanyName state={state} id={t} />
                <br />
                <small className="muted">
                  {PRICE_PARTS.filter((p) => Math.abs(parts[p]) >= 0.005)
                    .map((p) => `${partLabels[p]} ${signedPercent(parts[p])}`)
                    .join(" · ") || "No moves yet"}
                </small>
              </span>
              <span className="preview-move">
                {stockPrice(from)} → {stockPrice(to)}{" "}
                <strong className={change >= 0 ? "good" : "bad"}>{signedPercent(change)}</strong>
              </span>
              {available.nudgeOpen && (
                <div className="segmented">
                  {NUDGES.map((n) => (
                    <button
                      key={n.label}
                      type="button"
                      className={nudge === n.value ? "on" : ""}
                      onClick={() => dispatch({ type: "nudge", stock: t, nudge: n.value })}
                    >
                      {n.label}
                    </button>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
