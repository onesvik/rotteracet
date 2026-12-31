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
    /** What the good slots pay the team. */
    lottery: number;
    viral: number;
    gym: { perRound: number; rounds: number };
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

const habitOdds = (
  gambler: number,
  doomscroller: number,
  alcoholic: number,
  sugarBaby: number,
) => ({
  gambler,
  doomscroller,
  alcoholic,
  sugarBaby,
});

const goodOdds = (gym: number, viral: number, lottery: number) => ({ gym, viral, lottery });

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
    // Nothing is always 40%. The milder an effect, good or bad, the likelier it is.
    weights: {
      winners: {
        nothing: 40,
        ...habitOdds(20, 18, 12, 10),
        therapy: 0,
        ...goodOdds(0, 0, 0),
      },
      losers: {
        nothing: 40,
        ...habitOdds(14, 12, 8, 6),
        therapy: 6,
        ...goodOdds(7, 5, 2),
      },
      fired: {
        nothing: 40,
        ...habitOdds(7, 6, 4, 3),
        therapy: 13,
        ...goodOdds(13, 9, 5),
      },
      gm: {
        nothing: 40,
        ...habitOdds(16, 14, 10, 8),
        therapy: 4,
        ...goodOdds(4, 3, 1),
      },
    },
    lottery: 150,
    viral: 100,
    gym: { perRound: 30, rounds: 3 },
  },
  statuses: {
    costs: { alcoholic: 30, sugarBaby: 50, doomscroller: 40 },
    cure: { alcoholic: 90, sugarBaby: 150, doomscroller: 120, gambler: 45 },
  },
  slots: [
    { combo: "none", amount: -60, weight: 55 },
    { combo: "pair", amount: -30, weight: 25 },
    { combo: "cherries", amount: 50, weight: 12 },
    { combo: "bells", amount: 150, weight: 6 },
    { combo: "jackpot", amount: 500, weight: 2 },
  ],
};
