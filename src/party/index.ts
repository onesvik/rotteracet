/**
 * The party folder: `party/` in the repo root, ignored by git. The app reads it when it runs
 * on the party PC (`pnpm dev`); the `partyMedia` plugin serves its photos and reels. The
 * deployed site is built without it, so names, photos and reels never go public.
 */
import { photos, reels } from "virtual:party-media";
import { parseParty, type Party } from "./preset";

export { parseParty, type Party, type PartyCompany, type PartyPlayer } from "./preset";

const json = import.meta.glob<unknown>("/party/party.json", { eager: true, import: "default" });

/** Photo URL by file name. */
export const partyPhotos = new Map(photos);

/** Reel URLs, sorted by file name so every window sees the same order. */
export const partyReels: string[] = reels.map(([, url]) => url);

const raw = json["/party/party.json"];
const parsed = raw === undefined ? null : parseParty(raw, [...partyPhotos.keys()]);

/** The party from party.json, or null when there is none or it has problems. */
export const party: Party | null = parsed?.party ?? null;
/** What is wrong with party.json, for the GM. */
export const partyProblems: string[] = parsed?.problems ?? [];
