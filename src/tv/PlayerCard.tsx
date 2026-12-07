import type { ReactNode } from "react";
import { offices } from "../content/rounds";
import { statusInfo } from "../content/wheel";
import { members, type State, type StatusId } from "../engine";
import { Avatar } from "../ui/Avatar";
import { CompanyName } from "../ui/CompanyName";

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
    </span>
  );
}

/** A player as the TV shows them: avatar, name, statuses and company. */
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
            {company ? company.name : "Between jobs"}
            {company?.ceoId === id && " · 👑 CEO"}
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}

/** One member on a company card: avatar, name, crown and statuses. */
export function Member({ state, id }: { state: State; id: string }) {
  const p = state.players[id];
  if (!p) return null;
  const ceo = p.companyId !== null && state.companies[p.companyId]?.ceoId === id;
  return (
    <span className={`tv-member ${ceo ? "ceo" : ""}`}>
      <Avatar avatar={p.avatar} size="1.5em" />
      <span>
        {ceo && "👑 "}
        {p.name}
      </span>
      <StatusIcons state={state} id={id} />
    </span>
  );
}

/** A company as the TV shows it: tier, name, office and members. */
export function CompanyCard({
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
  const c = state.companies[id];
  if (!c) return null;
  return (
    <div className={`tv-company ${className}`}>
      <header>
        <h3>
          <CompanyName company={c} />
        </h3>
        <span className="muted">
          {offices[c.office].emoji} {offices[c.office].label}
          {c.revenueBoost > 0 && " · 📣"}
        </span>
      </header>
      {children}
      <div className="tv-members">
        {members(state, id).map((p) => (
          <Member key={p.id} state={state} id={p.id} />
        ))}
      </div>
    </div>
  );
}
