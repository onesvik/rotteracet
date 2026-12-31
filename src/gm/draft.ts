import { companyNames } from "../content/rounds";
import { rng, type GameConfig, type StatusId } from "../engine";
import type { Party } from "../party";
import type { Profile } from "../storage";

export interface DraftCompany {
  id: string;
  name: string;
  members: string[];
  /** The company's own ticker. Empty: made from the name. */
  ticker?: string;
  /** The CEO the team chose. None: the GM picks one when the game starts. */
  ceo?: string;
}

/** The setup form before it becomes a game config. */
export interface SetupDraft {
  name: string;
  /** Chosen profile ids, in seating order. */
  playerIds: string[];
  companies: DraftCompany[];
  /** The evening's activities, in order; rounds take them as they start. */
  activities: string[];
  startingCash: number;
  /** Statuses a player starts with, by profile id. Only party.json sets them. */
  statuses?: Record<string, StatusId[]>;
}

export function emptyDraft(): SetupDraft {
  return {
    name: "",
    playerIds: [],
    companies: [0, 1].map((i) => ({
      id: `c${i + 1}`,
      name: companyNames[i] ?? `Company ${i + 1}`,
      members: [],
    })),
    activities: [],
    startingCash: 1_000,
  };
}

export function togglePlayer(draft: SetupDraft, playerId: string): SetupDraft {
  if (draft.playerIds.includes(playerId)) {
    return {
      ...draft,
      playerIds: draft.playerIds.filter((id) => id !== playerId),
      companies: draft.companies.map((c) => ({
        ...c,
        members: c.members.filter((id) => id !== playerId),
      })),
    };
  }
  // A new player joins the smallest company, so the teams stay even.
  const smallest = [...draft.companies].sort((a, b) => a.members.length - b.members.length)[0];
  return {
    ...draft,
    playerIds: [...draft.playerIds, playerId],
    companies: draft.companies.map((c) =>
      c === smallest ? { ...c, members: [...c.members, playerId] } : c,
    ),
  };
}

/** A game needs at least two companies; there is no upper limit but the players. */
export const MIN_COMPANIES = 2;

export function setCompanyCount(draft: SetupDraft, count: number): SetupDraft {
  const companies = Array.from({ length: count }, (_, i) => {
    const existing = draft.companies[i];
    return existing
      ? { ...withoutCeo(existing), members: [] as string[] }
      : { id: `c${i + 1}`, name: companyNames[i] ?? `Company ${i + 1}`, members: [] };
  });
  // Re-deal everyone in seating order.
  draft.playerIds.forEach((id, i) => companies[i % count]?.members.push(id));
  return { ...draft, companies };
}

/** Deals the players into the companies at random, as evenly as possible. */
export function shuffleCompanies(draft: SetupDraft, seed: string): SetupDraft {
  const order = rng(seed, "teams").shuffle(draft.playerIds);
  const companies = draft.companies.map((c) => ({ ...withoutCeo(c), members: [] as string[] }));
  order.forEach((id, i) => companies[i % companies.length]?.members.push(id));
  return { ...draft, companies };
}

export function movePlayer(draft: SetupDraft, playerId: string, companyId: string): SetupDraft {
  return {
    ...draft,
    companies: draft.companies.map((c) => {
      const members = c.members.filter((id) => id !== playerId);
      const ceo = c.ceo === playerId && c.id !== companyId ? undefined : c.ceo;
      return {
        ...withoutCeo(c),
        members: c.id === companyId ? [...members, playerId] : members,
        ...(ceo ? { ceo } : {}),
      };
    }),
  };
}

function withoutCeo(c: DraftCompany): DraftCompany {
  const rest = { ...c };
  delete rest.ceo;
  return rest;
}

/** Makes a player the CEO of their company, or takes the post away again. */
export function toggleCeo(draft: SetupDraft, playerId: string): SetupDraft {
  return {
    ...draft,
    companies: draft.companies.map((c) => {
      if (!c.members.includes(playerId)) return c;
      return c.ceo === playerId ? withoutCeo(c) : { ...c, ceo: playerId };
    }),
  };
}

/** Capitals and digits only, at most 5: "rat!" is "RAT". */
export function cleanTicker(text: string): string {
  return text
    .toUpperCase()
    .replace(/[^A-Z0-9ÆØÅ]/g, "")
    .slice(0, 5);
}

/** The ticker the company gets: its own, or the first letters of its name's first word. */
export function tickerOf(company: DraftCompany): string {
  const own = cleanTicker(company.ticker ?? "");
  if (own) return own;
  const words = company.name.trim().split(/\s+/);
  const base = cleanTicker(words[0] ?? "").slice(0, 4);
  // "Company 13" becomes $COM13, so numbered names never share a ticker.
  const number = words.length > 1 ? (/^\d+$/.exec(words.at(-1) ?? "")?.[0] ?? "") : "";
  return number ? `${base.slice(0, Math.max(1, 5 - number.length))}${number}` : base;
}

/** Why the game cannot start yet. Empty when it can. */
export function draftProblems(draft: SetupDraft): string[] {
  const problems: string[] = [];
  if (draft.playerIds.length < 2) problems.push("Pick at least 2 players");
  if (!Number.isInteger(draft.startingCash) || draft.startingCash < 0) {
    problems.push("Starting cash must be a whole number");
  }
  for (const c of draft.companies) {
    if (!c.name.trim()) problems.push("Every company needs a name");
    if (c.members.length === 0) problems.push(`${c.name || "A company"} has no players`);
  }
  const tickers = draft.companies.map(tickerOf);
  for (const [i, t] of tickers.entries()) {
    if (!t) continue;
    if (tickers.indexOf(t) !== i) problems.push(`Two companies have $${t}`);
  }
  const placed = new Set(draft.companies.flatMap((c) => c.members));
  if (draft.playerIds.some((id) => !placed.has(id))) problems.push("Put every player in a company");
  return [...new Set(problems)];
}

export function toConfig(draft: SetupDraft, profiles: Profile[]): GameConfig {
  const activities = draft.activities.map((a) => a.trim()).filter(Boolean);
  const byId = new Map(profiles.map((p) => [p.id, p]));
  return {
    players: draft.playerIds.map((id) => {
      const profile = byId.get(id);
      if (!profile) throw new Error(`Unknown profile ${id}`);
      const statuses = draft.statuses?.[id];
      return {
        id,
        name: profile.name,
        avatar: profile.avatar,
        ...(statuses?.length ? { statuses } : {}),
      };
    }),
    companies: draft.companies.map((c) => {
      const ticker = tickerOf(c);
      return {
        id: c.id,
        name: c.name.trim(),
        members: c.members,
        ...(ticker ? { ticker } : {}),
        ...(c.ceo && c.members.includes(c.ceo) ? { ceo: c.ceo } : {}),
      };
    }),
    // The GM picks each round as the game goes.
    rounds: [],
    ...(activities.length ? { activities } : {}),
    startingCash: draft.startingCash,
  };
}

/**
 * A setup filled from party.json. `ids` maps each party player's name to their profile.
 * Companies without a name in the file start blank, for the table to name on the day.
 */
export function draftFromParty(party: Party, ids: ReadonlyMap<string, string>): SetupDraft {
  const id = (name: string) => {
    const found = ids.get(name);
    if (found === undefined) throw new Error(`No profile for ${name}`);
    return found;
  };
  const base = emptyDraft();
  const draft: SetupDraft = {
    ...base,
    name: party.name ?? "",
    playerIds: party.players.map((p) => id(p.name)),
    activities: party.activities ?? [],
    startingCash: party.startingCash ?? base.startingCash,
    ...(party.players.some((p) => p.statuses)
      ? {
          statuses: Object.fromEntries(
            party.players.flatMap((p) => (p.statuses ? [[id(p.name), p.statuses]] : [])),
          ),
        }
      : {}),
  };
  if (!party.companies) return setCompanyCount(draft, base.companies.length);
  return {
    ...draft,
    companies: party.companies.map((c, i) => ({
      id: `c${i + 1}`,
      name: c.name ?? "",
      members: c.members.map(id),
      ...(c.ticker === undefined ? {} : { ticker: cleanTicker(c.ticker) }),
      ...(c.ceo === undefined ? {} : { ceo: id(c.ceo) }),
    })),
  };
}
