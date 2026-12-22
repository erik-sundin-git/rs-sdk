# Shared bot scripts

Scripts any bot can run. Pass the bot name as the first argument; the runner loads `bots/<name>/bot.env`.
Options go in env vars. Run from the repo root (some scripts read `server/content/...` relative to it).

```bash
NPC='^hetty$' CHOICES="I am in search of a quest||Yes help me" nix develop -c bun bots/shared/talk.ts <bot>
```

| Script | What it does | Env |
|---|---|---|
| `talk.ts` | Talk to an NPC and click through the dialog, choosing options by text in preference order | `NPC`, `CHOICES` (`\|\|`-separated regexes), `WALK=x,z`, `ONCE=1` |
| `climb.ts` | Climb stairs/ladders to a floor, then optionally talk | `LEVEL`, `WALK`, `NEAR=x,z`, `NPC`, `CHOICES` |
| `walkpath.ts` | Walk waypoints in short legs; aborts when HP is low and there's no food | `PATH_PTS='x,z;x,z'`, `MIN_HP_FRAC` (default 0.4) |
| `buybatch.ts` | Buy from an NPC shop in batches and stop when the unit price climbs (shop prices rise as stock drops) | `ITEM`, `SHOP`, `X`,`Z`, `TOTAL`, `BATCH`, `MAXP` |
| `market.ts` | Print GE prices for item names | `Q='mind rune,bones'` |
| `getrade.ts` | Place GE sell/buy offers and collect | `SELL='regex:price;...'`, `BUY='itemId:qty:price;...'` |
| `magic.ts` | Cast a combat spell at NPCs, logging XP per cast | `SPELL` (Spells key), `NPC`, `N`, `MINUTES`, `CX`,`CZ` |
| `thieve.ts` | Pickpocket; `NPC=auto` picks East Ardougne knight/paladin/hero by level; `CAKES=1` steals food from the safe Baker's stall | `NPC`, `X`,`Z`, `MINUTES`, `GOAL_GP`, `CAKES` |
| `fish.ts` | Fish until the inventory is full | `OPT` (e.g. `^cage$`), `X`,`Z`, `MINUTES` |
| `cook.ts` | Cook every raw item on a range or fire, lighting a new fire when needed | `RX`,`RZ`, `RAW`, `COOK_SECONDS` |
| `find-spawn.ts` | Ground-item spawn coords from the map files: `bun bots/shared/find-spawn.ts '<obj regex>'` | — |
| `find-npc.ts` | NPC spawn coords from the map files | — |

`lib/dialog.ts` and `lib/climb.ts` are the importable helpers behind `talk.ts` and `climb.ts`.

## quests/

| Script | Quest step |
|---|---|
| `witchs-potion.ts` | Whole quest after Hetty: onion, beef, eye of newt, burn the meat, hand in, drink |
| `demon-slayer-delrith.ts` | Delrith fight (Silverlight equipped; incantation is option 4 for everyone) |
| `vampire-slayer-count.ts` | Draynor Manor crypt: coffin and Count fight (stake + hammer) |
| `ernest-maze.ts` | Ernest the Chicken: bookcase, basement lever maze, oil can |
| `sheep-herder-herd.ts` | Sheep Herder: BFS push-routing of one sheep to the pen gate (`SHEEP_RE`, `SEEK`). Unreliable: sheep walk home when pushes lag |
| `sheep-herder-dispose.ts` | Poison the penned sheep and burn its bones |

## playtime.ts — in-game time tracker

Polls the gateway status (no game connection) and accumulates logged-in time into `bots/<bot>/playtime.json`.

```bash
nohup bun bots/shared/playtime.ts <bot> > bots/<bot>/playtime.log 2>&1 &   # start, leave running
bun bots/shared/playtime.ts <bot> --report                              # totals + splits
bun bots/shared/playtime.ts <bot> --split "melee BiS"                   # record a split
```
