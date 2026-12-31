import type { Action } from "./actions";
import type { Balance } from "./balance";

/**
 * A round's screens. `decisions` is "Trading" (bets, firings, cures), `recap` is the
 * results. The code says company where the game says team.
 */
export const SCREENS = ["decisions", "activity", "recap"] as const;
export type RoundScreen = (typeof SCREENS)[number];
export type Screen = RoundScreen | "end";

export const ROUND_TYPES = ["standard", "layoffs", "final"] as const;
export type RoundType = (typeof ROUND_TYPES)[number];

/** The bad habits a player can carry. All come from the wheel. */
export const STATUSES = ["alcoholic", "sugarBaby", "doomscroller", "gambler"] as const;
export type StatusId = (typeof STATUSES)[number];

/** Every slot on the wheel: nothing, therapy, or a status. */
/** Good slots that pay: once (lottery, viral post) or for a few rounds (gym arc). */
export const GOOD_SLOTS = ["gym", "viral", "lottery"] as const;
export type GoodSlot = (typeof GOOD_SLOTS)[number];

export const SLOTS = ["nothing", "therapy", ...STATUSES, ...GOOD_SLOTS] as const;
export type SlotId = (typeof SLOTS)[number];
export type SlotKind = "bad" | "neutral" | "good";

/** Who is spinning, which sets the wheel's odds. */
export const SPIN_GROUPS = ["winners", "losers", "fired", "gm"] as const;
export type SpinGroup = (typeof SPIN_GROUPS)[number];

export type Trigger =
  | { kind: "firstPlace" }
  | { kind: "lastPlace" }
  /** `by` is the company that fired the player. */
  | { kind: "fired"; by: string }
  | { kind: "gm"; text: string | null };

// ---------------------------------------------------------------------------
// Config: what the GM sets up before the game starts.

export interface PlayerConfig {
  id: string;
  name: string;
  /** An emoji, or a data URL for a photo. */
  avatar: string;
  /** Statuses the player starts with, already working in round 1. For trying them out. */
  statuses?: StatusId[];
}

export interface CompanyConfig {
  id: string;
  name: string;
  members: string[];
  /** The team's own ticker, picked at the table: "RAT". Defaults to one from its name. */
  ticker?: string;
  /** The player the team chose as CEO. */
  ceo?: string;
}

export interface RoundConfig {
  type: RoundType;
  activity?: string;
}

export interface GameConfig {
  players: PlayerConfig[];
  companies: CompanyConfig[];
  /**
   * Rounds planned ahead, for bots and demos. The GM plans none: after each round the GM
   * picks the next one's type, and a round without a plan is standard.
   */
  rounds: RoundConfig[];
  /**
   * The evening's activities, in order. Each new round gets the first one not played yet,
   * unless the GM names it.
   */
  activities?: string[];
  /** Each team's starting cash, whatever its size. */
  startingCash: number;
}

/** Everything needed to rebuild a game: state is `actions` replayed from the start. */
export interface Game {
  config: GameConfig;
  balance: Balance;
  seed: string;
  actions: Action[];
}

// ---------------------------------------------------------------------------
// State: computed by replaying the action log. Never stored.

export interface StatusState {
  /** The round it was gained. Costs start from the next results. */
  since: number;
}

export interface PlayerState {
  id: string;
  name: string;
  avatar: string;
  /** null only for a removed player. */
  companyId: string | null;
  statuses: Partial<Record<StatusId, StatusState>>;
  /** Therapy with nothing to cure: the next bad slot misses. */
  immune: boolean;
  /** A gym arc from the wheel: pays the team in the results of the next few rounds. */
  gym?: { since: number };
  removed: boolean;
}

export interface CompanyState {
  id: string;
  name: string;
  ticker: string;
  /** Can go below zero. */
  cash: number;
  /**
   * Who fires: the CEO fires a player, or the rest of the team fires the CEO (a coup).
   * null until the GM names one, and after the CEO leaves the team.
   */
  ceoId: string | null;
}

export interface ActivityResult {
  name: string | null;
  /** The GM's place per company, 1 = first. Ties share a place. */
  placings: Record<string, number>;
  /** Players who sat out. */
  sittingOut: string[];
}

export interface Bet {
  /** The company bet on. */
  on: string;
  stake: number;
}

export interface RoundRecord {
  type: RoundType;
  activityName: string | null;
  /** null until recorded; `skipped` when the GM skipped it. */
  activity: ActivityResult | "skipped" | null;
  /** Each company's place in the activity, 1 = first. */
  companyPlaces: Record<string, number>;
  /** Each company's bet this round, by company id. */
  bets: Record<string, Bet>;
  /** Companies that fired someone this round. */
  fired: string[];
  /** Each company's cash when the round started. */
  startCash: Record<string, number>;
}

export interface PendingSpin {
  playerId: string;
  trigger: Trigger;
}

export interface LedgerEntry {
  round: number;
  companyId: string;
  /** The member who caused it, for statuses, cures and slots. */
  playerId: string | null;
  kind: LedgerKind;
  amount: number;
  note: string | null;
}

export type LedgerKind =
  | "prize"
  | "bet"
  | "betWin"
  | "betRefund"
  | "status"
  | "slots"
  | "cure"
  | "correction"
  /** A good slot's one-off money: the lottery, a viral post. */
  | "wheel"
  /** A gym arc's money in the results. */
  | "gym";

/** One of the slot machine's combinations. */
export const SLOT_COMBOS = ["none", "pair", "cherries", "bells", "jackpot"] as const;
export type SlotCombo = (typeof SLOT_COMBOS)[number];

type MomentBody =
  | { kind: "roundStart"; roundType: RoundType }
  | {
      kind: "spin";
      playerId: string;
      /** The player's team when the wheel stopped. */
      companyId: string | null;
      trigger: Trigger;
      slot: SlotId;
      habit: string;
      /** The status therapy cured, if any. */
      cured: StatusId | null;
      /** Therapy earlier made this bad slot miss. */
      immune: boolean;
    }
  | { kind: "slots"; playerId: string; companyId: string; combo: SlotCombo; amount: number }
  | { kind: "bet"; companyId: string; on: string; stake: number }
  | { kind: "fired"; companyId: string; playerId: string; to: string; coup?: true }
  | { kind: "ceo"; companyId: string; playerId: string }
  | { kind: "joined"; companyId: string; playerId: string; from: string | null; reason: "gm" }
  | { kind: "gameOver" };

/** Something the TV plays. `gmOnly` moments never reach the TV. */
export type Moment = MomentBody & { round: number; screen: Screen; gmOnly?: true };
export type MomentKind = Moment["kind"];

export interface State {
  config: GameConfig;
  balance: Balance;
  seed: string;
  round: number;
  screen: Screen;
  roundTypes: RoundType[];
  /** Activity names the GM gave a round before it started, by round. "" means none. */
  activityNames: Record<number, string>;
  playerOrder: string[];
  companyOrder: string[];
  players: Record<string, PlayerState>;
  companies: Record<string, CompanyState>;
  /** The result the next spin of a player lands on. */
  forcedSlots: Record<string, SlotId>;
  rounds: RoundRecord[];
  ledger: LedgerEntry[];
  moments: Moment[];
  pendingSpins: PendingSpin[];
}
