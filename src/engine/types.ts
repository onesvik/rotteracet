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

export type Nudge = "boom" | "crash" | "flat";
/** Long follows the price; short is an inverse position that moves against it. */
export type Side = "long" | "short";

/** What moved a stock's price this round. Each part is a share of the price (0.1 = +10%). */
export const PRICE_PARTS = ["activity", "statuses", "events", "market", "gm"] as const;
export type PricePart = (typeof PRICE_PARTS)[number];

/** Things a company did or that happened to it, each with its own push on the price. */
export const PRICE_EVENTS = [
  "tower",
  "office",
  "bankrupt",
  "coup",
  "fired",
  "scandal",
  "parent",
  "viral",
  "lottery",
  "crisis",
  "freshStart",
  "forbes",
] as const;
export type PriceEvent = (typeof PRICE_EVENTS)[number];

/** One line of why a price moved, so the newspaper can explain it with true numbers. */
export type PriceReason =
  | { part: "activity"; place: number; expected: number; entrants: number; amount: number }
  | { part: "statuses"; status: StatusId; count: number; amount: number }
  | { part: "events"; event: PriceEvent; playerId: string | null; amount: number }
  | { part: "market"; amount: number }
  | { part: "gm"; nudge: Nudge; amount: number };

export interface StockMove {
  from: number;
  to: number;
  /** The sum of each part, before the cap. */
  parts: Record<PricePart, number>;
  reasons: PriceReason[];
}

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
  "forbes",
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
  /** `stock` is the company whose stock moved; `own` when it is the spinner's own company. */
  | { kind: "stockCrash"; stock: string; drop: number; own?: boolean }
  | { kind: "bankrupt"; business: BusinessType }
  | { kind: "broke"; companyId: string }
  // Success wheel
  | { kind: "firstPlace" }
  | { kind: "tookOver"; companyId: string }
  | { kind: "stockBoom"; stock: string; rise: number }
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
  /** The company's own ticker, picked at the table: "RAT". Defaults to one from its name. */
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
  /** The company's stock symbol. Every company is a stock. */
  ticker: string;
  /** Negative cash is debt. */
  cash: number;
  /** Long positions: shares held per other company. */
  holdings: Record<string, number>;
  /** Short positions: current value in dollars per other company. */
  shorts: Record<string, number>;
  businesses: Business[];
  office: Office;
  tier: Tier;
  /** null only until the company picks a new CEO after the old one left. */
  ceoId: string | null;
  /** The CEO whose hush money was exposed. Revenue is cut while they are CEO. */
  scandalCeoId: string | null;
  /** The stock price when the current CEO took over. */
  ceoBase: number;
  /** The average price of every stock then: a crisis is falling well behind the market. */
  ceoMarket: number;
  /** Investors have lost faith in the CEO. Lasts until the CEO is replaced. */
  crisis: boolean;
  /** Recaps the Forbes cover CEO has been paid so far; null when the CEO has no cover. */
  forbes: number | null;
  /** Revenue boost for the next recap (viral posts). */
  revenueBoost: number;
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
  /** Each company's stock move and why. Set on the market screen. */
  moves: Record<string, StockMove> | null;
  /** Per stock, each position holder's gain or loss this round (long and short together). */
  holderDeltas: Record<string, Record<string, number>>;
  /** How many moments there were right after the market; the next move reads from here. */
  marketMark: number | null;
  /** Cash each company got back when its positions closed after the market. */
  payouts: Record<string, number>;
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
  | "ceoPay"
  | "settlement";

type MomentBody =
  | { kind: "roundStart"; roundType: RoundType }
  /** The round's doomscroll break: the TV plays a reel for everyone who doomscrolls. */
  | { kind: "doomscroll"; playerIds: string[] }
  | { kind: "scandal"; playerId: string; companyId: string | null }
  | { kind: "secretBaby"; playerId: string }
  | { kind: "parent"; playerId: string }
  | { kind: "trophy"; name: string; winners: string[]; cash: number }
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
  /** `crisis`: the company was in a CEO crisis when the seat changed hands. */
  | { kind: "newCeo"; companyId: string; playerId: string; by: "coup" | "pick"; crisis: boolean }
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
  playerOrder: string[];
  companyOrder: string[];
  players: Record<string, PlayerState>;
  companies: Record<string, CompanyState>;
  /** Price history per company's stock: index 0 is the start, index r + 1 is after round r. */
  prices: Record<string, number[]>;
  /** GM nudges per company's stock, used by the next market. */
  nudges: Record<string, Nudge>;
  /** Business id → reason (null picks one). Consumed by the next market. */
  forcedBankruptcies: Record<string, string | null>;
  /** The result the next spin of a player lands on. */
  forcedSlots: Record<string, SlotId>;
  rounds: RoundRecord[];
  ledger: LedgerEntry[];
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
