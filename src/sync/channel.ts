import type { Game } from "../engine";

/** A TV presentation step the GM can trigger: next reveal or overlay, or show everything. */
export type Cue = "next" | "all";

/**
 * Messages between the windows of one browser. The GM window owns the game; the TV
 * replays the log it receives, so both always agree.
 */
export type Message =
  /** GM → TV: the whole game after every change, or null when no game is open. */
  | { type: "game"; game: Game | null; paused: boolean }
  /** GM → TV */
  | { type: "cue"; cue: Cue }
  /** TV → menu: everything up to this many moments has played. */
  | { type: "played"; moments: number }
  /** TV or menu → GM: a window opened and wants the current game. */
  | { type: "hello" }
  /** Dev view → GM: open this saved game. */
  | { type: "open"; id: string };

export interface Channel {
  post: (message: Message) => void;
  close: () => void;
}

const NAME = "rotteracet";

export function openChannel(onMessage: (message: Message) => void): Channel {
  if (typeof BroadcastChannel === "undefined")
    return { post: () => undefined, close: () => undefined };
  const channel = new BroadcastChannel(NAME);
  channel.onmessage = (event: MessageEvent<Message>) => {
    onMessage(event.data);
  };
  return {
    post: (message) => {
      channel.postMessage(message);
    },
    close: () => {
      channel.close();
    },
  };
}
