// Slayer fight wrapper around yaboi's trainer. env: NPC, MINUTES, CX, CZ, LOOT, BURY=1
import { runScript } from '../../../sdk/runner';
import train from './train';
const MIN = Number(process.env.MINUTES ?? 5);
await runScript(async ({ bot, sdk }) => {
    const xp0 = sdk.getSkillXp('Slayer') ?? 0;
    const tick0 = Math.max(0, ...((sdk.getState() as any).gameMessages ?? []).map((m: any) => m.tick ?? 0));
    await bot.dismissBlockingUI();
    for (const j of sdk.getInventory().filter(i => /^burnt|^bronze med helm$|^bronze bar$/i.test(i.name))) { await sdk.sendDropItem(j.slot); await sdk.waitForTicks(1); }
    for (const b of sdk.getInventory().filter(i => /bones$/i.test(i.name))) { await sdk.sendUseItem(b.slot); await sdk.waitForTicks(2); }
    if (process.env.DUNGEON === 'edgeville' && sdk.getState()!.player.worldZ < 9000) {
        await bot.walkTo(3095, 3470, 2);
        const td = sdk.findNearbyLoc(/trapdoor/i);
        if (td && td.optionsWithIndex.some((o: any) => /^open$/i.test(o.text))) { await bot.interactLoc(td, 'open'); await sdk.waitForTicks(2); }
        for (let k = 0; k < 3 && sdk.getState()!.player.worldZ < 9000; k++) {
            const t2 = sdk.findNearbyLoc(/trapdoor/i);
            if (t2 && t2.optionsWithIndex.some((o: any) => /^open$/i.test(o.text))) { await bot.interactLoc(t2, 'open'); await sdk.waitForTicks(2); continue; }
            await bot.interactLoc(t2!, 'climb-down');
            await sdk.waitForCondition((st: any) => st.player.worldZ > 9000, 10_000).catch(() => {});
        }
        if (sdk.getState()!.player.worldZ < 9000) throw new Error('could not enter dungeon');
        console.log('entered dungeon', sdk.getState()!.player.worldZ > 9000);
    }
    // PREFLIGHT (lessons enforced, see lab_log "## Lessons (enforced)"): refuse to start a trip that repeats a past death.
    {
        const inv = sdk.getInventory(); const eqp = ((sdk.getState() as any).equipment ?? []).filter(Boolean);
        const cnt = (re: RegExp) => inv.filter((i: any) => re.test(i.name)).reduce((a: number, i: any) => a + (i.count ?? 1), 0);
        const wornStaff = (el: string) => eqp.some((e: any) => new RegExp('staff of ' + el, 'i').test(e.name));
        const RUNES: Record<number, [string, number][]> = { 1164: [['air', 3], ['fire', 1], ['law', 1]], 1167: [['air', 3], ['earth', 1], ['law', 1]], 1170: [['air', 3], ['water', 1], ['law', 1]], 1174: [['air', 5], ['law', 1]], 1540: [['law', 2], ['water', 2]] };
        const fails: string[] = [];
        const tele = Number(process.env.TELE ?? 1167);
        // L1 escape must be possible: deaths #2 trolls (walk retreat failed), Entrana stranding (no air runes)
        if (process.env.TELE !== '0') for (const [el, n] of RUNES[tele] ?? []) if (!wornStaff(el) && cnt(new RegExp('^' + el + ' rune$', 'i')) < n) fails.push(`no ${el} runes for tele ${tele}`);
        // L5 never carry coins into a fight: death #4 lost 18k carried
        if (cnt(/^coins$/i) > Number(process.env.MAX_COINS ?? 5000)) fails.push('carrying >5k coins: bank them');
        // L6 never risk BiS items the task doesn't use
        if (!process.env.RANGED && [...inv, ...eqp].some((i: any) => /magic shortbow|mystic|farseer/i.test(i.name))) fails.push('ranged/magic BiS on a melee task: bank it');
        if (fails.length && process.env.PREFLIGHT !== '0') { console.log(JSON.stringify({ stop: 'preflight: ' + fails.join('; '), kills: 0, taskDone: false })); return; }
    }
    if (process.env.PROTECT_ITEM !== '0' && (sdk.getSkill('Prayer')?.level ?? 0) > 0) console.log('protect item', (await bot.activatePrayer('protect_items' as any).catch((e: any) => ({ message: String(e) })) as any).message);
    const foodN = sdk.getInventory().filter((i: any) => /^(shark|lobster|swordfish|monkfish|tuna|bass|cake|2\/3 cake|slice of cake|chocolate slice|bread|trout|salmon|pike)$/i.test(i.name)).length;
    if (foodN < Number(process.env.MIN_FOOD ?? 10)) { console.log('no food', foodN); const comp = Number(process.env.TELE ?? 1167); const p0 = sdk.getState()!.player; if (process.env.TELE !== '0') for (let k = 0; k < 3; k++) { await bot.dismissBlockingUI().catch(() => {}); await sdk.sendClickComponent(comp); const mv = await sdk.waitForCondition((st: any) => Math.abs(st.player.worldX - p0.worldX) + Math.abs(st.player.worldZ - p0.worldZ) > 30, 8000).then(() => true).catch(() => false); if (mv) { console.log('retreat teleported'); break; } } console.log(JSON.stringify({ stop: 'no food', kills: 0, taskDone: false })); return; }
    const r = await train({ bot, sdk, args: { npc: process.env.NPC, minutes: MIN, eatBelow: 0.5, train: process.env.TRAIN,
        loot: process.env.LOOT ?? '^coins$|big bones|limpwurt|rune$|^(steel|mithril|adamant|rune) |uncut|key', bury: process.env.BURY !== '0',
        center: process.env.CX ? [Number(process.env.CX), Number(process.env.CZ)] : undefined } });
    // Never leave the bot standing among monsters when food ran out: walk to SAFE_X,SAFE_Z (or climb LADDER first).
    const pl = sdk.getState()!.player;
    if ((r as any).stop || pl.hp < pl.maxHp * 0.5) {
        if (process.env.LADDER_X) {
            for (let k = 0; k < 3; k++) { const w = await bot.walkTo(Number(process.env.LADDER_X), Number(process.env.LADDER_Z), 1); if (w.success) break; await sdk.waitForTicks(3); }
            const lad = sdk.findNearbyLoc(new RegExp(process.env.LADDER_RE ?? 'ladder', 'i')); if (lad) { await bot.interactLoc(lad, lad.optionsWithIndex.find((o: any) => /climb/i.test(o.text))?.text ?? 'climb-up'); await sdk.waitForTicks(4); }
        }
        // Teleport out (TELE = spell component, default Lumbridge 1167); try up to 3 times until we've moved far.
        if (process.env.TELE !== '0') { const comp = Number(process.env.TELE ?? 1167); const p0 = sdk.getState()!.player;
            for (let k = 0; k < 3; k++) { await bot.dismissBlockingUI().catch(() => {}); await sdk.sendClickComponent(comp); const moved = await sdk.waitForCondition((st: any) => Math.abs(st.player.worldX - p0.worldX) + Math.abs(st.player.worldZ - p0.worldZ) > 30, 8000).then(() => true).catch(() => false); if (moved) { console.log('retreat teleported'); break; } } }
        // after escaping: eat the reserve up to 80% HP (poison keeps ticking)
        for (let k = 0; k < 10; k++) { const pp = sdk.getState()!.player; if (pp.hp >= pp.maxHp * 0.8) break; const f = sdk.findInventoryItem(/^(shark|lobster|swordfish|monkfish|tuna|bass|cake|2\/3 cake|slice of cake|bread|trout|salmon)$/i); if (!f) break; await bot.eatFood(f).catch(() => {}); await sdk.waitForTicks(3); }
        if (process.env.SAFE_X) console.log('retreat', (await bot.walkTo(Number(process.env.SAFE_X), Number(process.env.SAFE_Z), 3)).message);
    }
    const msgs = ((sdk.getState() as any).gameMessages ?? []).filter((m: any) => m.type === 0 && (m.tick ?? 0) > tick0).map((m: any) => m.text).join(' | ');
    const gotXp = (sdk.getSkillXp('Slayer') ?? 0) - xp0;
    // done if the game said so, or if we kept killing without any Slayer XP (task already finished / not on task)
    const taskDone = /completed your task|need something new to hunt|return to a slayer master/i.test(msgs) || ((r as any).kills >= 5 && gotXp === 0) || !!(r as any).noSlayerXp;
    const slay = sdk.getSkill('Slayer');
    console.log(JSON.stringify({ ...r, taskDone, slayer: slay?.baseLevel, slayerXp: (sdk.getSkillXp('Slayer') ?? 0) - xp0, prayer: sdk.getSkill('Prayer')?.baseLevel,
        inv: sdk.getInventory().map(i => `${i.name}x${i.count}`).join(', ') }));
}, { timeout: MIN * 60_000 + 300_000 });
