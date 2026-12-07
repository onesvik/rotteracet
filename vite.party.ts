import { createReadStream, existsSync, readdirSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import type { Plugin } from "vite";

/** Party media the app can use, by folder, and what each file is served as. */
const MEDIA: Record<string, Record<string, string>> = {
  photos: {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
  },
  reels: {
    ".mp4": "video/mp4",
    ".m4v": "video/mp4",
    ".mov": "video/quicktime",
    ".webm": "video/webm",
  },
};

const ID = "virtual:party-media";
const RESOLVED = `\0${ID}`;
const ROUTE = "party-media/";

/**
 * Serves the photos and reels in `party/` while `pnpm dev` runs, and lists them as
 * `virtual:party-media`. Vite's own imports and file serving break on names with `#`,
 * which every Instagram download has, so the plugin serves the files itself.
 * A build lists nothing: party media never goes into the deployed site.
 */
export function partyMedia(root: string): Plugin {
  const dir = join(root, "party");
  const files = (folder: string): string[] => {
    const types = MEDIA[folder] ?? {};
    const path = join(dir, folder);
    if (!existsSync(path)) return [];
    return readdirSync(path)
      .filter((name) => extname(name).toLowerCase() in types)
      .sort((a, b) => a.localeCompare(b));
  };
  let serving = false;
  let base = "/";

  return {
    name: "party-media",
    configResolved(config) {
      serving = config.command === "serve";
      base = config.base;
    },
    resolveId(id) {
      return id === ID ? RESOLVED : null;
    },
    load(id) {
      if (id !== RESOLVED) return null;
      const list = (folder: string) =>
        serving
          ? files(folder).map((name) => [
              name,
              `${base}${ROUTE}${folder}/${encodeURIComponent(name)}`,
            ])
          : [];
      return `export const photos = ${JSON.stringify(list("photos"))};\nexport const reels = ${JSON.stringify(list("reels"))};\n`;
    },
    configureServer(server) {
      // New or removed files: list them again and reload the windows.
      server.watcher.add(dir);
      const changed = (path: string) => {
        if (!path.startsWith(dir)) return;
        const module = server.moduleGraph.getModuleById(RESOLVED);
        if (module) server.moduleGraph.invalidateModule(module);
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.on("add", changed);
      server.watcher.on("unlink", changed);

      server.middlewares.use(`${base}${ROUTE}`, (req, res, next) => {
        const [folder, encoded, ...rest] = (req.url ?? "").split("?")[0]?.slice(1).split("/") ?? [];
        if (folder === undefined || encoded === undefined || rest.length > 0) {
          next();
          return;
        }
        let name: string;
        try {
          name = decodeURIComponent(encoded);
        } catch {
          next();
          return;
        }
        // Only names listed in the folder, so no path can reach outside it.
        if (!files(folder).includes(name)) {
          next();
          return;
        }
        const file = join(dir, folder, name);
        const size = statSync(file).size;
        const type = MEDIA[folder]?.[extname(name).toLowerCase()] ?? "application/octet-stream";
        res.setHeader("Content-Type", type);
        res.setHeader("Accept-Ranges", "bytes");
        res.setHeader("Cache-Control", "no-cache");
        // Videos ask for ranges: Safari will not play without them, and seeking needs them.
        const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
        if (range) {
          const [, from = "", to = ""] = range;
          const start = from ? Number(from) : Math.max(0, size - Number(to));
          const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
          if (start > end || start >= size) {
            res.statusCode = 416;
            res.setHeader("Content-Range", `bytes */${size}`);
            return res.end();
          }
          res.statusCode = 206;
          res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
          res.setHeader("Content-Length", end - start + 1);
          createReadStream(file, { start, end }).pipe(res);
          return;
        }
        res.setHeader("Content-Length", size);
        createReadStream(file).pipe(res);
      });
    },
  };
}
