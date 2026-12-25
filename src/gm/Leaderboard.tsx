import { statusInfo } from "../content/wheel";
import { leaderboard, members, STATUSES, type State } from "../engine";
import { Avatar } from "../ui/Avatar";
import { money } from "../ui/format";
import { Card } from "./widgets";
import { CompanyName } from "../ui/CompanyName";

export function Statuses({ state, id }: { state: State; id: string }) {
  const p = state.players[id];
  if (!p) return null;
  const held = STATUSES.filter((s) => p.statuses[s]);
  if (held.length === 0 && !p.immune) return null;
  return (
    <span className="statuses">
      {held.map((status) => (
        <span key={status} title={statusInfo[status].label}>
          {statusInfo[status].emoji}
        </span>
      ))}
      {p.immune && <span title="Immune to the next bad spin">🛡️</span>}
    </span>
  );
}

/** The sidebar: teams by cash with their members. */
export function Leaderboard({ state }: { state: State }) {
  return (
    <>
      <Card title="Teams">
        <ol className="board">
          {leaderboard(state).map((s) => {
            const c = state.companies[s.companyId];
            if (!c) return null;
            return (
              <li key={c.id} className="company-row">
                <span className="rank">{s.rank}</span>
                <span className="grow">
                  <strong>
                    <CompanyName company={c} />
                  </strong>
                  <br />
                  {members(state, c.id).map((p) => (
                    <span key={p.id} className="member" title={p.name}>
                      <Avatar avatar={p.avatar} /> {p.name} <Statuses state={state} id={p.id} />
                    </span>
                  ))}
                </span>
                <span className={`num ${c.cash < 0 ? "bad" : ""}`}>{money(s.value)}</span>
              </li>
            );
          })}
        </ol>
      </Card>
    </>
  );
}
