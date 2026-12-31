import { recapLabel } from "../../content/recap";
import { roundTypes } from "../../content/rounds";
import {
  allCompanies,
  currentRecord,
  currentType,
  leaderboard,
  recapSteps,
  ROUND_TYPES,
} from "../../engine";
import { money, quarter, signedMoney } from "../../ui/format";
import { useGame } from "../context";
import { Card, CompanyName, ConfirmButton } from "../widgets";
import { ActivityInput } from "./Activity";

/** The GM picks what the next round is, or ends the game here. */
export function NextRound() {
  const { state, dispatch } = useGame();
  if (currentType(state) === "final") {
    return (
      <Card title="🏁 That was the final round">
        <p className="muted">The game ends when you go on: the team with the most cash wins.</p>
      </Card>
    );
  }
  const next = state.round + 1;
  const type = state.roundTypes[next] ?? "standard";
  return (
    <Card
      title={`⏭️ Next round: ${quarter(next)}`}
      actions={
        <ConfirmButton
          className="danger"
          confirm="End it now"
          onConfirm={() => {
            dispatch({ type: "endGame" });
          }}
        >
          🏁 End the game here
        </ConfirmButton>
      }
    >
      <div className="segmented">
        {ROUND_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            className={t === type ? "on" : ""}
            aria-pressed={t === type}
            onClick={() => {
              if (t !== type) dispatch({ type: "setRoundType", round: next, roundType: t });
            }}
          >
            {roundTypes[t].emoji} {roundTypes[t].label}
          </button>
        ))}
      </div>
      <p className="muted small">{roundTypes[type].about}</p>
      <label>
        Activity
        <ActivityInput key={next} next />
      </label>
    </Card>
  );
}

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
