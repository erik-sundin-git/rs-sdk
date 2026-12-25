import { runScript } from '../../../sdk/runner';
await runScript(async ({ bot, sdk }) => {
  const T = <X>(p: Promise<X>, ms = 15000) => Promise.race([p, new Promise<any>(r => setTimeout(() => r({ message: 'TIMEOUT' }), ms))]);
  await bot.walkTo(2655, 3285, 2, { timeout: 60000 });
  await T(bot.openBank(), 30000); await sdk.waitForTicks(2);
  const c = sdk.findInventoryItem(/^coins$/i); if (c) await T(bot.depositItem(c, -1)); await sdk.waitForTicks(2);
  console.log('BANKCOINS', (((sdk.getState() as any).bank.items ?? []).find((b: any) => /^coins$/i.test(b.name))?.count) ?? 0);
  await sdk.sendCloseModal(); await sdk.waitForTicks(2);
  await bot.walkTo(2662, 3307, 2, { timeout: 60000 });
}, { timeout: 150_000 });
