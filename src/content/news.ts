import type { Nudge, PriceEvent, PricePart, StatusId } from "../engine/types";

/** The four parts of a price move (and the GM's nudge), as the market screen labels them. */
export const partLabels: Record<PricePart, string> = {
  activity: "🏆 Activity",
  statuses: "🍾 Statuses",
  events: "📰 Events",
  market: "🌍 Market",
  gm: "🗞️ News",
};

/**
 * The newspaper's words for what moved a stock. Each is a fragment after the ticker and
 * the move: "RATC −18%: two alcoholics and last in Beer pong". `{name}` is the player.
 */
export const eventPhrases: Record<PriceEvent, string> = {
  tower: "moved into the tower",
  office: "moved into a real office",
  bankrupt: "a side business went bust",
  coup: "a coup in the boardroom",
  fired: "fired {name} to cut costs",
  scandal: "hush money scandal around {name}",
  parent: "{name} is on parental leave",
  viral: "{name}'s LinkedIn post went viral",
  lottery: "{name} won the lottery",
  crisis: "investors have lost faith in {name}",
  freshStart: "a fresh start with a new CEO",
  forbes: "{name} is on the cover of Forbes",
};

/** Statuses as the paper counts them: "two alcoholics". */
export const statusNouns: Record<StatusId, [string, string]> = {
  alcoholic: ["alcoholic", "alcoholics"],
  gambler: ["gambler", "gamblers"],
  sugarBaby: ["sugar baby", "sugar babies"],
  cryptoBro: ["crypto bro", "crypto bros"],
  burnout: ["burnout", "burnouts"],
  doomscroller: ["doomscroller", "doomscrollers"],
  gym: ["gym arc", "gym arcs"],
  parent: ["new parent", "new parents"],
};

/** The made-up reasons the paper prints for a GM nudge. */
export const nudgeReasons: Record<Nudge, string[]> = {
  boom: [
    "rumours of a takeover bid",
    "a celebrity was seen wearing the merch",
    "an analyst called it the next big thing",
  ],
  crash: [
    "the financial regulator is at the door",
    "an intern deleted the production database",
    "the CFO was seen leaving with a suitcase",
  ],
  flat: ["trading halted pending an investigation", "the market could not decide"],
};

export const numberWords = ["no", "one", "two", "three", "four", "five", "six"];
