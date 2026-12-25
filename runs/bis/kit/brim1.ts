// Varrock: bank staff, get rune axe + sharks (GE) -> Ardougne tele -> Barnaby -> Brimhaven -> Saniboch (875) -> dungeon.
import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
const S = (process.env.STAGE ?? 'varrock,ardy').split(',');
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk);
  const T = <X>(p: Promise<X>, ms = 15000) => Promise.race([p, new Promise<any>(r => setTimeout(() => r({ message: 'TIMEOUT' }), ms))]);
  if (S.includes('varrock')) {
    await h.tele(1164, 'varrock'); await h.legs([[3185, 3437]]); await T(bot.openBank(), 30000);
    for (const it of sdk.getInventory().filter((i: any) => /dramen staff|disclaimer|fire rune/i.test(i.name))) await T(bot.depositItem(it, -1));
    for (const [re, n] of [[/^rune axe$/i, 1], [/^shark$/i, 6], [/^coins$/i, 16000]] as [RegExp, number][]) console.log('wd', re.source, (await T(bot.withdrawItem(re, n))).message?.slice(0, 40));
    await sdk.sendCloseModal(); await sdk.waitForTicks(2);
    await h.legs([[3172, 3440]]); await T(bot.openGE(), 20000); await bot.collectGE();
    console.log('buy', (await bot.placeGEOffer({ item: 385, side: 'buy', quantity: 9, price: 790 })).message.slice(0, 50));
    await sdk.waitForTicks(4); console.log('collect', (await bot.collectGE()).message); await bot.closeInterface();
    await h.legs([[3185, 3437]]); await T(bot.openBank(), 30000);
    for (const it of sdk.getInventory().filter((i: any) => /^shark$/i.test(i.name) && i.id !== 385)) { await T(bot.depositItem(it, -1)); await T(bot.withdrawItem(/^shark$/i, 9)); }
    const c = sdk.findInventoryItem(/^coins$/i); if (c && c.count > 2500) await T(bot.depositItem(c, c.count - 2500));
    await sdk.sendCloseModal(); await sdk.waitForTicks(2);
    console.log('INV', h.inv());
  }
  if (S.includes('ardy')) {
    await h.tele(1540, 'ardougne');
    await h.legs([[2662, 3300], [2675, 3280], [2681, 3275]]);
    await h.say('^captain barnaby$', ['journey', 'search away', 'yes', 'ok', 'brimhaven'], 40);
    await sdk.waitForCondition(() => h.p().worldX > 2750 && h.p().worldZ < 3250, 20000).catch(() => {});
    console.log('boat', h.p().worldX, h.p().worldZ);
    const gp = ((await sdk.scanNearbyLocs(8)) as any[]).find(l => /gangplank/i.test(l.name)); if (gp) { await bot.interactLoc(gp, /cross/i); await sdk.waitForTicks(4); }
    console.log('walk', (await bot.walkTo(Number(process.env.WX ?? 2745), Number(process.env.WZ ?? 3154), 2, { timeout: 120000 })).message, h.p().worldX, h.p().worldZ);
    const s = sdk.findNearbyNpc(/saniboch/i); console.log('saniboch', !!s, s?.optionsWithIndex?.map((o: any) => o.text).join('/'));
  }
}, { timeout: 500_000 });
