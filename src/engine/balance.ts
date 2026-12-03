import type {
  ArcId,
  BusinessType,
  Lifestyle,
  Role,
  RoundType,
  SlotId,
  StatusId,
  Ticker,
  Tier,
  WheelId,
} from "./types";

/** An amount that grows with salary: base + salaryShare × salary. */
export interface Scaled {
  base: number;
  salaryShare: number;
}

/**
 * Every tunable number. A copy is stored with each game, so retuning never changes a
 * saved game. First guesses; the bot simulation tunes them.
 */
export interface Balance {
  levels: {
    max: number;
    /** Total XP to reach a level, interpolated between [level, xp] keyframes. */
    xp: [number, number][];
    /** Salary per round at a level, interpolated between [level, amount] keyframes. */
    salary: [number, number][];
    ceo: number;
    cSuite: number;
    cSuiteSlots: number;
    cSuiteTitles: string[];
  };
  xp: {
    /** Every company member, every round. */
    baseline: number;
    /** Company XP: base + scale × (2 × performance − 1), then × the role multiplier. */
    companyBase: number;
    companyScale: number;
    good: Record<Role, number>;
    bad: Record<Role, number>;
    /** XP per place: index 0 is first place. */
    placing: number[];
    lifestyle: Record<Lifestyle, number>;
    gymPerRound: number;
    viral: number;
    burnoutFactor: number;
  };
  /** Cash per place: index 0 is first place. */
  prizes: number[];
  roundTypes: Record<
    RoundType,
    { market: number; prizes: number; revenue: number; xp: number; bonusPool: number }
  >;
  company: {
    seedPerMember: number;
    baseRevenue: Record<Tier, number>;
    /** Revenue factor runs from 1 − spread (last) to 1 + spread (first). */
    revenueSpread: number;
    savingsRate: number;
    valueMultiple: number;
    /** Minimum company value per tier. */
    tierValue: Record<Tier, number>;
    salaryMultiplier: Record<Tier, number>;
    /** Share of company value owned by its members. */
    equityPool: number;
    equityWeight: Record<Role | "trial", number>;
    trialRounds: number;
  };
  living: {
    rent: Record<Lifestyle, number>;
    food: Record<Lifestyle, number>;
    /** Lifestyle inflation: rent also takes this share of salary. */
    salaryShare: Record<Lifestyle, number>;
    debtInterest: number;
  };
  stocks: {
    price: Record<Ticker, number>;
    volatility: Record<Ticker, number>;
    /** Multiplier keyframes over game progress (0–1). */
    arcs: Record<ArcId, [number, number][]>;
    nudge: number;
    crashSpin: number;
    /** A rise this big (0.4 = +40%) spins the success wheel for every holder. */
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
  cSuiteBusinessDiscount: number;
  wheel: {
    /** Each wheel's slots and their odds. A slot not listed is not on that wheel. */
    weights: Record<WheelId, Partial<Record<SlotId, number>>>;
    /** Multiplier on bad slots by trigger severity. */
    severity: [number, number, number];
    /** Bad slots × this when the player already has 2+ statuses. */
    pity: number;
    /** Good slots × this for players in the bottom third. */
    underdog: number;
    lottery: number;
    burnoutRounds: [number, number];
    gymRounds: number;
  };
  statuses: {
    /** Cost per round: (base + salaryShare × salary) × status level. */
    costs: Partial<Record<StatusId, Scaled>>;
    cryptoShare: number;
    parentSalaryCut: number;
    /** Treatment price: base + salaryShare × salary. */
    treatment: Partial<Record<StatusId, Scaled>>;
    /** Breaking up with a sugar baby costs this many rounds of living costs. */
    breakUpRounds: number;
  };
  slots: {
    stake: number;
    payouts: { multiplier: number; weight: number }[];
  };
  drama: {
    voteCost: number;
    demotionLevels: number;
    severancePerLevel: number;
    minOfferPerLevel: number;
    viralOfferMultiplier: number;
    bonusPoolShare: number;
  };
  baby: {
    chance: number;
    step: number;
    /** Extra chance per sugar baby level. */
    sugarBaby: number;
    hushSalaries: number;
    scandalRevenueCut: number;
    parentRevenueCut: number;
  };
  taxes: {
    /** Marginal income tax: [from amount, rate] per round, on salary and bonus. */
    income: [number, number][];
    /** Net worth above this pays the wealth tax every round. */
    wealthThreshold: number;
    wealthRate: number;
  };
  pensionPerLevel: number;
}

export const defaultBalance: Balance = {
  levels: {
    max: 100,
    xp: [
      [1, 0],
      [10, 300],
      [20, 900],
      [30, 1_500],
      [50, 4_500],
      [70, 9_000],
      [100, 18_000],
    ],
    salary: [
      [1, 0],
      [10, 5_000],
      [20, 10_000],
      [30, 15_000],
      [50, 40_000],
      [70, 80_000],
      [100, 200_000],
    ],
    ceo: 30,
    cSuite: 20,
    cSuiteSlots: 2,
    cSuiteTitles: ["CFO", "COO"],
  },
  xp: {
    baseline: 150,
    companyBase: 200,
    companyScale: 400,
    good: { ceo: 4, cSuite: 2.5, employee: 1 },
    bad: { ceo: 3, cSuite: 2, employee: 0.5 },
    placing: [500, 300, 150],
    lifestyle: { studio: 0, apartment: 50, penthouse: 150 },
    gymPerRound: 300,
    viral: 500,
    burnoutFactor: 0.5,
  },
  prizes: [5_000, 3_000, 1_000],
  roundTypes: {
    standard: { market: 1, prizes: 1, revenue: 1, xp: 1, bonusPool: 0 },
    boardMeeting: { market: 1, prizes: 1, revenue: 1, xp: 1, bonusPool: 1 },
    transferWindow: { market: 1, prizes: 1, revenue: 1, xp: 1, bonusPool: 0 },
    recession: { market: 0.85, prizes: 1, revenue: 0.8, xp: 1, bonusPool: 0 },
    bullMarket: { market: 1.1, prizes: 1.5, revenue: 1.1, xp: 1, bonusPool: 0 },
    final: { market: 1, prizes: 2, revenue: 2, xp: 2, bonusPool: 0 },
  },
  company: {
    seedPerMember: 25_000,
    baseRevenue: { startup: 40_000, scaleup: 80_000, corporation: 160_000, unicorn: 320_000 },
    revenueSpread: 0.5,
    savingsRate: 0.01,
    valueMultiple: 3,
    tierValue: { startup: 0, scaleup: 250_000, corporation: 600_000, unicorn: 1_500_000 },
    salaryMultiplier: { startup: 1, scaleup: 1.2, corporation: 1.5, unicorn: 2 },
    equityPool: 0.3,
    equityWeight: { ceo: 3, cSuite: 2, employee: 1, trial: 0.5 },
    trialRounds: 2,
  },
  living: {
    rent: { studio: 1_500, apartment: 4_000, penthouse: 10_000 },
    food: { studio: 500, apartment: 1_000, penthouse: 2_500 },
    salaryShare: { studio: 0.05, apartment: 0.1, penthouse: 0.2 },
    debtInterest: 0.1,
  },
  stocks: {
    price: { BRNG: 100, LAKS: 60, OILY: 80, GPTX: 40, GOOS: 20, DOGK: 5 },
    volatility: { BRNG: 0.04, LAKS: 0.1, OILY: 0.1, GPTX: 0.22, GOOS: 0.35, DOGK: 0.4 },
    arcs: {
      steadyClimb: [
        [0, 1],
        [1, 1.8],
      ],
      slowDecline: [
        [0, 1],
        [1, 0.6],
      ],
      pumpAndDump: [
        [0, 1],
        [0.5, 3],
        [0.65, 0.7],
        [1, 0.5],
      ],
      crashAndComeback: [
        [0, 1],
        [0.3, 0.4],
        [1, 1.6],
      ],
      lateMoon: [
        [0, 1],
        [0.7, 0.9],
        [1, 4],
      ],
      sideways: [
        [0, 1],
        [1, 1.05],
      ],
    },
    nudge: 0.45,
    crashSpin: 0.4,
    boomSpin: 0.6,
    rumourAccuracy: 0.7,
    rumoursMin: 1,
    rumoursMax: 3,
  },
  businesses: {
    kebab: { price: 15_000, incomeChance: 0.6, income: 3_000, failChance: 0.05 },
    airbnb: { price: 40_000, incomeChance: 0.5, income: 8_000, failChance: 0.05 },
    dropshipping: { price: 10_000, incomeChance: 0.2, income: 20_000, failChance: 0.2 },
  },
  businessResale: 0.5,
  cSuiteBusinessDiscount: 0.2,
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
        lifestyleInflation: 12,
        sugarBaby: 8,
        cryptoBro: 10,
        burnout: 10,
      },
    },
    severity: [1, 1.5, 2],
    pity: 0.5,
    underdog: 1.5,
    lottery: 50_000,
    burnoutRounds: [2, 3],
    gymRounds: 2,
  },
  statuses: {
    costs: {
      alcoholic: { base: 1_000, salaryShare: 0.05 },
      lifestyleInflation: { base: 0, salaryShare: 0.1 },
      sugarBaby: { base: 2_000, salaryShare: 0.1 },
    },
    cryptoShare: 0.2,
    parentSalaryCut: 0.2,
    treatment: {
      alcoholic: { base: 10_000, salaryShare: 1 },
      gambler: { base: 8_000, salaryShare: 1 },
      lifestyleInflation: { base: 5_000, salaryShare: 1 },
      cryptoBro: { base: 5_000, salaryShare: 0.5 },
      burnout: { base: 5_000, salaryShare: 0.5 },
      doomscroller: { base: 3_000, salaryShare: 0.5 },
    },
    breakUpRounds: 12,
  },
  slots: {
    stake: 0.1,
    payouts: [
      { multiplier: 0, weight: 55 },
      { multiplier: 1, weight: 20 },
      { multiplier: 2, weight: 18 },
      { multiplier: 5, weight: 7 },
    ],
  },
  drama: {
    voteCost: 5_000,
    demotionLevels: 20,
    severancePerLevel: 500,
    minOfferPerLevel: 500,
    viralOfferMultiplier: 1.5,
    bonusPoolShare: 0.1,
  },
  baby: {
    chance: 0.03,
    step: 0.03,
    sugarBaby: 0.1,
    hushSalaries: 3,
    scandalRevenueCut: 0.3,
    parentRevenueCut: 0.1,
  },
  taxes: {
    income: [
      [0, 0],
      [10_000, 0.25],
      [40_000, 0.4],
      [100_000, 0.55],
    ],
    wealthThreshold: 250_000,
    wealthRate: 0.01,
  },
  pensionPerLevel: 1_000,
};
