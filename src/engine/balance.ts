import type {
  BusinessType,
  PriceEvent,
  Office,
  RoundType,
  SlotId,
  StatusId,
  Tier,
  WheelId,
} from "./types";

/**
 * Every tunable number. A copy is stored with each game, so retuning never changes a
 * saved game. First guesses; the bot simulation tunes them.
 */
export interface Balance {
  roundTypes: Record<
    RoundType,
    {
      revenue: number;
      /** Revenue factor runs from 1 − spread (last in the activity) to 1 + spread (first). */
      spread: number;
      /** The activity, events and GM nudges move prices this many times as much. */
      swing: number;
    }
  >;
  company: {
    /** Revenue per round by tier, before the placing factor. */
    baseRevenue: Record<Tier, number>;
    /** Minimum company value per tier. */
    tierValue: Record<Tier, number>;
    /** Status costs, treatment and severance grow with the tier. */
    tierScale: Record<Tier, number>;
    /** Company sizes may differ by at most this many players after a firing or offer. */
    maxSizeGap: number;
    minSize: number;
    /** Firing someone costs this share of the company's value. */
    severance: number;
    debtInterest: number;
  };
  offices: Record<Office, { rent: number; revenue: number }>;
  /** One-off fee for moving office, either way. */
  moveFee: number;
  /** Bad slots × this for players whose company is in the tower. */
  towerWheel: number;
  stocks: {
    /** Every company's stock price at the start. */
    startPrice: number;
    /** Shares each company holds in itself from the start; locked, counted in its value. */
    founderShares: number;
    /** Brokerage: share of every buy and sell that goes to the broker. */
    fee: number;
    /** The largest move in one round, either way (0.3 = ±30%). × 1.5 when the swing is up. */
    cap: number;
    /** Activity: winner gets +place, last place −place, the rest in between. */
    place: number;
    /** Activity: × how many places the result beat the rank by price, over the entrants. */
    surprise: number;
    /** Statuses: a whole company of this status moves the price this much, per level. */
    statuses: Partial<Record<StatusId, number>>;
    events: Record<PriceEvent, number>;
    /** Seeded noise each round, ± this. */
    noise: number;
    /** A GM boom or crash moves the price this much on top. */
    nudge: number;
    /** A holder's position losing this much spins one or two members on the failure wheel. */
    crashSpin: number;
    /** A holder's position gaining this much spins one member on the success wheel. */
    boomSpin: number;
    /** The company's own price falling this much spins its CEO. */
    ownCrashSpin: number;
    /** A CEO's statuses count this many times in the statuses part: they make the paper. */
    ceoStatus: number;
  };
  ceo: {
    /** The stock this far behind the market since the CEO took over is a crisis (0.2 = 20%). */
    crisisDrop: number;
    /** Revenue lost every recap while in crisis. */
    crisisRevenue: number;
    /** A Forbes cover CEO's pay: this share of the company's cash × recaps paid so far. */
    forbesPay: number;
  };
  businesses: Record<
    BusinessType,
    { price: number; incomeChance: number; income: number; failChance: number }
  >;
  businessResale: number;
  wheel: {
    /** Each wheel's slots and their odds. A slot not listed is not on that wheel. */
    weights: Record<WheelId, Partial<Record<SlotId, number>>>;
    /** Multiplier on bad slots by trigger severity. */
    severity: [number, number, number];
    /** Bad slots × this when the player already has 2+ statuses. */
    pity: number;
    /** Good slots × this for players in the bottom third of companies. */
    underdog: number;
    lottery: number;
    burnoutRounds: [number, number];
    gymRounds: number;
    /** Revenue boost for the company of a player who went viral. */
    viralRevenue: number;
  };
  statuses: {
    /** Cost per round at the startup tier, × status level. */
    costs: Partial<Record<StatusId, number>>;
    /** A crypto bro puts this much into another company's stock every round, × level. */
    crypto: number;
    /** Share of the company's revenue a doomscroller loses every round, × level. */
    doomscroll: number;
    /** Treatment price at the startup tier. */
    treatment: Partial<Record<StatusId, number>>;
    /** Breaking up with a sugar baby costs this many rounds of its cost. */
    breakUpRounds: number;
  };
  slots: {
    /** Share of the company's cash at stake, × level. */
    stake: number;
    payouts: { multiplier: number; weight: number }[];
  };
  baby: {
    chance: number;
    step: number;
    /** Extra chance per sugar baby level. */
    sugarBaby: number;
    /** Hush money: this many rounds of the tier's base revenue. */
    hushRevenue: number;
    scandalRevenueCut: number;
    parentRevenueCut: number;
  };
  taxes: {
    /** Share of revenue and side business income. */
    corporate: number;
    /** Company value above this pays the wealth tax every round. */
    wealthThreshold: number;
    wealthRate: number;
  };
}

export const defaultBalance: Balance = {
  roundTypes: {
    standard: { revenue: 1, spread: 0.15, swing: 1 },
    recession: { revenue: 0.8, spread: 0.15, swing: 1 },
    bullMarket: { revenue: 1.1, spread: 0.4, swing: 2 },
    final: { revenue: 2, spread: 0.15, swing: 1 },
  },
  company: {
    baseRevenue: { startup: 70_000, scaleup: 85_000, corporation: 100_000, unicorn: 115_000 },
    tierValue: { startup: 0, scaleup: 400_000, corporation: 650_000, unicorn: 1_050_000 },
    tierScale: { startup: 1, scaleup: 1.5, corporation: 2, unicorn: 3 },
    maxSizeGap: 2,
    minSize: 2,
    severance: 0.04,
    debtInterest: 0.1,
  },
  offices: {
    garage: { rent: 5_000, revenue: 1 },
    office: { rent: 14_000, revenue: 1.3 },
    tower: { rent: 28_000, revenue: 1.6 },
  },
  moveFee: 5_000,
  towerWheel: 0.8,
  stocks: {
    startPrice: 100,
    founderShares: 1500,
    fee: 0.03,
    cap: 0.4,
    place: 0.05,
    surprise: 0.5,
    statuses: {
      alcoholic: -0.16,
      gambler: -0.1,
      sugarBaby: -0.08,
      cryptoBro: -0.06,
      burnout: -0.12,
      doomscroller: -0.08,
      parent: -0.04,
      gym: 0.12,
    },
    events: {
      tower: 0.04,
      office: 0.02,
      bankrupt: -0.06,
      coup: -0.05,
      fired: 0.03,
      scandal: -0.1,
      parent: -0.03,
      viral: 0.06,
      lottery: 0.04,
      crisis: -0.03,
      freshStart: 0.05,
      forbes: 0.08,
    },
    noise: 0.03,
    nudge: 0.2,
    crashSpin: 0.35,
    boomSpin: 0.3,
    ownCrashSpin: 0.4,
    ceoStatus: 2,
  },
  ceo: {
    crisisDrop: 0.3,
    crisisRevenue: 0.15,
    forbesPay: 0.03,
  },
  businesses: {
    kebab: { price: 30_000, incomeChance: 0.6, income: 6_000, failChance: 0.05 },
    airbnb: { price: 80_000, incomeChance: 0.5, income: 16_000, failChance: 0.05 },
    dropshipping: { price: 20_000, incomeChance: 0.2, income: 40_000, failChance: 0.2 },
  },
  businessResale: 0.8,
  wheel: {
    weights: {
      failure: {
        alcoholic: 14,
        gambler: 12,
        doomscroller: 10,
        touchedGrass: 24,
        therapy: 8,
        gym: 8,
        viral: 6,
        lottery: 2,
      },
      success: {
        humble: 50,
        forbes: 20,
        sugarBaby: 14,
        cryptoBro: 12,
        burnout: 12,
      },
    },
    severity: [1, 1.5, 2],
    pity: 0.5,
    underdog: 1.5,
    lottery: 100_000,
    burnoutRounds: [2, 3],
    gymRounds: 2,
    viralRevenue: 0.1,
  },
  statuses: {
    costs: { alcoholic: 3_000, sugarBaby: 5_000, parent: 3_000 },
    crypto: 5_000,
    doomscroll: 0.05,
    treatment: {
      alcoholic: 15_000,
      gambler: 15_000,
      cryptoBro: 8_000,
      burnout: 8_000,
      doomscroller: 6_000,
    },
    breakUpRounds: 12,
  },
  slots: {
    stake: 0.03,
    payouts: [
      { multiplier: 0, weight: 55 },
      { multiplier: 1, weight: 20 },
      { multiplier: 2, weight: 18 },
      { multiplier: 5, weight: 7 },
    ],
  },
  baby: {
    chance: 0.03,
    step: 0.03,
    sugarBaby: 0.1,
    hushRevenue: 1,
    scandalRevenueCut: 0.3,
    parentRevenueCut: 0.1,
  },
  taxes: {
    corporate: 0.22,
    wealthThreshold: 1_150_000,
    wealthRate: 0.01,
  },
};
