// GE: SELL='regex:price;...'  BUY='itemId:qty:price;...'
import { runScript } from '../../sdk/runner';
await runScript(async ({ bot, sdk }) => {
    console.log('open', (await bot.openGE()).message);
    for (const spec of (process.env.SELL ?? '').split(';').filter(Boolean)) {
        const [re, price] = spec.split(':'); const it = sdk.findInventoryItem(new RegExp(re, 'i')); if (!it) continue;
        const r = await bot.placeGEOffer({ item: it.id, side: 'sell', quantity: it.count, price: Number(price) });
        console.log('sell', it.name, it.count, '@', price, r.message.slice(0, 100));
    }
    for (const spec of (process.env.BUY ?? '').split(';').filter(Boolean)) {
        const [id, qty, price] = spec.split(':').map(Number);
        const r = await bot.placeGEOffer({ item: id, side: 'buy', quantity: qty, price });
        console.log('buy', id, qty, '@', price, r.message.slice(0, 100));
    }
    await sdk.waitForTicks(3);
    console.log('collect', (await bot.collectGE()).message);
    await bot.closeInterface();
    console.log('gp', sdk.findInventoryItem(/^coins$/i)?.count, 'INV', sdk.getInventory().filter(i => /rune/i.test(i.name)).map(i => `${i.name}x${i.count}`).join(', '));
}, { timeout: 200_000 });
