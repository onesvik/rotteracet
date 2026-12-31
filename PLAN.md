# Rotteracet — plan

A party game for a group of friends who will be drinking, talking over each other and only
half watching. Teams compete in real-life activities; placings earn money, the winners and
the losers spin a wheel of bad habits, and teams can fire players to get rid of theirs.
The team with the most money at the end wins.

**The pitch**, for someone who has never played:

> Every team is a company, and its share price is its money. Each round you bet on another
> team and play the activity. Placings pay out; the winners and the losers spin the wheel and
> may pick up a bad habit that costs their team money. You can fire anyone, and they take
> their habits to a team of your choice.

Anything that does not fit in that pitch is not in the game.

One PC runs the game. The game master (GM) enters everything on the laptop; a second
window on the TV shows what is happening.

Numbers in this document are first guesses, tuned in the simulation (see
[Balancing](#balancing)) and at the first playtest.

**The slim-down** (2026-12-25). The company version had stocks, offices, tiers, side
businesses, taxes, CEOs, coups, two wheels and thirteen statuses. It was too much to follow
at a party. This plan keeps three things: the activities, the statuses and firing. Everything
else is gone; it lives in the git history before this change.

## Core concepts

| Concept | What it is                                                                                                            |
| ------- | --------------------------------------------------------------------------------------------------------------------- |
| Profile | A person who has played: name and avatar (emoji or photo). Lives outside games and keeps games played, wins.          |
| Player  | A profile inside one game: their team and their statuses. No money of their own.                                      |
| Team    | A company: name, ticker, players and cash. The team decides everything together; there is no leader.                  |
| Cash    | The team's money, shown as a number during the game and as a chart at the end. Decides the winner. Can go below zero. |
| Status  | A bad habit on one player that costs their team. Follows the player when they are fired.                              |

## Game setup

- **Players**: pick existing profiles or create new ones.
- **Teams**: how many (2 or more; every team needs a player), names, tickers (e.g. `$RAT`,
  made from the name when left blank) and who plays in which (drag players between teams,
  or deal at random). Sizes start even, differing by at most one.
- **CEOs**: each team chooses its 👑 CEO; the GM taps the crown. A team without one gets
  asked when the game starts.
- **Rounds**: none planned. The game goes round by round: the first is standard, and on
  each round's results the GM picks the next one's type (see [Round types](#round-types)).
- **Activities**: optionally the evening's activities in order (one per line, or
  `activities` in the party folder). Each new round gets the first one not played yet. The
  GM names the next round's activity on the results, and can change a round's activity
  until it is played (free text, with the list as suggestions).
- **Starting cash**: the same for every team, $1,000.
- **Party folder**: `party/` in the repo root (in `.gitignore`, see `party.example/`) holds
  the players with photos, the teams, the activities and the doomscroll reels. It only works
  when the app runs locally (`pnpm dev`); the public site never has it. For a test run, a
  player can start with statuses (`"statuses": "all"`).

All money is in whole dollars.

## Round flow

Three screens per round. All input goes through the GM: the teams shout what they want, the
GM enters it.

| #   | Screen   | TV shows                                                                                                     | GM does                                                  |
| --- | -------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| 1   | Trading  | The activity up next on top, team cards with cash, the orders, the rules (in full in round 1, then one line) | Enter bets, firings and cures                            |
| 2   | Activity | The activity, then the podium, then the spins                                                                | Enter the placings (ties allowed), run the spins         |
| 3   | Results  | Standings as rows: each effect lands on the teams, then the rows move to their new places and show who rose  | Pick the next round's type and activity, or end the game |

After a final round, or when the GM ends the game on the results, comes the end screen
(see [End of game](#end-of-game)).

When any player is a 📱 doomscroller, the results end with the doomscroll break: the TV plays
a reel from the party folder in a phone's reels feed, none twice until all have played, and
then the doomscrollers' cost lands.

## Round types

| Type     | Adds                                                                         |
| -------- | ---------------------------------------------------------------------------- |
| Standard | Nothing.                                                                     |
| Layoffs  | Every team must fire one player before the activity (see [Firing](#firing)). |
| Final    | Double prize money. Then the game ends.                                      |

Every round is standard unless the GM picks otherwise on the results before it. The GM can
still change the current round's type before its activity.

## Activities

Every activity is a team activity (relays, flip cup, quizzes in teams).

- Every team fields as many players as the smallest team; the team picks who sits out.
- The GM places the teams, ties allowed.
- **Prize money**: first place $300, last place $0, the places between evenly spread
  (rounded to $10). Ties share the higher place's prize. The final round pays double.

## Bets

Before the activity, each team may bet on **one other team** to win it.

- **Stake**: any amount the team chooses, up to its cash. It leaves the cash when the bet
  is placed.
- **Payout**: a winning bet pays back **3× the stake** (2× with only two teams, where the
  only bet is on the opponent). No odds to read: "if they win, you get three times back".
- A bet wins if its team places first (a shared first place counts). A losing bet is gone. Paid in the results.
- Never on your own team. So when the leader wins, everyone who bet on it catches up a
  little.

## Firing

Firing is how a team gets rid of a bad habit: the status goes with the player.

- During trading, a team may fire **one player per round**. It is free. Either the **CEO
  fires** an employee, or the rest of the team stages a **coup** and fires the CEO.
- After a coup the team picks a new CEO at once, and the GM taps who. Nothing moves on
  until every team has a CEO. A player who joins a team is never its CEO by default.
- **The team in last place (least cash when the round started) picks where the player
  goes**; while every team is level, the GM does. The receiving team has no say.
- Limits: every team keeps at least two players, and team sizes may differ by at most two
  after the move (the GM only sees destinations that keep that).
- The fired player spins the wheel at once, with odds pushed toward good: a fired
  alcoholic may well go to therapy and arrive clean. Dumping a habit is a gamble.
- The player keeps their statuses, so the new team pays for them from the next results.
- **Layoff round**: every team must fire one player before the activity can start. The
  team in last place picks each destination as usual; the limits are checked one firing at a
  time.

The team decides however it likes. The GM only enters the result.

## Wheel

One wheel, spun by three kinds of player:

- **Winners**: after the podium, every player in the winning team (all teams tied first).
  Odds pushed toward bad habits: success goes to your head.
- **Losers**: every player in the losing team (all teams tied last). Odds pushed toward
  good: the wheel goes easy on them.
- **Fired**: the fired player, right after the firing. Odds pushed further toward good.

Teams in the middle do not spin.

Nothing is always 40%. The rest goes by group, and the milder an effect, good or bad, the
likelier it is: the gambler and the doomscroller come up most, the lottery least. The game
master's own spins (Force) use the GM column.

| Slot            | Effect                                                                                        | Winners | Losers | Fired | GM  |
| --------------- | --------------------------------------------------------------------------------------------- | ------- | ------ | ----- | --- |
| 😐 Nothing      | Nothing happens.                                                                              | 40%     | 40%    | 40%   | 40% |
| 🎰 Gambler      | A slot machine spin for the team in every results screen (see [Slot machine](#slot-machine)). | 20%     | 14%    | 7%    | 16% |
| 📱 Doomscroller | −$40 every round, after the doomscroll break.                                                 | 18%     | 12%    | 6%    | 14% |
| 🍾 Alcoholic    | −$30 every round.                                                                             | 12%     | 8%     | 4%    | 10% |
| 💅 Sugar baby   | −$50 every round.                                                                             | 10%     | 6%     | 3%    | 8%  |
| 💪 Gym arc      | +$30 in each of the next three results. Follows the player.                                   | 0%      | 7%     | 13%   | 4%  |
| 🧘 Therapy      | Cures one of the player's statuses (the most expensive). With none, the next bad slot misses. | 0%      | 6%     | 13%   | 4%  |
| 💼 Viral post   | +$100 to the team at once.                                                                    | 0%      | 5%     | 9%    | 3%  |
| 🎟️ Lottery      | +$150 to the team at once.                                                                    | 0%      | 2%     | 5%    | 1%  |

Over 7 rounds with 15 players that is about 30 bad habits and 10 good results.

- A player never lands on a status they already have, or a second gym arc: those slots drop
  out of their spin, and the rest scale up.
- Statuses last until cured or until the game ends. They follow the player to a new team.
- New statuses cost from the next results screen.
- Spins use the seeded random generator, so undo and replay give the same result.

**Cure**: on the screen before the activity, a team can pay to cure a member's status. The
price is about three rounds of what the habit costs, shown on the player's card, so the
rule of thumb is "more than three rounds left, cure it":

| Status          | Costs a round            | Cure |
| --------------- | ------------------------ | ---- |
| 🍾 Alcoholic    | $30                      | $90  |
| 💅 Sugar baby   | $50                      | $150 |
| 📱 Doomscroller | $40                      | $120 |
| 🎰 Gambler      | About $15, but it swings | $45  |

Firing is free and hands the habit to a rival, so curing is for when firing is not an
option (already fired this round, the size limits) or the team wants to keep the player.

**The reel**: the winners spin first, then the losers, each team in a reel of its own; a
fired player gets one alone. The title shows ("Winners: {team}"), the players slide in one by
one, a drumroll, then all the reels start together: a strip of slot cards races past a
marker and stops on the result, about five seconds, the rows stopping one after another. A short status
story follows: "{team} won. **Ola** is now **an alcoholic** and keeps a beer in every
jacket." Texts use the player's name, never he or she.

### Slot machine

Every gambler gives their team one spin of the slot machine in every results screen: three
reels that stop left to right. Next to the machine the TV lists every combination with its
payout and chance, so the table knows exactly how bad the odds are:

| Combination      | Payout | Chance |
| ---------------- | ------ | ------ |
| Nothing matches  | −$60   | 55%    |
| Two match        | −$30   | 25%    |
| 🍒 🍒 🍒         | +$50   | 12%    |
| 🔔 🔔 🔔         | +$150  | 6%     |
| 🐀 🐀 🐀 JACKPOT | +$500  | 2%     |

On average a gambler costs about $15 a round, but one in fifty spins pays more than a
whole activity win.

## Results

Screen 3. Every team is a big card: name, players with their status icons, cash. Each
effect plays as a beat: its icon bounces in, the amount pops up on every card it hits, and
the cash counts up or down (green up, red shake down). Steps with nobody hit are skipped;
the GM can skip ahead.

1. 🏆 Prize money.
2. 🎲 Bets that won.
3. 🍾 Alcoholics, 💅 sugar babies.
4. 🎰 Slot machines, one gambler at a time.
5. ⚖️ GM corrections.

Bets and cures are paid on the screen before the activity, so they show there, not here.
Then the cards reorder by cash with rank arrows.

## End of game

After the last round's results, the team with the most cash wins. Each player's profile
gets the game, and a win if their team won.

The TV shows the winning team and its players, every team's cash over the whole game in one
chart, and highlights: the best bet, the biggest jackpot, the most expensive habit, the most
fired player and the player who spun most. A highlight that never happened is left out.

## GM powers

A force panel that is always available. Every forced event is an action in the log, so
undo and replay work, and on the TV it looks like a natural one.

| Force                 | Targets             | Notes                                                    |
| --------------------- | ------------------- | -------------------------------------------------------- |
| Give a status         | One or more players | Shows the status story.                                  |
| Spin the wheel        | One or more players | Base odds.                                               |
| Pick the wheel result | One player          | The wheel still spins, but lands where the GM chose.     |
| Cure a status         | One player          | Free.                                                    |
| Round type            | This or next round  | Standard, layoffs or final.                              |
| Money                 | One or more teams   | A correction, shown in the results as ⚖️ GM.             |
| Move a player         | One player          | For when the table agrees on something the rules do not. |
| CEO                   | One team            | Make any member the CEO.                                 |

## Screens

**GM window (laptop)**

- Start page: resume the newest unfinished game, saved games (open, export, delete),
  import, and the profiles.
- Setup.
- The GM side of each round screen. Before the activity: tap a team, then one tap per
  order (bet an amount on X, fire Y to Z, cure a status), with the round's orders
  listed to read back.
- Always available: undo (Ctrl+Z), the history, pause the TV, edit or remove a player, end
  the game early, the force panel.

**TV window (read-only)**

- The TV side of each round screen, the wheel and slot machine overlays, the end screen.
- Nobody can scroll a TV, so a screen with too much on it shrinks until it fits.
- Sound needs one click in the TV window.

## Tech

- **App**: React + Vite + TypeScript. A static site: no server, no accounts. All data
  lives in the browser that runs the game.
- **Hosting**: GitHub Pages at `https://onesvik.github.io/rotteracet`, deployed by a GitHub
  Action on every push to `main`.
- **Routes** use the URL hash (`#/gm`, `#/tv`, `#/dev`), because GitHub Pages has no SPA
  fallback.
- **Two windows, one PC**: the GM window and the TV window stay in sync through
  `BroadcastChannel`.
- **Dev view** (`#/dev`): GM and TV side by side, with a demo game (6 or 15 players) and
  a jump to any round or screen.
- **Storage**: IndexedDB through Dexie. Profiles and every game's action log are saved after
  each action. A save whose rules have changed loads up to the first action that no longer
  fits; saves from before the slim-down do not load. Games can be exported and imported as
  JSON.
- **Tests**: Vitest on the engine. UI is checked with Playwright screenshots and by playing.

### Engine

- **Game = config + balance + seed + action log.** State is the log replayed. Actions are
  only what the GM enters; everything else is computed. This gives crash recovery, undo and
  easy tests.
- **Balance numbers are stored with each game**, so tuning later does not change saved games.
- **Randomness per purpose**: each roll is seeded by game seed + round + purpose + id.
- **One source for the rules**: `availableActions(state)` drives the GM buttons and
  validation.
- **Ledger**: every money change is an entry. The results screen plays the ledger grouped
  by kind, highlights are queries on it.
- **Moments**: the engine emits moments (spin, slot spin, firing) that the TV plays in order.
- **Pure TypeScript**: no React and no browser APIs in the engine.

## Balancing

`pnpm sim` plays bot games in the engine. Bot teams bet on the team they think is
underrated, fire the player with the most expensive statuses when it pays, and cure when
it is cheaper than firing.

Targets:

- The leader after half the rounds wins well under 100% of games (under 60% with 3–4 teams).
- Firing a player with a status pays off for the firing team in most games.
- A team that bets well wins clearly more often than one that never bets, and betting
  does not outweigh the activities (prize money stays the larger share of the growth).
- The slot machine's expected value stays below zero.

`sim/balance.test.ts` fails the build if a change breaks a target. The numbers live in
`src/engine/balance.ts`.

## Build order

The slim-down, one PR each:

1. This plan.
2. Engine: cash only, team activities, bets, firing with a destination, layoff rounds, the
   one wheel with therapy, the four statuses and their cures, the slot table. Remove stocks, offices, tiers, side
   businesses, taxes, debt interest, CEOs, coups, the secret baby, individual activities,
   trophies and the success wheel. New balance and simulation.
3. GM window: setup without CEOs and modes, the three round screens, the new force panel.
4. TV window: the three screens, the cash chart, the slot table. Remove the menu
   window.
5. Playtest, then retune.

Later: a revenge rule for fired players.
