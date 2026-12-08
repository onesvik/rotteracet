import { useEffect, useRef, useState } from "react";
import { companyOf, type Moment, type State } from "../engine";
import { partyReels } from "../party";
import { Avatar } from "../ui/Avatar";
import { ReelPhone } from "./ReelPhone";
import { loadPlayed, pickReel, savePlayed } from "./reelPick";
import { DOOMSCROLL_MS, MOMENT_MS } from "./queue";

/**
 * The round's doomscroll break: a reel from the party folder plays in a phone, next to the
 * players who should be working. Ends with the reel, or at DOOMSCROLL_MS.
 */
export function Doomscroll({
  moment,
  index,
  state,
  onDone,
}: {
  moment: Extract<Moment, { kind: "doomscroll" }>;
  /** The moment's place in state.moments, to seed the pick. */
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

  const share = Math.round(state.balance.statuses.doomscroll * 100);
  return (
    <div className="doomscroll">
      {reel && (
        <ReelPhone
          reel={reel}
          seed={`${state.seed}/${index}`}
          viewer={state.players[moment.playerIds[0] ?? ""]?.avatar ?? "🙂"}
          video={video}
          onDone={onDone}
        />
      )}
      <div className="doom-side">
        <h2>Doomscroll break</h2>
        <ul className="plain doom-who">
          {moment.playerIds.map((id) => {
            const p = state.players[id];
            if (!p) return null;
            const level = p.statuses.doomscroller?.level ?? 1;
            const company = companyOf(state, id);
            return (
              <li key={id}>
                <Avatar avatar={p.avatar} size="2em" /> <strong>{p.name}</strong> scrolls instead of
                working: −{share * level}% revenue
                {company ? ` for ${company.name}` : ""}.
              </li>
            );
          })}
        </ul>
        <p className="muted">Digital detox on the options board stops it.</p>
      </div>
    </div>
  );
}
