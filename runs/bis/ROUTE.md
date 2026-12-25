# BiS route: fresh account to absolute BiS (all 3 styles)

Backfilled from `bots/CDN4GNThA/lab_log.md` (run 1, CDN4GNThA, started 2026-12-22 00:57). The targets are fixed in
`learnings/bis-targets.md`. Rules: no GE or player gear, NPC shops / drops / own crafting / quest rewards are OK, GE supplies are OK.
The server gives ~25x XP: levels are cheap, **gp and drops are the bottleneck**.
Scripts: `runs/bis/kit/` (any bot name: `BOT=name` env or first argv). Times are rough in-game minutes from run 1, cleaned of detours.

Status key: **proven** = worked end to end; **partial** = worked with caveats; **failed** = do not repeat as written.

## Phase 0: start
| # | Step | Goal | Prereqs | Script | ~min | Pitfalls | Status |
|---|---|---|---|---|---|---|---|
| 0.1 | Create + skip tutorial | Lumbridge spawn | none | `bun bots/create-bot.ts`, `bot.skipTutorial()` | 2 | none | proven |
| 0.2 | Cows | combat ~30 | none | `bots/shared/fight.ts` | 15 | none | proven |
| 0.3 | Start the run recorder | timed run | none | `bots/shared/runlog.ts` | 0 | start at minute 1 | proven |

## Phase 1: money engine (do this early, it funds everything)
| # | Step | Goal | Prereqs | Script | ~min | Pitfalls | Status |
|---|---|---|---|---|---|---|---|
| 1.1 | Thieve men at Lumbridge | Thieving 1-50 | none | `kit/thieve.ts` NPC='^man$' | 10 | none | proven |
| 1.2 | Falador guards | Thieving 50-55 | none | `kit/thieve.ts` NPC='^guard$' X=2965 Z=3385 | 4 | HP-bound: no food -> regen waits; bring cakes | proven |
| 1.3 | **Knights of Ardougne + cake stall** | ~100k gp/hr at Thieving 99 | Thieving 55; Ardougne Teleport (Plague City) or walk | `kit/thieve.ts` CAKES=1 NPC='^knight of ardougne$' X=2662 Z=3307; `kit/ardycycle.sh` banks every 30 min | ongoing | cake safe tile is exactly (2669,3310); Baker can block it -> script buys from Baker | **proven** (best gp/hr) |
| 1.4 | Fishing/cooking food | own food | none | n/a | 30 | slow, not worth it once thieving pays | failed (too slow) |

## Phase 2: quests for XP + shop unlocks (no combat needed)
Order used: Witch's Potion (Magic 1->31), Romeo & Juliet, Demon Slayer, Vampire Slayer, Ernest the Chicken, Restless Ghost (Prayer),
Cook's Assistant, Sheep Shearer, Rune Mysteries, Black Knights' Fortress, Doric's, Prince Ali, Goblin Diplomacy -> **32 QP** (Champions' Guild).
~6 h total in run 1, including first-time scripting. Pitfalls are in lab_log 16:50-23:40 (Betty rune prices climb; key dialogs by text).
Status: proven (scripts are quest-specific, in `bots/CDN4GNThA/`, not generalized).

## Phase 3: gear unlock quests
| # | Step | Goal | Prereqs | Script | ~min | Pitfalls | Status |
|---|---|---|---|---|---|---|---|
| 3.1 | Dragon Slayer | rune platebody shop, Dragonfire shield | 32 QP | quest scripts | 120 | shield is named **"Dragonfire shield"**; assert it's worn before Elvarg (death); Ned resets the hull | proven (after 1 death) |
| 3.2 | Magic 39->66 | Magic Guild | staff of fire | low/high alch | 15 | none | proven |
| 3.3 | Mystic top/bottom/gloves | **magic BiS body/legs/hands** | Magic 66, 210k | Magic Guild L1 (2595,3088), `interactNpc(npc,'Trade')` | 10 | `openShop` says not found; use Trade | **proven** |
| 3.4 | Fremennik Trials | Rellekka helm shop | WC 40, Craft 40, Fletch 25 | `learnings/fremennik-trials.md` | 180 | Peer banks everything | proven |
| 3.5 | Farseer helm / Berserker helm | **magic + melee BiS head** | Trials, Def 45, 78k each | Skulgrimen | 5 | none | **proven** |
| 3.6 | Horror from the Deep | Unholy book base | Barcrawl, Prayer 43+ | horror scripts | 150 | Mother: budget prayer, eat at 2x max hit, read colour from messages (npc.id lags) | proven (after 1 death) |
| 3.7 | Plague City | Ardougne Teleport | GE has no sellers: gather items | plague1.ts | 60 | buckets scarce | proven |
| 3.8 | Amulet of strength | **melee BiS neck** | Crafting, Magic 49, gold | `kit/amulet.ts` | 25 | gem merchant has 1 ruby; else steal from the gem stall | proven (lost on death #2 today, remake pending) |
| 3.9 | Magic shortbow | **ranged BiS weapon** | WC 75, Fletch 80, Crafting (own flax string) | yew.ts, flax/string scripts | 240 | GE rune axe arrives NOTED; Seers yews camped -> Catherby | **proven** |
| 3.10 | Family Crest | **melee BiS hands** (Steel gauntlets) | Crafting/Smithing/Magic, 3 perfect gold | crest scripts | 180 | Chronozon: poison spiders, wear Staff of fire | **proven** |
| 3.11 | Priest in Peril | Morytania (Slayer Tower) | none | pip1-11.ts | 40 | none | proven |
| 3.12 | Lost City | Zanaris (Chaeldar), Dramen staff | Entrana: no weapons/armour | lc1-3.ts | 50 | punch the tree spirit unarmed; **carry air+law+earth for the Lumbridge tele out, there is no other exit** (magic door = wild 32) | proven |
| 3.13 | Mage Arena (god staff/cape) | magic BiS weapon/cape | Magic 60 | none | n/a | PKers (freeze + whip) camp the keep lever AND the webs: 4 deaths | **failed** (needs a new plan / escort) |
| 3.14 | Heroes' / Legends' | glory, cape of legends | 55 QP, Shield of Arrav partner | n/a | n/a | needs a partner bot (lead arranges) | not started |

## Phase 4: Slayer 49 -> 85 (rune boots at 80, whip at 85)
| # | Step | Goal | Prereqs | Script | ~min | Pitfalls | Status |
|---|---|---|---|---|---|---|---|
| 4.1 | **Gear before Slayer** | survive Chaeldar tasks | ~150k: rune chainbody 50k + rune platelegs 64k (Scavvo, Champions' Guild L1), Dragonfire shield (Duke, free), gauntlets, 25 sharks | `kit/gear7.ts`, `kit/regear3.ts STAGE=duke` | 30 | **skipping this cost 5 deaths in run 1** (adamant body, no legs/shield) | proven |
| 4.2 | Task loop | Slayer XP | Chaeldar (combat 70, Zanaris via Lumbridge swamp shed + Dramen staff) | `kit/toch.ts` (get task), `kit/slayuntil.sh` (fight), `kit/tur4.ts` (Turael reset) | per task 10-30 | bank the Dramen staff after getting the task; keep spare branches | proven |
| 4.3 | Easy tasks | | | bears (Ardougne N 2700,3337), lesser demons (Karamja volcano), dwarves (Dwarven mine), bats (Taverley dungeon giant bats 2914,9832), rats | 10-20 each | none | proven |
| 4.4 | Hard tasks: reset or gear first | | | Turael reassigns a non-Turael task; tasks also on Turael's list (Kalphite) can't be reset | | spectres 18 sharks/kill (magic dmg), hellhounds 17/3 (need dusty key: jailer -> Velrak), crawlers poison, trolls = packs | **failed in adamant** |
| 4.5 | Kalphite lair | | rope (Ned, Draynor 15gp; Arhein often out; GE ask 70k), Shantay pass, toll | `kit/tokal.ts` | 12 travel | workers only (`NPC='^kalphite worker$' LEASH=12`); soldiers drain food | partial |
| 4.6 | Good tasks found after the gear-up | | rune armour + Dragonfire/mirror shield | cockatrice (mirror shield, Fremennik cave 2792,10034, ~30 kills/8 min, 0 food), basilisks (2741,10010, ~16/run, 0-1 food), monkeys (Karamja), lesser demons (volcano, contested: 5/8 min -> reset) | | Slayer 79 -> 85 in ~4 h of play | proven |
| 4.7 | Brimhaven dungeon | fire giants / wild dogs / bronze dragons | 875 gp, an axe (vines), Agility 34 (pipe) | `kit/brim1.ts` STAGE=ardy, `kit/brim2.ts`, `kit/brim3.ts` HOPS | 10 travel | route: vine 2690,9564 -> vine 2683,9569 -> pipe 2655,9571 -> stones 2649,9561 + 2647,9558 -> (giants 2656,9480 / dogs 2656,9504) -> vine 2673,9499 -> log 2683,9506 -> pipe 2698,9498 -> bronze dragons 2731,9486; bronze dragons 0 kills/6 sharks in rune (reset); fire giants 4 kills/5 sharks (reset) | proven route |
| 4.8 | Turael resets | | | bronze dragons, fire giants, lesser demons, hellhounds all reset well; Kalphite and cave crawlers are also Turael tasks (cannot reset) | ~10 per reset incl. the easy Turael task | | proven |
| 4.9 | Nechryael (Slayer 80) | **Rune boots** (1/116, `nechryael.rs2`) | Slayer 80, Slayer Tower top floor 3435-3445,3560-3572 L2 | n/a | n/a | n/a | next |
| 4.10 | Abyssal demons (Slayer 85) | **Abyssal whip** (1/512, `abyssal_demon.rs2`) | Slayer 85, tower top floor 3412-3426,3558-3573 L2 | n/a | n/a | buy a Dragon longsword (Jakut, Zanaris, 100k) first: kill speed dominates | next |

## Still open after run 1 (Slayer 78)
Dragon chainbody (Kalphite Queen), Dragon platelegs (metal dragons), Cape of legends, Unholy book pages (clues), all ranged
armour except the bow (black d'hide crafting, Robin hood hat / Ranger boots from clues, glory), god staff/cape (Mage Arena).

## Safety rules (code-enforced, see lab_log "## Lessons (enforced)")
- `slay.ts` preflight refuses a trip without teleport runes, with >5k coins, or carrying ranged/magic BiS on a melee task.
- >=10 food to start; 4-food reserve; teleport out on any stop; eat to 80% after teleporting (poison).
- `train.ts` stops when food/kill > 1.2 (task not viable in current gear).
- Never idle in the Wilderness; never above wild 20 for teleports.
