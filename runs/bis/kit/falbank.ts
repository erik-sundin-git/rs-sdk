// Falador W bank: deposit coins, print bank coins, top up cakes/sharks to >= 15 food, back to guards.
import { runScript } from '../../../sdk/runner';
await runScript(async ({ bot, sdk }) => {
  const T = <X>(p: Promise<X>, ms = 15000) => Promise.race([p, new Promise<any>(r => setTimeout(() => r({ message: 'TIMEOUT' }), ms))]);
  await bot.walkTo(2946, 3368, 2, { timeout: 60000 });
  await T(bot.openBank(), 30000); await sdk.waitForTicks(2);
  const c = sdk.findInventoryItem(/^coins$/i); if (c) await T(bot.depositItem(c, -1)); await sdk.waitForTicks(2);
  const bank = ((sdk.getState() as any).bank.items ?? []);
  const FOOD = /^(cake|2\/3 cake|slice of cake|shark|bread|chocolate slice)$/i;
  for (const re of [/^cake$/i, /^2\/3 cake$/i, /^slice of cake$/i, /^chocolate slice$/i, /^bread$/i, /^shark$/i]) { const n = sdk.getInventory().filter((i: any) => FOOD.test(i.name)).length; if (n >= 15) break; if (bank.some((b: any) => re.test(b.name))) await T(bot.withdrawItem(re, 15 - n)); }
  console.log('BANKCOINS', (((sdk.getState() as any).bank.items ?? []).find((b: any) => /^coins$/i.test(b.name))?.count) ?? 0, 'food', sdk.getInventory().filter((i: any) => FOOD.test(i.name)).length);
  await sdk.sendCloseModal(); await sdk.waitForTicks(2);
  await bot.walkTo(2965, 3385, 2, { timeout: 60000 });
}, { timeout: 150_000 });
