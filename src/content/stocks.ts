import type { ArcId, Ticker } from "../engine/types";

export interface StockInfo {
  emoji: string;
  name: string;
  /** Who runs it and what it does. Shown when buying and on the market screen. */
  about: string;
  rumours: { up: string[]; down: string[] };
}

export const stocks: Record<Ticker, StockInfo> = {
  BRNG: {
    emoji: "🏦",
    name: "Boring Bank",
    about: "Arne, 61, has never taken a sick day. Lends money to people who already have money.",
    rumours: {
      up: [
        "Arne has been seen smiling at the bank.",
        "Boring Bank is said to be raising fees again.",
      ],
      down: [
        "Arne took a sick day. Analysts are nervous.",
        "Boring Bank lent money to someone without money.",
      ],
    },
  },
  LAKS: {
    emoji: "🐟",
    name: "Salmon & Sons",
    about: "A family that has not seen a live salmon since 1998. Farms salmon.",
    rumours: {
      up: [
        "Salmon prices are said to be going up in Asia.",
        "Salmon & Sons bought a framed picture of a salmon.",
      ],
      down: [
        "Rumours of sea lice at Salmon & Sons.",
        "A salmon escaped and is talking to the press.",
      ],
    },
  },
  OILY: {
    emoji: "🛢️",
    name: "North Sea Oil",
    about: "Kjell-Ove, owns four boats and no shoes. Pumps oil.",
    rumours: {
      up: ["Kjell-Ove has been looking at a fifth boat.", "Insiders say oil prices are going up."],
      down: [
        "Kjell-Ove stepped on something on the deck.",
        "Norway is said to be talking about electric cars again.",
      ],
    },
  },
  GPTX: {
    emoji: "🤖",
    name: "PromptCorp",
    about:
      'A 22-year-old dropout who says "AGI by Friday". Sells an AI that writes LinkedIn posts.',
    rumours: {
      up: [
        "PromptCorp says AGI is coming this Friday.",
        "PromptCorp's AI wrote a LinkedIn post that got 40 likes.",
      ],
      down: [
        "PromptCorp's AI is said to be the founder typing very fast.",
        "The founder has been asked to go back to school.",
      ],
    },
  },
  GOOS: {
    emoji: "🪿",
    name: "Goose Holdings",
    about: "An anonymous Discord user called goose_king. Sells pictures of geese.",
    rumours: {
      up: [
        "goose_king posted a picture of a very large goose.",
        "A goose picture is said to have sold for $40,000.",
      ],
      down: [
        "Insiders say goose_king has been selling the geese.",
        "The geese are said to be flying south for the winter.",
      ],
    },
  },
  DOGK: {
    emoji: "🪙",
    name: "DogeKroner",
    about: "Nobody. It is a coin.",
    rumours: {
      up: [
        "A man on the bus says DogeKroner is going to the moon.",
        "Someone famous posted a dog.",
      ],
      down: ["Nobody has mentioned DogeKroner for a week.", "A dog was seen looking worried."],
    },
  },
};

export const arcLabels: Record<ArcId, string> = {
  steadyClimb: "Steady climb",
  slowDecline: "Slow decline",
  pumpAndDump: "Pump and dump",
  crashAndComeback: "Crash and comeback",
  lateMoon: "Late moon",
  sideways: "Sideways",
};
