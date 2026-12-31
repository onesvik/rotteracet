import type { SlotCombo, SlotId, SlotKind, StatusId, Trigger } from "../engine/types";

/**
 * How good a result is, best first. Sets the card's colour on the wheel reel, like loot
 * rarity: red is the best on this wheel, grey the worst.
 */
export const SLOT_TIERS = ["gold", "red", "pink", "purple", "blue", "lightBlue", "grey"] as const;
export type SlotTier = (typeof SLOT_TIERS)[number];

export interface SlotInfo {
  emoji: string;
  label: string;
  kind: SlotKind;
  tier: SlotTier;
  /** What happened, after the player's name: "is now an alcoholic". */
  phrase: string;
  /** Short, concrete, deadpan. Picked at random (seeded). */
  habits: string[];
}

export const slots: Record<SlotId, SlotInfo> = {
  nothing: {
    emoji: "😐",
    label: "Nothing",
    kind: "neutral",
    tier: "blue",
    phrase: "touched grass",
    habits: [
      "feels fine",
      "went for a walk",
      "drank a glass of water",
      "still brings a packed lunch",
    ],
  },
  therapy: {
    emoji: "🧘",
    label: "Therapy",
    kind: "good",
    tier: "red",
    phrase: "went to therapy",
    habits: ["talks about boundaries a lot", "journals every morning", "bought a meditation app"],
  },
  alcoholic: {
    emoji: "🍾",
    label: "Alcoholic",
    kind: "bad",
    tier: "grey",
    phrase: "is now an alcoholic",
    habits: [
      "downs 12 beers a day",
      "keeps a beer in every jacket",
      "drinks Smirnoff Ice for breakfast",
      "has a wine subscription for every day of the week",
    ],
  },
  sugarBaby: {
    emoji: "💅",
    label: "Sugar baby",
    kind: "bad",
    tier: "grey",
    phrase: "now has a sugar baby",
    habits: [
      "flies business class to Dubai on the team card",
      "buys a new Canada Goose jacket on the team card every month",
      "expenses brunch every day",
    ],
  },
  doomscroller: {
    emoji: "📱",
    label: "Doomscroller",
    kind: "bad",
    tier: "lightBlue",
    phrase: "is now a doomscroller",
    habits: [
      "watches nine hours of TikTok a day",
      "has read every comment on Reddit",
      "falls asleep with the phone on the face",
    ],
  },
  gambler: {
    emoji: "🎰",
    label: "Gambler",
    kind: "bad",
    tier: "grey",
    phrase: "is now a gambling addict",
    habits: [
      "bets on every football match in Asia",
      "lives at the casino",
      "spends rent money on scratch cards",
      "bets on which pigeon leaves first",
    ],
  },
  gym: {
    emoji: "💪",
    label: "Gym arc",
    kind: "good",
    tier: "purple",
    phrase: "started a gym arc",
    habits: [
      "posts every leg day on LinkedIn",
      "brings a protein shake to every meeting",
      "takes the stairs to the 40th floor",
    ],
  },
  viral: {
    emoji: "💼",
    label: "Viral post",
    kind: "good",
    tier: "pink",
    phrase: "went viral on LinkedIn",
    habits: [
      "wrote what a toddler taught them about B2B sales",
      "posted a crying selfie about layoffs",
      "liked the post from three other accounts",
    ],
  },
  lottery: {
    emoji: "🎟️",
    label: "Lottery",
    kind: "good",
    tier: "gold",
    phrase: "won the lottery",
    habits: [
      "used the team's birthdays as numbers",
      "bought the ticket with the team card",
      "found the ticket in an old jacket",
    ],
  },
};

export const statusInfo: Record<StatusId, { emoji: string; label: string; effect: string }> = {
  alcoholic: { ...slots.alcoholic, effect: "−$30 every round" },
  sugarBaby: { ...slots.sugarBaby, effect: "−$50 every round" },
  doomscroller: { ...slots.doomscroller, effect: "−$40 every round" },
  gambler: { ...slots.gambler, effect: "A slot machine spin every round" },
};

/** The slot machine's combinations as the TV lists them next to the machine. */
export const slotCombos: Record<SlotCombo, { reels: string; label: string }> = {
  none: { reels: "🍋 🔔 🐀", label: "Nothing matches" },
  pair: { reels: "🍒 🍒 🔔", label: "Two match" },
  cherries: { reels: "🍒 🍒 🍒", label: "Cherries" },
  bells: { reels: "🔔 🔔 🔔", label: "Bells" },
  jackpot: { reels: "🐀 🐀 🐀", label: "JACKPOT" },
};

/** The few words about the event that opens a status story. */
export function triggerText(
  trigger: Trigger,
  _nameOf: (playerId: string) => string,
  companyName: (companyId: string) => string,
): string {
  switch (trigger.kind) {
    case "firstPlace":
      return "Came first";
    case "lastPlace":
      return "Came last";
    case "fired":
      return `Fired by ${companyName(trigger.by)}`;
    case "gm":
      return trigger.text ?? "Bad day";
  }
}
