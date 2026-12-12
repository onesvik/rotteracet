import { quarter } from "../ui/format";
import { useState } from "react";
import { screens } from "../content/rounds";
import { demoConfig, partyConfig, SCREENS, type Screen } from "../engine";
import { saves } from "../storage";
import { openChannel } from "../sync/channel";
import { playDemo } from "./demo";

const ROUNDS = demoConfig().rounds.length;

// GM and TV side by side, for checking the UI from another device while building.
export function DevApp() {
  const [round, setRound] = useState(0);
  const [screen, setScreen] = useState<Screen>("activity");
  const [party, setParty] = useState(false);
  const [view, setView] = useState<"tv" | "menu">("tv");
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

  return (
    <main className="dev">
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
          aria-label="Window on the right"
          value={view}
          onChange={(e) => {
            setView(e.target.value as "tv" | "menu");
          }}
        >
          <option value="tv">Show the TV</option>
          <option value="menu">Show the menu</option>
        </select>
        <span className="muted">Plays the demo with bots up to there and opens it in the GM.</span>
      </div>
      <iframe title="Game master" src="#/gm" />
      <iframe key={view} title={view === "tv" ? "TV" : "Menu"} src={`#/${view}`} />
    </main>
  );
}
