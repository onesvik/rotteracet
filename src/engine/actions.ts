import type {
  ActivityMode,
  BusinessType,
  Nudge,
  Office,
  RoundType,
  Side,
  SlotId,
  StatusId,
  WheelId,
} from "./types";

export interface TrophyAward {
  name: string;
  winners: string[];
  /** Cash to each winner's company. */
  cash: number;
  /** Career points to each winner. */
  points: number;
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
  /** Pushes a company's stock at the next market. `stock` is the company id. */
  | { type: "nudge"; stock: string; nudge: Nudge | null }
  | { type: "babyChoice"; playerId: string; choice: "hush" | "raise" }
  // Activity
  | { type: "setActivityName"; name: string }
  | { type: "setActivityMode"; mode: ActivityMode }
  | {
      type: "recordActivity";
      mode: ActivityMode;
      /** Place per company (team) or player (individual), 1 = first. Ties share a place. */
      placings: Record<string, number>;
      /** Team activities: players who sat out. */
      sittingOut?: string[];
    }
  | { type: "skipActivity" }
  | ({ type: "awardTrophy" } & TrophyAward)
  // Wheel: resolves every pending spin
  | { type: "spin" }
  // Decisions: company orders, as the CEO tells the GM
  /** Opens or adds to a position in another company's stock (`stock` is its id). */
  | { type: "buyStock"; companyId: string; stock: string; side: Side; amount: number }
  | { type: "sellStock"; companyId: string; stock: string; side: Side; amount: number | "all" }
  | { type: "buyBusiness"; companyId: string; business: BusinessType }
  | { type: "sellBusiness"; companyId: string; businessId: string }
  | { type: "moveOffice"; companyId: string; office: Office }
  | { type: "treat"; playerId: string; status: StatusId }
  | { type: "fire"; companyId: string; playerId: string }
  | { type: "splitBonus"; companyId: string; split: Record<string, number> }
  | { type: "offer"; companyId: string; playerId: string; amount: number; accepted: boolean }
  // Decisions: coups
  | { type: "stageCoup"; challengerId: string }
  | { type: "castVote"; voterId: string; inFavour: boolean }
  | { type: "closeVote" }
  /** A company picks its CEO after the old one left. Also a GM power at any time. */
  | { type: "pickCeo"; companyId: string; playerId: string }
  // GM powers
  | { type: "forceStatus"; playerIds: string[]; status: StatusId; trigger: string | null }
  | { type: "forceSpin"; playerIds: string[]; wheel: WheelId }
  | { type: "forceSlot"; playerId: string; slot: SlotId }
  | { type: "forceBaby"; playerId: string }
  | { type: "forceBankrupt"; businessId: string; reason: string | null }
  | { type: "setRoundType"; round: number; roundType: RoundType }
  | { type: "cure"; playerId: string; status: StatusId }
  | { type: "adjustCash"; companyIds: string[]; amount: number; reason: string }
  | { type: "adjustPoints"; playerIds: string[]; amount: number; reason: string }
  | { type: "movePlayer"; playerId: string; companyId: string }
  | { type: "editPlayer"; playerId: string; name?: string; avatar?: string }
  | { type: "removePlayer"; playerId: string };

export type ActionType = Action["type"];
export type ActionOf<T extends ActionType> = Extract<Action, { type: T }>;
