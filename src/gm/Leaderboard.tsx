import { statusInfo } from "../content/wheel";
import { gymActive, leaderboard, STATUSES, type State } from "../engine";
import { money } from "../ui/format";
import { Card } from "./widgets";
import { CompanyName } from "../ui/CompanyName";

export function Statuses({ state, id }: { state: State; id: string }) {
  const p = state.players[id];
  if (!p) return null;
  const held = STATUSES.filter((s) => p.statuses[s]);
  const gym = gymActive(state, id);
  if (held.length === 0 && !p.immune && !gym) return null;
  return (
    <span className="statuses">
      {held.map((status) => (
        <span key={status} title={statusInfo[status].label}>
          {statusInfo[status].emoji}
        </span>
      ))}
      {gym && <span title="Gym arc: pays the team for a few rounds">💪</span>}
      {p.immune && <span title="Immune to the next bad spin">🛡️</span>}
    </span>
  );
}

/** The sidebar: teams by cash. */
export function Leaderboard({ state }: { state: State }) {
  return (
    <>
      <Card title="Standings">
        <ol className="board">
          {leaderboard(state).map((s) => {
            const c = state.companies[s.companyId];
            if (!c) return null;
            return (
              <li key={c.id} className="company-row">
                <span className="rank">{s.rank}</span>
                <strong className="grow">
                  <CompanyName company={c} />
                </strong>
                <span className={`num ${c.cash < 0 ? "bad" : ""}`}>{money(s.value)}</span>
              </li>
            );
          })}
        </ol>
      </Card>
    </>
  );
}
