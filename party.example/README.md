# The party folder

Set up a whole party in advance: players with photos, teams, activities and the reels for
doomscroll breaks. On the day, the GM only names the teams, picks their tickers, and starts. Rounds
are not planned: the GM picks each next round's type during the game.

1. Copy this folder to `party/` in the repo root: `cp -r party.example party`.
   `party/` is in `.gitignore`. Never commit it, and never put it anywhere else in the repo:
   the repo and the site are public.
2. Edit `party/party.json` (see below), put photos in `party/photos/` and reels in
   `party/reels/`.
3. On the party PC, run the app locally: `pnpm install` once, then `pnpm dev` and open
   http://localhost:5173/rotteracet/#/gm. The site on GitHub Pages has no party folder.
4. On the start page, press **🎉 New game: …**. Players get profiles (an existing profile
   with the same name keeps its stats and gets the new photo), and the setup is filled.
   Problems in `party.json` show on the start page.

## party.json

Only `players` is required. Everything else can still be changed in the setup.

| Field          | What                                                                                                                                          |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`         | The game's name.                                                                                                                              |
| `startingCash` | Starting cash per company, whole dollars.                                                                                                     |
| `players`      | `name`, and `photo` (a file in `photos/`) or `emoji`. Neither: a random animal. `statuses`: `"all"` or a list, to try them from round 1.      |
| `companies`    | 2 or more. `members` by name; optional `name` and `ticker`. Leave `name` out to name it at the table. Without `companies`, deal in the setup. |
| `activities`   | The evening's activities, in order. Each round gets the first one not played yet; the GM can rename it.                                       |

Photos: jpg, png or webp (not HEIC; convert iPhone photos first). They are cropped square
and shrunk, so any size works.

## Reels

Put videos in `reels/`: mp4, m4v, webm or mov (H.264). Portrait (9:16) fits best. Keep
the file names as downloaded: hashtags, emoji and spaces are fine. Files added while
`pnpm dev` runs show up on their own. One plays
every round that someone is a doomscroller. The TV remembers which reels it has played, in
every game on that PC: none plays again until all have played, and then the list starts
over (never with the one that just played). New reels added later play first. The TV plays sound once someone has clicked in the TV
window; until then it plays muted. A reel stops after 60 seconds at most, and the GM can
skip it.
