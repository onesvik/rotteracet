import { offices } from "../content/rounds";
import { statusInfo } from "../content/wheel";
import { careerPoints, leaderboard, members, mvpRace, type State, type StatusId } from "../engine";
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

/** The sidebar: companies by value with their members, then the MVP race. */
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
      <Card title="MVP race">
        <ol className="board">
          {mvpRace(state).map((s) => {
            const p = state.players[s.playerId];
            if (!p) return null;
            return (
              <li key={p.id}>
                <span className="rank">{s.rank}</span>
                <Avatar avatar={p.avatar} size="1.3em" />
                <span className="grow">{p.name}</span>
                <span className="num">{careerPoints(state, p.id)} pts</span>
              </li>
            );
          })}
        </ol>
      </Card>
    </>
  );
}
