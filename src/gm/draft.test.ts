import { describe, expect, it } from "vitest";
import { newGame } from "../engine";
import type { Profile } from "../storage";
import {
  draftProblems,
  emptyDraft,
  movePlayer,
  setCompanyCount,
  shuffleCompanies,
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
  mvps: 0,
  bestPoints: null,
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
});
