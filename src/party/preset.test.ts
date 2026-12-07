import { describe, expect, it } from "vitest";
import { parseParty } from "./preset";

const players = [{ name: "Ann", photo: "ann.jpg" }, { name: "Bo", emoji: "🦊" }, { name: "Cy" }];

describe("party.json", () => {
  it("reads a full party", () => {
    const { party, problems } = parseParty(
      {
        name: "Julebord",
        startingCash: 100_000,
        players,
        companies: [{ members: ["ann", "Bo"], ceo: "Bo" }, { members: ["Cy"] }],
        rounds: [{ type: "standard", mode: "team", activity: " Stafett " }, { type: "final" }],
      },
      ["ann.jpg"],
    );
    expect(problems).toEqual([]);
    expect(party?.companies?.[0]).toEqual({ members: ["Ann", "Bo"], ceo: "Bo" });
    expect(party?.rounds).toEqual([
      { type: "standard", mode: "team", activity: "Stafett" },
      { type: "final", mode: "individual" },
    ]);
  });

  it("gives a test player every status", () => {
    const { party, problems } = parseParty(
      {
        players: [
          { name: "Ann", statuses: "all" },
          { name: "Bo", statuses: ["gym"] },
        ],
      },
      [],
    );
    expect(problems).toEqual([]);
    expect(party?.players[0]?.statuses).toHaveLength(8);
    expect(party?.players[1]?.statuses).toEqual(["gym"]);
    expect(parseParty({ players: [{ name: "Cy", statuses: ["vegan"] }] }, []).party).toBeNull();
  });

  it("needs only the players", () => {
    expect(parseParty({ players }, ["ann.jpg"]).party?.players).toHaveLength(3);
  });

  it("says what is wrong, and gives no party", () => {
    const { party, problems } = parseParty(
      {
        players: [...players, { name: "ann" }],
        companies: [{ members: ["Ann", "Zed"] }, { members: ["Bo", "Ann"], ceo: "Cy" }],
        rounds: [{ type: "party" }],
      },
      [],
    );
    expect(party).toBeNull();
    expect(problems).toEqual([
      "Ann: no ann.jpg in party/photos",
      "ann is listed twice",
      "Company 1: Zed is not in players",
      "Ann is in more than one company",
      "Company 2: the CEO Cy is not a member",
      "Cy is in no company",
      "Round 1: type must be one of standard, boardMeeting, transferWindow, recession, bullMarket, final",
    ]);
  });
});
