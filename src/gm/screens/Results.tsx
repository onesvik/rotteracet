import { businesses } from "../../content/businesses";
import { recapLabel } from "../../content/recap";
import { titleFor } from "../../content/titles";
import { stocks } from "../../content/stocks";
import {
  activePlayers,
  currentRecord,
  leaderboard,
  recapSteps,
  TICKERS,
  type State,
} from "../../engine";
import { money, signedMoney, signedPercent, stockPrice } from "../../ui/format";
import { useGame } from "../context";
import { Card, PlayerName } from "../widgets";

const nameOf = (state: State, id: string) => state.players[id]?.name ?? id;

export function Market() {
  const { state } = useGame();
  const record = currentRecord(state);
  const moves = record.moves ?? {};
  return (
    <>
      <Card title="📈 Stocks">
        <table className="table">
          <tbody>
            {TICKERS.map((t) => {
              const move = moves[t];
              if (!move) return null;
              const change = move.to / move.from - 1;
              const holders = Object.entries(record.holderDeltas[t] ?? {});
              return (
                <tr key={t}>
                  <td>
                    {stocks[t].emoji} <strong>{t}</strong>
                  </td>
                  <td className="num">
                    {stockPrice(move.from)} → {stockPrice(move.to)}
                  </td>
                  <td className={`num ${change >= 0 ? "good" : "bad"}`}>{signedPercent(change)}</td>
                  <td className="small">
                    {holders
                      .map(([id, delta]) => `${nameOf(state, id)} ${signedMoney(delta)}`)
                      .join(" · ")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      {record.businessOutcomes.length > 0 && (
        <Card title="🥙 Side businesses">
          <ul className="plain">
            {record.businessOutcomes.map((o) => (
              <li key={o.businessId}>
                {businesses[o.type].emoji} <PlayerName state={state} id={o.playerId} />:{" "}
                {o.outcome === "income" && <span className="good">💰 {money(o.amount)}</span>}
                {o.outcome === "quiet" && <span className="muted">😐 quiet</span>}
                {o.outcome === "bankrupt" && (
                  <span className="bad">
                    💥 bankrupt, {money(-o.amount)} lost. {o.reason}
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
  return (
    <>
      <Card title="💸 What the round did to everyone's money">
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
                      <span key={e.playerId} className={e.amount >= 0 ? "good" : "bad"}>
                        {nameOf(state, e.playerId)} {signedMoney(e.amount)}{" "}
                      </span>
                    ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      <Card title="🏢 Companies">
        <ul className="plain">
          {Object.entries(record.companyResults).map(([id, r]) => (
            <li key={id}>
              <strong>{state.companies[id]?.name}</strong>: revenue {money(r.revenue)}, salaries{" "}
              {money(r.salariesPaid)}
              {r.salariesPaid < r.salariesDue && (
                <span className="bad"> (cut; {money(r.salariesDue)} was due)</span>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

export function Career() {
  const { state } = useGame();
  const record = currentRecord(state);
  const roles = state.moments.filter(
    (m) =>
      (m.kind === "newCeo" || m.kind === "newCSuite") &&
      m.round === state.round &&
      m.screen === "career",
  );
  return (
    <>
      <Card title="🪜 XP this round">
        <table className="table">
          <tbody>
            {activePlayers(state).map((p) => {
              const c = record.career[p.id];
              if (!c) return null;
              return (
                <tr key={p.id}>
                  <td>
                    <PlayerName state={state} id={p.id} />
                  </td>
                  <td className={`num ${c.xpGain >= 0 ? "good" : "bad"}`}>
                    {c.xpGain >= 0 ? "+" : ""}
                    {c.xpGain} XP
                  </td>
                  <td>
                    Lvl {c.levelBefore}
                    {c.levelAfter !== c.levelBefore && <> → {c.levelAfter}</>}{" "}
                    <small className="muted">{titleFor(c.levelAfter)}</small>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      {roles.length > 0 && (
        <Card title="👔 New roles">
          <ul className="plain">
            {roles.map((m, i) =>
              m.kind === "newCeo" || m.kind === "newCSuite" ? (
                <li key={i}>
                  <PlayerName state={state} id={m.playerId} /> is now{" "}
                  {m.kind === "newCeo" ? "CEO" : m.title} of {state.companies[m.companyId]?.name}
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
          <li key={s.playerId}>
            <strong>{s.rank}.</strong> <PlayerName state={state} id={s.playerId} />{" "}
            {money(s.netWorth)}{" "}
            <small className="muted">
              {state.players[s.playerId]?.trophies.length ?? 0} trophies
            </small>
          </li>
        ))}
      </ol>
    </Card>
  );
}
