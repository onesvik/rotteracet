import type { BusinessType } from "../engine/types";

export interface BusinessInfo {
  emoji: string;
  name: string;
  /** Mid-sentence name: "The kebab shop went bankrupt". */
  noun: string;
  /** `{name}` is replaced by the owner's name; texts never use "you" or pronouns. */
  bankruptcyReasons: string[];
}

export const businesses: Record<BusinessType, BusinessInfo> = {
  kebab: {
    emoji: "🥙",
    name: "Kebab shop",
    noun: "kebab shop",
    bankruptcyReasons: [
      "{name}'s employee was dealing weed from the counter. Police shut it down.",
      "The health inspector found a rat in the döner.",
      'A TikTok food critic called it "the worst kebab in Oslo".',
    ],
  },
  airbnb: {
    emoji: "🏠",
    name: "Airbnb",
    noun: "Airbnb",
    bankruptcyReasons: [
      "A squatter took over the house. {name} felt nice and gave it away.",
      "A guest threw a 300-person party. The house is gone.",
      "The landlord found out {name} was subletting.",
    ],
  },
  dropshipping: {
    emoji: "📦",
    name: "Dropshipping",
    noun: "dropshipping store",
    bankruptcyReasons: [
      "A Chinese hacker hacked {name}'s website and stole the customers' sensitive data.",
      "2,000 fidget spinners are stuck in customs forever.",
      "A customer got a brick instead of an iPhone and went viral.",
    ],
  },
};
