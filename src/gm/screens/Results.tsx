import { businesses } from "../../content/businesses";
import { recapLabel } from "../../content/recap";
import { pointSources, tiers } from "../../content/rounds";
import {
  activePlayers,
  careerPoints,
  currentRecord,
  leaderboard,
  mvpRace,
  recapSteps,
  stockIds,
  type State,
} from "../../engine";
import { money, signedMoney, signedPercent, stockPrice } from "../../ui/format";
import { useGame } from "../context";
import { Card, CompanyName, PlayerName } from "../widgets";

const companyName = (state: State, id: string) => state.companies[id]?.name ?? id;

export function Market() {
  const { state } = useGame();
  const record = currentRecord(state);
  const moves = record.moves ?? {};
  return (
    <>
      <Card title="📈 Stocks">
        <table className="table">
          <tbody>
            {stockIds(state).map((t) => {
              const move = moves[t];
              if (!move) return null;
              const change = move.to / move.from - 1;
              const holders = Object.entries(record.holderDeltas[t] ?? {});
              return (
                <tr key={t}>
                  <td>
                    <CompanyName state={state} id={t} />
                  </td>
                  <td className="num">
                    {stockPrice(move.from)} → {stockPrice(move.to)}
                  </td>
                  <td className={`num ${change >= 0 ? "good" : "bad"}`}>{signedPercent(change)}</td>
                  <td className="small">
                    {holders
                      .map(([id, delta]) => `${companyName(state, id)} ${signedMoney(delta)}`)
                      .join(" · ")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      {Object.keys(record.payouts).length > 0 && (
        <Card title="💼 Positions sold">
          <ul className="plain">
            {Object.entries(record.payouts).map(([id, payout]) => {
              const delta = Object.values(record.holderDeltas).reduce(
                (sum, d) => sum + (d[id] ?? 0),
                0,
              );
              return (
                <li key={id}>
                  <CompanyName state={state} id={id} />{" "}
                  <span className={delta >= 0 ? "good" : "bad"}>{signedMoney(delta)}</span>,{" "}
                  {money(payout)} back in cash
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      {record.businessOutcomes.length > 0 && (
        <Card title="🥙 Side businesses">
          <ul className="plain">
            {record.businessOutcomes.map((o) => (
              <li key={o.businessId}>
                {businesses[o.type].emoji} <CompanyName state={state} id={o.companyId} />:{" "}
                {o.outcome === "income" && <span className="good">💰 {money(o.amount)}</span>}
                {o.outcome === "quiet" && <span className="muted">😐 quiet</span>}
                {o.outcome === "bankrupt" && (
                  <span className="bad">
                    💥 bankrupt, {money(-o.amount)} of value lost. {o.reason}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

export function Recap() {
  const { state } = useGame();
  const record = currentRecord(state);
  const nameOf = (id: string) => state.players[id]?.name ?? id;
  return (
    <>
      <Card title="💸 What the round did to each company's money">
        <table className="table">
          <tbody>
            {recapSteps(state, state.round).map((step, i) => {
              const { emoji, label } = recapLabel(step.kind, step.note);
              return (
                <tr key={i}>
                  <td>
                    {emoji} {label}
                  </td>
                  <td className="small">
                    {step.entries.map((e) => (
                      <span key={e.companyId} className={e.amount >= 0 ? "good" : "bad"}>
                        {companyName(state, e.companyId)}
                        {e.playerIds.length > 0 && ` (${e.playerIds.map(nameOf).join(", ")})`}{" "}
                        {signedMoney(e.amount)}{" "}
                      </span>
                    ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      <Card title="💰 Revenue">
        <ul className="plain">
          {Object.entries(record.revenue).map(([id, revenue]) => (
            <li key={id}>
              <CompanyName state={state} id={id} />: {money(revenue)}
              {record.companyPlaces[id] !== undefined && (
                <span className="muted"> (place {record.companyPlaces[id]} in the activity)</span>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

export function Standings() {
  const { state } = useGame();
  const record = currentRecord(state);
  const points = state.points.filter((e) => e.round === state.round);
  const tierChanges = state.moments.filter(
    (m) => m.kind === "tierChange" && m.round === state.round,
  );
  return (
    <>
      <Card title="📈 Value growth this round">
        <ul className="plain">
          {Object.entries(record.growth)
            .sort(([, a], [, b]) => b - a)
            .map(([id, growth]) => (
              <li key={id}>
                <CompanyName state={state} id={id} />{" "}
                <span className={growth >= 0 ? "good" : "bad"}>{signedPercent(growth)}</span>
              </li>
            ))}
        </ul>
      </Card>
      <Card title="🏅 Career points this round">
        <table className="table">
          <tbody>
            {activePlayers(state).map((p) => {
              const mine = points.filter((e) => e.playerId === p.id);
              const total = mine.reduce((sum, e) => sum + e.amount, 0);
              return (
                <tr key={p.id}>
                  <td>
                    <PlayerName state={state} id={p.id} />
                  </td>
                  <td className="num">{total > 0 ? `+${total}` : total}</td>
                  <td className="small muted">
                    {mine.map((e) => `${pointSources[e.source].emoji} ${e.amount}`).join(" · ")}
                  </td>
                  <td className="num">{careerPoints(state, p.id)} total</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      {tierChanges.length > 0 && (
        <Card title="🚀 Tier changes">
          <ul className="plain">
            {tierChanges.map((m, i) =>
              m.kind === "tierChange" ? (
                <li key={i}>
                  <CompanyName state={state} id={m.companyId} /> {tiers[m.from].emoji}{" "}
                  {tiers[m.from].label} → {tiers[m.to].emoji} {tiers[m.to].label}
                </li>
              ) : null,
            )}
          </ul>
        </Card>
      )}
    </>
  );
}

export function End({ onExit }: { onExit: () => void }) {
  const { state } = useGame();
  return (
    <>
      <Card
        title="🏁 Final standings"
        actions={
          <button type="button" className="primary" onClick={onExit}>
            Back to start
          </button>
        }
      >
        <ol className="plain">
          {leaderboard(state).map((s) => (
            <li key={s.companyId}>
              <strong>{s.rank}.</strong> <CompanyName state={state} id={s.companyId} />{" "}
              {money(s.value)}
            </li>
          ))}
        </ol>
      </Card>
      <Card title="🏅 MVP">
        <ol className="plain">
          {mvpRace(state).map((s) => (
            <li key={s.playerId}>
              <strong>{s.rank}.</strong> <PlayerName state={state} id={s.playerId} /> {s.points}{" "}
              points{" "}
              <small className="muted">
                {state.players[s.playerId]?.trophies.length ?? 0} trophies
              </small>
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}
