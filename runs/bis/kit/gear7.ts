// Ardougne bank -> Varrock: Dimintheis gauntlets, Scavvo rune chain+legs, GE earth/water/sharks, bank (unnote sharks, coins).
import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
import climb from '../../../bots/shared/lib/climb';
const S = (process.env.STAGE ?? 'ardy,dim,scavvo,ge,bank').split(',');
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk);
  const T = <X>(p: Promise<X>, ms = 15000) => Promise.race([p, new Promise<any>(r => setTimeout(() => r({ message: 'TIMEOUT' }), ms))]);
  const eq = async (re: RegExp) => { const it = sdk.findInventoryItem(re); if (it) await T(bot.equipItem(it)); };
  if (S.includes('ardy')) { await bot.walkTo(2655, 3285, 2, { timeout: 60000 }); await T(bot.openBank(), 30000);
    for (const [re, n] of [[/^coins$/i, Number(process.env.COINS ?? 140000)], [/^fire rune$/i, 10], [/^staff of air$/i, 1]] as [RegExp, number][]) console.log('wd', re.source, (await T(bot.withdrawItem(re, n))).message?.slice(0, 40));
    await sdk.sendCloseModal(); await sdk.waitForTicks(2); await eq(/^staff of air$/i); await h.tele(1164, 'varrock'); await eq(/^adamant longsword$/i); }
  if (S.includes('dim')) { await h.legs([[3240, 3428], [3270, 3420], [3279, 3402]]); await sdk.waitForCondition(() => !!sdk.findNearbyNpc(/dimintheis/i), 8000).catch(() => {}); await h.say('^dimintheis$', ['yes please'], 40); await eq(/^steel gauntlets$/i); console.log('gauntlets', h.cnt(/steel gauntlets/i)); }
  if (S.includes('scavvo')) { if (h.p().level > 0) { await climb({ bot, sdk, args: { level: 0 } }); console.log('down', h.p().worldX, h.p().worldZ, h.p().level); }
    if (h.p().worldX > 3270) { const dd = ((await sdk.scanNearbyLocs(8)) as any[]).filter(x => /door/i.test(x.name) && x.optionsWithIndex?.some((o: any) => /^open$/i.test(o.text))).sort((a, b) => a.distance - b.distance)[0]; if (dd) { console.log('door', dd.x, dd.z); await bot.interactLoc(dd, /^open$/i); await sdk.waitForTicks(3); } } for (const [x, z] of [[3250, 3425], [3212, 3425], [3195, 3400], [3191, 3366]]) console.log('w', x, z, (await bot.walkTo(x, z, 2, { timeout: 60000 })).message.slice(0, 80));
    const d = ((await sdk.scanNearbyLocs(15)) as any[]).find(x => x.x === 3191 && x.z === 3363); if (d) { await bot.interactLoc(d, /open/i); await sdk.waitForTicks(4); }
    await bot.walkTo(3189, 3357, 1, { timeout: 20000 }); await climb({ bot, sdk, args: { level: 1, near: [3188, 3355] } });
    await sdk.waitForCondition(() => !!sdk.findNearbyNpc(/^scavvo$/i), 8000).catch(() => {});
    await h.shop(/^scavvo$/i, [[/^rune chainbody$/i, 1], [/^rune platelegs$/i, 1]]);
    await eq(/^rune chainbody$/i); await eq(/^rune platelegs$/i);
    await climb({ bot, sdk, args: { level: 0 } });
  }
  if (S.includes('ge')) {
    await h.legs([[3190, 3380], [3175, 3420], [3172, 3440]]);
    await T(bot.openGE(), 20000); await bot.collectGE();
    for (const [id, q, pr] of [[557, 40, 80], [555, 60, 18], [385, 12, 780]]) console.log('buy', id, (await bot.placeGEOffer({ item: id, side: 'buy', quantity: q, price: pr })).message.slice(0, 50));
    await sdk.waitForTicks(4); console.log('collect', (await bot.collectGE()).message); await bot.closeInterface();
  }
  if (S.includes('bank')) {
    await h.legs([[3185, 3437]]); await T(bot.openBank(), 30000);
    for (const it of sdk.getInventory().filter((i: any) => (/^shark$/i.test(i.name) && i.id !== 385) || /adamant platebody|black platelegs/i.test(i.name))) await T(bot.depositItem(it, -1));
    const c = sdk.findInventoryItem(/^coins$/i); if (c && c.count > 2000) await T(bot.depositItem(c, c.count - 2000));
    await sdk.waitForTicks(2);
    console.log('BANK', ((sdk.getState() as any).bank.items ?? []).filter((b: any) => /coins|shark|law|water|earth/i.test(b.name)).map((b: any) => b.name + 'x' + b.count).join(','));
    await sdk.sendCloseModal(); await sdk.waitForTicks(2);
  }
  console.log('INV', h.inv(), 'equip', ((sdk.getState() as any).equipment ?? []).filter(Boolean).map((e: any) => e.name).join(','));
}, { timeout: 600_000 });
