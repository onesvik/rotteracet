import type {
  BusinessType,
  Lifestyle,
  Nudge,
  RoundType,
  SlotId,
  StatusId,
  Ticker,
  WheelId,
} from "./types";

export interface TrophyAward {
  name: string;
  winners: string[];
  cash: number;
  xp: number;
}

/**
 * Everything the GM can enter. The action log is the only saved game state; all else is
 * computed by replaying it.
 */
export type Action =
  // Flow
  | { type: "advance" }
  | { type: "endGame" }
  // Round start
  | { type: "nudge"; ticker: Ticker; nudge: Nudge | null }
  | { type: "babyChoice"; playerId: string; choice: "hush" | "raise" }
  // Activity
  | { type: "setActivityName"; name: string }
  | {
      type: "recordActivity";
      mode: "player" | "company";
      /** Place per player or company id, 1 = first. Ties share a place. */
      placings: Record<string, number>;
    }
  | { type: "skipActivity" }
  | ({ type: "awardTrophy" } & TrophyAward)
  // Wheel: resolves every pending spin
  | { type: "spin" }
  // Decisions: per player
  /** No longer entered, and does nothing. Kept so saves that have it still load. */
  | { type: "markDone"; playerId: string; done: boolean }
  | { type: "buyStock"; playerId: string; ticker: Ticker; amount: number }
  | { type: "sellStock"; playerId: string; ticker: Ticker; amount: number | "all" }
  | { type: "buyBusiness"; playerId: string; business: BusinessType }
  | { type: "sellBusiness"; playerId: string; businessId: string }
  | { type: "setLifestyle"; playerId: string; lifestyle: Lifestyle }
  | { type: "treat"; playerId: string; status: StatusId }
  | { type: "callVote"; companyId: string; challengerId: string }
  | { type: "castVote"; voterId: string; inFavour: boolean }
  | { type: "closeVote" }
  // Decisions: per company, by the CEO
  | { type: "splitBonus"; companyId: string; split: Record<string, number> }
  | { type: "investTreasury"; companyId: string; ticker: Ticker; amount: number }
  | { type: "divestTreasury"; companyId: string; ticker: Ticker; amount: number | "all" }
  | { type: "fire"; companyId: string; playerId: string }
  | { type: "hire"; companyId: string; playerId: string; signOn: number }
  | { type: "offer"; companyId: string; playerId: string; signOn: number; accepted: boolean }
  // GM powers
  | { type: "forceStatus"; playerIds: string[]; status: StatusId; trigger: string | null }
  | { type: "forceSpin"; playerIds: string[]; wheel: WheelId }
  | { type: "forceSlot"; playerId: string; slot: SlotId }
  | { type: "forceBaby"; playerId: string }
  | { type: "forceBankrupt"; businessId: string; reason: string | null }
  | { type: "setRoundType"; round: number; roundType: RoundType }
  | { type: "cure"; playerId: string; status: StatusId }
  | { type: "adjust"; playerIds: string[]; cash: number; xp: number; reason: string }
  | { type: "editPlayer"; playerId: string; name?: string; avatar?: string }
  | { type: "removePlayer"; playerId: string };

export type ActionType = Action["type"];
export type ActionOf<T extends ActionType> = Extract<Action, { type: T }>;
