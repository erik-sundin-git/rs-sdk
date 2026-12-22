// Fish only (no cooking) at X,Z with spot option OPT until the inventory is full or MINUTES pass. Level-up safe.
import { runScript } from '../../sdk/runner';
const MIN = Number(process.env.MINUTES ?? 4), OPT = new RegExp(process.env.OPT ?? '^lure$', 'i');
const SPOT = { x: Number(process.env.X ?? 3104), z: Number(process.env.Z ?? 3424) };
await runScript(async ({ bot, sdk }) => {
    const end = Date.now() + MIN * 60_000;
    let lastXp = sdk.getSkillXp('Fishing') ?? 0, lastAt = Date.now();
    while (Date.now() < end && sdk.getInventory().length < 28) {
        const x = sdk.getSkillXp('Fishing') ?? 0; if (x !== lastXp) { lastXp = x; lastAt = Date.now(); }
        if (Date.now() - lastAt > 120_000) throw new Error('STUCK: no fishing xp for 120s');
        await bot.dismissBlockingUI();
        const p = sdk.getState()!.player;
        if (Math.hypot(p.worldX - SPOT.x, p.worldZ - SPOT.z) > 15) { await bot.walkTo(SPOT.x, SPOT.z, 3); continue; }
        const spot = sdk.getState()!.nearbyNpcs.filter((n: any) => /fishing spot/i.test(n.name) && n.optionsWithIndex?.some((o: any) => OPT.test(o.text)))
            .sort((a: any, b: any) => a.distance - b.distance)[0];
        if (!spot) { await sdk.waitForTicks(3); continue; }
        const n0 = sdk.getInventory().length;
        const op = spot.optionsWithIndex.find((o: any) => OPT.test(o.text));
        await sdk.sendInteractNpc(spot.index, op.opIndex);
        await sdk.waitForCondition(() => sdk.getInventory().length > n0 || !!sdk.getDialog()?.isOpen, 20_000).catch(() => {});
    }
    console.log(JSON.stringify({ fishing: sdk.getSkill('Fishing')?.baseLevel, raw: sdk.getInventory().filter(i => /^raw /i.test(i.name)).length }));
}, { timeout: MIN * 60_000 + 60_000 });
