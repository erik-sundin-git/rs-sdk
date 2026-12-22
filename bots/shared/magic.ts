// Cast SPELL (Spells key) at NPC regex near CX,CZ for N casts or MINUTES. Logs xp/cast.
import { runScript } from '../../sdk/runner';
import { Spells } from '../../sdk/spells';
await runScript(async ({ bot, sdk }) => {
    const spell = (Spells as any)[process.env.SPELL ?? 'FIRE_STRIKE'];
    const npc = new RegExp(process.env.NPC ?? '^(man|woman)$', 'i');
    const N = Number(process.env.N ?? 10), end = Date.now() + Number(process.env.MINUTES ?? 3) * 60_000;
    if (process.env.CX) await bot.walkTo(Number(process.env.CX), Number(process.env.CZ), 4);
    const x0 = sdk.getSkillXp('Magic') ?? 0; let casts = 0, hits = 0, lastXpAt = Date.now(), lastXp = x0;
    while (casts < N && Date.now() < end) {
        await bot.dismissBlockingUI();
        const p = sdk.getState()!.player;
        if (p.hp < p.maxHp * 0.4) { const f = sdk.findInventoryItem(/^(lobster|tuna|swordfish|trout|salmon|cake|bread)$/i); if (f) await bot.eatFood(f); }
        const t = sdk.findNearbyNpc(npc, { reachable: true } as any);
        if (!t) { await sdk.waitForTicks(3); if (process.env.CX) await bot.walkTo(Number(process.env.CX), Number(process.env.CZ), 4); continue; }
        const r: any = await bot.castSpell(t, spell);
        if (r.success) { casts++; if (r.hit) hits++; }
        else if (/rune|enough/i.test(r.message ?? '')) { console.log('out of runes:', r.message); break; }
        const x = sdk.getSkillXp('Magic') ?? 0; if (x !== lastXp) { lastXp = x; lastXpAt = Date.now(); }
        if (Date.now() - lastXpAt > 60_000) { console.log('STUCK: no magic xp 60s', r.message); break; }
        await sdk.waitForTicks(1);
    }
    const gained = (sdk.getSkillXp('Magic') ?? 0) - x0;
    console.log(JSON.stringify({ casts, hits, gained, perCast: casts ? Math.round(gained / casts) : 0, magic: sdk.getSkill('Magic')?.baseLevel }));
}, { timeout: Number(process.env.MINUTES ?? 3) * 60_000 + 90_000 });
