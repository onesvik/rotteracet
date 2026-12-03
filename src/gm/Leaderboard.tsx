import { titleFor } from "../content/titles";
import { roles, tiers } from "../content/rounds";
import { statusInfo } from "../content/wheel";
import { companyValue, leaderboard, roleOf, type StatusId, type State } from "../engine";
import { Avatar } from "../ui/Avatar";
import { money } from "../ui/format";
import { Card } from "./widgets";

export function Statuses({ state, id }: { state: State; id: string }) {
  const p = state.players[id];
  if (!p) return null;
  const entries = Object.entries(p.statuses) as [StatusId, { level: number }][];
  if (entries.length === 0 && !p.immune && !p.viral) return null;
  return (
    <span className="statuses">
      {entries.map(([status, s]) => (
        <span key={status} title={statusInfo[status].label}>
          {statusInfo[status].emoji}
          {s.level > 1 && <sub>{s.level}</sub>}
        </span>
      ))}
      {p.viral && <span title="Viral on LinkedIn">📈</span>}
      {p.immune && <span title="Immune to the next bad spin">🛡️</span>}
    </span>
  );
}

export function Leaderboard({ state }: { state: State }) {
  const board = leaderboard(state);
  return (
    <>
      <Card title="Leaderboard">
        <ol className="board">
          {board.map((s) => {
            const p = state.players[s.playerId];
            if (!p) return null;
            const role = roleOf(state, p.id);
            return (
              <li key={p.id}>
                <span className="rank">{s.rank}</span>
                <Avatar avatar={p.avatar} size="1.6em" />
                <span className="grow">
                  <strong>{p.name}</strong> <Statuses state={state} id={p.id} />
                  <br />
                  <small className="muted">
                    Lvl {p.level} {titleFor(p.level)} · {roles[role ?? "free"]}
                  </small>
                </span>
                <span className="num">
                  {money(s.netWorth)}
                  <br />
                  <small className={p.cash < 0 ? "bad" : "muted"}>cash {money(p.cash)}</small>
                </span>
              </li>
            );
          })}
        </ol>
      </Card>
      <Card title="Companies">
        <ul className="plain">
          {Object.values(state.companies).map((c) => (
            <li key={c.id}>
              <strong>
                {tiers[c.tier].emoji} {c.name}
              </strong>
              <br />
              <small className="muted">
                Value {money(companyValue(state, c))} · treasury {money(c.treasury)} · CEO{" "}
                {c.ceoId ? (state.players[c.ceoId]?.name ?? "?") : "none yet"}
              </small>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
