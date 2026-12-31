import type { RoundType, SlotId, StatusId } from "./types";

/**
 * Everything the GM can enter. The action log is the only saved game state; all else is
 * computed by replaying it.
 */
export type Action =
  // Flow
  | { type: "advance" }
  | { type: "endGame" }
  // Trading: what each team shouts
  /** Bets `amount` of the company's cash on another company winning the activity. */
  | { type: "bet"; companyId: string; on: string; amount: number }
  /** Fires a member to a company the firing company picks. */
  | { type: "fire"; companyId: string; playerId: string; to: string }
  /** Pays to cure a member's status. */
  | { type: "treat"; playerId: string; status: StatusId }
  // Activity
  /** Names this round's activity, or the next round's when `round` says so. */
  | { type: "setActivityName"; name: string; round?: number }
  | {
      type: "recordActivity";
      /** Place per company, 1 = first. Ties share a place. */
      placings: Record<string, number>;
      sittingOut?: string[];
    }
  | { type: "skipActivity" }
  // Wheel: resolves every pending spin
  | { type: "spin" }
  // GM powers
  | { type: "forceStatus"; playerIds: string[]; status: StatusId; trigger: string | null }
  | { type: "forceSpin"; playerIds: string[] }
  | { type: "forceSlot"; playerId: string; slot: SlotId }
  | { type: "setRoundType"; round: number; roundType: RoundType }
  | { type: "cure"; playerId: string; status: StatusId }
  | { type: "adjustCash"; companyIds: string[]; amount: number; reason: string }
  | { type: "movePlayer"; playerId: string; companyId: string }
  | { type: "editPlayer"; playerId: string; name?: string; avatar?: string }
  | { type: "setCeo"; companyId: string; playerId: string }
  | { type: "removePlayer"; playerId: string };

export type ActionType = Action["type"];
export type ActionOf<T extends ActionType> = Extract<Action, { type: T }>;
