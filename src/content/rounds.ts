import type { RoundConfig, RoundType, Screen } from "../engine/types";

export const roundTypes: Record<RoundType, { emoji: string; label: string; about: string }> = {
  standard: { emoji: "📅", label: "Standard", about: "Bet, play, get paid." },
  layoffs: {
    emoji: "📉",
    label: "Layoffs",
    about: "Every team must fire someone before the activity, to a team of its choice.",
  },
  final: {
    emoji: "🏁",
    label: "Final round",
    about: "Double prize money. Then the team with the most cash wins.",
  },
};

export const screens: Record<Screen, { emoji: string; label: string }> = {
  decisions: { emoji: "🤝", label: "Before the game" },
  activity: { emoji: "🏆", label: "Activity" },
  recap: { emoji: "💸", label: "Results" },
  end: { emoji: "🏁", label: "End of game" },
};

const STANDARD_EVENING: RoundType[] = [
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

const SHORT_EVENING: RoundType[] = [
  "standard",
  "standard",
  "layoffs",
  "standard",
  "standard",
  "final",
];

function plan(types: RoundType[]): RoundConfig[] {
  return types.map((type) => ({ type }));
}

export const roundPresets: { label: string; rounds: () => RoundConfig[] }[] = [
  { label: "Standard evening (10 rounds)", rounds: () => plan(STANDARD_EVENING) },
  { label: "Short evening (6 rounds)", rounds: () => plan(SHORT_EVENING) },
];

export const companyNames = [
  "Rat Capital",
  "Mole Industries",
  "Pigeon Partners",
  "Badger & Co",
  "Seagull Group",
  "Hamster Holdings",
  "Otter Ventures",
  "Ferret Fund",
  "Raccoon Labs",
  "Weasel Works",
  "Crow Collective",
  "Beaver Builders",
];

export const avatars =
  "🦊 🐻 🐸 🦄 🐙 🐱 🐶 🐼 🐨 🐯 🦁 🐮 🐷 🐵 🐔 🐧 🦆 🦉 🐺 🐗 🐴 🐝 🦋 🐢 🐍 🦖 🦀 🐬 🦭 🦔".split(
    " ",
  );
