import { quarter } from "../ui/format";
import { useState } from "react";
import { screens } from "../content/rounds";
import { demoConfig, partyConfig, SCREENS, type Screen } from "../engine";
import { saves } from "../storage";
import { openChannel } from "../sync/channel";
import { playDemo } from "./demo";

const ROUNDS = demoConfig().rounds.length;

/** Which windows the page shows. The GM always runs, hidden or not: it feeds the others. */
const LAYOUTS = {
  "gm-tv": "GM + TV",
  "gm-menu": "GM + menu",
  gm: "GM only",
  tv: "TV only",
  menu: "Menu only",
} as const;
type Layout = keyof typeof LAYOUTS;

const LAYOUT_KEY = "rotteracet-dev-layout";

function savedLayout(): Layout {
  const saved = localStorage.getItem(LAYOUT_KEY);
  return saved !== null && saved in LAYOUTS ? (saved as Layout) : "gm-tv";
}

// GM and TV side by side, or one of them alone, for checking the UI while building.
export function DevApp() {
  const [round, setRound] = useState(0);
  const [screen, setScreen] = useState<Screen>("activity");
  const [party, setParty] = useState(false);
  const [layout, setLayout] = useState<Layout>(savedLayout);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setBusy(true);
    try {
      const seed = `demo-${Date.now().toString(36)}`;
      const game = playDemo(seed, round, screen, party ? partyConfig() : demoConfig());
      const label = screen === "end" ? "end" : `${quarter(round)}, ${screens[screen].label}`;
      const saved = await saves.createGame(`Demo (${label})`, game.config, seed);
      await saves.saveActions(saved.id, game);
      const channel = openChannel(() => undefined);
      channel.post({ type: "open", id: saved.id });
      channel.close();
    } finally {
      setBusy(false);
    }
  };

  const showGm = layout.startsWith("gm");
  const other = layout === "gm" ? null : layout.endsWith("menu") ? "menu" : "tv";
  return (
    <main className={`dev ${showGm && other ? "" : "single"}`}>
      <div className="dev-bar">
        <strong>Demo game</strong>
        <select
          aria-label="Players"
          value={party ? "party" : "small"}
          onChange={(e) => {
            setParty(e.target.value === "party");
          }}
        >
          <option value="small">6 players</option>
          <option value="party">15 players</option>
        </select>
        <select
          aria-label="Round"
          value={round}
          onChange={(e) => {
            setRound(Number(e.target.value));
          }}
        >
          {Array.from({ length: ROUNDS }, (_, i) => (
            <option key={i} value={i}>
              {quarter(i)}
            </option>
          ))}
        </select>
        <select
          aria-label="Screen"
          value={screen}
          onChange={(e) => {
            setScreen(e.target.value as Screen);
          }}
        >
          {[...SCREENS, "end" as const].map((s) => (
            <option key={s} value={s}>
              {screens[s].label}
            </option>
          ))}
        </select>
        <button type="button" disabled={busy} onClick={() => void load()}>
          Load
        </button>
        <select
          aria-label="Layout"
          value={layout}
          onChange={(e) => {
            const next = e.target.value as Layout;
            localStorage.setItem(LAYOUT_KEY, next);
            setLayout(next);
          }}
        >
          {(Object.keys(LAYOUTS) as Layout[]).map((l) => (
            <option key={l} value={l}>
              {LAYOUTS[l]}
            </option>
          ))}
        </select>
        <span className="muted">Plays the demo with bots up to there and opens it in the GM.</span>
      </div>
      <iframe title="Game master" src="#/gm" hidden={!showGm} />
      {other && <iframe key={other} title={other === "tv" ? "TV" : "Menu"} src={`#/${other}`} />}
    </main>
  );
}
