import type { RoundType, SlotCombo, SlotId, SpinGroup, StatusId } from "./types";

/**
 * Every tunable number. A copy is stored with each game, so retuning never changes a
 * saved game. First guesses; the bot simulation tunes them.
 */
export interface Balance {
  roundTypes: Record<RoundType, { prize: number }>;
  /** First place's prize; last gets nothing, the places between are evenly spread. */
  firstPrize: number;
  company: {
    /** Teams may differ by at most this many players after a firing. */
    maxSizeGap: number;
    /** No firing may leave a team smaller than this. */
    minSize: number;
  };
  bets: {
    /** A winning bet pays back this many times the stake. */
    payout: number;
    /** With only two teams the only bet is on the opponent, so it pays less. */
    twoTeams: number;
    /** The most a team may stake in one bet; null lets it bet all its cash. */
    maxStake: number | null;
  };
  wheel: {
    /** Odds per spin group, in percent. */
    weights: Record<SpinGroup, Record<SlotId, number>>;
  };
  statuses: {
    /** What a status costs the team every round. */
    costs: Partial<Record<StatusId, number>>;
    /** What curing a status costs, about three rounds of it. */
    cure: Record<StatusId, number>;
  };
  /** The slot machine a gambler plays for the team every results screen. */
  slots: { combo: SlotCombo; amount: number; weight: number }[];
}

const statusOdds = (each: number) => ({
  alcoholic: each,
  sugarBaby: each,
  doomscroller: each,
  gambler: each,
});

export const defaultBalance: Balance = {
  roundTypes: {
    standard: { prize: 1 },
    layoffs: { prize: 1 },
    final: { prize: 2 },
  },
  firstPrize: 300,
  company: {
    maxSizeGap: 2,
    minSize: 2,
  },
  bets: {
    payout: 3,
    twoTeams: 2,
    maxStake: null,
  },
  wheel: {
    weights: {
      winners: { nothing: 20, therapy: 0, ...statusOdds(20) },
      losers: { nothing: 45, therapy: 15, ...statusOdds(10) },
      fired: { nothing: 40, therapy: 40, ...statusOdds(5) },
      gm: { nothing: 30, therapy: 10, ...statusOdds(15) },
    },
  },
  statuses: {
    costs: { alcoholic: 30, sugarBaby: 50 },
    cure: { alcoholic: 100, sugarBaby: 150, doomscroller: 250, gambler: 50 },
  },
  slots: [
    { combo: "none", amount: -60, weight: 55 },
    { combo: "pair", amount: -30, weight: 25 },
    { combo: "cherries", amount: 50, weight: 12 },
    { combo: "bells", amount: 150, weight: 6 },
    { combo: "jackpot", amount: 500, weight: 2 },
  ],
};
