import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk); const T = <X>(p: Promise<X>, ms = 15000) => Promise.race([p, new Promise<any>(r => setTimeout(() => r({ message: 'TIMEOUT' }), ms))]);
  await h.tele(1164, 'varrock'); await h.legs([[3185, 3437]]); await T(bot.openBank(), 30000);
  for (const it of sdk.getInventory().filter((i: any) => /dramen staff|dramen branch|disclaimer/i.test(i.name))) await T(bot.depositItem(it, -1));
  const c = sdk.findInventoryItem(/^coins$/i); const need = 9500; if (c && c.count < need) await T(bot.withdrawItem(/^coins$/i, need - c.count));
  await sdk.sendCloseModal(); await sdk.waitForTicks(2);
  await h.legs([[3172, 3440]]); await T(bot.openGE(), 20000); await bot.collectGE();
  console.log('buy', (await bot.placeGEOffer({ item: 563, side: 'buy', quantity: 45, price: 200 })).message.slice(0, 50));
  await sdk.waitForTicks(4); console.log('collect', (await bot.collectGE()).message); await bot.closeInterface();
  await h.legs([[3185, 3437]]); await T(bot.openBank(), 30000);
  const c2 = sdk.findInventoryItem(/^coins$/i); if (c2 && c2.count > 1500) await T(bot.depositItem(c2, c2.count - 1500));
  const n = sdk.getInventory().filter((i: any) => /^shark$/i.test(i.name)).length; if (n < 18) await T(bot.withdrawItem(/^shark$/i, 18 - n));
  await sdk.sendCloseModal(); await sdk.waitForTicks(2); console.log('INV', h.inv());
}, { timeout: 300_000 });
