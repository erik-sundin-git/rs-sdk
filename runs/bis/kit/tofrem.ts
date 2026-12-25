// Varrock tele -> GE sharks (+antipoison) -> Camelot tele -> Fremennik slayer dungeon.
import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
const S = (process.env.STAGE ?? 'ge,walk,down').split(',');
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk);
  const T = <X>(p: Promise<X>, ms = 15000) => Promise.race([p, new Promise<any>(r => setTimeout(() => r({ message: 'TIMEOUT' }), ms))]);
  if (S.includes('ge')) {
    await h.tele(1164, 'varrock'); await h.legs([[3200, 3428], [3172, 3440]]);
    await T(bot.openGE(), 20000);
    for (const id of (process.env.CANCEL ?? '').split(',').filter(Boolean)) { console.log('cancel', id, (await bot.cancelGEOffer(Number(id))).message?.slice(0, 60)); await sdk.waitForTicks(2); }
    if (process.env.CANCEL) await bot.collectGE();
    const buys = JSON.parse(process.env.BUYS ?? '[[385,16,690]]');
    for (const [id, q, pr] of buys) { const o = await bot.placeGEOffer({ item: id, side: 'buy', quantity: q, price: pr }); console.log('buy', id, q, o.message.slice(0, 60)); }
    await sdk.waitForTicks(4); console.log('collect', (await bot.collectGE()).message); await bot.closeInterface();
    await T(bot.openBank(), 30000);
    const noted = sdk.getInventory().filter((i: any) => buys.some((b: any) => b[0] + 1 === i.id));
    for (const it of noted) { const nm = it.name; await T(bot.depositItem(it, -1)); console.log('unnote', nm, (await T(bot.withdrawItem(new RegExp('^' + nm.replace(/[()]/g, '.') + '$', 'i'), it.count))).message?.slice(0, 40)); }
    await sdk.sendCloseModal(); await sdk.waitForTicks(2); console.log('INV', h.inv());
  }
  if (S.includes('walk')) { if (Math.hypot(h.p().worldX - 2757, h.p().worldZ - 3478) > 20) await h.tele(1174, 'camelot'); await h.legs([[2740, 3500], [2725, 3540], [2700, 3570], [2700, 3600], [2740, 3610], [2775, 3615], [2795, 3614]]); }
  if (S.includes('down')) { const e = ((await sdk.scanNearbyLocs(8)) as any[]).find(l => l.x === 2797 && l.z === 3614); console.log('entr', e?.name, JSON.stringify(e?.optionsWithIndex?.map((o: any) => o.text))); if (e) { await bot.interactLoc(e, e.optionsWithIndex[0].text); await sdk.waitForCondition(() => h.p().worldZ > 9000, 10000).catch(() => {}); } console.log('down', h.p().worldX, h.p().worldZ); }
}, { timeout: 500_000 });
