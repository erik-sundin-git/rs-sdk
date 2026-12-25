# BiS kit (works for any bot)

Proven scripts from run 1 (CDN4GNThA). Every `.ts` takes the bot name as the first argument
(`nix develop -c bun runs/bis/kit/<x>.ts <botname>`); every `.sh` takes `BOT=<name>` or the name as `$1`.
A game client must be attached (lite runner or browser). Route and context: `../ROUTE.md`.

| Script | Use | Key env |
|---|---|---|
| slayuntil.sh | repeat slay.ts until task done / stop / death | NPC, CX, CZ, LEASH, MINUTES, MAX_RUNS, TELE, LOOT, MIN_FOOD (10), RESERVE (4), MAX_FOOD_PER_KILL (1.2), MAX_COINS (5000), PREFLIGHT=0 to bypass |
| slay.ts / train.ts | one fight run with preflight, Protect Item, teleport-out, post-tele eating, cost guard | as above |
| toch.ts | get a Chaeldar task (Dramen staff from bank, Lumbridge shed into Zanaris) | |
| tur4.ts | Turael reset in Burthorpe (non-Turael tasks only) | |
| gem.ts | read the current task via the enchanted gem | |
| ardycycle.sh | bank at Ardougne + knights thieving (CAKES), until bank >= TARGET | TARGET, CYCLES |
| thievecycle.sh | Falador guards variant (needs food in bank) | TARGET, CYCLES |
| gear7.ts | Varrock: Dimintheis gauntlets, Scavvo rune chain+legs, GE supplies, bank | STAGE=ardy,dim,scavvo,ge,bank, COINS |
| gear6.ts | Draynor bank: wear melee gear, 20 sharks | |
| regear3.ts | STAGE=duke: Dragonfire shield from Duke Horacio (north stairs) | STAGE |
| ent1.ts, lc2.ts, lc3.ts | Dramen staff (+3 spare branches): bank gear, Entrana, zombies axe, tree spirit, carve | STAGE, EXTRA |
| zair.ts | stranded in Entrana dungeon without air runes: farm zombies for air, then Lumbridge tele | |
| ned.ts / tokal.ts | rope from Ned (Draynor), toll, Shantay pass, into the Kalphite lair | STAGE |
| totav2.ts, tavkey.ts, tavdeep2.ts | Taverley dungeon via Camelot; dusty key (jailer -> Velrak); deep gate | WX, WZ, STAGE |
| todwarf.ts, tofrem.ts, vol.ts | travel: Dwarven mine; Fremennik slayer cave (GE buys); Karamja volcano | |
| amulet.ts | Amulet of strength chain (ruby, wool, gold, mould, furnace, enchant) | |
| watchdog.sh | prints DOWN/STALL lines; run under a monitor | |
| lib_crest.ts | helpers: legs, tele (component ids), shop, say (dialog), cnt, inv | |

Teleport components: Varrock 1164, Lumbridge 1167, Falador 1170, Camelot 1174, Ardougne 1540, High alch 1178, logout 2458.
