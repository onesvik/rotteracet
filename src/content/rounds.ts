import type { Lifestyle, Role, RoundConfig, RoundType, Screen, Tier } from "../engine/types";

export const roundTypes: Record<RoundType, { emoji: string; label: string; about: string }> = {
  standard: { emoji: "📅", label: "Standard", about: "A normal month at the office." },
  boardMeeting: {
    emoji: "🗳️",
    label: "Board meeting",
    about: "The CEO splits a bonus pool. Employees can call a no-confidence vote.",
  },
  transferWindow: {
    emoji: "🔁",
    label: "Transfer window",
    about: "CEOs can hire free agents and make offers to other companies' players.",
  },
  recession: {
    emoji: "📉",
    label: "Recession",
    about: "The market is down, and every CEO must fire someone.",
  },
  bullMarket: {
    emoji: "🐂",
    label: "Bull market",
    about: "The market is up, and activity prizes are bigger.",
  },
  final: { emoji: "🏁", label: "Final round", about: "Double stakes. Then everything is sold." },
};

export const screens: Record<Screen, { emoji: string; label: string }> = {
  roundStart: { emoji: "🗞️", label: "Round start" },
  activity: { emoji: "🏆", label: "Activity" },
  decisions: { emoji: "🤝", label: "Decisions" },
  market: { emoji: "📈", label: "Market" },
  recap: { emoji: "💸", label: "Recap" },
  career: { emoji: "🪜", label: "Career" },
  end: { emoji: "🏁", label: "End of game" },
};

export const lifestyles: Record<Lifestyle, { emoji: string; label: string }> = {
  studio: { emoji: "🛏️", label: "Studio" },
  apartment: { emoji: "🏢", label: "Apartment" },
  penthouse: { emoji: "🌆", label: "Penthouse" },
};

export const roles: Record<Role | "free", string> = {
  ceo: "CEO",
  cSuite: "C-suite",
  employee: "Employee",
  free: "Free agent",
};

export const tiers: Record<Tier, { emoji: string; label: string }> = {
  startup: { emoji: "🌱", label: "Startup" },
  scaleup: { emoji: "🚀", label: "Scaleup" },
  corporation: { emoji: "🏛️", label: "Corporation" },
  unicorn: { emoji: "🦄", label: "Unicorn" },
};

const STANDARD_EVENING: RoundType[] = [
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

const SHORT_EVENING: RoundType[] = [
  "standard",
  "boardMeeting",
  "transferWindow",
  "recession",
  "bullMarket",
  "final",
];

export const roundPresets: { label: string; rounds: () => RoundConfig[] }[] = [
  {
    label: "Standard evening (10 rounds)",
    rounds: () => STANDARD_EVENING.map((type) => ({ type })),
  },
  { label: "Short evening (6 rounds)", rounds: () => SHORT_EVENING.map((type) => ({ type })) },
];

export const companyNames = [
  "Rat Capital",
  "Mole Industries",
  "Pigeon Partners",
  "Badger & Co",
  "Seagull Group",
  "Hamster Holdings",
];

export const avatars =
  "🦊 🐻 🐸 🦄 🐙 🐱 🐶 🐼 🐨 🐯 🦁 🐮 🐷 🐵 🐔 🐧 🦆 🦉 🐺 🐗 🐴 🐝 🦋 🐢 🐍 🦖 🦀 🐬 🦭 🦔".split(
    " ",
  );
