import type { ReactNode } from "react";
import { statusInfo } from "../content/wheel";
import { gymActive, isCeo, members, STATUSES, type State } from "../engine";
import { Avatar } from "../ui/Avatar";
import { CompanyName } from "../ui/CompanyName";

export function StatusIcons({ state, id }: { state: State; id: string }) {
  const p = state.players[id];
  if (!p) return null;
  return (
    <span className="tv-statuses">
      {STATUSES.filter((s) => p.statuses[s]).map((s) => (
        <span key={s}>{statusInfo[s].emoji}</span>
      ))}
      {gymActive(state, id) && <span>💪</span>}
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
          <div className="tv-sub">{company ? company.name : "Between jobs"}</div>
        </div>
      </div>
      {children}
    </div>
  );
}

/** One member on a team card: avatar, name and statuses. */
export function Member({ state, id }: { state: State; id: string }) {
  const p = state.players[id];
  if (!p) return null;
  return (
    <span className={`tv-member ${isCeo(state, id) ? "ceo" : ""}`}>
      <Avatar avatar={p.avatar} size="1.5em" />
      <span>
        {isCeo(state, id) && "👑 "}
        {p.name}
      </span>
      <StatusIcons state={state} id={id} />
    </span>
  );
}

/** A team as the TV shows it: name, ticker and members. */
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
