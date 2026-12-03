# Rotteracet — plan

A party game about climbing the career ladder. Friends play in companies, compete in
real-life activities between rounds, and the player with the highest personal net worth
at the end wins. Everyone starts as a lvl 1 unpaid intern.

One PC runs the game. The game master (GM) enters everything on the laptop; a second
window on the TV shows the players what is happening and what they can do.

Numbers in this document are first guesses. They get tuned in the balancing step
(see [Balancing](#balancing)) before and during the first playtest.

## Core concepts

| Concept | What it is |
|---|---|
| Profile | A person who has played: name and avatar (emoji or photo). Lives outside games and keeps history (games played, best net worth). |
| Player | A profile inside one game: level, XP, role, cash, investments, vices. |
| Company | A team of players with a treasury, a value, a tier and roles. The main driver of the game. |
| Level | 1–100. Drives salary, role eligibility and market value. Not part of net worth. |
| Role | Intern/employee, C-suite or CEO. Unlocks actions and scales XP gains and losses. |
| Net worth | Cash + investments + side businesses + equity share of company − debt. Decides the winner. |

## Game setup

The GM configures each game:

- **Players**: pick existing profiles or create new ones.
- **Companies**: how many, names, and who plays in which (manual or random).
- **Rounds**: how many, and the type of each round in a round planner. Presets such as
  "Standard evening (10 rounds)" fill the planner in one click.

Everyone starts at lvl 1 with no role. No company has a CEO at the start.

## Round flow

One round is one month. Every round runs the same phases; the round type adds rules on top.

1. **News**: market news and random life events (inheritance, lawsuit, tax audit).
2. **Activity**: played in real life. The GM enters each player's placing.
3. **Company result**: placings of the company's members, treasury returns and events
   become revenue. Revenue goes to the treasury and raises company value.
4. **XP**: each player gets XP from the company result (scaled by role) plus a small
   amount from their own placing.
5. **Payday**: the company pays salaries from the treasury by level. If the treasury
   cannot cover them, salaries are cut proportionally.
6. **Living costs**: rent and food by lifestyle tier, plus vices.
7. **Decisions**: players announce actions from the options board; the GM enters them.
8. **Market**: stock prices and side businesses resolve. The TV shows the market screen
   (see [Market screen](#market-screen)).
9. **Promotions and roles**: level changes and automatic role changes (see below).
10. **Wheel**: everyone with a queued spin spins the wheel (see [Wheel](#wheel)).
11. **Recap**: the round's gains and losses play out on the TV (see [Recap](#recap)).

Phases 3–9 are computed by the engine without showing every number as it happens.
The recap is where players see what the round did to them.

## Round types

| Type | Adds |
|---|---|
| Standard | Nothing extra. |
| Board meeting | CEO splits a bonus pool; employees can call a no-confidence vote. |
| Transfer window | CEOs can hire free agents and make offers to other companies' players. |
| Recession | Market down; every CEO must fire one player. |
| Bull market | Market up; bigger activity bonuses. |
| Final round | Double stakes, then the end-of-game settlement. |

The GM chooses the type per round in the round planner. Drama comes from placing
board meetings, transfer windows and recessions where they hurt most.

## Options board

During the decisions phase the TV shows what each role may do this round. Only legal
actions are shown, so nobody needs to remember the rules. Players say what they want
and the GM enters it. The GM ends the phase.

```
ROUND 6 — BOARD MEETING        Decisions
Everyone:   buy/sell stocks · buy side business · change lifestyle · rehab (-20k)
CEO:        split bonus pool (50k) · invest treasury
Employees:  call no-confidence vote (costs 5k, once per company per game)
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

| Role | XP on a good round | XP on a bad round | Equity share | Powers |
|---|---|---|---|---|
| CEO | ×3 | ×3 loss, can be demoted | Largest | Fire, hire, bonus split, invest treasury |
| C-suite | ×2 | ×2 loss | Medium | Small perks (e.g. cheaper side businesses) |
| Employee | ×1 | ×0.5 loss | Small | Call a no-confidence vote |

### Treasury, value and tier

- Revenue from the company result fills the treasury; salaries and bonuses drain it.
- Company value grows with revenue and treasury. Tier follows value:
  startup → scaleup → corporation → unicorn. Higher tier raises the salary multiplier.
- Each member owns an equity share of the company. The share counts toward personal
  net worth.

### Leadership drama

- **No-confidence vote**: only in board meeting rounds. Any employee can call it; it
  costs money and each company can call it once per game. Open show of hands; the GM
  enters the result. A majority removes the CEO:
  - The CEO drops to employee, loses levels (e.g. −20) and the CEO equity bonus.
  - The challenger becomes CEO if they are lvl 30+. Otherwise the highest-level member
    at lvl 30+ takes over. If nobody is 30+, the company is leaderless until someone is.
  - Optional: a golden parachute the CEO can buy in advance as insurance, paid each round.
- **Layoffs**: in a recession round every CEO must fire one player. The fired player is
  paid out their equity at company value plus severance by level and becomes a free agent.
- **Hiring and poaching**: in a transfer window CEOs can hire free agents or make an offer
  (sign-on bonus) to another company's player. The player decides. The minimum offer
  scales with level. A player who switches keeps their level, is paid out their old
  equity, and starts with a small trial-period share in the new company.

## Levels and XP

Level is the income engine, not wealth. It affects only:

1. **Salary**: steep curve, e.g. lvl 1 = 0, lvl 10 = 5k, lvl 50 = 40k, lvl 100 = 200k per round.
2. **Role eligibility**: CEO needs lvl 30+, C-suite lvl 20+.
3. **Market value**: severance and minimum poaching offers scale with level.

Titles by level: 1 unpaid intern, 10 paid intern, 20 graduate, 30 junior, 40 consultant,
50 senior, 60 manager, 70 director, 80 VP, 90 C-suite executive, 100 boss.

XP thresholds scale with the number of rounds, tuned so the first CEO appears around
round 2–3 of a 10-round game.

## Money

- **Lifestyle**: studio, apartment or penthouse. Sets rent and food per round. Higher
  tiers cost more and give small perks (to be decided in balancing).
- **Statuses**: addictions and other conditions from the wheel (see [Wheel](#wheel)).
- **Stocks**: 4–6 fictional tickers with different volatility (safe index, tech, meme
  stock, crypto). Prices move every round.
- **Side businesses**: bought for a fixed upfront price. Each one rolls every round,
  independently per owner, with three outcomes:
  - 💰 **Income**: pays out this round.
  - 😐 **Quiet**: nothing this round.
  - 💥 **Bankrupt**: gone for good; the upfront price is lost. Queues a wheel spin.

  Each type has fixed odds, shown when buying. First guesses:

  | Business | Price | Income chance / amount | Fail chance per round |
  |---|---|---|---|
  | 🥙 Kebab shop | Low | High / small | Low |
  | 🏠 Airbnb | Medium | Medium / medium | Low |
  | 📦 Dropshipping | Low | Low / large | High |

  A side business sells for less than its price at the end of the game.

  A bankruptcy always comes with a reason, picked at random from the type's list and
  shown on the TV. Each type has several so they do not repeat every game:

  | Business | Bankruptcy reasons |
  |---|---|
  | 🥙 Kebab shop | Your employee was dealing weed from the counter. Police shut it down. · The health inspector found a rat in the döner. · A TikTok food critic called it "the worst kebab in Oslo". |
  | 🏠 Airbnb | A squatter took over the house. You felt nice and gave it to him. · A guest threw a 300-person party; the house is gone. · The landlord found out you were subletting. |
  | 📦 Dropshipping | A Chinese hacker hacked your website and stole your customers' sensitive data. · 2,000 fidget spinners stuck in customs forever. · A customer got a brick instead of an iPhone and went viral. |
- **Debt**: a player who cannot pay living costs goes into debt with interest.

## Wheel

When something bad happens to a player, a spin of the wheel is queued for them.
All spins play in the wheel phase near the end of the round, one player at a time,
animated on the TV.

**Triggers**
- A stock they own drops more than ~30% in one round.
- Fired, or voted out as CEO.
- Demoted.
- Last place in the activity.
- A side business goes bankrupt.
- Goes into debt.

Bigger disasters shift the odds toward worse slots.

**Slots**

| Kind | Slot | Effect |
|---|---|---|
| Bad | 🍾 Alcoholic | Smirnoff Ice costs money every round. |
| Bad | 🎰 Gambling addict | Forced slot machine spin in every recap with a % of cash at stake. Usually loses; small chance of a big win. |
| Bad | 🛍️ Shopaholic | Lifestyle locked one tier up; cannot downgrade. |
| Bad | 🪙 Crypto bro | Must put a % of salary into crypto every round. |
| Bad | 🔥 Burnout | Half XP for 2–3 rounds, then it ends by itself. |
| Bad | 📱 Doomscroller | −1 placing in the next activity. |
| Neutral | 😐 Touched grass | Nothing happens. The biggest slice. |
| Good | 🧘 Therapy | Cures one status, or immunity to the next spin. |
| Good | 💪 Gym arc | +XP for the next 2 rounds. |
| Good | 📈 Viral LinkedIn post | +XP, and the minimum poaching offer goes up. |
| Good | 🎟️ Lottery | Rare. Big cash. |

**Rules**
- Statuses last until cured, except burnout.
- Landing on a status the player already has makes it worse (level 2 doubles the cost).
- Cure by paying for treatment (rehab, debt counselling) from the options board, or by
  landing on therapy.
- Pity rule: a player with 2+ statuses gets better odds, so nobody gets stuck in a spiral.
- Spins use the seeded random generator, so undo and replay give the same result.

**Status story**

When a spin lands on a status, the TV announces it in one fixed shape:

> **{player}** is now **{status}**. {reason}

The reason is written in the third person and tied to the trigger that caused the spin.
Reasons are picked at random (seeded) from a list per trigger × status, with a generic
list as fallback. Texts use the player's name instead of he/she, since the game
does not know anyone's pronouns. Placeholders: `{player}`, `{stock}`, `{drop}`, `{company}`, `{ceo}`,
`{challenger}`, `{business}`.

Tone: stupid and absurd, escalating, never puns or wordplay.

Examples:
- **Kari** is now **an alcoholic**. {stock} fell {drop}, so Kari drank 7 million beers and
  one (1) Smirnoff Ice for balance.
- **Ola** is now **a gambling addict**. {ceo} fired Ola, so Ola bet the whole severance on a
  horse. It was not a horse. It was a dog. Ola lost anyway.
- **Per** is now **an alcoholic**. Per got voted out as CEO and has been living inside a
  crate of Smirnoff Ice since Tuesday.
- **Kari** is now **a gambling addict**. Kari's {business} went bankrupt, so Kari bet
  everything left that it would go bankrupt again. It did not.
- **Ola** is now **an alcoholic**. Ola came last in the activity and drank so much
  Smirnoff Ice that Ola is legally a Smirnoff Ice now.
- **Per** is now **a gambling addict**. Per is 400k in debt and bet the rest on a coin
  landing on its side.

## Market screen

Shown on the TV in the market phase, before the wheel, so players see the crash that
triggers their spin.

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

The last phase of every round shows what the round did to everyone, one effect at a time,
on the TV.

The board shows every player as a card: name, level and title, role badge, status icons
and net worth. Then each effect pops up as a big icon in the middle of the screen, and the
amount flies off (or onto) the cards it affects, with the net worth ticking:

1. 💰 Salary: + on everyone who was paid.
2. 🎁 Activity bonuses and CEO bonus split.
3. 🏠 Rent: − on everyone.
4. 🍔 Food: − on everyone.
5. One step per status: 🍾 Smirnoff Ice, 🪙 crypto, and so on. Only the cards that have
   the status are hit.
6. 🎰 Slot machine: each gambling addict in turn gets a full-screen slot machine spin.
   The stake is a % of their cash (more at level 2). Outcomes range from losing the
   stake to a rare jackpot (e.g. ×5). Seeded like every other roll.
7. 📈 Stocks and side businesses: ± per player.
8. 💸 Debt interest.
9. Wheel results that changed money (lottery and so on).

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

## Screens

**GM window (laptop)**
- Profiles, game setup, round planner.
- Round control: enter placings, enter actions, resolve votes, advance phase.
- Undo last action.

**TV window (read-only)**
- Current round, type and phase.
- News and events, with big moments for promotions, new CEOs and votes.
- Options board during decisions.
- Market screen: price charts with holders' avatars.
- Wheel spins.
- Recap: effects popping one by one, then players by net worth and companies by value.

## Tech

- **App**: React + Vite + TypeScript, run locally in the browser. No server, no accounts.
- **Two windows, one PC**: the GM window and the TV window stay in sync through
  `BroadcastChannel`. No network involved.
- **Engine**: pure TypeScript, no UI. Game state is derived by replaying a log of GM
  actions with the seeded random generator. This gives:
  - crash recovery (reload, replay the log, continue),
  - undo (drop the last action, replay),
  - easy tests of every rule.
- **Storage**: IndexedDB through Dexie. Profiles and every game's action log are saved
  after each action.
- **Tests**: Vitest on the engine. UI is checked by playing.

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
- Stock volatility, side business prices, income and failure odds per type.
- Vote cost, severance, minimum poaching offer, pension rate.

Targets: first CEO around round 2–3 of 10, no player bankrupt by round 3, and the leader
after round 5 wins well under 100% of simulated games.

## Build order

1. Engine: state, actions, replay, seeded random, round flow. Tests.
2. Balancing numbers and the bot simulation.
3. Storage: profiles and action logs in Dexie; crash recovery and undo.
4. GM window: setup, round planner, round control.
5. TV window and `BroadcastChannel` sync.
6. Playtest with friends, then retune.
