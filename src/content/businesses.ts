import type { BusinessType } from "../engine/types";

export interface BusinessInfo {
  emoji: string;
  name: string;
  /** Mid-sentence name: "The kebab shop went bankrupt". */
  noun: string;
  bankruptcyReasons: string[];
}

export const businesses: Record<BusinessType, BusinessInfo> = {
  kebab: {
    emoji: "🥙",
    name: "Kebab shop",
    noun: "kebab shop",
    bankruptcyReasons: [
      "Your employee was dealing weed from the counter. Police shut it down.",
      "The health inspector found a rat in the döner.",
      'A TikTok food critic called it "the worst kebab in Oslo".',
    ],
  },
  airbnb: {
    emoji: "🏠",
    name: "Airbnb",
    noun: "Airbnb",
    bankruptcyReasons: [
      "A squatter took over the house. You felt nice and gave it to him.",
      "A guest threw a 300-person party. The house is gone.",
      "The landlord found out you were subletting.",
    ],
  },
  dropshipping: {
    emoji: "📦",
    name: "Dropshipping",
    noun: "dropshipping store",
    bankruptcyReasons: [
      "A Chinese hacker hacked your website and stole your customers' sensitive data.",
      "2,000 fidget spinners are stuck in customs forever.",
      "A customer got a brick instead of an iPhone and went viral.",
    ],
  },
};
