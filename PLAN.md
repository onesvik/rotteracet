# Rotteracet — plan

A party game about climbing the career ladder. Friends play in companies, compete in
real-life activities between rounds, and the player with the highest personal net worth
at the end wins. Everyone starts as a lvl 1 unpaid intern.

One PC runs the game. The game master (GM) enters everything on the laptop; a second
window on the TV shows the players what is happening and what they can do.

Numbers in this document are first guesses. They get tuned in the balancing step
(see [Balancing](#balancing)) before and during the first playtest.

## Core concepts

| Concept   | What it is                                                                                                                       |
| --------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Profile   | A person who has played: name and avatar (emoji or photo). Lives outside games and keeps history (games played, best net worth). |
| Player    | A profile inside one game: level, XP, role, cash, investments, vices.                                                            |
| Company   | A team of players with a treasury, a value, a tier and roles. The main driver of the game.                                       |
| Level     | 1–100. Drives salary, role eligibility and market value. Not part of net worth.                                                  |
| Role      | Intern/employee, C-suite or CEO. Unlocks actions and scales XP gains and losses.                                                 |
| Net worth | Cash + investments + side businesses + equity share of company − debt. Decides the winner.                                       |

## Game setup

The GM configures each game:

- **Players**: pick existing profiles or create new ones.
- **Companies**: how many, names, and who plays in which (manual or random).
- **Rounds**: how many, and the type of each round in a round planner. Presets such as
  "Standard evening (10 rounds)" fill the planner in one click.
- **Activities**: optionally the activity per round in the planner (free text, e.g.
  "Beer pong"). The GM can change it during the round.

- **Starting cash**: the same amount for everyone (default $10,000).
- **Stock arcs**: an arc per stock, picked by the GM or at random (see [Stocks](#stocks)).

Everyone starts at lvl 1 with no role. No company has a CEO at the start.
All money is in dollars ($), whole numbers only.

## Round flow

One round is one month. Every round shows the same six screens on the TV; the round
type adds rules on top. All input goes through the GM: players only see their options
on the TV, talk among themselves, and tell the GM what they do.

| #   | Screen      | TV shows                                                                                   | GM does                                                                                                             |
| --- | ----------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| 1   | Round start | Round number, round type banner, newspaper with headlines and stock rumours                | See upcoming stock moves, nudge a stock, next                                                                       |
| 2   | Activity    | Activity name, then a podium with placings                                                 | Pick or type the activity, choose per player or per company, enter placings (ties allowed), award trophies, or skip |
| 3   | Decisions   | Options board by role, prices, each player's cash and holdings                             | Enter actions (see [Options board](#options-board)), run votes, firings and offers                                  |
| 4   | Market      | Price charts with holders, side business outcomes (see [Market screen](#market-screen))    | Next, skip animation                                                                                                |
| 5   | Recap       | Money lands on the player cards, starting with the market results (see [Recap](#recap))    | Next step, skip all                                                                                                 |
| 6   | Career      | XP gained, progress bars toward the next level, level-ups, new titles, new CEO and C-suite | Next round                                                                                                          |

After the final round comes the end-of-game screen (see [End of game](#end-of-game)).

Behind the screens, the engine computes the company result, XP, payday and living costs
when the GM moves on. Players see the money in the recap and the XP in career.

Why this order:

- Market flows straight into the recap: first the price charts, then the money lands.
- Career comes last, so XP effects from wheel spins earlier in the round count at once,
  and the round ends on progress instead of costs.
- Wheel spins happen on whatever screen the bad event happens (see [Wheel](#wheel)).

## Round types

| Type            | Adds                                                                   |
| --------------- | ---------------------------------------------------------------------- |
| Standard        | Nothing extra.                                                         |
| Board meeting   | CEO splits a bonus pool; employees can call a no-confidence vote.      |
| Transfer window | CEOs can hire free agents and make offers to other companies' players. |
| Recession       | Market down; every CEO must fire one player.                           |
| Bull market     | Market up; bigger activity bonuses.                                    |
| Final round     | Double stakes, then the end-of-game settlement.                        |

The GM chooses the type per round in the round planner. Drama comes from placing
board meetings, transfer windows and recessions where they hurt most.

## Options board

During the decisions screen the TV shows what each role may do this round. Only legal
actions are shown, so nobody needs to remember the rules. Players talk among themselves,
say what they want, and the GM enters it. Players never touch the PC.

Actions open to more or less everyone (stocks, side businesses, moving) show once in an
"Everyone" line with the prices. Player cards only show what is special to that player:
treatment and calling a vote.

It is each player's own job to say they want something: whoever says nothing does nothing,
and the GM can end the screen at any time. The GM taps the player, sees everything that
player can order, and one more tap enters it (10%, 25%, 50% or all of the cash for stocks,
or an exact amount). A CEO's panel also has the company's orders. The GM sees the list of
orders this round to read back. The TV shows the latest order and lights up that player's
card, so a wrong entry is noticed and undone. The same list of legal actions
(`availableActions`) drives the TV board, the GM buttons and validation.

GM actions per player: buy or sell stock, buy or sell a side business, change lifestyle,
pay for treatment, call a no-confidence vote (board meeting). Per company, for the CEO:
split the bonus pool, invest the treasury, fire a player (required in a recession before
the screen can end), hire a free agent or make an offer (transfer window; the player
answers yes or no on the spot).

**Menu window** (`#/menu`): an optional page of its own with everything players can choose,
for a second screen or to switch to on the TV. The game runs the same without it.

- Shared part: stock prices, side businesses with their odds, what each home costs, and
  what each role can do.
- One card per player during decisions: cash, living costs, what they can sell, what each
  status does to them and what treating it costs, and CEO or vote options.
- With more than 8 players each company gets its own page. The pages turn by themselves
  every 15 seconds; a click turns to the next.
- It never spoils the TV: outside decisions it shows only the shared part, without stock
  prices once the market has moved, and wheel results wait until the reel has stopped.

A no-confidence vote opens a sub-screen: the TV shows challenger against CEO, players
vote by show of hands, the GM enters each member's vote.

```
ROUND 6 — BOARD MEETING        Decisions
Everyone:   buy/sell stocks · buy side business · change lifestyle · rehab (−$20k)
CEO:        split bonus pool ($50k) · invest treasury
Employees:  call no-confidence vote (costs $5k, once per company per game)
```

## Companies

### Startup phase

- Every company starts as a startup with no CEO.
- CEO-only actions are locked: no firing, no bonus split, no treasury investing. The
  treasury sits in a low-interest savings account.
- Company XP is equal for everyone while there is no CEO, so personal activity placings
  decide who climbs fastest.

### Roles

- **CEO**: the first member to reach **lvl 30** becomes CEO automatically. A tie in the
  same round goes to the better activity placing that round. After that, the role only
  changes through a no-confidence vote.
- **C-suite**: the first 1–2 members to reach **lvl 20** get a C-level role (CFO, COO).
- **Employee**: everyone else.

| Role     | XP on a good round | XP on a bad round       | Equity share | Powers                                     |
| -------- | ------------------ | ----------------------- | ------------ | ------------------------------------------ |
| CEO      | ×4                 | ×3 loss, can be demoted | Largest      | Fire, hire, bonus split, invest treasury   |
| C-suite  | ×2.5               | ×2 loss                 | Medium       | Small perks (e.g. cheaper side businesses) |
| Employee | ×1                 | ×0.5 loss               | Small        | Call a no-confidence vote                  |

### Treasury, value and tier

- Revenue from the company result fills the treasury; salaries and bonuses drain it.
- Company value grows with revenue and treasury. Tier follows value:
  startup → scaleup → corporation → unicorn. Higher tier raises the salary multiplier.
- Each member owns an equity share of the company. The share counts toward personal
  net worth.

### Leadership drama

- **No-confidence vote**: only in board meeting rounds. Any employee can call it; it
  costs money and each company can call it once per game. Open show of hands; the GM
  enters the result. A majority of all members (a missing vote counts as no) removes
  the CEO:
  - The CEO drops to employee, loses levels (e.g. −20) and the CEO equity bonus.
  - The challenger becomes CEO if they are lvl 30+. Otherwise the highest-level member
    at lvl 30+ takes over. If nobody is 30+, the company is leaderless until someone is.
- **Layoffs**: a CEO can fire a player in any round, and in a recession every CEO must
  fire one. The fired player is paid out their equity at company value (by outside
  investors, not the treasury) plus severance by level (from the treasury) and becomes a
  free agent. Free agents earn no salary and no company XP until hired.
- **Hiring and poaching**: in a transfer window CEOs can hire free agents or make an offer
  (sign-on bonus) to another company's player. The player decides. The minimum offer
  scales with level. A player who switches keeps their level, is paid out their old
  equity, and starts with a small trial-period share in the new company.

## Levels and XP

Level is the income engine, not wealth. It affects only:

1. **Salary**: steep curve, e.g. lvl 1 = 0, lvl 10 = $5k, lvl 50 = $40k, lvl 100 = $200k per round.
2. **Role eligibility**: CEO needs lvl 30+, C-suite lvl 20+.
3. **Market value**: severance and minimum poaching offers scale with level.

Titles by level: 1 unpaid intern, 10 paid intern, 20 graduate, 30 junior, 40 consultant,
50 senior, 60 manager, 70 director, 80 VP, 90 C-suite executive, 100 boss.

XP thresholds scale with the number of rounds, tuned so the first CEO appears around
round 2–3 of a 10-round game.

## Money

- **Lifestyle**: studio, apartment or penthouse. Sets rent and food per round. Higher
  tiers cost more and give a little XP each round.
- **Lifestyle inflation**: rent grows with salary. Rent is the tier's fixed amount plus a
  share of salary (studio 5%, apartment 10%, penthouse 20%), so a raise never feels as big
  as it looks.
- **Statuses**: addictions and other conditions from the wheel (see [Wheel](#wheel)).
- **Stocks**: 6 fictional companies with different risk (see [Stocks](#stocks)).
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

  A side business sells for less than its price (e.g. 50%). Net worth counts it at that
  resale value from the day it is bought, so the leaderboard never overstates anyone.

  A bankruptcy always comes with a reason, picked at random from the type's list and
  shown on the TV. Each type has several so they do not repeat every game:

  | Business        | Bankruptcy reasons                                                                                                                                                                              |
  | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | 🥙 Kebab shop   | Kari's employee was dealing weed from the counter. Police shut it down. · The health inspector found a rat in the döner. · A TikTok food critic called it "the worst kebab in Oslo".            |
  | 🏠 Airbnb       | A squatter took over the house. Ola felt nice and gave it away. · A guest threw a 300-person party; the house is gone. · The landlord found out Per was subletting.                             |
  | 📦 Dropshipping | A Chinese hacker hacked Nora's website and stole the customers' sensitive data. · 2,000 fidget spinners stuck in customs forever. · A customer got a brick instead of an iPhone and went viral. |

- **Debt**: a player who cannot pay living costs goes into debt with interest. Debt is
  negative cash; interest is charged in the recap while cash is below zero.
- **Taxes**: they keep high earners and leaders from running away. The money goes to the
  state and is gone. Both are paid in the recap.
  - 🧾 **Income tax**: progressive on salary and bonus each round. First guess:
    0% up to $10k, 25% on $10k–40k, 40% on $40k–100k, 55% above $100k (marginal).
    Activity prizes and trophies are not taxed.
  - 🏛️ **Wealth tax**: e.g. 1% per round of net worth above $250k, paid in cash. It can
    push a rich player into debt.
  - Later ideas: a "move to Switzerland" action, a tax audit slot on the wheel.

## Stocks

Each stock is a fictional company with a ticker, a one-line description of who runs it
and what it does, and a volatility. The description shows when buying and on the market
screen. First draft:

| Ticker  | Company        | Who runs it, what it does                                                               | Risk      |
| ------- | -------------- | --------------------------------------------------------------------------------------- | --------- |
| 🏦 BRNG | Boring Bank    | Arne, 61, has never taken a sick day. Lends money to people who already have money.     | Low       |
| 🐟 LAKS | Salmon & Sons  | A family that has not seen a live salmon since 1998. Farms salmon.                      | Medium    |
| 🛢️ OILY | North Sea Oil  | Kjell-Ove, owns four boats and no shoes. Pumps oil.                                     | Medium    |
| 🤖 GPTX | PromptCorp     | A 22-year-old dropout who says "AGI by Friday". Sells an AI that writes LinkedIn posts. | High      |
| 🪿 GOOS | Goose Holdings | An anonymous Discord user called goose_king. Sells pictures of geese.                   | Very high |
| 🪙 DOGK | DogeKroner     | Nobody. It is a coin.                                                                   | Extreme   |

**How prices move: arc plus noise**

- Every stock follows an **arc** for the whole game: a predefined path such as steady
  climb, slow decline, pump and dump, crash and comeback, or late moon. Arcs are defined as
  keyframes over the game's progress (0–100%), so they fit any number of rounds.
- Each round the price is the arc's value for that round, plus seeded noise within a band
  set by the stock's volatility. The arc decides the story; the noise keeps it unpredictable.
- At setup the GM picks an arc per stock, or lets the game pick at random. Players do not
  see the arcs.
- Round types push the whole market: bull market up, recession down.

**Rumours**

The newspaper on the round start screen prints 1–3 rumours about next move, generated
from the arc and the noise. A rumour is right most of the time (e.g. 70%), so reading the
paper pays off but can still burn you. Example: "Insiders say goose_king has been
selling the geese."

**GM say**

On the round start screen the GM sees each stock's coming move and can nudge one for
this round: boom, crash or flat. A nudge is an action in the log like any other, so undo
and replay still work. The TV never shows nudges.

## Secret baby

A scandal that can only hit a CEO.

- Checked on the round start screen. The chance starts low (e.g. 3%) and rises each round
  it does not happen (e.g. +3%), and resets after it does. At most once per player per game.
- A CEO with a 💅 sugar baby is much more likely to get one: +10% per sugar baby level.
- It shows **only on the GM screen**. The GM tells the CEO quietly, and the CEO chooses:

**Hush money 🤫**

- Pay a lump sum scaled by salary (e.g. 3× salary). Nothing shows on the TV.
- On the next round start the newspaper exposes it with a 🗞️ SCANDAL headline.
- From then on the company's revenue is cut (e.g. −30%) every round until that player is
  no longer CEO (voted out, fired or quits).

**Raise the child 🍼**

- The TV announces it at once: "{player} is now a parent." The player gets the 👶 status.
- Personal salary −20% for the rest of the game, shown as a 🍼 step in the recap.
- Company revenue −10% while that player is CEO, because they leave early for
  kindergarten. The salary cut stays if they lose the CEO role; the company cut does not.

Hush money is cheap now and dangerous later; raising the child is a permanent personal
cost and a small company cost. Balancing makes them about equally bad.

## Wheel

There are two wheels. The **failure wheel** spins after bad events; the **success wheel**
spins after good ones, because success comes with its own vices. Either can be triggered
from any screen: the spin plays right there as an overlay on the TV, the GM presses spin,
the reel stops, the status story shows, and the screen continues. The result is decided
by the seeded random generator; the animation only reveals it. The screen cannot move on
while a spin is waiting. The secret baby is not on a wheel: it stays a hidden roll (see
[Secret baby](#secret-baby)).

**Triggers** and where the spin happens

| Wheel   | Trigger                                            | Screen                            |
| ------- | -------------------------------------------------- | --------------------------------- |
| Failure | Last place in the activity                         | Activity, after the podium        |
| Failure | Fired, or voted out as CEO                         | Decisions, right after it happens |
| Failure | A stock they own drops more than ~40% in one round | Market                            |
| Failure | A side business goes bankrupt                      | Market, after the explosion       |
| Failure | Goes into debt                                     | Recap, after the costs            |
| Success | First place in the activity                        | Activity, after the podium        |
| Success | Becomes CEO (in career, or by winning a vote)      | Career, or decisions after a vote |
| Success | Gets a C-suite title                               | Career                            |
| Success | A stock they own rises more than ~60% in one round | Market                            |

In company placings, every member of the last company spins the failure wheel, and only
the CEO of the winning company spins the success wheel. A player whose stocks boom spins
once, for the biggest rise.

Demotions from losing XP in career do not trigger a spin. Every trigger spins, so one
player can spin more than once in a round; the pity rule keeps that from spiralling.
Bigger disasters, and bigger successes (becoming CEO, a stock doubling), shift the odds
toward worse slots. New statuses start costing money from the next round's recap; XP
effects count in this round's career screen.

**The reel**

A spin looks like opening a loot case: a horizontal strip of slot cards races past a
marker line in the middle, slows down and stops on the result, in about 5–6 seconds.

- All spins waiting on a screen run at once: one row per player, stacked, each with the
  player's avatar, name and trigger. The rows stop one after another, top to bottom,
  about 0.6 seconds apart. Up to 6 rows fit (smaller cards above 3); more run in batches
  of 6. The status stories
  show under the rows once they have all stopped. One spin action resolves them all.
- Each card has a background colour for how good the result is, like loot rarity
  (best first): gold, red, pink, purple, blue, light blue, grey. The colour per slot is in
  the slot table below.
- The cards that fly past are drawn with the wheel's real odds, so what the players see
  matches their chances. The strip is seeded too, so undo and replay show the same strip.
- A tick sound plays for each card that passes the marker, slowing with the reel, and a
  sound per colour when it stops. Sounds are made in code (Web Audio), no files.
- Our own look; nothing taken from any game's art, sounds or name.

**Slots**

| Wheel   | Kind    | Colour     | Slot                   | Effect                                                                                                         |
| ------- | ------- | ---------- | ---------------------- | -------------------------------------------------------------------------------------------------------------- |
| Failure | Bad     | Grey       | 🍾 Alcoholic           | Smirnoff Ice every round: a fixed amount plus a share of salary.                                               |
| Failure | Bad     | Grey       | 🎰 Gambling addict     | Forced slot machine spin in every recap with a % of cash at stake. Usually loses; small chance of a big win.   |
| Failure | Bad     | Light blue | 📱 Doomscroller        | −1 placing in every activity until cured.                                                                      |
| Failure | Neutral | Blue       | 😐 Touched grass       | Nothing happens. The biggest slice.                                                                            |
| Failure | Good    | Red        | 🧘 Therapy             | Cures one status, or immunity to the next spin.                                                                |
| Failure | Good    | Purple     | 💪 Gym arc             | +XP for the next 2 rounds.                                                                                     |
| Failure | Good    | Pink       | 📈 Viral LinkedIn post | +XP, and the minimum poaching offer goes up.                                                                   |
| Failure | Good    | Gold       | 🎟️ Lottery             | Rare. Big cash.                                                                                                |
| Success | Neutral | Blue       | 😇 Stays humble        | Nothing happens. The biggest slice.                                                                            |
| Success | Bad     | Grey       | 💳 Lifestyle inflation | Living costs go up by a share of salary every round.                                                           |
| Success | Bad     | Grey       | 💅 Sugar baby          | Costs a fixed amount plus a share of salary every round. Breaking up costs a year (12 rounds) of living costs. |
| Success | Bad     | Light blue | 🪙 Crypto bro          | Must put a % of salary into crypto every round.                                                                |
| Success | Bad     | Light blue | 🔥 Burnout             | Half XP for 2–3 rounds, then it ends by itself.                                                                |

**Rules**

- Statuses last until cured, except burnout.
- Landing on a status the player already has makes it worse (level 2 doubles the cost).
- Money statuses scale with salary: each costs a fixed part plus a share of salary per
  round, times the status level. High earners feel their vices too, and interns are not
  wiped out. The gambling stake already scales with cash and crypto with salary.
- Cure by paying for treatment (rehab, debt counselling) from the options board, or by
  landing on therapy. Treatment also costs a fixed part plus a share of salary. A sugar
  baby is cured by breaking up, which costs a year (12 rounds) of the player's current
  living costs so the sugar baby can get back on their feet.
- Texts say "sugar baby", never he or she, since players can be anyone.
- Pity rule: a player with 2+ statuses gets better odds, so nobody gets stuck in a spiral.
- Spins use the seeded random generator, so undo and replay give the same result.

**Status story**

When a spin lands on a status, the TV shows what happened and the result, short and
deadpan:

> {trigger}. **{player}** is now **{status}** and {habit}.

- `{trigger}` is a few words about the event: "{stock} crashed", "Fired by {ceo}",
  "Voted out as CEO", "{business} went bankrupt", "Came last", "Broke", "Came first",
  "Made CEO", "Made CFO", "{stock} went up 80%".
- `{habit}` is a short, concrete habit picked at random (seeded) from the status's list.
- Texts use the player's name instead of he/she, since the game does not know anyone's
  pronouns.

Tone: short and sweet. One concrete, stupid fact. No punchlines, no puns.

Examples:

- {stock} crashed. **Kari** is now **an alcoholic** and downs 12 beers a day.
- Fired by {ceo}. **Ola** is now **a gambling addict** and bets on every football match in Asia.
- Voted out as CEO. **Per** is now **an alcoholic** and drinks Smirnoff Ice for breakfast.
- {business} went bankrupt. **Kari** is now **a gambling addict** and lives at the casino.
- Came last. **Ola** is now **an alcoholic** and keeps a beer in every jacket.
- Broke. **Per** is now **a gambling addict** and spends rent money on scratch cards.
- Made CEO. **Nora** now has **a sugar baby** and pays for brunch every day.
- Came first. **Emil** **stays humble** and still brings a packed lunch.

## Market screen

Screen 4 of the round. A crash or bankruptcy triggers the wheel right on its panel, so
players see the disaster and the spin together.

- One panel per stock: a line chart of its price over every round so far, with this
  round's move highlighted and the change in % (green up, red down).
- Next to each chart: the avatars of the players who hold that stock, each with their
  gain or loss on it this round. A stock nobody holds still shows, without avatars.
- Panels reveal one at a time for suspense; the GM can skip ahead.
- Side businesses get a panel per type after the stocks, in the same style: the owners'
  avatars, each with this round's outcome (💰 income with amount, 😐 quiet, 💥 bankrupt
  with the upfront price lost). Bankruptcies get their own explosion moment with the
  reason in big text.

## Recap

Screen 5 of the round, straight after the market. It shows what the round did to
everyone's money, one effect at a time, on the TV.

The board shows every player as a card: name, level and title, role badge, status icons
and net worth at the start of the round. Then each effect plays as a beat, about 2.5
seconds each, in the spirit of score counting in games like Balatro and coin counting in
Mario Party:

- The effect's icon bounces in big in the middle of the screen (🏠 Rent).
- The icon drops onto every card it hits, and the amount pops up there.
- Each hit card's net worth counts up or down to its new value, with a coin sound.
  Cards that gain glow green; cards that lose shake and glow red.
- "This round" on each card keeps the running total.

The beats add up exactly: net worth at the start of the round plus every beat is net
worth now. Whatever no step explains (mostly company shares changing value with the
company's result, plus trades) is a 🏢 Company shares beat after salary and bonus.
Treatment, a no-confidence vote's cost, and severance and sign-on bonuses get their own
beats. Hush money stays hidden inside company shares.

1. 📈 Stocks: ± per player, continuing from the market charts.
2. 🥙 Side businesses: income, and upfront prices lost to bankruptcy.
3. 💰 Salary: + on everyone who was paid.
4. 🏆 Trophies: the placing prizes (1st, 2nd, 3rd) and any custom trophies the GM
   awarded this round ("Best trash talk", "Drank the most water"). XP from trophies is
   shown later on the career screen.
5. 🎁 CEO bonus split.
6. 🧾 Income tax on salary and bonus.
7. 🏠 Rent: − on everyone.
8. 🍔 Food: − on everyone.
9. One step per status: 🍾 Smirnoff Ice, 💳 lifestyle inflation, 💅 sugar baby, 🪙 crypto, and so on. Only the cards that have
   the status are hit.
10. 🎰 Slot machine: each gambling addict in turn gets a full-screen slot machine: three
    reels that stop left to right, about 5 seconds per gambler. The stake is a % of their
    cash (more at level 2). The engine decides the payout; the reels show it: 🍒🍒🍒
    money back, 💎💎💎 ×2, 🐀🐀🐀 jackpot ×5, anything else loses (half the losses are
    near misses where the first two match). Seeded like every other roll. The money lands
    on the cards after the last machine.
11. 🏛️ Wealth tax on net worth above the threshold.
12. 💸 Debt interest. A player who goes into debt this round spins the wheel here.
13. 🎟️ Wheel results from earlier in the round that changed money (lottery and so on).
14. ⚖️ GM corrections.

Steps with no affected players are skipped. The GM can skip ahead with one key.

After the effects, the cards reorder by net worth with rank arrows, and highlights appear:
biggest win, biggest loss, and one funny stat (most spent on Smirnoff Ice). A company
strip shows each company's value, tier and change this round.

## End of game

After the final round:

1. All stocks and side businesses are sold at current value.
2. Equity shares are paid out at company value.
3. **Pension**: each player gets level × a fixed amount, so late promotions still matter
   and late demotions still hurt.
4. Debt is subtracted. Highest personal net worth wins.

## Fairness

- Activity bonuses are fixed amounts, not percentages, so leaders do not run away.
- Players at the bottom get slightly better event odds.
- All randomness uses a seeded generator stored with the game, so results can be replayed
  and checked.

## Trophies

Activity prizes are automatic: the placing decides cash and XP (set in balancing).
On top of that, the GM can award custom trophies on the activity screen: a free-text name,
one or more winners, and cash and/or XP. Trophies are for real-life moments the placings
do not capture, like "Best trash talk" or "Survived the shot round".

Trophies show once, on the activity screen and in the recap, so everyone sees where the
money came from. The end-of-game screen shows who collected the most.

## GM powers

The GM can make things happen on purpose, for selected players, from a force panel that
is always available. Every forced event is an action in the log, so undo and replay work.
On the TV a forced event looks exactly like a natural one; nobody can tell the GM did it.

| Force                                                                    | Targets                   | Notes                                                                                                                                                                                              |
| ------------------------------------------------------------------------ | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Give a status (🍾 alcoholic, 🎰 gambling addict, 💳, 💅, 🪙, 🔥, 📱, 👶) | One or more players       | Shows the status story with a trigger the GM picks, or a generic one.                                                                                                                              |
| Spin the wheel                                                           | One or more players       | A normal spin with the normal odds, on the wheel the GM picks (failure or success).                                                                                                                |
| Pick the wheel result                                                    | One player                | The wheel still spins, but lands where the GM chose.                                                                                                                                               |
| Secret baby                                                              | A CEO                     | Starts the hush money or raise-the-child choice at once.                                                                                                                                           |
| Side business bankrupt                                                   | One business              | Picks a reason from the list, or the GM types one.                                                                                                                                                 |
| Stock move                                                               | One stock                 | Boom, crash or flat this round (the nudge).                                                                                                                                                        |
| Round type                                                               | This round or a later one | Turn a round into a recession, bull market, board meeting or transfer window. Changing the current round is only allowed on the round start screen; later in the round it applies to the next one. |
| Cure a status                                                            | One player                | Removes it without treatment cost.                                                                                                                                                                 |
| Money or XP                                                              | One or more players       | A correction, shown in the recap as ⚖️ GM. Not for prizes; use a trophy.                                                                                                                           |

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
  - Pause the TV: it shows the logo and leaderboard while the GM sorts things out.
  - Manual adjustment: give or take money or XP with a reason. Shows in the recap as ⚖️ GM.
  - Edit a player (name, avatar), or remove one who leaves (equity paid out).
  - End the game early.
  - Force panel (see [GM powers](#gm-powers)). Waiting spins can also be rigged right in
    the spin queue.

**TV window (read-only)**

- The TV side of each round screen, the wheel overlay, and the end-of-game screen.
- Moments that interrupt the screen (spins, bankruptcies, firings, hires, votes, new
  roles, tier changes, a new parent) play as overlays in order. They wait while the
  market or recap is still revealing, so a crash spin comes after its chart.
- The market reveals one panel at a time and the recap one step at a time, by themselves.
  The GM can skip an animation or show the next step (⏭️), or show everything (⏩).
- The recap starts from net worth at the start of the round (see [Recap](#recap)); at
  the end the cards slide into their new order with rank arrows.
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
  an optional third.
- **Dev view** (`#/dev`): GM and TV (or the menu) side by side in one window, with buttons to load a demo
  game (6 or 15 players) and jump to any round or screen. For checking the UI from a phone or another
  computer while building. The GM UI is built for a laptop; on a phone the dev view is
  for looking only.
- **Storage**: IndexedDB through Dexie. Profiles and every game's action log are saved
  after each action, and the app asks the browser to keep the data. On load, the newest
  unfinished game is offered for recovery. A save whose rules have changed since loads
  up to the first action that no longer fits. When a game ends, the final standings are
  added to each player's profile (games played, wins, best net worth). Clearing browser
  data or switching browser loses saves, so a game can be exported and imported as JSON.
- **Tests**: Vitest on the engine. UI is checked with Playwright screenshots and by playing.

### Engine

- **Game = config + balance + seed + action log.** State is the log replayed from the
  start. Actions are only what the GM enters (placings, buys, votes, forces, next screen);
  everything else is computed. This gives crash recovery (replay), undo (drop the last
  action, replay) and easy tests.
- **Balance numbers are stored with each game**, so tuning later does not change saved games.
- **Randomness per purpose**: each roll is seeded by game seed + round + purpose + id
  (e.g. `stock/GPTX`, `wheel/<player>`), not one shared stream. Undoing a typo never
  changes other rolls.
- **One source for the rules**: `availableActions(state)` lists what is legal now. It
  drives the TV options board, the GM buttons and validation.
- **Ledger**: every money change is an entry (round, player, kind, amount, details). The
  recap plays the ledger grouped by kind, highlights are queries on it, and net worth is
  always computed, never stored.
- **Moments**: the engine emits moments (new CEO, bankruptcy with reason, wheel result,
  slot spin, trophy) that the TV plays in order. The engine knows nothing about animation.
- **Pure TypeScript**: no React and no browser APIs in the engine, so it runs in tests and
  in the bot simulation unchanged. Bots produce actions just like the GM.

```
src/engine/   state, actions, rules, rng, ledger, moments   (pure TS + Vitest)
src/content/  stocks, arcs, businesses, statuses, texts      (data)
src/storage/  Dexie: profiles, games, action logs
src/gm/       GM window
src/tv/       TV and menu windows
src/dev/      dev view
sim/          bot simulation for balancing
```

## MVP scope

In:

- Profiles, game setup, round planner with round types and presets.
- Full round flow with real-life activity placings.
- Companies with startup phase, automatic CEO and C-suite roles, treasury, salaries, equity.
- No-confidence vote, layoffs, hiring and poaching.
- Lifestyle, stocks, side businesses, debt.
- Wheel with statuses, and the animated recap.
- End-of-game settlement with pension.
- GM window, TV window, autosave and undo.

Later:

- Minigames played inside the app.
- Secret voting ("pass the laptop").
- Printable role cards.
- Team-based winner mode.
- Multi-device (players on their phones).
- Golden parachute: insurance a CEO pays each round against a no-confidence vote.

## Balancing

Before coding the UI, decide the starting numbers and test them with a simulation of
bots playing many games in the engine:

- Salary curve and XP thresholds per level.
- Role XP multipliers and demotion size.
- Activity rewards per placing and how placings turn into company revenue.
- Company value formula, tier limits, equity shares per role.
- Living costs per lifestyle tier, status costs, treatment prices.
- Wheel odds per trigger severity, and the pity rule.
- Slot machine stake and payout table (expected value below zero, jackpot rare).
- Stock volatility bands, arc shapes, rumour accuracy.
- Side business prices, income and failure odds per type.
- Secret baby odds, hush money size, salary and revenue cuts.
- Vote cost, severance, minimum poaching offer, pension rate.
- Income tax brackets, wealth tax threshold and rate.

Targets: first CEO around round 2–3 of 10, no player bankrupt by round 3, and the leader
after round 5 wins well under 100% of simulated games.

**Simulation** (`pnpm sim [games]`, code in `sim/`): bots with three styles (careful,
balanced, gambler) play random games of 4–10 players in 2–3 companies, with the round
plan of a standard evening. The report shows the targets, levels and net worth by round,
spins by trigger, taxes and win rates. `sim/balance.test.ts` fails the build if a change
breaks a target. The numbers live in `src/engine/balance.ts`; this document does not
repeat them.

Tuning so far (500 games, about 7 players each):

- First CEO in round 3.0 on average; nobody broke after round 3; the leader after round 5
  wins 41% of games.
- Levels at the end: top 79, median 60, bottom 38.
- About 5 wheel spins per round across both wheels, but they stack into about 2 reels
  per round (one per screen). Failure: last place, crashes, firings. Success: first
  place, booms, promotions. About 10 statuses per game at the end (1.5 per player).
- Taxes take about 21% of salary and bonus.
- Bigger parties (300 games each) stay within the targets: with 15 players in 3 or 4
  companies the first CEO comes in round 3.1–3.3 and the leader after round 5 wins 20–25%
  of games. Company revenue does not grow with headcount, so with 5 per company the
  treasury cannot pay full salaries in 26% of company rounds (12% with 3 per company).
- A CEO wins about 74% of games, down from 82% before the success wheel. Open question:
  becoming CEO may still be too decisive.
- Nobody goes into debt with bot play; living costs are small next to salaries. Real
  players spend worse than bots, so this waits for the playtest.

## Build order

1. Scaffold: Vite app, GitHub Pages deploy, empty `/gm`, `/tv` and `/dev` routes.
2. Engine: state, actions, replay, seeded random, ledger, round flow. Tests.
3. Balancing numbers and the bot simulation.
4. Storage: profiles and action logs in Dexie; crash recovery and undo.
5. GM window: setup, round planner, round screens, force panel.
6. TV window, `BroadcastChannel` sync, and the dev view's demo game.
7. Playtest with friends, then retune.
