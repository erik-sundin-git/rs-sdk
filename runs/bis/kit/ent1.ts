// Varrock W bank: bank gear + coins (keep 600), unnote 10 sharks, knife, laws, earth -> Lumbridge tele -> Port Sarim monks.
import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk);
  const T = <X>(p: Promise<X>, ms = 15000) => Promise.race([p, new Promise<any>(r => setTimeout(() => r({ message: 'TIMEOUT' }), ms))]);
  for (const e of ((sdk.getState() as any).equipment ?? []).filter((e: any) => e)) await T(bot.unequipItem(e.name));
  await h.legs([[3185, 3437]]);
  await T(bot.openBank(), 30000);
  for (const it of sdk.getInventory().filter((i: any) => !/^(coins|air rune|law rune|earth rune)$/i.test(i.name))) await T(bot.depositItem(it, -1));
  const c = sdk.findInventoryItem(/^coins$/i); if (c && c.count > 600) await T(bot.depositItem(c, c.count - 600));
  for (const [re, n] of [[/^shark$/i, 10], [/^knife$/i, 1], [/^earth rune$/i, 6]] as [RegExp, number][]) console.log('wd', re.source, (await T(bot.withdrawItem(re, n))).message?.slice(0, 40));
  await sdk.sendCloseModal(); await sdk.waitForTicks(2);
  console.log('INV', h.inv());
  await h.tele(1167, 'lumbridge');
  await h.legs([[3222, 3240], [3160, 3240], [3100, 3240], [3050, 3245], [3045, 3236]]);
}, { timeout: 400_000 });
