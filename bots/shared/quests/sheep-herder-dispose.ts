// Sheep Herder: poison the penned sheep, pick up its bones, burn them in the pen furnace (2605,3360).
import { runScript } from '../../../sdk/runner';
await runScript(async ({ bot, sdk }) => {
    const inPen = (n: any) => n.x >= 2595 && n.x <= 2609 && n.z >= 3351 && n.z <= 3364;
    const me = () => sdk.getState()!.player;
    if (!inPen({ x: me().worldX, z: me().worldZ })) {
        const gate = sdk.getState()!.nearbyLocs.find((l: any) => /gate/i.test(l.name) && l.x === 2594 && (l.z === 3361 || l.z === 3362));
        if (gate) { await bot.walkTo(2593, gate.z, 0); await bot.interactLoc(gate, 'Open'); await sdk.waitForCondition(() => me().worldX >= 2595, 6000).catch(() => {}); }
        console.log('pos after gate', me().worldX, me().worldZ);
    }
    for (let round = 0; round < 4; round++) {
        const sheep: any = sdk.getState()!.nearbyNpcs.find((n: any) => /diseased/i.test(n.name) && inPen(n));
        if (!sheep) { console.log('no penned sheep'); break; }
        const feed = sdk.findInventoryItem(/feed/i)!;
        console.log('feed on', sheep.name, sheep.x, sheep.z, (await bot.useItemOnNpc(feed, sheep)).message);
        await sdk.waitForTicks(4); await bot.dismissBlockingUI();
        for (let k = 0; k < 8; k++) {
            const b = sdk.getState()!.groundItems.find((g: any) => /bones/i.test(g.name) && inPen(g));
            if (b) { console.log('pickup', b.name, (await bot.pickupItem(b)).message); break; }
            await sdk.waitForTicks(2);
        }
        const bones = sdk.getInventory().find(i => /sheep bones|bones/i.test(i.name) && !/^bones$/i.test(i.name)) ?? sdk.findInventoryItem(/bones/i);
        if (bones) {
            const furnace = sdk.getState()!.nearbyLocs.find((l: any) => /furnace/i.test(l.name) && l.x === 2605 && l.z === 3360) ?? sdk.findNearbyLoc(/furnace/i);
            console.log('burn', bones.name, (await bot.useItemOnLoc(bones, furnace!)).message);
            await sdk.waitForTicks(5); await bot.dismissBlockingUI();
        }
    }
    console.log('msgs', JSON.stringify((sdk.getState() as any).gameMessages?.slice(-6).map((m: any) => m.text).filter((t: string) => !/Paaaa/.test(t))));
    console.log('INV', sdk.getInventory().map(i => i.name).join(','));
}, { timeout: 120_000 });
