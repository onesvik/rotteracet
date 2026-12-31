import type { RoundType, Screen } from "../engine/types";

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
