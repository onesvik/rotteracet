import type {
  ArcId,
  BusinessType,
  Office,
  RoundType,
  SlotId,
  StatusId,
  Ticker,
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
    { market: number; revenue: number; points: number; bonusPool: number }
  >;
  company: {
    /** Revenue per round by tier, before the placing factor. */
    baseRevenue: Record<Tier, number>;
    /** Revenue factor runs from 1 − spread (last) to 1 + spread (first). */
    revenueSpread: number;
    /** Minimum company value per tier. */
    tierValue: Record<Tier, number>;
    /** Status costs, treatment and severance grow with the tier. */
    tierScale: Record<Tier, number>;
    /** Company sizes may differ by at most this many players after a firing or offer. */
    maxSizeGap: number;
    minSize: number;
    severance: number;
    debtInterest: number;
  };
  offices: Record<Office, { rent: number; revenue: number }>;
  /** One-off fee for moving office, either way. */
  moveFee: number;
  /** Bad slots × this for players whose company is in the tower. */
  towerWheel: number;
  points: {
    /** Individual activity, by place: index 0 is first. */
    individual: number[];
    /** Team activity, by company place, to everyone who played. */
    team: number[];
    /** Every member of the companies with the biggest value growth this round. */
    company: number[];
    ceo: number;
    /** Bonus pool per member at a board meeting. */
    bonusPerMember: number;
    viral: number;
  };
  stocks: {
    price: Record<Ticker, number>;
    volatility: Record<Ticker, number>;
    /** Multiplier keyframes over game progress (0–1). */
    arcs: Record<ArcId, [number, number][]>;
    /** Brokerage: share of every buy and sell that goes to the broker. */
    fee: number;
    nudge: number;
    crashSpin: number;
    /** A rise this big (0.6 = +60%) spins the success wheel for one member. */
    boomSpin: number;
    rumourAccuracy: number;
    rumoursMin: number;
    rumoursMax: number;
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
    /** DOGK a crypto bro makes the company buy every round, × level. */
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
    standard: { market: 1, revenue: 1, points: 1, bonusPool: 0 },
    boardMeeting: { market: 1, revenue: 1, points: 1, bonusPool: 1 },
    transferWindow: { market: 1, revenue: 1, points: 1, bonusPool: 0 },
    recession: { market: 0.85, revenue: 0.8, points: 1, bonusPool: 0 },
    bullMarket: { market: 1.1, revenue: 1.1, points: 1, bonusPool: 0 },
    final: { market: 1, revenue: 2, points: 2, bonusPool: 0 },
  },
  company: {
    baseRevenue: { startup: 70_000, scaleup: 85_000, corporation: 100_000, unicorn: 115_000 },
    revenueSpread: 0.35,
    tierValue: { startup: 0, scaleup: 250_000, corporation: 500_000, unicorn: 900_000 },
    tierScale: { startup: 1, scaleup: 1.5, corporation: 2, unicorn: 3 },
    maxSizeGap: 2,
    minSize: 2,
    severance: 10_000,
    debtInterest: 0.1,
  },
  offices: {
    garage: { rent: 5_000, revenue: 1 },
    office: { rent: 14_000, revenue: 1.3 },
    tower: { rent: 28_000, revenue: 1.6 },
  },
  moveFee: 5_000,
  towerWheel: 0.8,
  points: {
    individual: [5, 4, 3, 2, 1],
    team: [4, 3, 2, 1],
    company: [2, 1],
    ceo: 1,
    bonusPerMember: 1,
    viral: 3,
  },
  stocks: {
    price: { BRNG: 100, LAKS: 60, OILY: 80, GPTX: 40, GOOS: 20, DOGK: 5 },
    volatility: { BRNG: 0.05, LAKS: 0.125, OILY: 0.125, GPTX: 0.275, GOOS: 0.44, DOGK: 0.5 },
    arcs: {
      steadyClimb: [
        [0, 1],
        [1, 1.25],
      ],
      slowDecline: [
        [0, 1],
        [1, 0.5],
      ],
      pumpAndDump: [
        [0, 1],
        [0.5, 2.5],
        [0.65, 0.55],
        [1, 0.35],
      ],
      crashAndComeback: [
        [0, 1],
        [0.3, 0.4],
        [1, 1.1],
      ],
      lateMoon: [
        [0, 1],
        [0.7, 0.75],
        [1, 2],
      ],
      sideways: [
        [0, 1],
        [1, 0.95],
      ],
    },
    fee: 0.03,
    nudge: 0.45,
    crashSpin: 0.4,
    boomSpin: 0.6,
    rumourAccuracy: 0.8,
    rumoursMin: 1,
    rumoursMax: 3,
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
    wealthThreshold: 1_000_000,
    wealthRate: 0.01,
  },
};
