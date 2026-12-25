import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk);
  const hm = sdk.findInventoryItem(/berserker helm/i); if (hm) await bot.equipItem(hm); const sw = sdk.findInventoryItem(/adamant longsword/i); if (sw) await bot.equipItem(sw);
  if (h.p().worldX < 2850 && h.p().worldZ < 4000) { console.log('walkB', (await bot.walkTo(2928, 3530, 2, { timeout: 150000 })).message); } else { await h.tele(1170, 'falador');
  await h.legs([[2950, 3400], [2925, 3450], [2920, 3500], [2928, 3530]]); }
  await sdk.waitForCondition(() => !!sdk.findNearbyNpc(/^turael$/i), 8000).catch(() => {});
  const t: any = await h.say('^turael$', ['another assignment', 'yes, please', 'okay, great'], 50);
  console.log('TASK', (t.transcript ?? []).filter((l: string) => /task is|hunting/i.test(l)).join(' || ').slice(0, 300));
}, { timeout: 300_000 });
