# Company stocks — plan

Status: **superseded** (2026-12-25). The slim-down in `PLAN.md` removed stocks; the cash
chart is all that is left of them. Agreed on 2026-12-09 and built on 2026-12-10; this
document keeps the reasoning and the tuning notes for the history.

## Why change

The stocks today are six fictional companies (BRNG, LAKS, OILY, GPTX, GOOS, DOGK) that
follow hidden arcs, with newspaper rumours about the next move. After the balancing in
PR #21 they work, but they sit beside the game instead of inside it: nothing about them
has to do with the people at the party.

What we want instead:

- **The game is about the people.** Stocks are the companies at the table, so a trade is a
  bet on your friends.
- **A fun layer on top.** A company that does badly in the activities can still win by
  reading the other companies well.
- **The newspaper explains.** First-time players do not know the mechanics. The paper
  tells them why a company did well or badly last round ("Rat Capital −18%: two
  alcoholics and last in beer pong"), so they learn the game while playing it.

## Decisions

1. **The fictional stocks go.** No BRNG, arcs, rumours or per-ticker volatility. Not even
   DOGK as a chaos coin.
2. **Every company is a stock**, using the ticker it already has (`CompanyState.ticker`).
3. **Long and short on other companies only.** A company can never hold a position in
   itself, in either direction, so it can never profit from losing.
4. **The activity is announced before the trading.** Everyone knows what is played next
   (and who is good at it), so trading is a bet on the activity.
5. **Price and company value are linked through a founder stake (model C below).**
6. **The newspaper looks back.** It explains last round's price moves from the engine's
   own numbers. It no longer prints rumours about the future: the announced activity is
   the forward-looking information.

## How price and company value connect

This was the hard part. The first proposal had a flaw, found in discussion:

> The price moves on surprise, so an underdog that wins an activity jumps the most. But the
> underdog cannot hold its own stock, so the jump only pays the _other_ companies that
> held it. Its own price going up does nothing for it, and "our stock crashed" means
> nothing either.

Three ways to link price and value were weighed:

| Model                | How                                                                                                                             | Verdict                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| A. Pure betting      | Price is an index; a company's value ignores its own price                                                                      | Rejected: the flaw above                                                                  |
| B. Price is value    | Price = company value × hype; the winner has the highest market cap                                                             | Rejected: cash and hype multiply, so the leader runs away; hard to explain                |
| **C. Founder stake** | Each company owns a locked stake in itself from the start. It counts in its value at the current price. Others go long or short | **Chosen**: own price matters directly, nobody can trade their own stock, easy to explain |

With C:

- At the start every company has cash and a founder stake, for example $100k cash and 100
  shares at $500 ($50k). The stake cannot be bought or sold.
- **Company value** = cash + side businesses + positions in other companies + founder
  stake × own price − debt.
- Two alcoholics push the price down, so the company loses value on its stake. That is
  exactly what the paper explains.

An underdog has three ways to catch up:

1. **Surprise in the activities.** Last place winning moves the price far more than the
   favourite winning, and the underdog's own stake gains from it.
2. **Keep the statuses down.** Treat the alcoholic and the price stops bleeding.
3. **Trade well.** Long the companies the table underrates, short the leader.

The leader cannot buy more of itself to run away, because the stake is locked.

## The price model

Each round, after the activity, every company's price moves by the sum of four parts. Each
part is stored on the round record, so the newspaper and the market screen can show it.

| Part     | What drives it                                                                                                                                                                      | Example (first guesses, tuned in the sim)                                                      |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Activity | A small fixed reward for the place, plus **surprise**: expected place is the company's rank by price before the activity; the move grows with how far the result beats or misses it | Favourite wins: +5%. Last-ranked wins: +25%. Favourite comes last: −20%                        |
| Statuses | Each member's statuses, per level, divided by the company's size, so a big company is not punished for being big                                                                    | 2× Alcoholic in a company of 4: −8%. Gym arc +3%. Viral LinkedIn post +6%                      |
| Events   | What the company did or what happened to it this round                                                                                                                              | Moved to the tower +4%. Side business bankrupt −6%. Coup −5%. Fired someone in a recession +3% |
| Market   | A little seeded noise (the round type's push was dropped later: it made a free bet)                                                                                                 | Bull market +5%, noise ±3%                                                                     |

- The move is capped at **±30% per round**.
- Trading does **not** move the price. Only results, statuses and events do. Otherwise two
  companies can pump each other, or a losing company can crown a winner.
- Surprise is what stops free money: if the favourite always rose when it won, everyone
  would buy the favourite and the bet would mean nothing.
- The small fixed reward for the place is there so winning an activity always pays
  something, even for the favourite.

## Long and short

- **Long**: the position's value follows the price.
- **Short**: an inverse position. Each round it moves by the opposite of the price move
  (−10% price → +10% short). With the ±30% cap it can never reach zero, so a short can
  never cost more than was put in, and no company goes into debt from a short.
- **Brokerage** stays at 3% of every buy.
- Every position is sold right after the market it was bought for (added after the first
  build, so each round is a fresh bet the table sees pay off).
- Positions belong to the company. A player who moves company does not take them along.

## Round flow

| #   | Now                  | New                                                                                          |
| --- | -------------------- | -------------------------------------------------------------------------------------------- |
| 1   | Round start: rumours | **Round start**: the paper explains last round; the next activity and its mode are announced |
| 2   | Activity             | **Decisions**: long, short and every other order                                             |
| 3   | Decisions            | **Activity**: played, placings entered, the wheel spins                                      |
| 4   | Market               | **Market**: prices move, shown with their four parts                                         |
| 5   | Recap                | Recap                                                                                        |
| 6   | Standings            | Standings                                                                                    |

- Statuses won on the wheel during the activity hit the price at once, in the same round
  ("they got an alcoholic and the stock crashed").
- The GM has to know the activity before the decisions, so the party's activities should be
  planned per round in `party/party.json`.

## Newspaper

- One headline per company, built from the largest part of its last move, with the real
  numbers ("Rat Capital −18%: two alcoholics and last in beer pong").
- Templates per part (activity surprise, each status, each event, market mood), so the text
  is always true.
- The GM nudge becomes per company (boom, crash, flat), with its own fake reason in the
  paper ("The financial regulator is at the door").

## Drama

- Holders of a stock that crashes or booms spin as today.
- New: when a company's own price crashes (−25% or worse), its CEO spins.

## Known problems and what has to be fixed

| Problem                                                                        | Fix                                                     |
| ------------------------------------------------------------------------------ | ------------------------------------------------------- |
| Statuses hit twice: their cost in the recap and the price drop                 | Lower the recap costs, tuned in the sim                 |
| Activities now count three times: revenue, career points and price             | Lower the revenue spread (0.35 today), tuned in the sim |
| The favourite gets little from winning and may feel punished                   | The fixed reward for the place in the activity part     |
| Shorts could lose without limit                                                | The ±30% cap per round and the inverse model            |
| A company could tank to profit from its own fall                               | No positions in your own company                        |
| Trading could pump prices                                                      | Trading never moves the price                           |
| Everyone bets on the obvious favourite                                         | Surprise-based moves                                    |
| The GM has more to enter (long and short per company)                          | One click per order in the GM panel                     |
| Old saved games break (stock actions change)                                   | Accepted: no real game has been played yet              |
| PR #21's stock tuning (arcs, rumour accuracy, smart/blind bots) is thrown away | Redo the tuning for the new model                       |
| Fewer things to trade (2–3 other companies instead of 6 stocks)                | Long and short on each gives 4–6 choices; accepted      |

## Balancing targets

The sim gets new bots: smart bots trade on activity strength against expectation (long a
strong company the market underrates, short a weak favourite), blind bots trade at random,
passive bots never trade.

- Weak at activities and smart with money wins clearly more often than today (13% with 4
  companies), around 20–25%.
- Strong and smart still wins the most.
- The leader after round 5 still wins under 60% with 3 or 4 companies.
- No company in debt by round 3.
- The founder stake's size, the activity and status weights and the cap are the main
  dials. The stake's size decides how much the people (activities, statuses) weigh against
  the money.

## Open questions

- **Secret activity now and then**, where companies trade blind. Later, if at all.
- **Share issue**: letting a company sell part of its founder stake for cash, so a high
  price is also useful as capital. Later, if at all.
- The exact event list and weights. The table above is a first proposal.

## Build order

| PR  | Contents                                                                                                                                             |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | New round flow: the activity is announced on round start and played after the decisions. Engine, GM and TV                                           |
| 2   | Company stocks in the engine: founder stake, price model with stored parts, long and short, no own positions; remove fictional stocks, arcs, rumours |
| 3   | Sim: new bots, tuning, new balance tests, `PLAN.md` rewritten. Goes with or right after PR 2: the model cannot be set without the sim                |
| 4   | UI and newspaper: GM trading, the TV's decisions and market screens with the four parts, headlines, the player menu and the recap                    |

## Tuning notes (as built)

The sim moved several first guesses. The numbers live in `src/engine/balance.ts`.

- **The sim needed per-activity fit.** With a fixed strength per company, the price ranks
  catch up after a round or two and a smart company has nothing left to bet on. Each
  activity now also suits each company more or less (beer pong is not a quiz), and the
  table knows it when the activity is announced. That is the bet the design is about.
- **Bigger stake, bigger surprise, wider cap.** Founder stake 1,500 shares at $100
  ($150k next to $100k cash), surprise 0.5, cap ±40% (the plan guessed ±30%). Smaller
  values left weak/smart near 15% and the leader after round 5 at 62% with 3 companies.
- **Revenue spread down from 0.35 to 0.15**, since the activities now also move the price.
- **Tiers and the wealth tax moved up by the stake** (scaleup from $400k, wealth tax
  above $1.15M), so every company does not start a tier up.
- **Crash spins** for holders at −35%, booms at +30%, and the CEO only on a full-cap crash
  of its own stock; lower thresholds doubled the spins per game.
- Result (4 companies, 300 games): strong/smart 56%, weak/smart 28%, strong alone 13%,
  neither 4%; leader after round 5 wins 58% with 3 companies and 49% with 4.
- The fictional stocks were a big source of random swings that helped trailing companies
  catch up. Without them the leader holds on a little more often; the surprise part is
  what pulls it back.
- **Positions close after every market** (later change). Result (4 companies, 300 games):
  strong/smart 53%, weak/smart 31%, strong alone 12%, neither 4%; leader after round 5
  wins 57% with 3 companies and 55% with 4.
