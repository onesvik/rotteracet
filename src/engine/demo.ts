import type { GameConfig, RoundConfig, RoundType } from "./types";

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

/** Every other activity is a team activity. */
function demoRounds(): RoundConfig[] {
  return ROUNDS.map((type, i) => ({
    type,
    activity: `Activity ${i + 1}`,
    mode: i % 2 === 1 ? "team" : "individual",
  }));
}

const PARTY = "🐶 🐼 🐨 🐯 🦁 🐮 🐷 🐵 🐔".split(" ");
const PARTY_NAMES = ["Ida", "Jonas", "Maja", "Lars", "Ingrid", "Henrik", "Silje", "Magnus", "Tuva"];

/** Fifteen players in three companies of five: the biggest party the TV is built for. */
export function partyConfig(): GameConfig {
  const { players, companies, ...rest } = demoConfig();
  const extra = PARTY_NAMES.map((name, i) => ({
    id: name.toLowerCase(),
    name,
    avatar: PARTY[i] ?? "🐀",
  }));
  const ids = extra.map((p) => p.id);
  return {
    ...rest,
    players: [...players, ...extra],
    companies: [
      ...companies.map((c, i) => ({
        ...c,
        members: [...c.members, ...ids.slice(i * 2, i * 2 + 2)],
      })),
      { id: "pigeons", name: "Pigeon Partners", members: ids.slice(4), ceoId: "henrik" },
    ],
  };
}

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
      { id: "rats", name: "Rat Capital", members: ["kari", "ola", "per"], ceoId: "kari" },
      { id: "moles", name: "Mole Industries", members: ["nora", "emil", "sara"], ceoId: "nora" },
    ],
    rounds: demoRounds(),
    startingCash: 100_000,
  };
}
