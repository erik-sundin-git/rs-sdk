import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
await runScript(async ({ bot, sdk }) => { const h = mk(bot, sdk);
  if (h.p().worldZ > 9000 && h.p().worldX < 2950) {} else if (h.p().worldZ > 3500 && h.p().worldZ < 6000) await h.legs([[2920, 3500], [2920, 3450], [2890, 3405], [2884, 3398]]); else { await h.tele(1174, 'camelot'); console.log('walk1', (await bot.walkTo(2884, 3398, 2, { timeout: 150000 })).message, h.p().worldX, h.p().worldZ); }
  for (let k = 0; k < 3 && (h.p().worldZ < 9000 || h.p().worldX > 2950); k++) { const l = ((await sdk.scanNearbyLocs(8)) as any[]).filter(x => x.optionsWithIndex?.some((o: any) => /climb-down/i.test(o.text))).sort((a, b) => a.distance - b.distance)[0]; console.log('lad', l?.name, l?.x, l?.z); if (!l) break; await bot.interactLoc(l, /climb-down/i); await sdk.waitForCondition(() => h.p().worldZ > 9000, 8000).catch(() => {}); }
  console.log('down', h.p().worldX, h.p().worldZ);
  console.log('walk', (await bot.walkTo(Number(process.env.WX ?? 2912), Number(process.env.WZ ?? 9832), 3, { timeout: 60000 })).message, h.p().worldX, h.p().worldZ);
}, { timeout: 300_000 });
