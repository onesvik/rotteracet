import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { nextAutoAction } from "../engine/autoplay";
import { demoConfig } from "../engine/demo";
import { RotteracetDb } from "./db";
import { Saves } from "./saves";
import { GameSession } from "./session";

let saves: Saves;
beforeEach(() => {
  saves = new Saves(new RotteracetDb(`test-${crypto.randomUUID()}`));
});

async function profiledConfig() {
  const config = demoConfig();
  const profiles = await Promise.all(
    config.players.map((p) => saves.createProfile(p.name, p.avatar)),
  );
  const ids = new Map(config.players.map((p, i) => [p.id, profiles[i]?.id ?? p.id]));
  return {
    ...config,
    players: config.players.map((p) => ({ ...p, id: ids.get(p.id) ?? p.id })),
    companies: config.companies.map((c) => ({
      ...c,
      members: c.members.map((m) => ids.get(m) ?? m),
      ceoId: c.ceoId === undefined ? undefined : ids.get(c.ceoId),
    })),
  };
}

async function openNew() {
  const saved = await saves.createGame("Friday", await profiledConfig(), "seed");
  const session = await GameSession.open(saves, saved.id);
  if (!session) throw new Error("Game not found");
  return session;
}

function autoplay(session: GameSession, steps: number) {
  for (let i = 0; i < steps; i++) {
    const action = nextAutoAction(session.snapshot().state);
    if (!action) return;
    session.dispatch(action);
  }
}

describe("saves", () => {
  it("lists profiles by name", async () => {
    await saves.createProfile("Ola", "🐻");
    await saves.createProfile("Kari", "🦊");
    expect((await saves.listProfiles()).map((p) => p.name)).toEqual(["Kari", "Ola"]);
  });

  it("saves every action and recovers the same state after a reload", async () => {
    const session = await openNew();
    autoplay(session, 40);
    await session.flush();
    const reopened = await GameSession.open(saves, session.id);
    expect(reopened?.snapshot().state).toEqual(session.snapshot().state);
    expect(await saves.latestUnfinished()).toMatchObject({ id: session.id });
  });

  it("saves an undo too", async () => {
    const session = await openNew();
    autoplay(session, 5);
    const before = session.snapshot().state;
    session.dispatch({
      type: "adjustCash",
      companyIds: [Object.keys(before.companies)[0] ?? ""],
      amount: 1_000,
      reason: "test",
    });
    session.undo();
    await session.flush();
    const reopened = await GameSession.open(saves, session.id);
    expect(reopened?.snapshot().state).toEqual(before);
  });

  it("does not save a rejected action", async () => {
    const session = await openNew();
    expect(() => {
      session.dispatch({ type: "spin" });
    }).toThrow();
    await session.flush();
    expect((await saves.loadGame(session.id))?.saved.game.actions).toEqual([]);
  });

  it("drops actions that no longer fit the rules when loading", async () => {
    const session = await openNew();
    autoplay(session, 3);
    await session.flush();
    const saved = (await saves.loadGame(session.id))?.saved;
    if (!saved) throw new Error("missing");
    await saves.saveActions(session.id, {
      ...saved.game,
      actions: [...saved.game.actions, { type: "closeVote" }],
    });
    const loaded = await saves.loadGame(session.id);
    expect(loaded?.skipped).toBe(1);
  });

  it("records the result on each profile when the game ends", async () => {
    const session = await openNew();
    autoplay(session, 5_000);
    await session.flush();
    const state = session.snapshot().state;
    expect(state.screen).toBe("end");
    const profiles = await saves.listProfiles();
    expect(profiles.every((p) => p.gamesPlayed === 1)).toBe(true);
    expect(profiles.reduce((sum, p) => sum + p.wins, 0)).toBeGreaterThanOrEqual(1);
    expect(profiles.reduce((sum, p) => sum + p.mvps, 0)).toBeGreaterThanOrEqual(1);
    expect(await saves.latestUnfinished()).toBeNull();
  });

  it("exports and imports a save as a new game", async () => {
    const session = await openNew();
    autoplay(session, 20);
    await session.flush();
    const copy = await saves.importGame(await saves.exportGame(session.id));
    expect(copy.id).not.toBe(session.id);
    const loaded = await saves.loadGame(copy.id);
    expect(loaded?.state).toEqual(session.snapshot().state);
  });
});
