import { ROUND_TYPES, STATUSES, type RoundConfig, type RoundType, type StatusId } from "../engine";

/** One player in party.json: a photo from party/photos, or an emoji. */
export interface PartyPlayer {
  name: string;
  /** File name in party/photos, e.g. "kari.jpg". */
  photo?: string;
  emoji?: string;
  /** Statuses to start with, for trying them out. "all" in party.json gives every one. */
  statuses?: StatusId[];
}

/** A company in party.json. Name, ticker and CEO can wait until the day. */
export interface PartyCompany {
  members: string[];
  name?: string;
  ticker?: string;
  ceo?: string;
}

/** party/party.json: everything that can be set up before the party. */
export interface Party {
  name?: string;
  startingCash?: number;
  players: PartyPlayer[];
  companies?: PartyCompany[];
  rounds?: RoundConfig[];
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const optionalString = (v: unknown) => v === undefined || typeof v === "string";

/**
 * Checks party.json. Returns the party only when nothing is wrong, so a typo never starts
 * half a party. `photos` is the file names found in party/photos.
 */
export function parseParty(
  raw: unknown,
  photos: readonly string[],
): { party: Party | null; problems: string[] } {
  const problems: string[] = [];
  if (!isObject(raw)) return { party: null, problems: ["party.json must be an object"] };

  if (!optionalString(raw.name)) problems.push("name must be text");
  if (
    raw.startingCash !== undefined &&
    (!Number.isInteger(raw.startingCash) || (raw.startingCash as number) < 0)
  ) {
    problems.push("startingCash must be a whole number");
  }

  const players: PartyPlayer[] = [];
  if (!Array.isArray(raw.players)) problems.push("players must be a list");
  else {
    const seen = new Set<string>();
    for (const [i, p] of raw.players.entries()) {
      if (!isObject(p) || typeof p.name !== "string" || !p.name.trim()) {
        problems.push(`Player ${i + 1} needs a name`);
        continue;
      }
      const name = p.name.trim();
      if (seen.has(name.toLowerCase())) {
        problems.push(`${name} is listed twice`);
        continue;
      }
      seen.add(name.toLowerCase());
      if (!optionalString(p.photo) || !optionalString(p.emoji)) {
        problems.push(`${name}: photo and emoji must be text`);
        continue;
      }
      const photo = p.photo;
      if (photo !== undefined && !photos.includes(photo)) {
        problems.push(`${name}: no ${photo} in party/photos`);
      }
      const statuses = p.statuses === "all" ? [...STATUSES] : p.statuses;
      if (
        statuses !== undefined &&
        (!Array.isArray(statuses) || !statuses.every((s) => STATUSES.includes(s as StatusId)))
      ) {
        problems.push(`${name}: statuses must be "all" or a list of ${STATUSES.join(", ")}`);
        continue;
      }
      players.push({
        name,
        ...(photo !== undefined ? { photo } : {}),
        ...(typeof p.emoji === "string" ? { emoji: p.emoji } : {}),
        ...(statuses !== undefined && statuses.length > 0
          ? { statuses: statuses as StatusId[] }
          : {}),
      });
    }
  }
  const known = new Map(players.map((p) => [p.name.toLowerCase(), p.name]));
  const playerName = (v: unknown, where: string): string | null => {
    const name = typeof v === "string" ? known.get(v.trim().toLowerCase()) : undefined;
    if (name === undefined) problems.push(`${where}: ${String(v)} is not in players`);
    return name ?? null;
  };

  let companies: PartyCompany[] | undefined;
  if (raw.companies !== undefined) {
    if (!Array.isArray(raw.companies)) problems.push("companies must be a list");
    else if (raw.companies.length < 2 || raw.companies.length > 4) {
      problems.push("Make 2 to 4 companies");
    } else {
      companies = [];
      const placed = new Set<string>();
      for (const [i, c] of raw.companies.entries()) {
        const where = `Company ${i + 1}`;
        if (!isObject(c) || !Array.isArray(c.members)) {
          problems.push(`${where} needs a members list`);
          continue;
        }
        if (!optionalString(c.name) || !optionalString(c.ticker)) {
          problems.push(`${where}: name and ticker must be text`);
        }
        const members = c.members.flatMap((m) => playerName(m, where) ?? []);
        for (const m of members) {
          if (placed.has(m)) problems.push(`${m} is in more than one company`);
          placed.add(m);
        }
        const ceo = c.ceo === undefined ? null : playerName(c.ceo, `${where} CEO`);
        if (ceo !== null && !members.includes(ceo)) {
          problems.push(`${where}: the CEO ${ceo} is not a member`);
        }
        companies.push({
          members,
          ...(typeof c.name === "string" && c.name.trim() ? { name: c.name.trim() } : {}),
          ...(typeof c.ticker === "string" && c.ticker.trim() ? { ticker: c.ticker.trim() } : {}),
          ...(ceo !== null ? { ceo } : {}),
        });
      }
      for (const p of players) {
        if (!placed.has(p.name)) problems.push(`${p.name} is in no company`);
      }
    }
  }

  let rounds: RoundConfig[] | undefined;
  if (raw.rounds !== undefined) {
    if (!Array.isArray(raw.rounds) || raw.rounds.length === 0) {
      problems.push("rounds must be a list with at least 1 round");
    } else {
      rounds = [];
      for (const [i, r] of raw.rounds.entries()) {
        const where = `Round ${i + 1}`;
        if (!isObject(r) || !ROUND_TYPES.includes(r.type as RoundType)) {
          problems.push(`${where}: type must be one of ${ROUND_TYPES.join(", ")}`);
          continue;
        }
        const mode = r.mode ?? "individual";
        if (mode !== "individual" && mode !== "team") {
          problems.push(`${where}: mode must be individual or team`);
          continue;
        }
        if (!optionalString(r.activity)) problems.push(`${where}: activity must be text`);
        rounds.push({
          type: r.type as RoundType,
          mode: mode,
          ...(typeof r.activity === "string" && r.activity.trim()
            ? { activity: r.activity.trim() }
            : {}),
        });
      }
    }
  }

  if (problems.length > 0) return { party: null, problems };
  return {
    party: {
      ...(typeof raw.name === "string" && raw.name.trim() ? { name: raw.name.trim() } : {}),
      ...(typeof raw.startingCash === "number" ? { startingCash: raw.startingCash } : {}),
      players,
      ...(companies ? { companies } : {}),
      ...(rounds ? { rounds } : {}),
    },
    problems,
  };
}

/** The file name at the end of a path: "/party/photos/kari.jpg" is "kari.jpg". */
export const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);
