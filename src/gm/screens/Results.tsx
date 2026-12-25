import { recapLabel } from "../../content/recap";
import { allCompanies, currentRecord, leaderboard, recapSteps } from "../../engine";
import { money, signedMoney } from "../../ui/format";
import { useGame } from "../context";
import { Card, CompanyName } from "../widgets";

/** Each step of the results as a row, each team as a column, and what it all added up to. */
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
    <Card title="💸 What the round did to each team's money">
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
                      {entry && step.kind === "prize" && place !== undefined && (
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
