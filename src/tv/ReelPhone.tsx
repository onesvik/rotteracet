import { useEffect, useState, type ReactNode, type Ref } from "react";
import { reelAccounts } from "../content/reels";
import { rng } from "../engine";
import { Avatar } from "../ui/Avatar";
import { reelCaption } from "./reelPick";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/** The like the doomscroller taps in, after this long. */
const LIKE_MS = 2_500;

/**
 * A reel playing in a phone's reels feed: the poster, the caption from the file name, likes
 * and the scroller's own profile picture in the tab bar. Account and counts come from the
 * seed, so every window shows the same.
 */
export function ReelPhone({
  reel,
  seed,
  viewer,
  video,
  onDone,
}: {
  reel: string;
  /** Seeds the account and the counts. */
  seed: string;
  /** The scroller's avatar, in the tab bar. */
  viewer: string;
  video: Ref<HTMLVideoElement>;
  onDone: () => void;
}) {
  const [{ account, likes, comments, shares, clock }] = useState(() => {
    const r = rng(seed, "reel");
    const likes = Math.round(10 ** (3 + r.next() * 3.6));
    const now = new Date();
    return {
      account: r.pick(reelAccounts),
      likes,
      comments: Math.round(likes / r.int(40, 160)),
      shares: Math.round(likes / r.int(15, 60)),
      clock: `${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}`,
    };
  });
  const [liked, setLiked] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLiked(true);
    }, LIKE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);

  return (
    <div className="reel-phone">
      <div className="reel-screen">
        <div className="reel-island" />
        <div className="reel-status">
          <span>{clock}</span>
          <span className="reel-status-icons">
            <Signal />
            <Battery />
          </span>
        </div>

        <div className="reel-video">
          <video
            ref={video}
            src={reel}
            playsInline
            onEnded={onDone}
            onError={onDone}
            onTimeUpdate={(e) => {
              const { currentTime, duration } = e.currentTarget;
              if (duration > 0) setProgress(currentTime / duration);
            }}
          />
          <div className="reel-shade" />
          {liked && (
            <div className="reel-big-heart">
              <Icon>
                <path d={HEART} fill="currentColor" stroke="none" />
              </Icon>
            </div>
          )}

          <div className="reel-top">
            <span>
              Reels <Icon small>{CHEVRON}</Icon>
            </span>
            <Icon>{CAMERA}</Icon>
          </div>

          <div className="reel-actions">
            <div className={liked ? "liked" : ""}>
              <Icon>
                <path d={HEART} fill={liked ? "currentColor" : "none"} />
              </Icon>
              <span>{compact.format(likes + (liked ? 1 : 0))}</span>
            </div>
            <div>
              <Icon>{COMMENT}</Icon>
              <span>{compact.format(comments)}</span>
            </div>
            <div>
              <Icon>{SEND}</Icon>
              <span>{compact.format(shares)}</span>
            </div>
            <div>
              <Icon>{DOTS}</Icon>
            </div>
            <div className="reel-audio-art">{account.avatar}</div>
          </div>

          <div className="reel-info">
            <div className="reel-user">
              <span className="reel-avatar">{account.avatar}</span>
              <strong>{account.handle}</strong>
              <span className="reel-follow">Follow</span>
            </div>
            <p className="reel-caption">{reelCaption(reel)}</p>
            <div className="reel-sound">
              <span>♫</span>
              <span className="reel-marquee">
                <span>
                  {account.handle} · Original audio &nbsp;&nbsp; {account.handle} · Original audio
                </span>
              </span>
            </div>
          </div>

          <div className="reel-progress">
            <div style={{ width: `${progress * 100}%` }} />
          </div>
        </div>

        <nav className="reel-nav">
          <Icon>{HOME}</Icon>
          <Icon>{SEARCH}</Icon>
          <Icon>{PLUS}</Icon>
          <Icon bold>{REELS}</Icon>
          <span className="reel-me">
            <Avatar avatar={viewer} size="100%" />
          </span>
        </nav>
        <div className="reel-home-bar" />
      </div>
    </div>
  );
}

function Icon({
  children,
  small = false,
  bold = false,
}: {
  children: ReactNode;
  small?: boolean;
  bold?: boolean;
}) {
  return (
    <svg
      className={`reel-icon ${small ? "small" : ""}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={bold ? 2.4 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

const HEART =
  "M12 20.5S3.5 15.6 3.5 9.3C3.5 6.6 5.6 4.5 8.2 4.5c1.6 0 3 .8 3.8 2.1.8-1.3 2.2-2.1 3.8-2.1 2.6 0 4.7 2.1 4.7 4.8 0 6.3-8.5 11.2-8.5 11.2z";
const COMMENT = (
  <path d="M20.5 11.6a8.4 8.4 0 0 1-12.2 7.5L3.5 20.5l1.4-4.6a8.4 8.4 0 1 1 15.6-4.3z" />
);
const SEND = (
  <>
    <path d="M21.5 3.5 2.5 9.8l7.6 3.4 3.4 7.6z" />
    <path d="m10.1 13.2 11.4-9.7" />
  </>
);
const DOTS = (
  <>
    <circle cx="5" cy="12" r="1" fill="currentColor" />
    <circle cx="12" cy="12" r="1" fill="currentColor" />
    <circle cx="19" cy="12" r="1" fill="currentColor" />
  </>
);
const CAMERA = (
  <>
    <path d="M3.5 8.5a2 2 0 0 1 2-2h2.3l1.5-2h5.4l1.5 2h2.3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
    <circle cx="12" cy="13" r="3.6" />
  </>
);
const CHEVRON = <path d="m6 9 6 6 6-6" />;
const HOME = <path d="M3.5 10.2 12 3.5l8.5 6.7v10.3h-5.6v-6h-5.8v6H3.5z" />;
const SEARCH = (
  <>
    <circle cx="10.8" cy="10.8" r="6.8" />
    <path d="m16 16 4.5 4.5" />
  </>
);
const PLUS = (
  <>
    <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
    <path d="M12 8v8M8 12h8" />
  </>
);
const REELS = (
  <>
    <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
    <path d="M3.5 8.5h17M9.5 3.5l2.6 5M15 3.5l2.6 5" />
    <path d="m10.3 11.7 4.4 2.5-4.4 2.5z" fill="currentColor" />
  </>
);

function Signal() {
  return (
    <svg className="reel-status-icon" viewBox="0 0 18 12" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          x={i * 4.7}
          y={9 - i * 3}
          width="3.2"
          height={3 + i * 3}
          rx="1"
          fill="currentColor"
        />
      ))}
    </svg>
  );
}

function Battery() {
  return (
    <svg className="reel-status-icon wide" viewBox="0 0 27 12" aria-hidden>
      <rect
        x="0.5"
        y="0.5"
        width="23"
        height="11"
        rx="3.2"
        fill="none"
        stroke="currentColor"
        opacity="0.45"
      />
      <rect x="2.2" y="2.2" width="15" height="7.6" rx="1.8" fill="currentColor" />
      <path d="M25 4v4c.8-.3 1.4-1 1.4-2S25.8 4.3 25 4" fill="currentColor" opacity="0.45" />
    </svg>
  );
}
