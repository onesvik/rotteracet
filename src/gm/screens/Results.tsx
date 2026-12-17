import { businesses } from "../../content/businesses";
import { recapLabel } from "../../content/recap";
import { tiers } from "../../content/rounds";
import {
  allCompanies,
  ceoCrisis,
  ceoVsMarket,
  currentRecord,
  forbesPay,
  leaderboard,
  recapSteps,
  stockIds,
  type State,
} from "../../engine";
import { money, signedMoney, signedPercent, stockPrice } from "../../ui/format";
import { groupOutcomes, outcomeKey } from "../../ui/outcomes";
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
          <thead>
            <tr>
              <th>Stock</th>
              <th className="num">Price</th>
              <th className="num">Move</th>
              <th>Positions in it</th>
            </tr>
          </thead>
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
      <div className="card-pair">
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
              {groupOutcomes(record.businessOutcomes, true).map((o) => (
                <li key={outcomeKey(o)}>
                  {businesses[o.type].emoji} <CompanyName state={state} id={o.companyId} />
                  {o.count > 1 && <span className="muted"> ×{o.count}</span>}:{" "}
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
      </div>
    </>
  );
}

/** Each step of the recap as a row, each company as a column, and what it all added up to. */
export function Recap() {
  const { state } = useGame();
  const record = currentRecord(state);
  const nameOf = (id: string) => state.players[id]?.name ?? id;
  const companies = allCompanies(state);
  const steps = recapSteps(state, state.round);
  const total = (id: string) =>
    steps.reduce(
      (sum, step) => sum + (step.entries.find((e) => e.companyId === id)?.amount ?? 0),
      0,
    );
  return (
    <Card title="💸 What the round did to each company's money">
      <table className="table recap-table">
        <thead>
          <tr>
            <th>Item</th>
            {companies.map((c) => (
              <th key={c.id} className="num">
                <CompanyName state={state} id={c.id} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {steps.map((step, i) => {
            const { emoji, label } = recapLabel(step.kind, step.note);
            return (
              <tr key={i}>
                <td>
                  {emoji} {label}
                </td>
                {companies.map((c) => {
                  const entry = step.entries.find((e) => e.companyId === c.id);
                  const place = record.companyPlaces[c.id];
                  return (
                    <td key={c.id} className="num">
                      {entry ? (
                        <span className={entry.amount >= 0 ? "good" : "bad"}>
                          {signedMoney(entry.amount)}
                        </span>
                      ) : (
                        <span className="muted">–</span>
                      )}
                      {entry && entry.playerIds.length > 0 && (
                        <small className="muted">{entry.playerIds.map(nameOf).join(", ")}</small>
                      )}
                      {entry && step.kind === "revenue" && place !== undefined && (
                        <small className="muted">place {place} in the activity</small>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th>Total</th>
            {companies.map((c) => (
              <td key={c.id} className="num">
                <strong className={total(c.id) >= 0 ? "good" : "bad"}>
                  {signedMoney(total(c.id))}
                </strong>
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </Card>
  );
}

/** One row per company, best growth first: its growth, its CEO against the market, its tier. */
export function Standings() {
  const { state } = useGame();
  const record = currentRecord(state);
  const growth = (id: string) => record.growth[id] ?? 0;
  const companies = allCompanies(state).sort((a, b) => growth(b.id) - growth(a.id));
  return (
    <Card title="📈 This round">
      <table className="table">
        <thead>
          <tr>
            <th>Company</th>
            <th className="num">Value growth</th>
            <th>
              CEO vs the market{" "}
              <small className="muted">
                (crisis at {signedPercent(-state.balance.ceo.crisisDrop)})
              </small>
            </th>
            <th>Tier</th>
          </tr>
        </thead>
        <tbody>
          {companies.map((c) => {
            const vsMarket = ceoVsMarket(state, c);
            const change = state.moments.find(
              (m) => m.kind === "tierChange" && m.round === state.round && m.companyId === c.id,
            );
            return (
              <tr key={c.id}>
                <td>
                  <CompanyName state={state} id={c.id} />
                </td>
                <td className={`num ${growth(c.id) >= 0 ? "good" : "bad"}`}>
                  {signedPercent(growth(c.id))}
                </td>
                <td>
                  {c.ceoId ? <PlayerName state={state} id={c.ceoId} /> : "no CEO"}{" "}
                  <span className={vsMarket >= 0 ? "good" : "bad"}>{signedPercent(vsMarket)}</span>
                  {ceoCrisis(c) && <span className="bad"> · 🚨 crisis</span>}
                  {c.forbes !== null && (
                    <span className="bad"> · 📰 Forbes pay {money(forbesPay(state, c))} next</span>
                  )}
                </td>
                <td>
                  {change?.kind === "tierChange" ? (
                    <strong>
                      {tiers[change.from].emoji} → {tiers[change.to].emoji} {tiers[change.to].label}
                    </strong>
                  ) : (
                    <span className="muted">
                      {tiers[c.tier].emoji} {tiers[c.tier].label}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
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
    </>
  );
}
