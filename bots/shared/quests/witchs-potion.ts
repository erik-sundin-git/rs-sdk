// Witch's Potion: onion, raw beef (Wydin), eye of newt (Betty), burn meat on Rimmington range, Hetty, cauldron.
import { runScript } from '../../../sdk/runner';
import talk from '../lib/dialog';
await runScript(async ({ bot, sdk }) => {
    const has = (re: RegExp) => !!sdk.findInventoryItem(re);
    if (!has(/^onion$/i)) {
        await bot.walkTo(2950, 3248, 3);
        const o = sdk.findNearbyLoc(/^onion$/i);
        if (o) console.log('onion', (await bot.interactLoc(o, 'Pick')).message);
        await sdk.waitForCondition(() => has(/^onion$/i), 6000).catch(() => {});
    }
    if (!has(/^(raw beef|cooked meat|burnt meat)$/i)) {
        await bot.walkTo(3014, 3204, 3);
        console.log('wydin', (await bot.openShop(/wydin/i)).message);
        console.log('beef', (await bot.buyFromShop(/^raw beef$/i, 2)).message);
        await bot.closeShop();
    }
    if (!has(/eye of newt/i)) {
        await bot.walkTo(3013, 3258, 3);
        console.log('betty', (await bot.openShop(/betty/i)).message);
        console.log('newt', (await bot.buyFromShop(/eye of newt/i, 1)).message);
        await bot.closeShop();
    }
    for (let k = 0; k < 4 && !has(/^burnt meat$/i); k++) {
        await bot.walkTo(2969, 3210, 2);
        const meat = sdk.findInventoryItem(/^(raw beef|cooked meat)$/i); if (!meat) break;
        const range = sdk.findNearbyLoc(/^range$/i)!;
        const n0 = meat.name;
        console.log('cook', n0, (await bot.useItemOnLoc(meat, range)).message);
        await sdk.waitForCondition(() => !sdk.getInventory().some(i => i.name === n0 && i.slot === meat.slot), 8000).catch(() => {});
        await bot.dismissBlockingUI();
    }
    console.log('INV', sdk.getInventory().map(i => i.name).join(','));
    const r: any = await talk({ bot, sdk, args: { npc: '^hetty$', choices: [], timeoutMs: 30000 } });
    for (const t of r.transcript ?? []) console.log('  >', t.slice(0, 160));
    const c = sdk.findNearbyLoc(/cauldron/i);
    if (c) { console.log('drink', (await bot.interactLoc(c, 'Drink From')).message); await sdk.waitForTicks(4); await talk({ bot, sdk, args: { choices: [], timeoutMs: 20000 } }); }
    console.log('MSG', JSON.stringify((sdk.getState() as any).gameMessages?.slice(-5).map((m: any) => m.text).filter((t: string) => !/Paaaa/.test(t))));
    console.log('Magic', sdk.getSkill('Magic')?.baseLevel);
}, { timeout: 400_000 });
