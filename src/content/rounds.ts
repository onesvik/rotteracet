import type { ActivityMode, Office, RoundConfig, RoundType, Screen, Tier } from "../engine/types";

export const roundTypes: Record<RoundType, { emoji: string; label: string; about: string }> = {
  standard: { emoji: "📅", label: "Standard", about: "A normal quarter at the office." },
  transferWindow: {
    emoji: "🔁",
    label: "Transfer window",
    about: "Companies can make offers for other companies' players.",
  },
  recession: {
    emoji: "📉",
    label: "Recession",
    about: "Market and revenue are down, and every company must fire someone.",
  },
  bullMarket: {
    emoji: "🐂",
    label: "Bull market",
    about: "Market and revenue are up.",
  },
  final: {
    emoji: "🏁",
    label: "Final round",
    about: "Double revenue. Then everything is sold.",
  },
};

export const screens: Record<Screen, { emoji: string; label: string }> = {
  roundStart: { emoji: "🗞️", label: "Round start" },
  activity: { emoji: "🏆", label: "Activity" },
  decisions: { emoji: "🤝", label: "Decisions" },
  market: { emoji: "📈", label: "Market" },
  recap: { emoji: "💸", label: "Recap" },
  standings: { emoji: "🏅", label: "Standings" },
  end: { emoji: "🏁", label: "End of game" },
};

export const offices: Record<Office, { emoji: string; label: string }> = {
  garage: { emoji: "🚗", label: "Garage" },
  office: { emoji: "🏢", label: "Office" },
  tower: { emoji: "🏙️", label: "Tower" },
};

export const activityModes: Record<ActivityMode, { emoji: string; label: string }> = {
  team: { emoji: "👥", label: "Team" },
  individual: { emoji: "👤", label: "Individual" },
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
  "standard",
  "bullMarket",
  "transferWindow",
  "recession",
  "standard",
  "transferWindow",
  "standard",
  "final",
];

const SHORT_EVENING: RoundType[] = [
  "standard",
  "standard",
  "transferWindow",
  "recession",
  "bullMarket",
  "final",
];

/** Individual and team activities take turns, starting with an individual one. */
function plan(types: RoundType[]): RoundConfig[] {
  return types.map((type, i) => ({ type, mode: i % 2 === 1 ? "team" : "individual" }));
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
];

export const avatars =
  "🦊 🐻 🐸 🦄 🐙 🐱 🐶 🐼 🐨 🐯 🦁 🐮 🐷 🐵 🐔 🐧 🦆 🦉 🐺 🐗 🐴 🐝 🦋 🐢 🐍 🦖 🦀 🐬 🦭 🦔".split(
    " ",
  );
