# Fresh account speedrun notes (JgitL4sol, 2026-12-18)

Measured on rs-sdk.maxbittker.com, starting from a brand-new bot. Use these to
pick the opening order and to avoid the mistakes made on the first run.

## The server XP rate is boosted (~25x)

- 1 normal log = 625 Woodcutting XP (25 base). 4 logs took Woodcutting from 1 to 17.
- Early levels take seconds, so the opening is limited by travel, HP and
  missing tools, not by XP.

## Level-up dialogs interrupt gathering (critical at boosted XP)

At ~25x XP almost every catch/log is a level-up, and the level-up dialog **stops
the current action**. A loop that waits for "the next catch" just sits idle.
Pattern that works: `bot.dismissBlockingUI()` -> `sdk.sendInteractNpc(spot, op)` ->
wait for ONE inventory change (timeout ~20s) -> repeat. (`bot.interactNpc` reported
"Server discarded the interaction" while the dialog was open.) Also dismiss before
dropping items. `bot.chopTree`/`bot.burnLogs` already handle one item per call.

Fishing at low level is still slow: ~4 shrimps per 2 min at Fishing 8-15 (Draynor).

## Measured rates (fresh account, starter gear)

| Activity | Where | Time | Result |
|---|---|---|---|
| Chop normal trees + burn each log right away | Lumbridge trees (3195, 3220) | 2 min | WC 17 -> 26, FM 1 -> 32 |
| Same, steel axe | same | 3 min | WC 26 -> 40, FM 32 -> 46 (17 logs) |
| Pickpocket men | Lumbridge castle (3222, 3218) | ~8 min | Thieving 1 -> 40, 249 gp |
| Cows, bronze sword + wooden shield | east of Lumbridge (3256, 3272) | 1 min (incl. walk) | Atk 4, Str 8, Def 8, HP 13 |
| Cows, same gear, no food needed | same | +6 min | Atk 26, Str 28, Def 26, HP 28 |
| Cows, same gear | same | +8 min (31 kills) | Atk 38, Str 39, Def 38, HP 39 (combat 44); gains slowing |
| Willows: chop + burn each log | Draynor (3087, 3235) | 2 min incl. walk from Lumbridge | WC 40 -> 46, FM 46 -> 50 |
| Willows, steel axe | same | ~20 min more | WC 73, FM 77 (57 logs per 10 min at WC 61+) |
| Pickpocket Varrock guards (30 gp) | (3175, 3427), next to GE | 4 min incl. walk from Draynor | Thieving 40 -> 47, 48 -> 318 gp; HP 39 drains from stuns |

- Burn each log as soon as it is chopped. "Chop until full, then burn" left
  Firemaking at 0 in a 1-minute test.
- At 10 HP, pickpocketing is limited by stun damage, not by XP: the bot spends
  minutes standing still to regenerate (the watchdog reports this as a STALL,
  which is harmless). Train a little combat/HP first, or carry food.

## Mistakes to avoid

- **Do not skill at combat level 3 near Lumbridge's west trees.** The bot died
  around (3188, 3227) with goblins, a bear and giant spiders nearby, while it
  was busy chopping and burning. It kept only its 3 most valuable items
  (shortbow, bronze sword, wooden shield). The axe, tinderbox, runes and arrows
  dropped, and **other players looted them within a couple of minutes**.
  Retrieving them is not realistic on this busy server.
- Every long-running script needs an HP check that retreats (e.g. to the castle
  at (3222, 3218)) and waits to regenerate.
- Server outages happen ('Login server not available', every bot status=dead). Afterwards the browser
  tab may stay 'stale'; reopening the /bot URL logs it back in.
- Suggested opening: 2-3 min of cows first for combat ~10-15, then skilling.

## Money

- GE prices are inflated (2026-12-18: rune axe ask 48.5k / last trade 31k, yew logs bid 85, willow logs ~400 last trade).
- Plan: Thieving ladder for gp, guard 40 (30 gp) -> knight 55 (50 gp) -> paladin 70 (80 gp) -> hero 80 (200-300 gp).
- Burn-fail counter must reset on each success, or long firemaking runs abort (bug in first wcfm.ts).

## Recovering from a broke death

- Pickpocket men at Lumbridge castle for coins (and Thieving XP).
- Lumbridge General Store (3209, 3247): tinderbox 1 gp.
- Bob's Brilliant Axes (3232, 3203): steel axe 200 gp (WC 6), bronze axe 16 gp.

## Reusable scripts (bots/JgitL4sol/)

- `wcfm.ts`: chop + burn immediately, with HP retreat. env: MINUTES, TREE (regex), X, Z.
- `thieve.ts`: pickpocket men/women. env: MINUTES, GOAL_GP.
- `fight.ts`: equips sword/shield, runs bots/yaboi/train.ts. env: NPC, MINUTES, CX, CZ, TRAIN.
- `fishcook.ts`: fish (OPT net|lure|bait|harpoon|cage at X,Z), cook on nearest fire or light one from logs, drop burnt, keep KEEP cooked.
- `fishshop.ts`: Gerrant's (Port Sarim 3014,3224): net 5, fly rod 5, feathers 2 gp each (env FEATHERS).
- `shop.ts`: tinderbox + steel axe purchase run.
- `pickup.ts`: pick up nearby non-ash ground items.
- `snapshot.ts`: appends timestamped skill levels to bots/JgitL4sol/progress.csv (env NOTE). Run after each session for per-skill split times.

## Idle traps found (all cost several minutes)

- Full inventory of raw fish + no logs: cannot chop a log for a fire -> stuck. Keep 1 slot free; drop a raw fish if needed.
- Extra cooked food filled the inventory: drop extras beyond KEEP *before* cooking.
- A `setInterval` without `.unref()` keeps bun alive after `runScript` finishes: the bot idles while the task looks busy.
- Fly fishing + cooking at Barbarian Village (3104, 3424): Fishing 40 -> 56, Cooking 39 -> 57 in ~5 min of working time.
- Fly fishing + cooking, 10 min: Fishing 56 -> 71, Cooking 57 -> 74 (59 fish; ~1 feather each).
- Free bronze pickaxe ground spawn at Barbarian Village (3081, 3429). Saves the trip to Bob.
- SE Varrock mine (3285, 3365) copper/tin power-mining: Mining 1 -> 26 in ~2 min of work. Many "Mining operation was rejected" (rocks emptied by other players); harmless.
- Knife: only Shantay Pass shop (and other far shops); GE ask is absurd (47k). Plan fletching around a trip south.
- `mine.ts`: power-mine ROCK regex at X,Z, drops ore (KEEP_ORE=1 to stop when full), STUCK self-check.
