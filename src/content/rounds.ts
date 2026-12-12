import type {
  ActivityMode,
  Office,
  PointsSource,
  RoundConfig,
  RoundType,
  Screen,
  Tier,
} from "../engine/types";

export const roundTypes: Record<RoundType, { emoji: string; label: string; about: string }> = {
  standard: { emoji: "📅", label: "Standard", about: "A normal quarter at the office." },
  boardMeeting: {
    emoji: "🗳️",
    label: "Board meeting",
    about: "The CEO splits a bonus pool of career points.",
  },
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
    about: "Double revenue and points. Then everything is sold.",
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

/** Where a player's career points came from. */
export const pointSources: Record<PointsSource, { emoji: string; label: string }> = {
  activity: { emoji: "🏆", label: "Activity" },
  team: { emoji: "👥", label: "Team activity" },
  trophy: { emoji: "🎖️", label: "Trophy" },
  company: { emoji: "📈", label: "Company growth" },
  ceo: { emoji: "👑", label: "CEO" },
  bonus: { emoji: "🎁", label: "Bonus" },
  viral: { emoji: "📣", label: "Went viral" },
  correction: { emoji: "⚖️", label: "GM" },
};
