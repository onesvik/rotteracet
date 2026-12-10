import { roundTypes } from "../../content/rounds";
import { currentType, ROUND_TYPES, type RoundType } from "../../engine";
import { headlines } from "../../ui/news";
import { useGame } from "../context";
import { Card, PlayerName } from "../widgets";
import { ActivityName } from "./Activity";
import { MarketPreview } from "./MarketPreview";

export function RoundStart({ live }: { live: boolean }) {
  const { state, available, dispatch } = useGame();
  const type = currentType(state);
  const news = headlines(state, state.round - 1);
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
          {news.map((h) => (
            <li key={h.companyId} className={h.change >= 0 ? "good" : "bad"}>
              {h.text}
            </li>
          ))}
          {news.length === 0 && <li className="muted">No market news before the first round.</li>}
        </ul>
      </Card>
      {live && <MarketPreview />}
    </>
  );
}
