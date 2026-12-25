// Combat training loop. args: { npc: regex source, minutes?: number, loot?: regex source, bury?: boolean,
//   eatBelow?: number (fraction of max hp), maxBones?: number, center?: [x,z] }
// Each fight trains the lowest of Attack/Strength/Defence. Stops when out of food and HP is low.
export default async ({ bot, sdk, args }: any) => {
    const npcRe = new RegExp(args?.npc ?? '^cow$', 'i');
    const lootRe = args?.loot ? new RegExp(args.loot, 'i') : null;
    const end = Date.now() + (args?.minutes ?? 5) * 60_000;
    const eatBelow = args?.eatBelow ?? 0.5;
    const stats: any = { kills: 0, looted: 0, ate: 0, styleSet: [] };
    const sk = (n: string) => sdk.getSkill(n)?.baseLevel ?? 1;

    const pickStyle = async () => {
        const cs = sdk.getState()?.combatStyle;
        const want = (args?.train as string) ?? ['Strength', 'Attack', 'Defence'].sort((a, b) => sk(a) - sk(b))[0];
        const st = cs?.styles?.find((s: any) => s.trainsSkills?.length === 1 && s.trainsSkills[0] === want);
        if (st && cs.currentStyle !== st.index) { await sdk.sendSetCombatStyle(st.index); stats.styleSet.push(want); }
    };

    let combatSince = 0;
    while (Date.now() < end) {
        if (sdk.getDialog()?.isOpen) await bot.dismissBlockingUI();
        const s = sdk.getState();
        if (process.env.DEBUG && Date.now() - ((globalThis as any).__dbgT ?? 0) > 5000) { (globalThis as any).__dbgT = Date.now();
            const tgt = s.nearbyNpcs.filter((n: any) => npcRe.test(n.name)).map((n: any) => `${n.distance}/${n.reachable ? 'r' : 'u'}/${n.inCombat ? 'c' : '-'}`).slice(0, 5).join(' ');
            console.log('DBG hp', s.player.hp, 'inCombat', s.player.combat?.inCombat, 'ground', s.groundItems.filter((g: any) => lootRe?.test(g.name)).length, 'tgts', tgt); }
        if (s.player.isDead || s.player.hp <= 0) { stats.died = true; break; }
        if (s.player.hp < s.player.maxHp * eatBelow) {
            const food = sdk.findInventoryItem(/^(shrimps|anchovies|bread|cooked meat|cooked chicken|trout|salmon|pike|cake|2\/3 cake|slice of cake|meat pie|stew|lobster|tuna|plain pizza|shark|swordfish|monkfish|bass)$/i);
            const FOODRE = /^(shrimps|anchovies|bread|cooked meat|cooked chicken|trout|salmon|pike|cake|2\/3 cake|slice of cake|meat pie|stew|lobster|tuna|plain pizza|shark|swordfish|monkfish|bass)$/i;
            const nFood = sdk.getInventory().filter((i: any) => FOODRE.test(i.name)).length;
            // keep RESERVE food for after the escape teleport (poison keeps ticking): reaching it = stop + teleport
            if (nFood <= Number(process.env.RESERVE ?? 4)) { stats.stop = 'food reserve reached'; break; }
            // L2 cost guard: a task eating >~1 food per kill is not viable in current gear (hellhounds, spectres, kalphite) -> stop + escape
            if (stats.ate >= 6 && stats.ate > stats.kills * Number(process.env.MAX_FOOD_PER_KILL ?? 1.2)) { stats.stop = `too costly: ate ${stats.ate} for ${stats.kills} kills`; break; }
            if (food && !/raw|burnt/i.test(food.name)) { await bot.eatFood(food); stats.ate++; continue; }
            if (s.player.hp < s.player.maxHp * Number(process.env.NOFOOD_STOP ?? 0.6)) { stats.stop = 'low hp, no food'; break; }
        }
        // loot
        if (lootRe && sdk.getInventory().length < 28) {
            const g = sdk.getState().groundItems.find((g: any) => lootRe.test(g.name) && g.reachable && g.distance <= 6);
            if (g) {
                const r = await bot.pickupItem(g);
                if (r.success) {
                    stats.looted++;
                    if (args?.bury && /bones/i.test(g.name)) { const b = sdk.findInventoryItem(/bones/i); if (b) { await sdk.sendUseItem(b.slot); await sdk.waitForTicks(2); } }
                }
                continue;
            }
        }
        if (s.player.combat?.inCombat) {
            if (!combatSince) combatSince = Date.now();
            // stuck "in combat" without fighting back (dialog closed our retaliation): hit whatever is fighting us
            if (Date.now() - combatSince > 15_000) {
                const foe = s.nearbyNpcs.filter((n: any) => n.inCombat && n.reachable && n.distance <= 2 && n.hp !== 0).sort((a: any, b: any) => a.distance - b.distance)[0];
                if (foe) { await bot.attack(foe); combatSince = Date.now(); continue; }
            }
            await sdk.waitForTicks(1); continue;
        }
        combatSince = 0;
        if (args?.center) {
            const p = s.player; if (Math.abs(p.worldX - args.center[0]) + Math.abs(p.worldZ - args.center[1]) > 15) { await bot.walkTo(args.center[0], args.center[1], 4); continue; }
        }
        const target = s.nearbyNpcs.filter((n: any) => npcRe.test(n.name) && (!process.env.LEASH || Math.hypot(n.x - Number(process.env.CX), n.z - Number(process.env.CZ)) <= Number(process.env.LEASH)) && (n.reachable || (process.env.RANGED && n.distance <= 7)) && !n.inCombat).sort((a: any, b: any) => a.distance - b.distance)[0];
        if (!target) { await sdk.waitForTicks(2); continue; }
        await pickStyle();
        const hpx0 = sdk.getSkillXp('Hitpoints') ?? 0;
        const r = await bot.attack(target);
        if (!r.success) { await sdk.waitForTicks(1); continue; }
        // wait for the fight to end (target gone/dead) or timeout
        await sdk.waitForCondition((st: any) => {
            const n = st.nearbyNpcs.find((x: any) => x.index === target.index);
            return !n || (n.hp === 0) || st.player.hp < st.player.maxHp * eatBelow || st.player.isDead;
        }, 60_000).catch(() => {});
        if (!sdk.getState().nearbyNpcs.some((x: any) => x.index === target.index && x.hp !== 0) && (sdk.getSkillXp('Hitpoints') ?? 0) > hpx0) {
            stats.kills++;
            // Slayer task finished? 4 kills in a row with no Slayer XP -> stop (completion messages get lost in chat spam).
            if (process.env.SLAYER_STOP !== '0') { await sdk.waitForTicks(1); const sx = sdk.getSkillXp('Slayer') ?? 0; if (sx > (stats._sx ?? -1)) { stats._sx = sx; stats._noXp = 0; } else if (++stats._noXp >= 4) { stats.noSlayerXp = true; break; } }
        }
        await sdk.waitForTicks(2);
    }
    const lv = Object.fromEntries(['Attack', 'Strength', 'Defence', 'Hitpoints'].map(n => [n, sk(n)]));
    return { ...stats, styleSet: [...new Set(stats.styleSet)], levels: lv, combat: sdk.getState().player.combatLevel, hp: sdk.getState().player.hp, inv: sdk.getInventory().length };
};
