// Lost City 3 (Entrana dungeon, unarmed): zombies -> bronze axe; dramen tree -> tree spirit (punch); branch -> staff; Lumbridge tele; shed.
import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
const S = (process.env.STAGE ?? 'axe,spirit,branch,out,shed').split(',');
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk);
  const FOOD = /^(shark|slice of cake|2\/3 cake|cake|chocolate slice)$/i;
  const msgs = () => ((sdk.getState() as any).gameMessages ?? []).slice(-2).map((x: any) => x.text);
  const bail = async (why: string) => { console.log('BAIL', why); await bot.dismissBlockingUI(); for (let k = 0; k < 3 && h.p().worldZ > 9000; k++) { await sdk.sendClickComponent(1167); await sdk.waitForCondition(() => h.p().worldZ < 9000, 12000).catch(() => {}); } throw new Error('bailed: ' + why); };
  const eat = async () => { if (h.p().hp < 50) { if (!sdk.findInventoryItem(FOOD)) { if (h.p().hp < 30) await bail('no food'); } else await bot.eatFood(FOOD); } };
  const fight = async (re: RegExp, until: () => boolean, ms: number) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms && !until()) {
      await eat();
      const n = sdk.findNearbyNpc(re); if (!n) { await sdk.waitForTicks(2); continue; }
      await bot.attack(n);
      const t1 = Date.now();
      while (Date.now() - t1 < 25000 && !until() && sdk.getState()!.nearbyNpcs.some((x: any) => x.index === (n as any).index)) { await eat(); await sdk.waitForTicks(2); }
    }
  };
  if (S.includes('axe')) {
    await h.legs([[2835, 9770], [2845, 9762]]);
    const t0 = Date.now();
    while (!h.cnt(/bronze axe/i) && Date.now() - t0 < 180_000) {
      const g = sdk.findGroundItem(/bronze axe/i); if (g) { await bot.pickupItem(g); await sdk.waitForTicks(2); continue; }
      await fight(/^zombie$/i, () => !!sdk.findGroundItem(/bronze axe/i), 30000);
    }
    console.log('AXE', h.cnt(/bronze axe/i), 'hp', h.p().hp); if (!h.cnt(/bronze axe/i)) await bail('no axe');
  }
  if (S.includes('spirit')) {
    await h.legs([[2855, 9745], [2859, 9737]]);
    const tree = ((await sdk.scanNearbyLocs(10)) as any[]).find(l => /dramen/i.test(l.name)); console.log('tree', tree?.x, tree?.z, JSON.stringify(tree?.optionsWithIndex?.map((o: any) => o.text)));
    await bot.interactLoc(tree, /chop/i); await sdk.waitForCondition(() => !!sdk.findNearbyNpc(/tree spirit/i), 10000).catch(() => {});
    console.log('spirit', !!sdk.findNearbyNpc(/tree spirit/i), JSON.stringify(msgs()));
    if (sdk.findNearbyNpc(/tree spirit/i)) await fight(/tree spirit/i, () => !sdk.findNearbyNpc(/tree spirit/i), 300_000);
    console.log('spirit gone', !sdk.findNearbyNpc(/tree spirit/i), 'hp', h.p().hp, 'food', sdk.getInventory().filter((i: any) => FOOD.test(i.name)).length, JSON.stringify(msgs()));
  }
  if (S.includes('branch')) {
    for (let k = 0; k < 4 && !h.cnt(/dramen branch/i); k++) { const tree = ((await sdk.scanNearbyLocs(10)) as any[]).find(l => /dramen/i.test(l.name)); await bot.interactLoc(tree, /chop/i); await sdk.waitForCondition(() => h.cnt(/dramen branch/i) > 0 || !!sdk.findNearbyNpc(/tree spirit/i), 20000).catch(() => {}); if (sdk.findNearbyNpc(/tree spirit/i)) await fight(/tree spirit/i, () => !sdk.findNearbyNpc(/tree spirit/i), 300_000); }
    const kn = sdk.findInventoryItem(/^knife$/i), br = sdk.findInventoryItem(/dramen branch/i);
    if (kn && br) { await sdk.sendUseItemOnItem(kn.slot, br.slot); await sdk.waitForTicks(4); await h.say('', [/staff/i as any], 10).catch(() => {}); }
    for (let k = 0; k < 10 && h.cnt(/dramen branch/i) < Number(process.env.EXTRA ?? 3); k++) { const tree = ((await sdk.scanNearbyLocs(10)) as any[]).find(l => /dramen/i.test(l.name)); if (!tree) break; const n0 = h.cnt(/dramen branch/i); await bot.interactLoc(tree, /chop/i); await sdk.waitForCondition(() => h.cnt(/dramen branch/i) > n0, 15000).catch(() => {}); }
    console.log('STAFF', h.cnt(/dramen staff/i), 'branch', h.cnt(/dramen branch/i), JSON.stringify(msgs()));
  }
  if (S.includes('out')) { await bot.dismissBlockingUI(); await h.tele(1167, 'lumbridge'); }
  if (S.includes('shed')) {
    const st = sdk.findInventoryItem(/dramen staff/i); if (st) await bot.equipItem(st);
    await h.legs([[3222, 3200], [3205, 3175], [3202, 3170]]);
    const d = ((await sdk.scanNearbyLocs(6)) as any[]).find(l => l.x === 3202 && l.z === 3169) ?? ((await sdk.scanNearbyLocs(6)) as any[]).find(l => /door/i.test(l.name));
    await bot.interactLoc(d, /open/i); await sdk.waitForCondition(() => h.p().worldZ > 9000, 15000).catch(() => {});
    await sdk.waitForTicks(4); await bot.dismissBlockingUI();
    console.log('ZANARIS', h.p().worldX, h.p().worldZ, JSON.stringify(msgs()));
  }
  console.log('INV', h.inv(), 'hp', h.p().hp);
}, { timeout: 900_000 });
