import type { Action } from "./actions";
import type { Balance } from "./balance";

export const SCREENS = [
  "roundStart",
  "decisions",
  "activity",
  "market",
  "recap",
  "standings",
] as const;
export type RoundScreen = (typeof SCREENS)[number];
export type Screen = RoundScreen | "end";

export const ROUND_TYPES = [
  "standard",
  "boardMeeting",
  "transferWindow",
  "recession",
  "bullMarket",
  "final",
] as const;
export type RoundType = (typeof ROUND_TYPES)[number];

export const OFFICES = ["garage", "office", "tower"] as const;
export type Office = (typeof OFFICES)[number];
export const TIERS = ["startup", "scaleup", "corporation", "unicorn"] as const;
export type Tier = (typeof TIERS)[number];

/** Team: the GM places companies. Individual: the GM places every player. */
export type ActivityMode = "team" | "individual";

export const TICKERS = ["BRNG", "LAKS", "OILY", "GPTX", "GOOS", "DOGK"] as const;
export type Ticker = (typeof TICKERS)[number];
export const ARCS = [
  "steadyClimb",
  "slowDecline",
  "pumpAndDump",
  "crashAndComeback",
  "lateMoon",
  "sideways",
] as const;
export type ArcId = (typeof ARCS)[number];
export type Nudge = "boom" | "crash" | "flat";

export const BUSINESS_TYPES = ["kebab", "airbnb", "dropshipping"] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number];

/** Statuses a player can carry. All but `parent` come from the wheel. */
export const STATUSES = [
  "alcoholic",
  "gambler",
  "sugarBaby",
  "cryptoBro",
  "burnout",
  "doomscroller",
  "gym",
  "parent",
] as const;
export type StatusId = (typeof STATUSES)[number];

export const SLOTS = [
  "alcoholic",
  "gambler",
  "sugarBaby",
  "cryptoBro",
  "burnout",
  "doomscroller",
  "touchedGrass",
  "humble",
  "therapy",
  "gym",
  "viral",
  "lottery",
] as const;
export type SlotId = (typeof SLOTS)[number];
export type SlotKind = "bad" | "neutral" | "good";

/** The failure wheel spins after bad events, the success wheel after good ones. */
export const WHEELS = ["failure", "success"] as const;
export type WheelId = (typeof WHEELS)[number];

export type Trigger =
  // Failure wheel
  | { kind: "lastPlace" }
  | { kind: "fired"; by: string }
  | { kind: "ousted"; by: string }
  | { kind: "failedCoup"; ceo: string }
  | { kind: "stockCrash"; ticker: Ticker; drop: number }
  | { kind: "bankrupt"; business: BusinessType }
  | { kind: "broke"; companyId: string }
  // Success wheel
  | { kind: "firstPlace" }
  | { kind: "tookOver"; companyId: string }
  | { kind: "stockBoom"; ticker: Ticker; rise: number }
  | { kind: "tierUp"; companyId: string; tier: Tier }
  // Either, from the force panel
  | { kind: "gm"; text: string | null; wheel: WheelId };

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
  /** Picked by the company before round 1. Defaults to the first member. */
  ceoId?: string;
  /** The company's own ticker, picked at the table: "RAT". Shown next to its name. */
  ticker?: string;
}

export interface RoundConfig {
  type: RoundType;
  activity?: string;
  /** Defaults to individual. */
  mode?: ActivityMode;
}

export interface GameConfig {
  players: PlayerConfig[];
  companies: CompanyConfig[];
  rounds: RoundConfig[];
  /** Each company's starting cash, whatever its size. */
  startingCash: number;
  /** Arc per stock. Missing stocks get a random arc from the seed. */
  arcs?: Partial<Record<Ticker, ArcId>>;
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
  level: number;
  /** The round it was gained. Costs start from the next round's recap. */
  since: number;
  /** Rounds left for timed statuses (burnout, gym); null lasts until cured. */
  roundsLeft: number | null;
}

export interface Business {
  id: string;
  type: BusinessType;
  price: number;
  boughtRound: number;
}

export interface PlayerState {
  id: string;
  name: string;
  avatar: string;
  /** null only while a fired player waits to be placed (recession). */
  companyId: string | null;
  statuses: Partial<Record<StatusId, StatusState>>;
  /** Therapy with nothing to cure: the next bad spin lands on nothing. */
  immune: boolean;
  trophies: { round: number; name: string }[];
  babyChance: number;
  hadBaby: boolean;
  /** Round the hush money was paid; the newspaper exposes it the round after. */
  hushRound: number | null;
  removed: boolean;
}

export interface CompanyState {
  id: string;
  name: string;
  ticker: string | null;
  /** Negative cash is debt. */
  cash: number;
  holdings: Partial<Record<Ticker, number>>;
  businesses: Business[];
  office: Office;
  tier: Tier;
  /** null only until the company picks a new CEO after the old one left. */
  ceoId: string | null;
  /** The CEO whose hush money was exposed. Revenue is cut while they are CEO. */
  scandalCeoId: string | null;
  /** Career points the CEO gives from this round's bonus pool, paid on standings. */
  bonusSplit: Record<string, number> | null;
  /** Revenue boost for the next recap (viral posts). */
  revenueBoost: number;
}

export interface Rumour {
  ticker: Ticker;
  direction: "up" | "down";
  text: string;
}

export interface ActivityResult {
  name: string | null;
  mode: ActivityMode;
  /** Place per company (team) or player (individual), 1 = first. Ties share a place. */
  placings: Record<string, number>;
  /** Team activities: players who sat out. */
  sittingOut: string[];
}

export interface BusinessOutcome {
  companyId: string;
  businessId: string;
  type: BusinessType;
  outcome: "income" | "quiet" | "bankrupt";
  amount: number;
  reason: string | null;
  /** The member who spins for a bankruptcy. */
  playerId: string | null;
}

export interface RoundRecord {
  type: RoundType;
  activityName: string | null;
  activityMode: ActivityMode;
  /** null until recorded; `skipped` when the GM skipped it. */
  activity: ActivityResult | "skipped" | null;
  /** Each company's place in the activity, 1 = first. */
  companyPlaces: Record<string, number>;
  /** Each company's activity score, 0 (last) to 1 (first). Drives revenue. */
  companyScores: Record<string, number>;
  rumours: Rumour[];
  /** Price before and after this round's market. Set on the market screen. */
  moves: Partial<Record<Ticker, { from: number; to: number }>> | null;
  /** Each holding company's gain or loss per stock this round. */
  holderDeltas: Partial<Record<Ticker, Record<string, number>>>;
  businessOutcomes: BusinessOutcome[];
  /** Each company's value when the round started. */
  startValues: Record<string, number>;
  /** Revenue per company, set in the recap. */
  revenue: Record<string, number>;
  /** Value growth this round per company (0.1 = +10%), set on standings. */
  growth: Record<string, number>;
  /** Companies that fired someone this round. */
  fired: string[];
  /** Companies that had a coup this round. */
  coups: string[];
}

export interface PendingSpin {
  playerId: string;
  trigger: Trigger;
}

export interface Coup {
  companyId: string;
  challengerId: string;
  votes: Record<string, boolean>;
}

export interface LedgerEntry {
  round: number;
  companyId: string;
  /** The member who caused it, for statuses, treatment and the like. */
  playerId: string | null;
  kind: LedgerKind;
  amount: number;
  note: string | null;
}

export type LedgerKind =
  | "revenue"
  | "trophy"
  | "business"
  | "stockTrade"
  | "brokerage"
  | "businessTrade"
  | "rent"
  | "move"
  | "status"
  | "crypto"
  | "treatment"
  | "slots"
  | "tax"
  | "interest"
  | "wheel"
  | "severance"
  | "transfer"
  | "hush"
  | "correction"
  | "settlement";

export type PointsSource =
  "activity" | "team" | "trophy" | "company" | "ceo" | "bonus" | "viral" | "correction";

export interface PointsEntry {
  round: number;
  playerId: string;
  source: PointsSource;
  amount: number;
  note: string | null;
}

type MomentBody =
  | { kind: "roundStart"; roundType: RoundType }
  /** The round's doomscroll break: the TV plays a reel for everyone who doomscrolls. */
  | { kind: "doomscroll"; playerIds: string[] }
  | { kind: "scandal"; playerId: string; companyId: string | null }
  | { kind: "secretBaby"; playerId: string }
  | { kind: "parent"; playerId: string }
  | { kind: "trophy"; name: string; winners: string[]; cash: number; points: number }
  | {
      kind: "spin";
      playerId: string;
      trigger: Trigger;
      wheel: WheelId;
      slot: SlotId;
      habit: string;
      immune: boolean;
      amount: number;
    }
  | {
      kind: "bankrupt";
      companyId: string;
      playerId: string | null;
      business: BusinessType;
      reason: string;
      price: number;
    }
  | { kind: "slots"; playerId: string; companyId: string; stake: number; multiplier: number }
  | { kind: "fired"; companyId: string; playerId: string; by: string }
  /** A player joins a company: after being fired, or by accepting an offer. */
  | {
      kind: "joined";
      companyId: string;
      playerId: string;
      from: string | null;
      amount: number;
      reason: "fired" | "offer" | "gm";
    }
  | { kind: "offerDeclined"; companyId: string; playerId: string; amount: number }
  | {
      kind: "coup";
      companyId: string;
      challengerId: string;
      ceoId: string;
      yes: number;
      no: number;
      passed: boolean;
    }
  | { kind: "newCeo"; companyId: string; playerId: string; by: "coup" | "pick" }
  | { kind: "tierChange"; companyId: string; from: Tier; to: Tier }
  | { kind: "officeMove"; companyId: string; from: Office; to: Office }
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
  activityModes: ActivityMode[];
  arcs: Record<Ticker, ArcId>;
  playerOrder: string[];
  companyOrder: string[];
  players: Record<string, PlayerState>;
  companies: Record<string, CompanyState>;
  /** Price history per stock: index 0 is the start, index r + 1 is after round r. */
  prices: Record<Ticker, number[]>;
  nudges: Partial<Record<Ticker, Nudge>>;
  /** Business id → reason (null picks one). Consumed by the next market. */
  forcedBankruptcies: Record<string, string | null>;
  /** The result the next spin of a player lands on. */
  forcedSlots: Record<string, SlotId>;
  rounds: RoundRecord[];
  ledger: LedgerEntry[];
  points: PointsEntry[];
  moments: Moment[];
  pendingSpins: PendingSpin[];
  pendingBabies: string[];
  /** Companies whose CEO left; each must pick a new one before the screen moves on. */
  pendingCeos: string[];
  /** Fired in a recession: placed in new companies when decisions end. */
  unplaced: { playerId: string; from: string }[];
  coup: Coup | null;
  /** Counter for business ids. */
  nextId: number;
}
