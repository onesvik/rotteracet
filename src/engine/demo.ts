import type { GameConfig, RoundConfig, RoundType } from "./types";

const ROUNDS: RoundType[] = [
  "standard",
  "standard",
  "standard",
  "standard",
  "layoffs",
  "standard",
  "standard",
  "standard",
  "standard",
  "final",
];

function demoRounds(): RoundConfig[] {
  return ROUNDS.map((type, i) => ({ type, activity: `Activity ${i + 1}` }));
}

const PARTY = "🐶 🐼 🐨 🐯 🦁 🐮 🐷 🐵 🐔".split(" ");
const PARTY_NAMES = ["Ida", "Jonas", "Maja", "Lars", "Ingrid", "Henrik", "Silje", "Magnus", "Tuva"];

/** Fifteen players in three teams of five: the biggest party the TV is built for. */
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
      { id: "pigeons", name: "Pigeon Partners", members: ids.slice(4), ceo: ids[4] },
    ],
  };
}

/** Six players in two teams over a standard 10-round evening. */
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
      { id: "rats", name: "Rat Capital", members: ["kari", "ola", "per"], ceo: "per" },
      { id: "moles", name: "Mole Industries", members: ["nora", "emil", "sara"], ceo: "sara" },
    ],
    rounds: demoRounds(),
    startingCash: 1_000,
  };
}
