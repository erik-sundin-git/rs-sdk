// Ardougne -> bank (dramen staff, earth runes) -> Lumbridge tele -> shed -> Zanaris -> Chaeldar task.
import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk);
  const T = <X>(p: Promise<X>, ms = 15000) => Promise.race([p, new Promise<any>(r => setTimeout(() => r({ message: 'TIMEOUT' }), ms))]);
  const msgs = () => ((sdk.getState() as any).gameMessages ?? []).slice(-2).map((x: any) => x.text);
  const inZ = () => h.p().worldX > 3150 && h.p().worldX < 3300 && h.p().worldZ > 9450 && h.p().worldZ < 9700;
  if (!inZ()) {
    if (!h.cnt(/dramen staff/i)) {
      if (Math.hypot(h.p().worldX - 2655, h.p().worldZ - 3290) < 60) await h.legs([[2670, 3310], [2655, 3290], [2654, 3285]]); else { await h.tele(1167, 'lumbridge'); console.log('draynor', (await bot.walkTo(3093, 3244, 2, { timeout: 90000 })).message); }
      await T(bot.openBank(), 30000);
      for (const it of sdk.getInventory().filter((i: any) => /^staff of fire$|bones|hide|^bear fur|^raw bear|^dragonfire shield$|^rope$|disclaimer/i.test(i.name))) await T(bot.depositItem(it, -1));
      console.log('wd', (await T(bot.withdrawItem(/dramen staff/i, 1))).message?.slice(0, 30), (await T(bot.withdrawItem(/^earth rune$/i, 20))).message?.slice(0, 30));
      await sdk.sendCloseModal(); await sdk.waitForTicks(2);
    }
    if (!(h.p().worldX > 3180 && h.p().worldX < 3240 && h.p().worldZ > 3150 && h.p().worldZ < 3240)) await h.tele(1167, 'lumbridge');
    const st = sdk.findInventoryItem(/dramen staff/i); if (st) await bot.equipItem(st);
    await h.legs([[3222, 3200], [3205, 3175], [3202, 3170]]);
    const d = ((await sdk.scanNearbyLocs(6)) as any[]).find(l => l.x === 3202 && l.z === 3169);
    await bot.interactLoc(d, /open/i); await sdk.waitForCondition(() => inZ(), 15000).catch(() => {});
    console.log('zanaris', h.p().worldX, h.p().worldZ, JSON.stringify(msgs()));
  }
  const sw = sdk.findInventoryItem(/adamant longsword/i); if (sw) await bot.equipItem(sw);
  await h.legs([[3212, 9555]]);
  await sdk.waitForCondition(() => !!sdk.findNearbyNpc(/^chaeldar$/i), 8000).catch(() => {});
  const t: any = await h.say('^chaeldar$', ['another assignment', 'okay, great'], 40);
  console.log('TASK', (t.transcript ?? []).filter((l: string) => /task|hunt|kill/i.test(l)).join(' || ').slice(0, 300));
  console.log('INV', h.inv());
}, { timeout: 400_000 });
