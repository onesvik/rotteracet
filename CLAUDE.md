# Rotteracet

A party game about climbing the career ladder, run by a game master on one PC with a TV
window. `PLAN.md` is the game design and the source of truth for rules; update it in the
same PR when a rule changes.

## Commands

- `pnpm check`: typecheck, lint, format and tests. Must pass before every commit.
- `pnpm test <path>` runs one test file. `pnpm format:write` formats everything.
- `pnpm sim [games] [companies players]` runs the bot simulation and prints the balance report;
  `pnpm sim 1000 4 12-16` fixes the party size.
- `pnpm dev` starts the app at http://localhost:5173/rotteracet/.

## Architecture

- `src/engine/`: pure TypeScript. No React, no browser APIs, no storage (lint enforces it).
  A game is config + balance + seed + action log; state is the log replayed.
- `src/content/`: data only (stocks, arcs, businesses, statuses, texts).
- `src/storage/`: Dexie saves (profiles, games) and `GameSession`, which applies, saves
  and broadcasts each GM action. Tests use `fake-indexeddb`.
- `src/sync/`: the `BroadcastChannel` between windows. The GM sends the whole game after
  every change; the TV replays it.
- `src/ui/`: formatting and small components shared by the windows.
- `src/gm/`, `src/tv/`, `src/dev/`: the windows, routed by hash (`#/gm`, `#/tv`, `#/menu`, `#/dev`)
  because GitHub Pages has no SPA fallback.
- `sim/`: bot simulation for balancing.

## Rules

- All randomness goes through the engine's seeded RNG, keyed by purpose. Never `Math.random`.
- Money is whole dollars. Net worth is computed, never stored.
- Game texts use the player's name, never pronouns.
- Push only as the `onesvik` GitHub account (repo-local credential helper). For `gh`, use
  `GH_TOKEN=$(gh auth token --user onesvik) gh ...`.
- Work on a branch, open a PR into `main`, and merge it (squash) once CI is green. `main` deploys to
  https://onesvik.github.io/rotteracet.
- `pnpm-workspace.yaml` only installs versions that are at least a week old.
