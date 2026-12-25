import { describe, expect, it } from "vitest";
import { newGame } from "../engine";
import type { Profile } from "../storage";
import {
  draftFromParty,
  draftProblems,
  emptyDraft,
  movePlayer,
  setCompanyCount,
  shuffleCompanies,
  tickerOf,
  toConfig,
  togglePlayer,
} from "./draft";

const profile = (id: string): Profile => ({
  id,
  name: id.toUpperCase(),
  avatar: "🐀",
  createdAt: 0,
  gamesPlayed: 0,
  wins: 0,
});
const profiles = ["a", "b", "c", "d", "e"].map(profile);

function withPlayers(ids: string[]) {
  return ids.reduce(togglePlayer, emptyDraft());
}

describe("game setup", () => {
  it("starts with the standard evening and two companies", () => {
    const draft = emptyDraft();
    expect(draft.rounds).toHaveLength(10);
    expect(draft.companies).toHaveLength(2);
    expect(draftProblems(draft)).toContain("Pick at least 2 players");
  });

  it("puts each new player in the smallest company and removes them again", () => {
    const draft = withPlayers(["a", "b", "c"]);
    expect(draft.companies.map((c) => c.members)).toEqual([["a", "c"], ["b"]]);
    const fewer = togglePlayer(draft, "a");
    expect(fewer.playerIds).toEqual(["b", "c"]);
    expect(fewer.companies.flatMap((c) => c.members)).not.toContain("a");
  });

  it("deals players evenly at random, the same way for the same seed", () => {
    const draft = setCompanyCount(withPlayers(["a", "b", "c", "d", "e"]), 3);
    const shuffled = shuffleCompanies(draft, "x");
    expect(shuffled.companies.map((c) => c.members.length)).toEqual([2, 2, 1]);
    expect(shuffleCompanies(draft, "x")).toEqual(shuffled);
    expect(shuffled.companies.flatMap((c) => c.members).sort()).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("makes as many companies as asked, past the named ones", () => {
    const ids = Array.from({ length: 15 }, (_, i) => `p${i}`);
    const draft = setCompanyCount(withPlayers(ids), 14);
    expect(draft.companies).toHaveLength(14);
    const tickers = draft.companies.map(tickerOf);
    expect(draft.companies.at(-1)?.name).toBe("Company 14");
    expect(tickers.at(-1)).toBe("COM14");
    expect(new Set(tickers).size).toBe(14);
    expect(draftProblems(draft)).toEqual([]);
  });

  it("flags an empty company and builds a config the engine accepts", () => {
    let draft = withPlayers(["a", "b"]);
    draft = movePlayer(draft, "b", "c1");
    expect(draftProblems(draft)).toContain("Mole Industries has no players");
    draft = movePlayer(draft, "b", "c2");
    draft = { ...draft, rounds: [{ type: "standard", activity: " Beer pong " }] };
    expect(draftProblems(draft)).toEqual([]);
    const config = toConfig(draft, profiles);
    expect(config.rounds).toEqual([
      { type: "standard", mode: "individual", activity: "Beer pong" },
    ]);
    expect(() => newGame(config, "seed")).not.toThrow();
  });

  it("gives each company a ticker, and refuses clashes", () => {
    const draft = setCompanyCount(withPlayers(["a", "b", "c", "d"]), 2);
    const named = {
      ...draft,
      companies: draft.companies.map((c, i) => ({ ...c, name: ["Rotte AS", "Mus Inc"][i] ?? "" })),
    };
    expect(toConfig(named, profiles).companies.map((c) => c.ticker)).toEqual(["ROTT", "MUS"]);
    const own = {
      ...named,
      companies: named.companies.map((c) => ({ ...c, ticker: "RAT" })),
    };
    expect(draftProblems(own)).toContain("Two companies have $RAT");
  });

  it("fills the setup from the party folder, leaving names for the day", () => {
    const ids = new Map(["Ann", "Bo", "Cy", "Di"].map((n) => [n, n.toLowerCase()]));
    const draft = draftFromParty(
      {
        name: "Julebord",
        players: [...ids.keys()].map((name) =>
          name === "Cy" ? { name, statuses: ["gym" as const] } : { name },
        ),
        companies: [
          { members: ["Ann", "Bo"], ceo: "Bo" },
          { members: ["Cy", "Di"], name: "Mus Inc" },
        ],
        rounds: [{ type: "standard", mode: "team", activity: "Stafett" }],
        startingCash: 50_000,
      },
      ids,
    );
    expect(draft.playerIds).toEqual(["ann", "bo", "cy", "di"]);
    expect(draft.companies.map((c) => [c.name, c.members, c.ceoId])).toEqual([
      ["", ["ann", "bo"], "bo"],
      ["Mus Inc", ["cy", "di"], undefined],
    ]);
    expect(draft.rounds).toHaveLength(1);
    expect(draftProblems(draft)).toEqual(["Every company needs a name"]);
    const named = { ...draft, companies: draft.companies.map((c) => ({ ...c, name: "X" })) };
    const players = toConfig(named, ["ann", "bo", "cy", "di"].map(profile)).players;
    expect(players.map((p) => p.statuses)).toEqual([undefined, undefined, ["gym"], undefined]);
  });
});
