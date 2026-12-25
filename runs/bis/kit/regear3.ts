// Lumbridge Duke shield -> Dimintheis gauntlets -> Varrock W bank gear+coins -> Valaine platelegs -> GE sharks/air/water.
import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
import climb from '../../../bots/shared/lib/climb';
const S = (process.env.STAGE ?? 'duke,dim,bank,valaine,ge').split(',');
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk);
  const T = <X>(p: Promise<X>, ms = 15000) => Promise.race([p, new Promise<any>(r => setTimeout(() => r({ message: 'TIMEOUT' }), ms))]);
  const ax = sdk.findInventoryItem(/bronze axe/i); if (ax) { await sdk.sendDropItem(ax.slot); await sdk.waitForTicks(2); }
  if (S.includes('duke')) { await bot.walkTo(3207, 3227, 1, { timeout: 30000 }); await climb({ bot, sdk, args: { level: 1, near: [3205, 3229] } }); console.log('lvl', h.p().level, h.p().worldX, h.p().worldZ); await bot.walkTo(3210, 3220, 2, { timeout: 20000 }); await sdk.waitForCondition(() => !!sdk.findNearbyNpc(/duke/i), 8000).catch(() => {}); await h.say('^duke horacio$', ['shield', 'dragon'], 40); await climb({ bot, sdk, args: { level: 0 } }); console.log('shield', h.cnt(/dragonfire shield/i)); }
  if (S.includes('dim')) { await h.legs([[3222, 3218], [3235, 3225], [3250, 3260], [3255, 3300], [3270, 3330], [3280, 3370], [3279, 3400]]); await sdk.waitForCondition(() => !!sdk.findNearbyNpc(/dimintheis/i), 8000).catch(() => {}); await h.say('^dimintheis$', ['yes please'], 40); console.log('gauntlets', h.cnt(/steel gauntlets/i)); }
  if (S.includes('bank')) {
    await h.legs([[3250, 3428], [3212, 3428], [3185, 3437]]);
    await T(bot.openBank(), 30000);
    for (const it of sdk.getInventory().filter((i: any) => /^knife$/i.test(i.name))) await T(bot.depositItem(it, -1));
    for (const [re, n] of [[/^berserker helm$/i, 1], [/^adamant platebody$/i, 1], [/^adamant longsword$/i, 1], [/^coins$/i, 100000], [/^law rune$/i, 25]] as [RegExp, number][]) console.log('wd', re.source, (await T(bot.withdrawItem(re, n))).message?.slice(0, 40));
    await sdk.sendCloseModal(); await sdk.waitForTicks(2);
    for (const re of [/^berserker helm$/i, /^adamant platebody$/i, /^adamant longsword$/i, /^dragonfire shield$/i, /^steel gauntlets$/i]) { const it = sdk.findInventoryItem(re); if (it) await T(bot.equipItem(it)); }
  }
  if (S.includes('valaine')) {
    await h.legs([[3190, 3380], [3191, 3366]]);
    const d = ((await sdk.scanNearbyLocs(15)) as any[]).find(x => x.x === 3191 && x.z === 3363); if (d) { await bot.interactLoc(d, /open/i); await sdk.waitForTicks(4); }
    await bot.walkTo(3189, 3357, 1, { timeout: 20000 }); await climb({ bot, sdk, args: { level: 1, near: [3188, 3355] } });
    await sdk.waitForCondition(() => !!sdk.findNearbyNpc(/^valaine$/i), 8000).catch(() => {});
    await h.shop(/^valaine$/i, [[/^black platelegs$/i, 1]]); const pl = sdk.findInventoryItem(/black platelegs/i); if (pl) await T(bot.equipItem(pl));
    await climb({ bot, sdk, args: { level: 0 } });
  }
  if (S.includes('ge')) {
    await h.legs([[3190, 3380], [3175, 3420], [3172, 3440]]);
    await T(bot.openGE(), 20000);
    const n = Math.min(18, Math.floor((h.cnt(/^coins$/i) - 1500) / 740));
    for (const [id, q, pr] of [[556, 200, 9], [555, 60, 12], [385, n, 740]]) { const o = await bot.placeGEOffer({ item: id, side: 'buy', quantity: q, price: pr }); console.log('buy', id, q, o.message.slice(0, 60)); }
    await sdk.waitForTicks(4); console.log('collect', (await bot.collectGE()).message); await bot.closeInterface();
    await T(bot.openBank(), 30000);
    for (const it of sdk.getInventory().filter((i: any) => [386, 557, 556 + 1].includes(i.id) || (/^shark$/i.test(i.name) && i.id !== 385))) { const nm = it.name, c = it.count; await T(bot.depositItem(it, -1)); await T(bot.withdrawItem(new RegExp('^' + nm + '$', 'i'), c)); }
    await sdk.sendCloseModal(); await sdk.waitForTicks(2);
  }
  console.log('INV', h.inv(), 'equip', ((sdk.getState() as any).equipment ?? []).filter(Boolean).map((e: any) => e.name).join(','));
}, { timeout: 700_000 });
