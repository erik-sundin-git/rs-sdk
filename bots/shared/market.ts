import { runScript } from '../../sdk/runner';
await runScript(async ({ bot, sdk }) => {
    for (const q of (process.env.Q ?? 'mind rune').split(',')) {
        const m: any = await sdk.getMarketItems(q);
        for (const it of (m.items ?? m).slice(0, 3)) console.log(q, '|', JSON.stringify(it).slice(0, 300));
    }
}, { timeout: 30_000 });
