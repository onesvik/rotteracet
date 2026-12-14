import { businesses } from "./businesses";
import { tiers } from "./rounds";
import type { SlotId, SlotKind, StatusId, Trigger } from "../engine/types";

/**
 * How good a result is, best first. Sets the card's colour on the wheel reel, like loot
 * rarity: gold is the jackpot, grey the worst.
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
  gambler: {
    emoji: "🎰",
    label: "Gambling addict",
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
  sugarBaby: {
    emoji: "💅",
    label: "Sugar baby",
    kind: "bad",
    tier: "grey",
    phrase: "now has a sugar baby",
    habits: [
      "flies business class to Dubai on the company card",
      "buys a new Canada Goose jacket on the company card every month",
      "expenses brunch every day",
    ],
  },
  cryptoBro: {
    emoji: "🪙",
    label: "Crypto bro",
    kind: "bad",
    tier: "lightBlue",
    phrase: "is now a crypto bro",
    habits: [
      "explains blockchain to the bus driver",
      "wears a hardware wallet on a necklace",
      "calls everyone fren",
    ],
  },
  burnout: {
    emoji: "🔥",
    label: "Burnout",
    kind: "bad",
    tier: "lightBlue",
    phrase: "has burnout",
    habits: [
      "stares at the wall six hours a day",
      "answers every email with ok",
      "cried in the printer room",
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
  touchedGrass: {
    emoji: "😐",
    label: "Touched grass",
    kind: "neutral",
    tier: "blue",
    phrase: "touched grass",
    habits: ["feels fine", "went for a walk", "drank a glass of water"],
  },
  humble: {
    emoji: "😇",
    label: "Stays humble",
    kind: "neutral",
    tier: "blue",
    phrase: "stays humble",
    habits: [
      "still drives a 2009 Toyota Corolla",
      "still brings a packed lunch",
      "still has a Nokia",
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
  gym: {
    emoji: "💪",
    label: "Gym arc",
    kind: "good",
    tier: "purple",
    phrase: "started a gym arc",
    habits: [
      "posts every set on Instagram",
      "drinks protein shakes in meetings",
      "wakes up at 4:30",
    ],
  },
  viral: {
    emoji: "📈",
    label: "Viral LinkedIn post",
    kind: "good",
    tier: "pink",
    phrase: "went viral on LinkedIn",
    habits: [
      "got 2,000 likes for a post about B2B sales",
      "now has 40,000 followers",
      "is called a thought leader",
    ],
  },
  lottery: {
    emoji: "🎟️",
    label: "Lottery",
    kind: "good",
    tier: "gold",
    phrase: "won the lottery",
    habits: ["bought a jet ski", "paid for everyone's kebab", "framed the ticket"],
  },
  forbes: {
    emoji: "📰",
    label: "Cover of Forbes",
    kind: "good",
    tier: "gold",
    phrase: "made the cover of Forbes",
    habits: [
      "now wants a private chef in the office",
      "asked the board for a company jet",
      "has started calling the staff family",
    ],
  },
};

export const statusInfo: Record<StatusId, { emoji: string; label: string }> = {
  alcoholic: slots.alcoholic,
  gambler: slots.gambler,
  sugarBaby: slots.sugarBaby,
  cryptoBro: slots.cryptoBro,
  burnout: slots.burnout,
  doomscroller: slots.doomscroller,
  gym: slots.gym,
  parent: { emoji: "👶", label: "Parent" },
};

/** The few words about the event that opens a status story. */
export function triggerText(
  trigger: Trigger,
  nameOf: (playerId: string) => string,
  companyName: (companyId: string) => string,
): string {
  switch (trigger.kind) {
    case "lastPlace":
      return "Came last";
    case "fired":
      return `Fired by ${nameOf(trigger.by)}`;
    case "ousted":
      return `Ousted by ${nameOf(trigger.by)}`;
    case "failedCoup":
      return `Failed coup against ${nameOf(trigger.ceo)}`;
    case "stockCrash":
      return trigger.own
        ? `${companyName(trigger.stock)}'s own stock crashed`
        : `${companyName(trigger.stock)} stock crashed`;
    case "bankrupt":
      return `The ${businesses[trigger.business].noun} went bankrupt`;
    case "broke":
      return `${companyName(trigger.companyId)} went broke`;
    case "firstPlace":
      return "Came first";
    case "tookOver":
      return `Took over ${companyName(trigger.companyId)}`;
    case "stockBoom":
      return `${companyName(trigger.stock)} stock went up ${Math.round(trigger.rise * 100)}%`;
    case "tierUp":
      return `${companyName(trigger.companyId)} became a ${tiers[trigger.tier].label.toLowerCase()}`;
    case "gm":
      return trigger.text ?? (trigger.wheel === "success" ? "Good day" : "Bad day");
  }
}
