import { useEffect, useRef, useState } from "react";
import { companyOf, type State } from "../engine";
import { partyReels } from "../party";
import { Avatar } from "../ui/Avatar";
import { money } from "../ui/format";
import { ReelPhone } from "./ReelPhone";
import { loadPlayed, pickReel, savePlayed } from "./reelPick";
import { DOOMSCROLL_MS, MOMENT_MS } from "./queue";

/**
 * The doomscroll break, the results' last effect: a reel from the party folder plays in a
 * phone, next to the players who should be working. Ends with the reel, or at DOOMSCROLL_MS.
 */
export function Doomscroll({
  playerIds,
  index,
  state,
  onDone,
}: {
  playerIds: string[];
  /** Seeds the pick: the round. */
  index: number;
  state: State;
  onDone: () => void;
}) {
  // Picked once per show, from the reels this PC has not played yet.
  const [pick] = useState(() => pickReel(partyReels, loadPlayed(), state.seed, index));
  const reel = pick.reel;
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    savePlayed(pick.played);
    const timer = setTimeout(onDone, reel ? DOOMSCROLL_MS : MOMENT_MS);
    const el = video.current;
    // Browsers only play sound after a click in the window; then play it muted.
    if (el) {
      el.play().catch(() => {
        el.muted = true;
        void el.play();
      });
    }
    return () => {
      clearTimeout(timer);
    };
    // Play once per show.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cost = state.balance.statuses.costs.doomscroller ?? 0;
  return (
    <div className="doomscroll">
      {reel && (
        <ReelPhone
          reel={reel}
          seed={`${state.seed}/${index}`}
          viewer={state.players[playerIds[0] ?? ""]?.avatar ?? "🙂"}
          video={video}
          onDone={onDone}
        />
      )}
      <div className="doom-side">
        <h2>Doomscroll break</h2>
        <ul className="plain doom-who">
          {playerIds.map((id) => {
            const p = state.players[id];
            if (!p) return null;
            const company = companyOf(state, id);
            return (
              <li key={id}>
                <Avatar avatar={p.avatar} size="2em" /> <strong>{p.name}</strong> scrolls instead of
                working{company ? `: ${company.name} pays ${money(cost)}` : ""}.
              </li>
            );
          })}
        </ul>
        <p className="muted">A cure during trading stops it.</p>
      </div>
    </div>
  );
}
