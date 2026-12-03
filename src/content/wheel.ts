import { businesses } from "./businesses";
import type { SlotId, SlotKind, StatusId, Trigger } from "../engine/types";

export interface SlotInfo {
  emoji: string;
  label: string;
  kind: SlotKind;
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
    phrase: "is now a gambling addict",
    habits: [
      "bets on every football match in Asia",
      "lives at the casino",
      "spends rent money on scratch cards",
      "bets on which pigeon leaves first",
    ],
  },
  lifestyleInflation: {
    emoji: "💳",
    label: "Lifestyle inflation",
    kind: "bad",
    phrase: "has lifestyle inflation",
    habits: [
      "bought a Rolex to check the time",
      "only drinks $9 oat milk flat whites",
      "leases a Tesla for a 400-metre commute",
    ],
  },
  sugarBaby: {
    emoji: "💅",
    label: "Sugar baby",
    kind: "bad",
    phrase: "now has a sugar baby",
    habits: [
      "pays for business class to Dubai",
      "pays for a new Canada Goose jacket every month",
      "pays for brunch every day",
    ],
  },
  cryptoBro: {
    emoji: "🪙",
    label: "Crypto bro",
    kind: "bad",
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
    phrase: "touched grass",
    habits: ["feels fine", "went for a walk", "drank a glass of water"],
  },
  therapy: {
    emoji: "🧘",
    label: "Therapy",
    kind: "good",
    phrase: "went to therapy",
    habits: ["talks about boundaries a lot", "journals every morning", "bought a meditation app"],
  },
  gym: {
    emoji: "💪",
    label: "Gym arc",
    kind: "good",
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
    phrase: "won the lottery",
    habits: ["bought a jet ski", "paid for everyone's kebab", "framed the ticket"],
  },
};

export const statusInfo: Record<StatusId, { emoji: string; label: string }> = {
  alcoholic: slots.alcoholic,
  gambler: slots.gambler,
  lifestyleInflation: slots.lifestyleInflation,
  sugarBaby: slots.sugarBaby,
  cryptoBro: slots.cryptoBro,
  burnout: slots.burnout,
  doomscroller: slots.doomscroller,
  gym: slots.gym,
  parent: { emoji: "👶", label: "Parent" },
};

/** The few words about the bad event that opens a status story. */
export function triggerText(trigger: Trigger, nameOf: (playerId: string) => string): string {
  switch (trigger.kind) {
    case "lastPlace":
      return "Came last";
    case "fired":
      return `Fired by ${nameOf(trigger.by)}`;
    case "votedOut":
      return "Voted out as CEO";
    case "stockCrash":
      return `${trigger.ticker} crashed`;
    case "bankrupt":
      return `The ${businesses[trigger.business].noun} went bankrupt`;
    case "broke":
      return "Broke";
    case "gm":
      return trigger.text ?? "Bad day";
  }
}
