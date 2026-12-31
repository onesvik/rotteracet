import { slots, statusInfo } from "../content/wheel";
import { allCompanies, groupOf, members, SLOTS, type SlotId, type SpinGroup } from "../engine";
import { triggerLine } from "../ui/describe";
import { useGame } from "./context";
import { Card, PlayerName } from "./widgets";

/** The order the engine spins in: the winners first, then the losers. */
const GROUP_ORDER: SpinGroup[] = ["winners", "losers", "fired", "gm"];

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
      <NeedCeo />
      <Spins />
      <SpinResults />
    </>
  );
}

/** A team without a CEO (after a coup, or the CEO moved): the team picks, the GM taps. */
function NeedCeo() {
  const { state, dispatch } = useGame();
  const headless = allCompanies(state).filter(
    (c) => c.ceoId === null && members(state, c.id).length > 0,
  );
  if (state.screen === "end" || headless.length === 0) return null;
  return (
    <>
      {headless.map((c) => (
        <Card key={c.id} className="pending" title={`👑 ${c.name} needs a CEO`}>
          <p className="muted small">The team picks one. Tap who.</p>
          <div className="segmented wrap">
            {members(state, c.id).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => dispatch({ type: "setCeo", companyId: c.id, playerId: p.id })}
              >
                <PlayerName state={state} id={p.id} />
              </button>
            ))}
          </div>
        </Card>
      ))}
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
        <button
          type="button"
          className="primary"
          onClick={() => {
            // After the activity, spinning is going on: straight to the results.
            if (dispatch({ type: "spin" }) && state.screen === "activity") {
              dispatch({ type: "advance" });
            }
          }}
        >
          {state.screen === "activity" ? "Spin → Results" : "Spin"}
        </button>
      }
    >
      <ul className="plain">
        {[...available.spins]
          .sort(
            (a, b) =>
              GROUP_ORDER.indexOf(groupOf(a.trigger)) - GROUP_ORDER.indexOf(groupOf(b.trigger)),
          )
          .map((spin, i) => {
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
