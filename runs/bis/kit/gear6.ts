import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk);
  const T = <X>(p: Promise<X>, ms = 15000) => Promise.race([p, new Promise<any>(r => setTimeout(() => r({ message: 'TIMEOUT' }), ms))]);
  const ax = sdk.findInventoryItem(/bronze axe/i); if (ax) { await sdk.sendDropItem(ax.slot); await sdk.waitForTicks(1); }
  await h.legs([[3222, 3240], [3160, 3240], [3105, 3248], [3093, 3244]]);
  await T(bot.openBank(), 30000);
  for (const it of sdk.getInventory().filter((i: any) => /^(knife|dramen branch|dramen staff)$/i.test(i.name))) await T(bot.depositItem(it, -1));
  for (const [re, n] of [[/^berserker helm$/i, 1], [/^rune chainbody$/i, 1], [/^rune platelegs$/i, 1], [/^dragonfire shield$/i, 1], [/^steel gauntlets$/i, 1], [/^adamant longsword$/i, 1], [/^shark$/i, 20]] as [RegExp, number][]) console.log('wd', re.source, (await T(bot.withdrawItem(re, n))).message?.slice(0, 30));
  await sdk.sendCloseModal(); await sdk.waitForTicks(2);
  for (const re of [/^berserker helm$/i, /^rune chainbody$/i, /^rune platelegs$/i, /^dragonfire shield$/i, /^steel gauntlets$/i, /^adamant longsword$/i]) { const it = sdk.findInventoryItem(re); if (it) await T(bot.equipItem(it)); }
  console.log('EQ', ((sdk.getState() as any).equipment ?? []).filter(Boolean).map((e: any) => e.name).join(','), 'sharks', sdk.getInventory().filter((i: any) => /shark/i.test(i.name)).length, 'hp', h.p().hp);
}, { timeout: 300_000 });
