import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk);
  const T = <X>(p: Promise<X>, ms = 15000) => Promise.race([p, new Promise<any>(r => setTimeout(() => r({ message: 'TIMEOUT' }), ms))]);
  await h.tele(1167, 'lumbridge');
  console.log('walk', (await bot.walkTo(3093, 3244, 2, { timeout: 90000 })).message);
  await T(bot.openBank(), 30000);
  for (const it of sdk.getInventory().filter((i: any) => /dramen staff|rune axe/i.test(i.name))) await T(bot.depositItem(it, -1));
  for (const [re, n] of [[/^coins$/i, 6000], [/^shark$/i, 10], [/^water rune$/i, 20]] as [RegExp, number][]) console.log('wd', re.source, (await T(bot.withdrawItem(re, n))).message?.slice(0, 40));
  await sdk.sendCloseModal(); await sdk.waitForTicks(2);
  await h.tele(1170, 'falador');
  await h.legs([[2950, 3400], [2925, 3450], [2920, 3500], [2928, 3530]]);
  await sdk.waitForCondition(() => !!sdk.findNearbyNpc(/^turael$/i), 8000).catch(() => {});
  await h.shop(/^turael$/i, [[/^mirror shield$/i, 1]]);
  console.log('INV', h.inv());
}, { timeout: 400_000 });
