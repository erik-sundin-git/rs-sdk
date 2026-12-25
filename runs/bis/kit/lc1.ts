// Lost City 1: Varrock bank (bank helm/staff/gloves; take sharks, knife, bronze axe, runes) -> Aubury chaos -> Lumbridge tele -> warrior -> leprechaun tree -> Shamus.
import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
const S = (process.env.STAGE ?? 'bank,aubury,tele,warrior,shamus').split(',');
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk);
  const T = <X>(p: Promise<X>, ms = 15000) => Promise.race([p, new Promise<any>(r => setTimeout(() => r({ message: 'TIMEOUT' }), ms))]);
  if (S.includes('bank')) {
    for (const e of ((sdk.getState() as any).equipment ?? []).filter((e: any) => e && /helm|staff|gauntlet/i.test(e.name))) { await sdk.sendCloseModal(); console.log('uneq', e.name, (await T(bot.unequipItem(e.name))).message?.slice(0, 30)); }
    if (!(sdk.getState() as any).bank.isOpen) await T(bot.openBank(), 30000);
    for (const it of sdk.getInventory().filter((i: any) => !/^(law rune|air rune|shark)$/i.test(i.name))) console.log('dep', it.name, (await T(bot.depositItem(it, -1))).message?.slice(0, 30));
    for (const [re, n] of [[/^shark$/i, 10], [/^knife$/i, 1], [/^bronze axe$/i, 1], [/^fire rune$/i, 100], [/^earth rune$/i, 10], [/^coins$/i, 4603], [/^slice of cake$/i, 6]] as [RegExp, number][]) console.log('wd', re.source, (await T(bot.withdrawItem(re, n))).message?.slice(0, 40));
    await sdk.sendCloseModal(); await sdk.waitForTicks(2); console.log('INV', h.inv());
  }
  if (S.includes('aubury')) { await h.legs([[3212, 3428], [3240, 3428], [3253, 3402]]); await h.shop(/^aubury$/i, [[/^chaos rune$/i, 30]]); console.log('chaos', h.cnt(/^chaos rune$/i), 'gp', h.cnt(/^coins$/i)); }
  if (S.includes('tele')) await h.tele(1167, 'lumbridge');
  if (S.includes('warrior')) { await h.legs([[3200, 3215], [3165, 3210], [3140, 3205]]); await h.say('^warrior$', ['camped here', "who's zanaris", 'if it.s hidden', "don't know either"], 40); }
  if (S.includes('shamus')) {
    const t = ((await sdk.scanNearbyLocs(15)) as any[]).find(l => l.x === 3138 && l.z === 3212); console.log('tree', t?.name, JSON.stringify(t?.optionsWithIndex?.map((o: any) => o.text)));
    await bot.interactLoc(t, /chop/i); await sdk.waitForCondition(() => !!sdk.findNearbyNpc(/shamus/i), 10000).catch(() => {});
    await h.say('^shamus$', ['not sure', 'how does it fit', 'how do i get'], 40);
  }
  console.log('INV', h.inv(), 'pos', h.p().worldX, h.p().worldZ);
}, { timeout: 500_000 });
