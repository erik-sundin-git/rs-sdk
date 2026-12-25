import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk); const T = <X>(p: Promise<X>, ms = 15000) => Promise.race([p, new Promise<any>(r => setTimeout(() => r({ message: 'TIMEOUT' }), ms))]);
  await h.tele(1540, 'ardougne'); await bot.walkTo(2655, 3285, 2, { timeout: 60000 }); await T(bot.openBank(), 30000);
  for (const it of sdk.getInventory().filter((i: any) => /dramen staff|dramen branch/i.test(i.name))) await T(bot.depositItem(it, -1));
  const c = sdk.findInventoryItem(/^coins$/i); if (c && c.count > 3000) await T(bot.depositItem(c, c.count - 3000));
  const n = sdk.getInventory().filter((i: any) => /^shark$/i.test(i.name)).length; if (n < 18) await T(bot.withdrawItem(/^shark$/i, 18 - n));
  await sdk.sendCloseModal(); await sdk.waitForTicks(2); console.log('INV', h.inv());
}, { timeout: 150_000 });
