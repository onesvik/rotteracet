import { slots, statusInfo } from "../content/wheel";
import { groupOf, SLOTS, type SlotId, type SpinGroup } from "../engine";
import { triggerLine } from "../ui/describe";
import { useGame } from "./context";
import { Card, PlayerName } from "./widgets";

const GROUP_LABELS: Record<SpinGroup, string> = {
  winners: "winners' odds",
  losers: "losers' odds",
  fired: "fired odds",
  gm: "game master's odds",
};

/** Things that block the screen: the spins, and what they gave. */
export function Pending() {
  return (
    <>
      <Spins />
      <SpinResults />
    </>
  );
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
          const rigged = state.forcedSlots[spin.playerId];
          return (
            <li key={i} className="row">
              <PlayerName state={state} id={spin.playerId} />
              <span className="muted">
                {triggerLine(state, spin.trigger)} · {GROUP_LABELS[groupOf(spin.trigger)]}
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
                {SLOTS.map((s) => (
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

/** What the wheel gave on this screen, so the GM can read the stories out. */
function SpinResults() {
  const { state } = useGame();
  const results = state.moments.flatMap((m) =>
    m.kind === "spin" && m.round === state.round && m.screen === state.screen ? [m] : [],
  );
  if (results.length === 0) return null;
  const nameOf = (id: string) => state.players[id]?.name ?? id;
  return (
    <Card title="🎡 Wheel results on this screen">
      <ul className="plain">
        {results.map((m, i) => (
          <li key={i}>
            {triggerLine(state, m.trigger)}. <strong>{nameOf(m.playerId)}</strong>{" "}
            {slots[m.slot].phrase} and {m.habit}. {slots[m.slot].emoji}
            {m.cured && (
              <span className="good">
                {" "}
                ({statusInfo[m.cured].emoji} {statusInfo[m.cured].label} cured)
              </span>
            )}
            {m.immune && slots[m.slot].kind === "neutral" && (
              <span className="muted"> (therapy kept it away)</span>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
