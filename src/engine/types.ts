import type { Action } from "./actions";
import type { Balance } from "./balance";

export const SCREENS = [
  "roundStart",
  "activity",
  "decisions",
  "market",
  "recap",
  "career",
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

export type Role = "ceo" | "cSuite" | "employee";
export const LIFESTYLES = ["studio", "apartment", "penthouse"] as const;
export type Lifestyle = (typeof LIFESTYLES)[number];
export const TIERS = ["startup", "scaleup", "corporation", "unicorn"] as const;
export type Tier = (typeof TIERS)[number];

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
  "lifestyleInflation",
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
  "lifestyleInflation",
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
  | { kind: "votedOut" }
  | { kind: "stockCrash"; ticker: Ticker; drop: number }
  | { kind: "bankrupt"; business: BusinessType }
  | { kind: "broke" }
  // Success wheel
  | { kind: "firstPlace" }
  | { kind: "newCeo" }
  | { kind: "newCSuite"; title: string }
  | { kind: "stockBoom"; ticker: Ticker; rise: number }
  // Either, from the force panel
  | { kind: "gm"; text: string | null; wheel: WheelId };

// ---------------------------------------------------------------------------
// Config: what the GM sets up before the game starts.

export interface PlayerConfig {
  id: string;
  name: string;
  /** An emoji, or a data URL for a photo. */
  avatar: string;
}

export interface CompanyConfig {
  id: string;
  name: string;
  members: string[];
}

export interface RoundConfig {
  type: RoundType;
  activity?: string;
}

export interface GameConfig {
  players: PlayerConfig[];
  companies: CompanyConfig[];
  rounds: RoundConfig[];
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

export interface PendingXp {
  source: "trophy" | "placing" | "viral" | "correction";
  amount: number;
  note: string | null;
}

export interface PlayerState {
  id: string;
  name: string;
  avatar: string;
  companyId: string | null;
  xp: number;
  level: number;
  cash: number;
  lifestyle: Lifestyle;
  holdings: Partial<Record<Ticker, number>>;
  businesses: Business[];
  statuses: Partial<Record<StatusId, StatusState>>;
  /** Therapy with nothing to cure: the next spin lands on touched grass. */
  immune: boolean;
  viral: boolean;
  trophies: { round: number; name: string }[];
  /** XP waiting for this round's career screen. */
  pendingXp: PendingXp[];
  babyChance: number;
  hadBaby: boolean;
  /** Round the hush money was paid; the newspaper exposes it the round after. */
  hushRound: number | null;
  /** Rounds left at the trial-period equity weight after joining a company. */
  trialRounds: number;
  removed: boolean;
}

export interface CompanyState {
  id: string;
  name: string;
  treasury: number;
  holdings: Partial<Record<Ticker, number>>;
  lastRevenue: number;
  tier: Tier;
  ceoId: string | null;
  cSuiteIds: string[];
  voteUsed: boolean;
  /** The CEO whose hush money was exposed. Revenue is cut while they are CEO. */
  scandalCeoId: string | null;
  /** The CEO's bonus split this round, paid in the recap. */
  bonusSplit: Record<string, number> | null;
}

export interface Rumour {
  ticker: Ticker;
  direction: "up" | "down";
  text: string;
}

export interface ActivityResult {
  name: string | null;
  mode: "player" | "company";
  /** Place per player or company id, 1 = first. Ties share a place. */
  placings: Record<string, number>;
}

export interface BusinessOutcome {
  playerId: string;
  businessId: string;
  type: BusinessType;
  outcome: "income" | "quiet" | "bankrupt";
  amount: number;
  reason: string | null;
}

export interface CompanyResult {
  performance: number;
  revenue: number;
  salariesDue: number;
  salariesPaid: number;
}

export interface CareerResult {
  xpBefore: number;
  xpGain: number;
  levelBefore: number;
  levelAfter: number;
}

export interface RoundRecord {
  type: RoundType;
  activityName: string | null;
  /** null until recorded; `skipped` when the GM skipped it. */
  activity: ActivityResult | "skipped" | null;
  /** Personal activity score per player, 0 (last) to 1 (first). */
  scores: Record<string, number>;
  /** Company activity score, 0 to 1. Drives revenue and company XP. */
  companyScores: Record<string, number>;
  rumours: Rumour[];
  /** Price before and after this round's market. Set on the market screen. */
  moves: Partial<Record<Ticker, { from: number; to: number }>> | null;
  /** Each holder's gain or loss per stock this round. */
  holderDeltas: Partial<Record<Ticker, Record<string, number>>>;
  businessOutcomes: BusinessOutcome[];
  companyResults: Record<string, CompanyResult>;
  career: Record<string, CareerResult>;
  /** Companies whose CEO fired someone this round. */
  fired: string[];
  /** Players the GM ticked as done on the decisions screen. */
  done: string[];
}

export interface PendingSpin {
  playerId: string;
  trigger: Trigger;
}

export interface Vote {
  companyId: string;
  challengerId: string;
  votes: Record<string, boolean>;
}

export interface LedgerEntry {
  round: number;
  playerId: string;
  kind: LedgerKind;
  amount: number;
  note: string | null;
}

export type LedgerKind =
  | "trophy"
  | "business"
  | "salary"
  | "bonus"
  | "rent"
  | "food"
  | "status"
  | "slots"
  | "interest"
  | "tax"
  | "wheel"
  | "correction"
  | "stockTrade"
  | "businessTrade"
  | "treatment"
  | "vote"
  | "hush"
  | "severance"
  | "equity"
  | "signOn"
  | "pension"
  | "settlement";

type MomentBody =
  | { kind: "roundStart"; roundType: RoundType }
  | { kind: "scandal"; playerId: string; companyId: string | null }
  | { kind: "secretBaby"; playerId: string }
  | { kind: "parent"; playerId: string }
  | { kind: "trophy"; name: string; winners: string[]; cash: number; xp: number }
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
  | { kind: "bankrupt"; playerId: string; business: BusinessType; reason: string; price: number }
  | { kind: "slots"; playerId: string; stake: number; multiplier: number }
  | { kind: "fired"; companyId: string; playerId: string; by: string }
  | { kind: "hired"; companyId: string; playerId: string; from: string | null; signOn: number }
  | { kind: "offerDeclined"; companyId: string; playerId: string; signOn: number }
  | {
      kind: "vote";
      companyId: string;
      challengerId: string;
      yes: number;
      no: number;
      passed: boolean;
    }
  | { kind: "newCeo"; companyId: string; playerId: string }
  | { kind: "newCSuite"; companyId: string; playerId: string; title: string }
  | { kind: "levelUp"; playerId: string; from: number; to: number }
  | { kind: "demoted"; playerId: string; from: number; to: number }
  | { kind: "tierChange"; companyId: string; from: Tier; to: Tier }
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
  arcs: Record<Ticker, ArcId>;
  playerOrder: string[];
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
  moments: Moment[];
  pendingSpins: PendingSpin[];
  pendingBabies: string[];
  vote: Vote | null;
  /** Counter for business ids. */
  nextId: number;
}
