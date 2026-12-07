/**
 * The party folder: `party/` in the repo root, ignored by git. Vite bundles whatever is in
 * it when the app runs on the party PC (`pnpm dev`). The deployed site is built without
 * it, so names, photos and reels never go public.
 */
import { fileName, parseParty, type Party } from "./preset";

export { parseParty, type Party, type PartyCompany, type PartyPlayer } from "./preset";

const json = import.meta.glob<unknown>("/party/party.json", { eager: true, import: "default" });
const photoFiles = import.meta.glob<string>("/party/photos/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG}", {
  eager: true,
  query: "?url",
  import: "default",
});
const reelFiles = import.meta.glob<string>("/party/reels/*.{mp4,webm,mov,m4v,MP4,MOV}", {
  eager: true,
  query: "?url",
  import: "default",
});

/** Photo URL by file name. */
export const partyPhotos = new Map(
  Object.entries(photoFiles).map(([path, url]) => [fileName(path), url]),
);

/** Reel URLs, sorted by file name so every window sees the same order. */
export const partyReels: string[] = Object.entries(reelFiles)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, url]) => url);

const raw = json["/party/party.json"];
const parsed = raw === undefined ? null : parseParty(raw, [...partyPhotos.keys()]);

/** The party from party.json, or null when there is none or it has problems. */
export const party: Party | null = parsed?.party ?? null;
/** What is wrong with party.json, for the GM. */
export const partyProblems: string[] = parsed?.problems ?? [];
