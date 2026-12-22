// Buy ITEM from SHOP npc at X,Z in batches of BATCH until TOTAL bought or unit price > MAXP. Prints per-batch unit price.
import { runScript } from '../../sdk/runner';
await runScript(async ({ bot, sdk }) => {
    const item = new RegExp(process.env.ITEM!, 'i'), total = Number(process.env.TOTAL ?? 100), batch = Number(process.env.BATCH ?? 50), maxp = Number(process.env.MAXP ?? 10);
    if (process.env.X) await bot.walkTo(Number(process.env.X), Number(process.env.Z), 3);
    console.log('shop', (await bot.openShop(new RegExp(process.env.SHOP!, 'i'))).message);
    const gp = () => sdk.findInventoryItem(/^coins$/i)?.count ?? 0;
    const cnt = () => sdk.getInventory().filter(i => item.test(i.name)).reduce((a, i) => a + i.count, 0);
    let bought = 0;
    while (bought < total) {
        const g0 = gp(), c0 = cnt();
        const r = await bot.buyFromShop(item, Math.min(batch, total - bought));
        const got = cnt() - c0, unit = got ? (g0 - gp()) / got : 0;
        bought += got;
        console.log('batch', got, 'unit', unit.toFixed(1), 'gp', gp(), r.success ? '' : r.message);
        if (!got || unit > maxp) break;
    }
    await bot.closeShop();
    console.log('total', bought, 'gp', gp());
}, { timeout: 400_000 });
