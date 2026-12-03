import type { GameConfig, RoundType } from "./types";

const ROUNDS: RoundType[] = [
  "standard",
  "standard",
  "boardMeeting",
  "bullMarket",
  "transferWindow",
  "recession",
  "standard",
  "boardMeeting",
  "standard",
  "final",
];

/** Six players in two companies over a standard 10-round evening. */
export function demoConfig(): GameConfig {
  return {
    players: [
      { id: "kari", name: "Kari", avatar: "🦊" },
      { id: "ola", name: "Ola", avatar: "🐻" },
      { id: "per", name: "Per", avatar: "🐸" },
      { id: "nora", name: "Nora", avatar: "🦄" },
      { id: "emil", name: "Emil", avatar: "🐙" },
      { id: "sara", name: "Sara", avatar: "🐱" },
    ],
    companies: [
      { id: "rats", name: "Rat Capital", members: ["kari", "ola", "per"] },
      { id: "moles", name: "Mole Industries", members: ["nora", "emil", "sara"] },
    ],
    rounds: ROUNDS.map((type, i) => ({ type, activity: `Activity ${i + 1}` })),
    startingCash: 10_000,
  };
}
