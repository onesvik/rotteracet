import { avatars } from "../content/rounds";
import { partyPhotos, type Party } from "../party";
import { saves, type Profile } from "../storage";
import { draftFromParty, type SetupDraft } from "./draft";
import { urlToAvatar } from "./photo";

type Loaded = { profiles: Profile[]; draft: SetupDraft };

/** A load in progress. A second call while one runs gets the same one, not new profiles. */
let running: Promise<Loaded> | null = null;

/**
 * Makes a profile for every party player, or reuses the one with the same name (stats
 * kept, photo updated), and fills the setup from the party.
 */
export function loadParty(party: Party): Promise<Loaded> {
  running ??= load(party).finally(() => {
    running = null;
  });
  return running;
}

async function load(party: Party): Promise<Loaded> {
  const existing = new Map(
    (await saves.listProfiles()).map((p) => [p.name.trim().toLowerCase(), p]),
  );
  const ids = new Map<string, string>();
  for (const [i, player] of party.players.entries()) {
    const url = player.photo === undefined ? undefined : partyPhotos.get(player.photo);
    const avatar = url ? await urlToAvatar(url) : (player.emoji ?? null);
    const found = existing.get(player.name.toLowerCase());
    if (found) {
      if (avatar !== null && avatar !== found.avatar) {
        await saves.updateProfile(found.id, { avatar });
      }
      ids.set(player.name, found.id);
    } else {
      const fallback = avatars[i % avatars.length] ?? "🐀";
      const created = await saves.createProfile(player.name, avatar ?? fallback);
      ids.set(player.name, created.id);
    }
  }
  return { profiles: await saves.listProfiles(), draft: draftFromParty(party, ids) };
}
