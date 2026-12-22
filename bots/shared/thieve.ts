// Pickpocket men near Lumbridge castle. MINUTES / GOAL_GP env.
import { runScript } from '../../sdk/runner';
const MIN = Number(process.env.MINUTES ?? 1), GOAL = Number(process.env.GOAL_GP ?? 1e9);
const SPOT = { x: Number(process.env.X ?? 3222), z: Number(process.env.Z ?? 3218) };
const AUTO = process.env.NPC === 'auto';
let NPC = new RegExp(AUTO ? '^knight of ardougne$' : (process.env.NPC ?? '^(man|woman)$'), 'i');
// East Ardougne market tiers: [min level, npc, stand x, z]
const TIERS: [number, string, number, number][] = [[80, '^hero$', 2630, 3288], [70, '^paladin$', 2653, 3313], [55, '^knight of ardougne$', 2655, 3312]];
await runScript(async ({ bot, sdk }) => {
    const end = Date.now() + MIN * 60_000;
    const gp = () => sdk.findInventoryItem(/^coins$/i)?.count ?? 0;
    const xp0 = sdk.getSkillXp('Thieving') ?? 0;
    let ok = 0, fail = 0;
    while (Date.now() < end && gp() < GOAL) {
        const p = sdk.getState()!.player;
        if (p.hp <= Math.max(4, p.maxHp * 0.4)) {
            const food = sdk.findInventoryItem(/^(kebab|shrimps|bread|trout|salmon|tuna|lobster|cake|2\/3 cake|slice of cake|chocolate slice|meat pie|cooked meat)$/i);
            if (food && !/raw|burnt/i.test(food.name)) { await bot.eatFood(food); continue; }
            if (process.env.CAKES) {
                // East Ardougne east Baker's stall from its safe tile: steal food until 8 pieces (stall loc id 2561 at 2667,3310)
                await bot.walkTo(2669, 3310, 1);
                for (let k = 0; k < 30 && sdk.getInventory().filter(i => /cake|bread|chocolate slice/i.test(i.name)).length < 8 && sdk.getInventory().length < 28; k++) {
                    const stall = sdk.getState()!.nearbyLocs.find((l: any) => l.x === 2667 && l.z === 3310 && l.optionsWithIndex.some((o: any) => /steal/i.test(o.text)));
                    if (!stall) { await sdk.waitForTicks(3); continue; }
                    const n0 = sdk.getInventory().length;
                    await bot.interactLoc(stall, stall.optionsWithIndex.find((o: any) => /steal/i.test(o.text)).text);
                    await sdk.waitForCondition(() => sdk.getInventory().length !== n0, 6000).catch(() => {});
                }
                const got = sdk.getInventory().filter(i => /cake|bread|chocolate slice/i.test(i.name)).length;
                console.log('cakes', got);
                if (got > 0) continue;
            }
            console.log('low hp, waiting to regen'); await sdk.waitForCondition(s => s.player.hp >= s.player.maxHp * 0.8, 180_000).catch(() => {}); continue; }
        if (AUTO) {
            const lvl = sdk.getSkill('Thieving')?.baseLevel ?? 1;
            const t = TIERS.find(t => lvl >= t[0]);
            if (t && NPC.source !== t[1]) { NPC = new RegExp(t[1], 'i'); SPOT.x = t[2]; SPOT.z = t[3]; console.log('tier', t[1], lvl); }
        }
        const man = sdk.findNearbyNpc(NPC, { reachable: true } as any);
        if (!man || man.distance > 20) { await bot.walkTo(SPOT.x, SPOT.z, 3); await sdk.waitForTicks(2); continue; }
        const r = await bot.pickpocketNpc(man);
        if (r.success) ok++; else { fail++; }
    }
    console.log(JSON.stringify({ ok, fail, gp: gp(), thieving: [sdk.getSkill('Thieving')?.baseLevel, (sdk.getSkillXp('Thieving') ?? 0) - xp0], hp: sdk.getState()!.player.hp }));
}, { timeout: MIN * 60_000 + 60_000 });
