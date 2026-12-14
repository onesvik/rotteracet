import { offices } from "../content/rounds";
import { statusInfo } from "../content/wheel";
import { ceoCrisis, leaderboard, members, type State, type StatusId } from "../engine";
import { Avatar } from "../ui/Avatar";
import { money } from "../ui/format";
import { Card } from "./widgets";
import { CompanyName } from "../ui/CompanyName";

export function Statuses({ state, id }: { state: State; id: string }) {
  const p = state.players[id];
  if (!p) return null;
  const entries = Object.entries(p.statuses) as [StatusId, { level: number }][];
  if (entries.length === 0 && !p.immune) return null;
  return (
    <span className="statuses">
      {entries.map(([status, s]) => (
        <span key={status} title={statusInfo[status].label}>
          {statusInfo[status].emoji}
          {s.level > 1 && <sub>{s.level}</sub>}
        </span>
      ))}
      {p.immune && <span title="Immune to the next bad spin">🛡️</span>}
    </span>
  );
}

/** The sidebar: companies by value with their members. */
export function Leaderboard({ state }: { state: State }) {
  return (
    <>
      <Card title="Companies">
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
                  </strong>{" "}
                  <small className="muted">{offices[c.office].emoji}</small>
                  {ceoCrisis(c) && <small className="bad"> 🚨 CEO crisis</small>}
                  {c.forbes !== null && <small className="bad"> 📰 Forbes CEO</small>}
                  <br />
                  {members(state, c.id).map((p) => (
                    <span key={p.id} className="member" title={p.name}>
                      {c.ceoId === p.id && "👑"}
                      <Avatar avatar={p.avatar} /> {p.name} <Statuses state={state} id={p.id} />
                    </span>
                  ))}
                </span>
                <span className="num">
                  {money(s.value)}
                  <br />
                  <small className={c.cash < 0 ? "bad" : "muted"}>cash {money(c.cash)}</small>
                </span>
              </li>
            );
          })}
        </ol>
      </Card>
    </>
  );
}
