# Rotteracet — plan

A party game about running a company. Friends play in companies, compete in real-life
activities between rounds, and decide together what their company does with its money.
Each company has a CEO with the final say, and the company can throw the CEO out. The
company with the highest value at the end wins. There is no personal score: everyone
plays for their company.

One PC runs the game. The game master (GM) enters everything on the laptop; a second
window on the TV shows the players what is happening and what they can do.

Numbers in this document are first guesses. They get tuned in the balancing step
(see [Balancing](#balancing)) before and during the first playtest.

**The company pivot.** The first version had personal money, levels and roles for every
player. With 15 players that was too much to follow and too much for the GM to enter.
Now the company is the one that owns money and makes decisions; players keep their name,
avatar and statuses. Most of the game moves into discussions inside each
company, and the GM enters a few orders per company instead of one per player.

## Core concepts

| Concept       | What it is                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Profile       | A person who has played: name and avatar (emoji or photo). Lives outside games and keeps history (games played, wins).   |
| Player        | A profile inside one game: company and statuses. No money of their own.                                                  |
| Company       | A team of players with cash, stocks, side businesses, an office and a CEO. Makes every money decision.                   |
| CEO           | One player per company with the final say. Picked by the company at the start, and only changed by a coup or by leaving. |
| Company value | Cash + stocks + side businesses at resale value − debt. Decides the winner. Computed, never stored.                      |

## Game setup

The GM configures each game:

- **Players**: pick existing profiles or create new ones.
- **Companies**: how many (2 or more; every company needs a player), names, tickers (e.g. `$RAT`, shown next to the name; made from
  the name when left blank) and who plays in which (manual or random). Sizes start
  even, differing by at most one (15 players in 3 companies is 5–5–5). During the game
  they may drift at most two apart (`maxSizeGap` in the balance), so firing is possible
  at 5–5–5.
- **CEO**: each company picks its CEO at the table before round 1; the GM enters it (or
  picks at random).
- **Rounds**: how many, and the type of each round in a round planner. Presets such as
  "Standard evening (10 rounds)" fill the planner in one click.
- **Activities**: optionally the activity per round in the planner (free text, e.g.
  "Beer pong"), and whether it is a team or an individual activity. The GM can change both
  until the activity is played.
- **Starting cash**: the same amount for every company, whatever its size.
- **Party folder**: `party/` in the repo root (in `.gitignore`, see `party.example/`) holds
  the players with photos, the companies, the rounds and the doomscroll reels, so a party
  is set up in advance. On the day the GM only names the companies, picks tickers and
  CEOs. It only works when the app runs locally (`pnpm dev`); the public site never has it.
  For a test run, a player can start with statuses (`"statuses": "all"`): they count as
  gained before round 1, so their costs and effects work from round 1.

All money is in dollars ($), whole numbers only.

## Round flow

One round is one quarter, named Q1 2027, Q2 2027 and on (round 5 is Q1 2028). Every round shows the same six screens on the TV; the round
type adds rules on top. All input goes through the GM: players see their options on the
TV, discuss inside their company, and the CEO tells the GM what the company does.
The activity is announced on round start and played after the decisions, so companies
trade knowing what comes next.

| #   | Screen      | TV shows                                                                                             | GM does                                                                          |
| --- | ----------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 1   | Round start | Round number, round type banner, newspaper explaining last round's price moves, the activity up next | See upcoming stock moves, nudge a stock, set the activity's name and type, next  |
| 2   | Decisions   | Options board per company, prices, each company's cash and holdings                                  | Enter company orders (see [Options board](#options-board)), run coups, the draft |
| 3   | Activity    | Activity name and type, then a podium with placings                                                  | Pick team or individual, enter placings (ties allowed), award trophies, skip     |
| 4   | Market      | Price charts with the companies that hold them, side business outcomes                               | Next, skip animation                                                             |
| 5   | Recap       | Money lands on the company cards, starting with the market results (see [Recap](#recap))             | Next step, skip all                                                              |
| 6   | Standings   | Value growth this round, company tier changes, every CEO's record                                    | Next round                                                                       |

After the final round comes the end-of-game screen (see [End of game](#end-of-game)).

Behind the screens, the engine computes revenue and costs when the GM moves on. Players
see the money in the recap.

## Round types

| Type        | Adds                                                                                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Standard    | Nothing extra.                                                                                                                                                            |
| Recession   | Revenue ×0.8. Every company must fire one player, and the fired go to a draft (see [Players moving](#players-moving)).                                                    |
| Bull market | Hype. Revenue ×1.1, and the activity decides much more of it (spread ±40% instead of ±15%). The activity, events and GM nudges move prices twice as much, capped at ±60%. |
| Final round | Double revenue, then the end-of-game settlement.                                                                                                                          |

The GM chooses the type per round in the round planner. The presets put the recession in
the middle and the bull market late, one or two rounds before the final, so a company that
reads the late activities well can still catch up. No round type pushes every stock the
same way: a flat push made long (or short) everything a free bet.

Dropped round types play as standard rounds in old saves: board meetings (they split a
bonus of career points) and transfer windows (offers for other companies' players; the
CEO coup and the recession draft move players enough).

## Activities

Each activity is either a **team** or an **individual** activity, so both kinds of real-life
games fit. The activity's placings decide each company's revenue this round (see
[Money](#money)) and move its stock (see [Stocks](#stocks)).

**Team activity** (relays such as flip cup):

- Every company fields as many players as the smallest company. The CEO picks who sits
  out. If the group prefers, a player on a smaller team runs twice instead; the GM picks
  per activity.
- The GM places the companies (ties allowed).
- The GM marks who sat out (default: nobody); they get no trophy and do not spin.

**Individual activity** (quizzes, arm wrestling):

- The GM places every player (ties allowed).
- Each company is placed by its players' average placing; the best average places first.
- Places 1 to 3 get a trophy with the place in its name.

**Wheel spins from activities**:

- Individual: the last player spins the failure wheel, the winner spins the success wheel.
- Team: everyone who played for the last company spins the failure wheel; the winning
  company's CEO spins the success wheel (see [Who spins](#who-spins)).

**Trophies**: the GM can award custom trophies on the activity screen: a free-text name,
one or more winners, and optional cash to the winners' company. Trophies are for
real-life moments the placings do not capture, like "Best trash talk" or "Survived the
shot round". The end-of-game screen shows who collected the most.

## Options board

During the decisions screen the TV shows what each company may do this round. Only legal
actions are shown, so nobody needs to remember the rules. Each company discusses, the CEO
has the final say and tells the GM, and the GM enters it. Players never touch the PC.

It is each company's own job to say they want something: a company that says nothing does
nothing, and the GM can end the screen at any time. The GM taps the company, sees
everything it can order, and one more tap enters it (10%, 25%, 50% or all of the cash for
stocks, or an exact amount). The GM sees the list of orders this round to read back. The
TV shows the latest order and lights up that company's card, so a wrong entry is noticed
and undone. The same list of legal actions (`availableActions`) drives the TV board, the
GM buttons and validation.

**Company actions**, every round:

- Buy stock, long or short. Positions are sold after the market, so there is nothing to
  sell here.
- Buy or sell a side business.
- Move office (see [Office](#office)).
- Pay treatment for a member's status.
- Fire a player (severance from the company's cash; see [Players moving](#players-moving)).
- Stage a coup: any member can challenge the CEO (see [Coup](#coup)).

**By round type**:

- Recession: the company must fire one player, then the draft runs, before the screen
  can end.

**Menu window** (`#/menu`): an optional page of its own with everything the companies can
choose, for a second screen or to switch to on the TV. The game runs the same without it.

- A shared strip: stock prices and side businesses with their odds.
- One column per company: cash, what it can sell, office options, each member's statuses
  with what treatment costs, and this round's special actions. All companies show at
  once, with no paging.
- It never spoils the TV: before decisions it shows the figures from round start, and
  wheel results wait until the reel has stopped.

```
Q4 2027 — RECESSION                          Decisions
Everyone:  $RATC $102 · $MOLE $64 · $PIGE $91       🥙 $8k · 🏠 $25k · 📦 $6k
🐀 Ratco  $84,200   CEO 🐶 Ida (−34% vs market, 🚨 crisis)
  Sell    🥙 $4k                      Office  🚗 now · 🏢 $12k move
  🍾 Ola  −$3k a round, rehab $9k     🎰 Kari  2% of cash in slots, rehab $11k
  Must fire one player ($14k)         Coup: any member may challenge Ida
```

## Leadership

### CEO

- Each company picks its CEO before round 1. The CEO has the final say in every company
  decision: when the company cannot agree, the CEO decides.
- Being CEO is power, not points: the CEO decides, and spins the success wheel on taking
  over and when the company wins a team activity.
- Being CEO is risky: the secret baby only hits a CEO, a CEO's statuses hit the stock
  twice as hard, and a CEO who is ousted spins the failure wheel.

### CEO crisis

The newspaper tracks every CEO: the stock's change since the CEO took over, against the
market (the average of every stock) over the same time.

- When the stock falls **30% behind the market** since the CEO took over, investors lose
  faith. The paper says so ("investors have lost faith in Ida"), and from then on, every
  round: revenue −15% and the stock −3% (an event).
- The crisis does not end by itself. Only a new CEO ends it.
- A new CEO who replaces one in crisis gets a **fresh start**: the stock +5% at the next
  market. Replacing a CEO who was not in crisis is turmoil: −5%.
- The yardstick restarts with every new CEO.

Why against the market: most statuses push prices down, so every stock tends to drift
down; a crisis has to mean doing worse than the others. Why it sticks: the activities'
surprise part pulls a low price back up, so a crisis that ended by itself left no reason
to act. In the simulation, a company in crisis that replaces the CEO wins about 30% of
games; the same company keeping the CEO wins about 13%.

### Cover of Forbes

A slot on the success wheel that only a CEO can land on (for anyone else it has no
weight). It tempts a winning company to throw out a CEO who is doing well.

- While the CEO is on the cover: the stock +8% every round (an event).
- The CEO's pay package: 3% of the company's cash at the first recap, 6% at the next, 9%,
  and so on, shown in the recap as 📰 Forbes CEO pay.
- It lasts until the CEO is replaced. The question is when: the lift is worth more than
  the pay at first, then the pay wins. Never throwing the CEO out wins about a third as
  often as dealing with it.

### Coup

Reasons to throw out a CEO are built into the game: a CEO crisis, a Forbes cover CEO's
growing pay, a scandal that cuts revenue until the CEO is gone, a CEO with bad statuses,
and decisions the CEO forced through that went wrong.

- In any round, on the decisions screen. Any member can challenge the CEO; one coup per
  company per round.
- Open show of hands; the GM enters each member's vote. A majority of all members (a
  missing vote counts as no) makes the challenger CEO. A tie keeps the CEO.
- A coup that wins: the old CEO spins the failure wheel ("Ousted by {challenger}"); the new
  CEO spins the success wheel.
- A coup that fails: the challenger spins the failure wheel ("Failed coup against {ceo}").
  A coup is a risk, not a free try.

If a CEO leaves the company (fired players are never the CEO, but the GM can move or
remove one), the company picks a new CEO on the spot and the GM enters it.

### Players moving

Money, stocks and side businesses belong to the company and always stay with it. A player
who moves takes only their name and **statuses**: an alcoholic costs the
new company money from the next recap.

- **Fired**: the CEO fires a member (never themselves). The company pays severance from
  its cash: 4% of the company's value, so a rich company pays more. The fired player spins the failure wheel ("Fired by {ceo}") and joins the
  company with the fewest players (a tie goes to the lowest value), never the one that
  fired them. Outside a recession a firing is only legal if sizes still differ by at most
  two afterwards and every company keeps at least two players; one firing per company per
  round.
- **Recession draft**: every company must fire one player. Once all firings are in, the
  companies take turns picking a fired player, the company worth least first, shown on the
  TV. A company never takes back its own, and a pick that would leave a later company with
  only its own is not allowed. Sizes stay even, and the trailing companies get first pick.

There are no free agents: every player is always in a company.

## Money

All money is the company's. Players have none.

- **Revenue**: each round from the activity placing. Revenue is the tier's base revenue
  times a factor that runs from 1 − spread (last company) to 1 + spread (first), times the
  office multiplier and the round type. It does not depend on how many players a company
  has, so sizes never decide the result.
- **Costs**: office rent, status costs, treatment, severance.
- **Statuses**: addictions and other conditions from the wheel (see [Wheel](#wheel)). They
  hit one player and cost the company.
- **Stocks**: every company at the table is a stock; companies go long or short on the
  others (see [Stocks](#stocks)).
- **Side businesses**: bought for a fixed upfront price. Each one rolls every round,
  independently per owner, with three outcomes:
  - 💰 **Income**: pays out this round.
  - 😐 **Quiet**: nothing this round.
  - 💥 **Bankrupt**: gone for good; the upfront price is lost. Triggers a wheel spin.

  Each type has fixed odds, shown when buying. First guesses:

  | Business        | Price  | Income chance / amount | Fail chance per round |
  | --------------- | ------ | ---------------------- | --------------------- |
  | 🥙 Kebab shop   | Low    | High / small           | Low                   |
  | 🏠 Airbnb       | Medium | Medium / medium        | Low                   |
  | 📦 Dropshipping | Low    | Low / large            | High                  |

  A side business sells for less than its price (80%). Company value counts it at
  that resale value from the day it is bought, so the leaderboard never overstates anyone.

  A bankruptcy always comes with a reason, picked at random from the type's list and
  shown on the TV. Each type has several so they do not repeat every game:

  | Business        | Bankruptcy reasons                                                                                                                                                                              |
  | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | 🥙 Kebab shop   | Kari's employee was dealing weed from the counter. Police shut it down. · The health inspector found a rat in the döner. · A TikTok food critic called it "the worst kebab in Oslo".            |
  | 🏠 Airbnb       | A squatter took over the house. Ola felt nice and gave it away. · A guest threw a 300-person party; the house is gone. · The landlord found out Per was subletting.                             |
  | 📦 Dropshipping | A Chinese hacker hacked Nora's website and stole the customers' sensitive data. · 2,000 fidget spinners stuck in customs forever. · A customer got a brick instead of an iPhone and went viral. |

- **Debt**: a company that cannot pay its costs goes into debt with interest. Debt is
  negative cash; interest is charged in the recap while cash is below zero.
- **Taxes** keep the leader from running away. The money goes to the state and is gone.
  Both are paid in the recap.
  - 🧾 **Corporate tax**: a flat share of revenue and side business income (first guess
    22%). Stock gains are not taxed until the end.
  - 🏛️ **Wealth tax**: e.g. 1% per round of company value above a threshold, paid in cash.

### Office

The company's home. It replaces each player's lifestyle from the first version.

| Office    | Rent per round | Gives                                                 |
| --------- | -------------- | ----------------------------------------------------- |
| 🚗 Garage | Low            | Nothing. Every company starts here.                   |
| 🏢 Office | Medium         | +30% revenue                                          |
| 🏙️ Tower  | High           | +60% revenue, and slightly better odds on both wheels |

Rent is per company, not per head. Moving costs a one-off fee (moving down too), so the
question for the company is whether a bigger office pays for itself before the game ends.
The office multiplies the revenue the activities earn, so a company that places well gets
the most from a bigger one; moved early, it pays.

### Tier

Company value sets the tier: startup → scaleup → corporation → unicorn. A higher tier
raises base revenue a little (first guess $70k → $85k → $100k → $115k per round; a steeper
curve let the leader after round 5 win too often in the simulation), and status and
treatment costs scale with the tier. Moving up a tier shows on the standings screen and spins the success
wheel for one member (see [Who spins](#who-spins)).

## Stocks

Every company at the table is a stock, with its own ticker (picked at setup, or made from
its name). A trade is a bet on your friends. The reasoning behind this design, the models
that were weighed and the problems it fixes are in
[docs/company-stocks.md](docs/company-stocks.md).

**Founder stake**

- Every company starts with cash and a locked stake in itself: the same number of shares
  for every company, at the same starting price. The stake can never be bought or sold.
- **Company value** = cash + positions in other companies + founder stake × own price +
  side businesses − debt. A company's own price matters directly, even though it can never
  trade it.

**Long and short**

- A company can go **long** (gains when the price rises) or **short** (gains when it falls)
  on any other company, with any amount of its cash. Never on itself, in either direction,
  so nobody can profit from losing.
- A short is an inverse position: each round it moves by the opposite of the price move
  (−10% price → +10% short). With the cap on moves it can never reach zero, so a short
  never costs more than was put in.
- **One market per position**: every long and short is sold right after the market, at
  the new price, and the cash goes back to the company. Each round is a fresh bet, and the
  market screen shows each company what its bets made. A crypto bro's buy in the recap
  rides the next market.
- **Brokerage**: 3% of every buy goes to the broker, shown in the recap. The sale after the
  market is free.
- Positions belong to the company; a player who moves company does not take them along.
  The founder stake is never sold; it counts at its final price.

**How prices move**

The activity is announced on round start, so companies trade knowing what comes next. On
the market screen, after the activity, every price moves by the sum of four parts, capped
at ±40% a round. Each part is stored, so the market screen and the newspaper can show it.

| Part     | What drives it                                                                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Activity | A small fixed reward for the place, plus **surprise**: the market expects the companies to finish in order of their price; beating that pays most |
| Statuses | Each member's statuses, per level, divided by the company's size (alcoholics, gamblers and burnouts down; a gym arc up)                           |
| Events   | What the company did or what happened to it this round: moved office, a side business went bust, a coup, a scandal, a viral post, the lottery     |
| Market   | A little seeded noise                                                                                                                             |

- Trading never moves a price. Only results, statuses and events do, so companies cannot
  pump each other.
- Surprise keeps the bet a bet: if the favourite always rose when it won, everyone would
  buy the favourite. A last-ranked company that wins jumps far more than a favourite that
  wins, and its own founder stake gains with it.
- Statuses won on the wheel during the activity hit the price the same round.

**Newspaper**

The paper on round start explains last round's moves, one headline per company, built
from the largest part of its move with the real numbers ("$RATC −40%: last in Beer pong as
the favourite"). It never predicts: the announced activity is the forward-looking
information. The decisions screen repeats each stock's headline next to its price.

**GM say**

The GM sees each stock's coming move, with the parts known so far, and can nudge a
company's stock for this round: boom, crash or flat. The paper prints a made-up reason for
it ("the financial regulator is at the door"). A nudge is an action in the log like any
other, so undo and replay still work. The TV never shows nudges.

**Drama**

- A company whose position in a stock loses or gains a lot spins one or two members (see
  [Who spins](#who-spins)).
- When a company's own price crashes by the full cap, its CEO spins the failure wheel.

## Secret baby

A scandal that can only hit a CEO.

- Checked on the round start screen. The chance starts low (e.g. 3%) and rises each round
  it does not happen (e.g. +3%), and resets after it does. At most once per player per game.
- A CEO with a 💅 sugar baby is much more likely to get one: +10% per sugar baby level.
- It shows **only on the GM screen**. The GM tells the CEO quietly, and the CEO chooses
  (without asking the company):

**Hush money 🤫**

- The company pays a lump sum scaled by its revenue. Nothing shows on the TV; it hides in
  the recap's other costs.
- On the next round start the newspaper exposes it with a 🗞️ SCANDAL headline.
- From then on the company's revenue is cut (e.g. −30%) every round until that player is
  no longer its CEO. A strong reason for a coup.

**Raise the child 🍼**

- The TV announces it at once: "{player} is now a parent." The player gets the 👶 status:
  childcare costs their company a fixed amount every round, for the rest of the game, and
  follows the player to any new company.
- Company revenue −10% while that player is CEO, because they leave early for
  kindergarten.

Hush money is cheap now and dangerous later; raising the child is a permanent cost that
follows the player. Balancing makes them about equally bad.

## Wheel

There are two wheels. The **failure wheel** spins after bad events; the **success wheel**
spins after good ones, because success comes with its own vices. Either can be triggered
from any screen: the spin plays right there as an overlay on the TV, the GM presses spin,
the reel stops, the status story shows, and the screen continues. The result is decided
by the seeded random generator; the animation only reveals it. The screen cannot move on
while a spin is waiting. The secret baby is not on a wheel: it stays a hidden roll (see
[Secret baby](#secret-baby)).

A status always lands on one player, but its costs are paid by that player's company.

### Who spins

Spins are personal: a player spins, never a company. An event in a company can trigger
spins for its members: one or two of them may lose their head over a crash, everyone may
crack when the company goes broke, and the CEO alone spins for being ousted. Each trigger
says who spins. When a trigger picks members at random, the pick is seeded like every
other roll. The table is a first guess; the details are settled when the engine is built.

**Triggers** and where the spin happens

| Wheel   | Trigger                                                    | Who                   | Screen                            |
| ------- | ---------------------------------------------------------- | --------------------- | --------------------------------- |
| Failure | Last place in an individual activity                       | That player           | Activity, after the podium        |
| Failure | Last company in a team activity                            | Everyone who played   | Activity, after the podium        |
| Failure | Fired                                                      | That player           | Decisions, right after it happens |
| Failure | Ousted as CEO                                              | The old CEO           | Decisions, right after the vote   |
| Failure | A failed coup                                              | The challenger        | Decisions, right after the vote   |
| Failure | A position the company holds loses ~35% or more in a round | 1–2 members at random | Market                            |
| Failure | The company's own price crashes by the full cap            | The CEO               | Market                            |
| Failure | A side business goes bankrupt                              | 1 member at random    | Market, after the explosion       |
| Failure | The company goes into debt                                 | Every member          | Recap, after the costs            |
| Success | First place in an individual activity                      | That player           | Activity, after the podium        |
| Success | First company in a team activity                           | The CEO               | Activity, after the podium        |
| Success | Becomes CEO by a coup                                      | The new CEO           | Decisions, after the vote         |
| Success | A position the company holds gains ~30% or more in a round | 1 member at random    | Market                            |
| Success | The company moves up a tier                                | The CEO               | Standings                         |

A company whose stocks crash or boom spins once, for the biggest move. Every trigger
spins, so one player can spin more than once in a round; the pity rule keeps that from
spiralling. Bigger disasters, and bigger successes, shift the odds toward worse slots. New
statuses start costing money from the next round's recap; placing effects count from the
next activity.

**The reel**

A spin looks like opening a loot case: a horizontal strip of slot cards races past a
marker line in the middle, slows down and stops on the result, in about 5–6 seconds.

- All spins waiting on a screen run at once: one row per player, stacked, each with the
  player's avatar, name, company and trigger. The rows stop one after another, top to
  bottom, about 0.6 seconds apart. Up to 6 rows fit (smaller cards above 3); more run in
  batches of 6. The status stories show under the rows once they have all stopped. One
  spin action resolves them all.
- Each card has a background colour for how good the result is, like loot rarity
  (best first): gold, red, pink, purple, blue, light blue, grey. The colour per slot is in
  the slot table below.
- The cards that fly past are drawn with the wheel's real odds, so what the players see
  matches their chances. The strip is seeded too, so undo and replay show the same strip.
- A tick sound plays for each card that passes the marker, slowing with the reel, and a
  sound per colour when it stops. Sounds are made in code (Web Audio), no files.
- Our own look; nothing taken from any game's art, sounds or name.

**Slots**

| Wheel   | Kind    | Colour     | Slot                   | Effect                                                                                                                                                                                                           |
| ------- | ------- | ---------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Failure | Bad     | Grey       | 🍾 Alcoholic           | Smirnoff Ice every round: a fixed cost to the company.                                                                                                                                                           |
| Failure | Bad     | Grey       | 🎰 Gambling addict     | Forced slot machine spin in every recap with a small % of the company's cash at stake. Usually loses.                                                                                                            |
| Failure | Bad     | Light blue | 📱 Doomscroller        | −5% of the company's revenue every round until cured (× level). Every round starts with a doomscroll break: the TV plays a reel from the party folder in a phone's reels feed, none twice until all have played. |
| Failure | Neutral | Blue       | 😐 Touched grass       | Nothing happens. The biggest slice.                                                                                                                                                                              |
| Failure | Good    | Red        | 🧘 Therapy             | Cures one status, or immunity to the next spin.                                                                                                                                                                  |
| Failure | Good    | Purple     | 💪 Gym arc             | +1 placing in the next 2 individual activities.                                                                                                                                                                  |
| Failure | Good    | Pink       | 📈 Viral LinkedIn post | The company's revenue +10% next round, and the stock +6%.                                                                                                                                                        |
| Failure | Good    | Gold       | 🎟️ Lottery             | Rare. Big cash for the company.                                                                                                                                                                                  |
| Success | Neutral | Blue       | 😇 Stays humble        | Nothing happens. The biggest slice.                                                                                                                                                                              |
| Success | Bad     | Grey       | 💅 Sugar baby          | Shops on the company card: a fixed cost every round. Breaking up costs 12 rounds of it at once, so the sugar baby can get back on their feet.                                                                    |
| Success | Bad     | Light blue | 🪙 Crypto bro          | The company must put a fixed amount into another company's stock every round.                                                                                                                                    |
| Success | Bad     | Light blue | 🔥 Burnout             | Drags the stock down for 2–3 rounds, then it ends by itself.                                                                                                                                                     |
| Success | Good    | Gold       | 📰 Cover of Forbes     | CEO only. The stock +8% every round, and a pay package that grows every recap until the CEO is replaced (see [Cover of Forbes](#cover-of-forbes)).                                                               |

**Rules**

- Statuses last until cured, except burnout. They follow the player to a new company.
- Landing on a status the player already has makes it worse (level 2 doubles the cost).
- Money statuses cost a fixed amount per round times the status level, rising with the
  company's tier, so rich companies feel their vices too.
- Cure by paying for treatment (rehab, debt counselling) from the options board, or by
  landing on therapy. A sugar baby is cured by breaking up.
- Texts say "sugar baby", never he or she, since players can be anyone.
- Pity rule: a player with 2+ statuses gets better odds, so nobody gets stuck in a spiral.
- Spins use the seeded random generator, so undo and replay give the same result.

**Status story**

When a spin lands on a status, the TV shows what happened and the result, short and
deadpan:

> {trigger}. **{player}** is now **{status}** and {habit}.

- `{trigger}` is a few words about the event: "{stock} crashed", "Fired by {ceo}", "Ousted by {challenger}", "Failed coup against {ceo}",
  "{business} went bankrupt", "Came last", "{company} went broke", "Came first",
  "Took over {company}", "{stock} went up 80%".
- `{habit}` is a short, concrete habit picked at random (seeded) from the status's list.
- Texts use the player's name instead of he/she, since the game does not know anyone's
  pronouns.

Tone: short and sweet. One concrete, stupid fact. No punchlines, no puns.

Examples:

- Rat Capital stock crashed. **Ola** is now **an alcoholic** and keeps a beer in every jacket.
- Fired by Per. **Kari** is now **a gambling addict** and bets on every football match in Asia.
- Ousted by Nora. **Per** is now **an alcoholic** and drinks Smirnoff Ice for breakfast.
- Came first. **Emil** **stays humble** and still brings a packed lunch.

## Market screen

Screen 4 of the round. A crash or bankruptcy triggers the wheel right on its panel, so
players see the disaster and the spin together.

- One panel per company's stock: the move in % (green up, red down), the paper's reason,
  the four parts that made it, and a line chart of the price over every round so far.
- Under each chart: the companies holding a position in it, each with their gain or loss
  this round (long and short together).
- Panels reveal one at a time for suspense; the GM can skip ahead.
- Side businesses get a panel per type after the stocks, in the same style: the owning
  companies, each with this round's outcome (💰 income with amount, 😐 quiet, 💥 bankrupt
  with the upfront price lost). Bankruptcies get their own explosion moment with the
  reason in big text.
- Last, a **Portfolios** panel: every company that held positions, with what the move
  made it and the cash it got back when they were sold.

## Recap

Screen 5 of the round, straight after the market. It shows what the round did to each
company's money, one effect at a time, on the TV.

The board shows every company as a big card: name, tier, office, CEO, the members' avatars
with their status icons, and company value at the start of the round. Then each effect
plays as a beat, about 2.5 seconds each, in the spirit of score counting in games like
Balatro and coin counting in Mario Party:

- The effect's icon bounces in big in the middle of the screen (💰 Revenue).
- The icon drops onto every card it hits, and the amount pops up there. A status beat
  shows the avatar of the member who caused it.
- Each hit card's value counts up or down to its new value, with a coin sound.
  Cards that gain glow green; cards that lose shake and glow red.
- "This round" on each card keeps the running total.

The beats add up exactly: value at the start of the round plus every beat is value now.
Hush money stays hidden inside other costs.

1. 📈 Stocks: ± per company, continuing from the market charts.
2. 🥙 Side businesses: income, and upfront prices lost to bankruptcy.
3. 💰 Revenue from the activity placing.
4. 🏆 Trophy cash.
5. 🧾 Corporate tax.
6. 🏢 Office rent, and moving fees.
7. One step per status: 🍾 Smirnoff Ice, 💅 sugar baby, 🪙 crypto, 👶
   childcare and so on. Only the companies with that status are hit.
8. 🩺 Treatment paid this round.
9. 🤝 Severance.
10. 🎰 Slot machine: each gambling addict in turn gets a full-screen slot machine: three
    reels that stop left to right, about 5 seconds per gambler. The stake is a % of the
    company's cash (more at level 2). The engine decides the payout; the reels show it:
    🍒🍒🍒 money back, 💎💎💎 ×2, 🐀🐀🐀 jackpot ×5, anything else loses (half the losses
    are near misses where the first two match). Seeded like every other roll. The money
    lands on the cards after the last machine.
11. 🏛️ Wealth tax on value above the threshold.
12. 💸 Debt interest. A company that goes into debt this round spins the wheel here.
13. 🎟️ Wheel results from earlier in the round that changed money (lottery and so on).
14. ⚖️ GM corrections.

Steps with no affected companies are skipped. The GM can skip ahead with one key.

After the effects, the cards reorder by value with rank arrows, and highlights appear:
biggest win, biggest loss, and one funny stat (most spent on Smirnoff Ice, and by whom).

## Standings

Screen 6 of the round.

- Each company's value growth this round, with its members.
- Company tier changes, with a success wheel spin for each company that moved up.
- Every CEO's record: the stock against the market since they took over, on a meter that
  fills up toward the crisis line, a 🚨 crisis, and a Forbes CEO's next pay. It is where the
  table sees whose CEO is in trouble, and how close.

## End of game

After the final round:

1. Side businesses, and any position still open (a crypto bro's last buy), are sold at
   current value. The founder stake stays
   in each company's value at its final price.
2. Debt is subtracted. The company with the highest value wins.
   There is no MVP. Each player's profile gets the game, and a win if their company won.

The TV shows the winning company and its members, the other companies' values, every
stock's price over the whole game in one chart, and the evening's highlights: the best and
worst quarter for a stock, the best and worst trade, the player with most trophies, the
most expensive habits (statuses, treatment and slots), the failure wheel regular, and how
many CEOs were ousted or made the cover of Forbes. A highlight that never happened is left
out.

## Fairness

- Revenue does not grow with headcount, and company sizes differ by at most two.
- Fired players go to the smallest company, so the losing side never runs short.
- Revenue for placings is a fixed spread, not a percentage of value, so the leader does
  not run away; the wealth tax slows them further.
- Companies with many statuses get slightly better wheel odds (the pity rule).
- All randomness uses a seeded generator stored with the game, so results can be replayed
  and checked.

## GM powers

The GM can make things happen on purpose from a force panel that is always available.
Every forced event is an action in the log, so undo and replay work. On the TV a forced
event looks exactly like a natural one; nobody can tell the GM did it.

| Force                                                                | Targets                   | Notes                                                                                                                                                              |
| -------------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Give a status (🍾 alcoholic, 🎰 gambling addict, 💅, 🪙, 🔥, 📱, 👶) | One or more players       | Shows the status story with a trigger the GM picks, or a generic one.                                                                                              |
| Spin the wheel                                                       | One or more players       | A normal spin with the normal odds, on the wheel the GM picks (failure or success).                                                                                |
| Pick the wheel result                                                | One player                | The wheel still spins, but lands where the GM chose.                                                                                                               |
| Secret baby                                                          | A CEO                     | Starts the hush money or raise-the-child choice at once.                                                                                                           |
| Side business bankrupt                                               | One business              | Picks a reason from the list, or the GM types one.                                                                                                                 |
| Stock move                                                           | One stock                 | Boom, crash or flat this round (the nudge).                                                                                                                        |
| Round type                                                           | This round or a later one | Turn a round into a recession or bull market. Changing the current round is only allowed on the round start screen; later in the round it applies to the next one. |
| Cure a status                                                        | One player                | Removes it without treatment cost.                                                                                                                                 |
| Money                                                                | One or more companies     | A correction, shown in the recap as ⚖️ GM. Not for prizes; use a trophy.                                                                                           |
| Move a player or change CEO                                          | One player                | For when the table agrees on something the rules do not cover.                                                                                                     |

## Screens

**GM window (laptop)**

- Profiles, game setup, round planner.
- The GM side of each round screen (see [Round flow](#round-flow)).
- Start page: resume the newest unfinished game, saved games (open, export, delete),
  import, and the players' profiles.
- Always available:
  - Undo the last action (Ctrl+Z); the button names what it undoes. A history list shows
    the whole action log.
  - Back to an earlier screen of the round, to look only.
  - Pause the TV: it shows the logo and the company leaderboard while the GM sorts things
    out.
  - Manual adjustment: give or take money (company) with a reason.
  - Edit a player (name, avatar), or remove one who leaves.
  - End the game early.
  - Force panel (see [GM powers](#gm-powers)). Waiting spins can also be rigged right in
    the spin queue.

**TV window (read-only)**

- The TV side of each round screen, the wheel overlay, and the end-of-game screen.
- Moments that interrupt the screen (spins, bankruptcies, firings, draft picks, coups, tier
  changes, a new parent, the doomscroll break) play as overlays in order. They wait while the market or recap
  is still revealing, so a crash spin comes after its chart.
- The market reveals one panel at a time and the recap one step at a time, by themselves.
  The GM can skip an animation or show the next step (⏭️), or show everything (⏩).
- Sound needs one click in the TV window (browsers block it before that).
- Opening the TV mid-game does not replay earlier moments.
- Nobody can scroll a TV, so a screen with too much on it shrinks until it fits. Built for
  up to about 15 players in 3–4 companies.

## Tech

- **App**: React + Vite + TypeScript. A static site: no server, no accounts. All data
  lives in the browser that runs the game.
- **Hosting**: GitHub Pages at `https://onesvik.github.io/rotteracet`, free for a public
  repo. A GitHub Action builds and deploys on every push to `main` (live about a minute
  later). Reachable from any network; the Mac does not need to be on. Anyone with the
  link can open it, but no game data leaves the browser.
- **Routes** use the URL hash (`#/gm`, `#/tv`, `#/menu`, `#/dev`), because GitHub Pages has no SPA
  fallback and plain paths would 404 on reload.
- **Two windows, one PC**: the GM window (`#/gm`) and the TV window (`#/tv`) are two windows
  of the same site and stay in sync through `BroadcastChannel`. The menu window (`#/menu`) is
  an optional third, for a second TV.
- **Dev view** (`#/dev`): GM and TV (or the menu) side by side in one window, with buttons to load a demo
  game (6 or 15 players) and jump to any round or screen. For checking the UI from a phone or another
  computer while building. The GM UI is built for a laptop; on a phone the dev view is
  for looking only.
- **Storage**: IndexedDB through Dexie. Profiles and every game's action log are saved
  after each action, and the app asks the browser to keep the data. On load, the newest
  unfinished game is offered for recovery. A save whose rules have changed since loads
  up to the first action that no longer fits; saves from before the company pivot do not
  load. When a game ends, the result is added to each player's profile (games played,
  wins). Clearing browser data or switching browser loses saves, so a game can be
  exported and imported as JSON.
- **Tests**: Vitest on the engine. UI is checked with Playwright screenshots and by playing.

### Engine

- **Game = config + balance + seed + action log.** State is the log replayed from the
  start. Actions are only what the GM enters (placings, orders, votes, forces, next
  screen); everything else is computed. This gives crash recovery (replay), undo (drop the
  last action, replay) and easy tests.
- **Balance numbers are stored with each game**, so tuning later does not change saved games.
- **Randomness per purpose**: each roll is seeded by game seed + round + purpose + id
  (e.g. `stock/GPTX`, `wheel/<player>`), not one shared stream. Undoing a typo never
  changes other rolls.
- **One source for the rules**: `availableActions(state)` lists what is legal now. It
  drives the TV options board, the GM buttons and validation.
- **Ledger**: every money change is an entry (round, company, player who caused it if any,
  kind, amount, details). The recap plays the
  ledger grouped by kind, highlights are queries on it, and value is always computed,
  never stored.
- **Moments**: the engine emits moments (coup, bankruptcy with reason, wheel result,
  slot spin, trophy) that the TV plays in order. The engine knows nothing about animation.
- **Pure TypeScript**: no React and no browser APIs in the engine, so it runs in tests and
  in the bot simulation unchanged. Bots produce actions just like the GM.

```
src/engine/   state, actions, rules, rng, ledger, moments   (pure TS + Vitest)
src/content/  businesses, statuses, news, texts              (data)
src/storage/  Dexie: profiles, games, action logs
src/gm/       GM window
src/tv/       TV and menu windows
src/dev/      dev view
sim/          bot simulation for balancing
```

## MVP scope

In:

- Profiles, game setup, round planner with round types and presets.
- Full round flow with team and individual real-life activities.
- Companies with a CEO, coups, firing and the recession draft.
- Company money: revenue, office, stocks, side businesses, debt, taxes.
- Wheel with statuses and the animated recap.
- End-of-game settlement with the winning company.
- GM window, TV window, menu window, autosave and undo.

Later:

- Minigames played inside the app.
- Secret voting ("pass the laptop").
- Printable role cards.
- Multi-device (players on their phones).
- Golden parachute: insurance a CEO buys against a coup.
- Swaps: two companies trade players.

## Balancing

Decide the starting numbers and test them with a simulation of bots playing many games
in the engine:

- Starting cash, base revenue per tier and the placing spread.
- Office rent, multipliers and moving fee.
- Company tier limits.
- Status costs, treatment prices, childcare.
- Wheel odds per trigger severity, and the pity rule.
- Slot machine stake and payout table (expected value below zero, jackpot rare).
- Founder stake size, the price parts' weights (place, surprise, statuses, events), the
  cap on moves.
- Side business prices, income and failure odds per type.
- Secret baby odds, hush money size, revenue cuts.
- Severance; the CEO crisis threshold and cuts; Forbes lift and pay.
- Corporate tax rate, wealth tax threshold and rate.

Targets: no company in debt by round 3; the leader after round 5 wins well under 100% of
simulated games (with 3 or 4 companies, under 60%); a company in a CEO crisis does
clearly better replacing the CEO than keeping one (measured with the same seed, the
company either staging coups or never).

**Both halves matter.** A company has to do well in the activities and in the money game
to win. In the skills runs every company is strong or weak at the activities (a strong one
beats a weak one about 75% of the time; each activity also suits some companies more than
others, and the table knows which) and smart, blind or passive with money. Smart bots bet on
the announced activity: long a company the market underrates at it, short one it
overrates. Targets: a company weak at the activities but smart with money wins about one
game in four;
strong and smart wins most; playing the money game well beats playing it badly whatever the
activities did; strong at the activities alone and smart with money alone both win
sometimes, and neither alone is enough most of the time.

**Simulation** (`pnpm sim [games] [companies players] [skills]`, code in `sim/`): bot
companies with three styles (careful, balanced, gambler) play random games of 6–15 players
in 2–4 companies, or a fixed size such as `4 12-16`, with the round plan of a standard
evening. `skills` adds the skills runs above. Bot CEOs fire by simple rules;
bot members stage a coup in a CEO crisis, more and more likely against a Forbes CEO, and now
and then in last place. The report shows the targets,
value by round, spins by trigger, coups, draft picks, taxes, win rates, how much of the
growth came from stocks and from the activities, and wins by skill.
`sim/balance.test.ts` fails the build if a change breaks a target. The numbers live in
`src/engine/balance.ts`; this document does not repeat them.

The tuning from the first version (personal money and levels) no longer applies and is
redone after the pivot.

## Build order

1. Scaffold: Vite app, GitHub Pages deploy, empty `/gm`, `/tv` and `/dev` routes. Done.
2. Engine: state, actions, replay, seeded random, ledger, round flow. Tests. Done.
3. Balancing numbers and the bot simulation. Done.
4. Storage: profiles and action logs in Dexie; crash recovery and undo. Done.
5. GM window: setup, round planner, round screens, force panel. Done.
6. TV window, `BroadcastChannel` sync, and the dev view's demo game. Done.
7. **Company pivot**:
   1. Engine: company money and orders, office, CEO and coups, players moving, career
      points, team and individual activities, statuses paid by the company. Remove
      personal money, levels, salary, equity and lifestyle.
   2. Balance and simulation for companies.
   3. GM window: setup with CEOs, company order panel, activity type, who spins.
   4. TV: company cards in decisions and recap, standings screen, end screen with MVP.
   5. Menu window: one column per company.

   Done.

8. Playtest with friends, then retune.
