import type { ReactNode } from "react";
import { roles } from "../content/rounds";
import { titleFor } from "../content/titles";
import { statusInfo } from "../content/wheel";
import { roleOf, type State, type StatusId } from "../engine";
import { Avatar } from "../ui/Avatar";

export function StatusIcons({ state, id }: { state: State; id: string }) {
  const p = state.players[id];
  if (!p) return null;
  const entries = Object.entries(p.statuses) as [StatusId, { level: number }][];
  return (
    <span className="tv-statuses">
      {entries.map(([s, v]) => (
        <span key={s}>
          {statusInfo[s].emoji}
          {v.level > 1 && <sub>{v.level}</sub>}
        </span>
      ))}
      {p.viral && <span>📈</span>}
    </span>
  );
}

/** A player as the TV shows them: avatar, name, level, title and role. */
export function PlayerCard({
  state,
  id,
  children,
  className = "",
}: {
  state: State;
  id: string;
  children?: ReactNode;
  className?: string;
}) {
  const p = state.players[id];
  if (!p) return null;
  const role = roleOf(state, id);
  const company = p.companyId ? state.companies[p.companyId] : null;
  return (
    <div className={`tv-player ${className}`}>
      <div className="tv-player-head">
        <Avatar avatar={p.avatar} size="2.2em" />
        <div className="grow">
          <div className="tv-name">
            {p.name} <StatusIcons state={state} id={id} />
          </div>
          <div className="tv-sub">
            Lvl {p.level} {titleFor(p.level)}
            {role && role !== "employee" && <span className={`badge ${role}`}>{roles[role]}</span>}
            {!company && <span className="badge free">{roles.free}</span>}
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}
