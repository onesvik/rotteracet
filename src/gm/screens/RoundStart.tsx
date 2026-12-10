import { roundTypes } from "../../content/rounds";
import { stocks } from "../../content/stocks";
import {
  currentRecord,
  currentType,
  previewMarket,
  ROUND_TYPES,
  type RoundType,
} from "../../engine";
import { useGame } from "../context";
import { Card, PlayerName } from "../widgets";
import { ActivityName } from "./Activity";
import { MarketPreview } from "./MarketPreview";

export function RoundStart({ live }: { live: boolean }) {
  const { state, available, dispatch } = useGame();
  const record = currentRecord(state);
  const type = currentType(state);
  const preview = previewMarket(state);
  const scandals = state.moments.filter((m) => m.kind === "scandal" && m.round === state.round);
  return (
    <>
      <Card title="Round type">
        {live && available.roundTypeOpen ? (
          <select
            value={type}
            onChange={(e) =>
              dispatch({
                type: "setRoundType",
                round: state.round,
                roundType: e.target.value as RoundType,
              })
            }
          >
            {ROUND_TYPES.map((t) => (
              <option key={t} value={t}>
                {roundTypes[t].emoji} {roundTypes[t].label}
              </option>
            ))}
          </select>
        ) : (
          <strong>
            {roundTypes[type].emoji} {roundTypes[type].label}
          </strong>
        )}
        <p className="muted">{roundTypes[type].about}</p>
      </Card>
      {live && <ActivityName key={state.round} withMode />}
      <Card title="🗞️ Newspaper">
        {scandals.map((m, i) =>
          m.kind === "scandal" ? (
            <p key={i}>
              <strong>SCANDAL:</strong> <PlayerName state={state} id={m.playerId} /> paid hush money
              to hide a secret baby.
            </p>
          ) : null,
        )}
        <ul className="plain">
          {record.rumours.map((r) => {
            const up = preview[r.ticker].to >= preview[r.ticker].from;
            const right = (r.direction === "up") === up;
            return (
              <li key={r.ticker}>
                {stocks[r.ticker].emoji} {r.text}{" "}
                <small className={right ? "good" : "bad"}>
                  ({r.direction === "up" ? "↑" : "↓"} {right ? "true" : "false"} with the current
                  moves)
                </small>
              </li>
            );
          })}
        </ul>
      </Card>
      {live && <MarketPreview />}
    </>
  );
}
