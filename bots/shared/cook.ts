// Cook every RAW item one at a time. Uses a range/fire near RX,RZ; if none, chops a tree and lights a fire (needs axe + tinderbox).
// Every wait is capped, a new fire is lit whenever the old one burns out, burnt food is dropped.
import { runScript } from '../../sdk/runner';
const RAW = new RegExp(process.env.RAW ?? '^raw ', 'i');
await runScript(async ({ bot, sdk }) => {
    if (process.env.RX) await bot.walkTo(Number(process.env.RX), Number(process.env.RZ), 2);
    const rawCount = () => sdk.getInventory().filter(i => RAW.test(i.name)).length;
    const end = Date.now() + Number(process.env.COOK_SECONDS ?? 180) * 1000;
    let cooked = 0, fails = 0;
    while (rawCount() > 0 && Date.now() < end && fails < 8) {
        await bot.dismissBlockingUI();
        let src = sdk.findNearbyLoc(/^(range|fireplace|fire|cooking pot)$/i, { reachable: true } as any);
        if (!src || src.distance > 8) {
            let logs = sdk.findInventoryItem(/logs$/i);
            if (!logs) {
                if (sdk.getInventory().length >= 28) { const r = sdk.findInventoryItem(RAW); if (r) { await sdk.sendDropItem(r.slot); await sdk.waitForTicks(1); } }
                const tree = sdk.findNearbyLoc(/^(tree|oak|willow)$/i, { reachable: true } as any);
                if (!tree) throw new Error('no fire source and no tree nearby');
                const c = await bot.chopTree(tree);
                if (!c.success) { fails++; continue; }
                logs = sdk.findInventoryItem(/logs$/i);
            }
            const b = await bot.burnLogs(logs!);
            if (!b.success) { fails++; const p = sdk.getState()!.player; await bot.walkTo(p.worldX + (Math.random() < 0.5 ? 2 : -2), p.worldZ + 1, 0); continue; }
            await sdk.waitForTicks(2);
            continue;
        }
        const n0 = rawCount();
        const raw = sdk.findInventoryItem(RAW)!;
        await bot.useItemOnLoc(raw, src);
        await sdk.waitForCondition(() => rawCount() < n0 || !!sdk.getDialog()?.isOpen, 6000).catch(() => {});
        const d: any = sdk.getDialog();
        if (d?.isOpen && rawCount() === n0 && (d.options ?? []).length > 1) {
            const all = d.options.find((o: any) => /all|cook/i.test(o.text) && !/continue/i.test(o.text));
            if (all) { await sdk.sendClickDialog(all.index); await sdk.waitForCondition(() => rawCount() < n0, 6000).catch(() => {}); }
        }
        if (rawCount() < n0) { cooked += n0 - rawCount(); fails = 0; } else fails++;
    }
    await bot.dismissBlockingUI();
    for (const b of [...sdk.getInventory()].filter(i => /^burnt/i.test(i.name))) { await sdk.sendDropItem(b.slot); await sdk.waitForTicks(1); }
    console.log(JSON.stringify({ cooked, left: rawCount(), cooking: sdk.getSkill('Cooking')?.baseLevel, food: sdk.getInventory().filter(i => /^(trout|salmon|shrimps|lobster|swordfish|tuna|cooked meat)$/i.test(i.name)).length }));
}, { timeout: (Number(process.env.COOK_SECONDS ?? 180) + 60) * 1000 });
