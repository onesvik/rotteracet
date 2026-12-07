import { slots } from "../content/wheel";
import { members, SLOTS, wheelOf, type SlotId } from "../engine";
import { triggerLine } from "../ui/describe";
import { money, signedMoney } from "../ui/format";
import { useGame } from "./context";
import { Card, PlayerName } from "./widgets";

/** Things that block the screen: spins, secret babies, a coup and a missing CEO. */
export function Pending() {
  return (
    <>
      <Spins />
      <Babies />
      <CoupPanel />
      <PickCeo />
      <SpinResults />
    </>
  );
}

/** A company whose CEO left picks a new one at the table. */
function PickCeo() {
  const { state, available, dispatch } = useGame();
  return available.ceos.map((companyId) => {
    const company = state.companies[companyId];
    if (!company) return null;
    return (
      <Card key={companyId} className="pending" title={`👑 ${company.name} needs a new CEO`}>
        <p>The company picks one at the table.</p>
        <div className="chips">
          {members(state, companyId).map((p) => (
            <button
              key={p.id}
              type="button"
              className="chip"
              onClick={() => dispatch({ type: "pickCeo", companyId, playerId: p.id })}
            >
              <PlayerName state={state} id={p.id} />
            </button>
          ))}
        </div>
      </Card>
    );
  });
}

function Spins() {
  const { state, available, dispatch } = useGame();
  if (available.spins.length === 0) return null;
  return (
    <Card
      className="pending"
      title={`🎡 ${available.spins.length} waiting to spin`}
      actions={
        <button type="button" className="primary" onClick={() => dispatch({ type: "spin" })}>
          Spin
        </button>
      }
    >
      <ul className="plain">
        {available.spins.map((spin, i) => {
          const wheel = wheelOf(spin.trigger);
          const rigged = state.forcedSlots[spin.playerId];
          return (
            <li key={i} className="row">
              <PlayerName state={state} id={spin.playerId} />
              <span className="muted">
                {triggerLine(state, spin.trigger)} · {wheel} wheel
              </span>
              <select
                aria-label="Rig the result"
                value={rigged ?? ""}
                onChange={(e) => {
                  if (e.target.value) {
                    dispatch({
                      type: "forceSlot",
                      playerId: spin.playerId,
                      slot: e.target.value as SlotId,
                    });
                  }
                }}
              >
                <option value="">{rigged ? "" : "Fair spin"}</option>
                {SLOTS.filter((s) => s in state.balance.wheel.weights[wheel]).map((s) => (
                  <option key={s} value={s}>
                    Rig: {slots[s].emoji} {slots[s].label}
                  </option>
                ))}
              </select>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function Babies() {
  const { state, available, dispatch } = useGame();
  return available.babies.map((id) => {
    const p = state.players[id];
    const company = p?.companyId ? state.companies[p.companyId] : null;
    const hush = company
      ? state.balance.baby.hushRevenue * state.balance.company.baseRevenue[company.tier]
      : 0;
    return (
      <Card key={id} className="pending secret" title="🤫 Secret baby (only you see this)">
        <p>
          Tell <PlayerName state={state} id={id} /> quietly
          {company ? `, CEO of ${company.name},` : ""} and ask what they do. The CEO decides alone.
        </p>
        <div className="row">
          <button
            type="button"
            onClick={() => dispatch({ type: "babyChoice", playerId: id, choice: "hush" })}
          >
            🤫 Hush money ({money(hush)})
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: "babyChoice", playerId: id, choice: "raise" })}
          >
            🍼 Raise the child
          </button>
        </div>
        <small className="muted">
          Hush money comes out of the company's cash in secret, but the paper exposes it next round
          and revenue drops {state.balance.baby.scandalRevenueCut * 100}% while {p?.name} is CEO.
          Raising the child is announced now: childcare costs whatever company {p?.name} is in every
          round, and revenue drops {state.balance.baby.parentRevenueCut * 100}% while {p?.name} is
          CEO.
        </small>
      </Card>
    );
  });
}

function CoupPanel() {
  const { state, available, dispatch } = useGame();
  const vote = available.coup;
  if (!vote) return null;
  const company = state.companies[vote.companyId];
  if (!company) return null;
  const staff = members(state, company.id);
  const yes = staff.filter((p) => vote.votes[p.id] === true).length;
  const needed = Math.floor(staff.length / 2) + 1;
  return (
    <Card
      className="pending"
      title={`🗡️ Coup in ${company.name}`}
      actions={
        <button type="button" className="primary" onClick={() => dispatch({ type: "closeVote" })}>
          Close the vote
        </button>
      }
    >
      <p>
        <PlayerName state={state} id={vote.challengerId} /> against CEO{" "}
        {company.ceoId && <PlayerName state={state} id={company.ceoId} />}. {yes} of {staff.length}{" "}
        yes; {needed} needed. A missing vote counts as no. Whoever loses spins the failure wheel.
      </p>
      <ul className="plain">
        {staff.map((p) => {
          const cast = vote.votes[p.id];
          return (
            <li key={p.id} className="row">
              <PlayerName state={state} id={p.id} />
              <button
                type="button"
                className={cast === true ? "on" : ""}
                onClick={() => dispatch({ type: "castVote", voterId: p.id, inFavour: true })}
              >
                👍 Yes
              </button>
              <button
                type="button"
                className={cast === false ? "on" : ""}
                onClick={() => dispatch({ type: "castVote", voterId: p.id, inFavour: false })}
              >
                👎 No
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** What the wheel gave on this screen, so the GM can read the stories out. */
function SpinResults() {
  const { state } = useGame();
  const results = state.moments.filter(
    (m) => m.kind === "spin" && m.round === state.round && m.screen === state.screen,
  );
  if (results.length === 0) return null;
  const nameOf = (id: string) => state.players[id]?.name ?? id;
  return (
    <Card title="🎡 Wheel results on this screen">
      <ul className="plain">
        {results.map((m, i) =>
          m.kind === "spin" ? (
            <li key={i}>
              {triggerLine(state, m.trigger)}. <strong>{nameOf(m.playerId)}</strong>{" "}
              {slots[m.slot].phrase} and {m.habit}. {slots[m.slot].emoji}
              {m.amount !== 0 && <> ({signedMoney(m.amount)})</>}
              {m.immune && slots[m.slot].kind === "neutral" && (
                <span className="muted"> (therapy kept it away)</span>
              )}
            </li>
          ) : null,
        )}
      </ul>
    </Card>
  );
}
