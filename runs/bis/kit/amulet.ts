// Amulet of strength (melee BiS neck), own-made: ruby (Ardougne gem merchant) + wool (Aemad) -> GE cosmics + bank pickaxe -> Lumbridge tele, Al Kharid toll,
// mine gold, Dommik mould, furnace bar + ruby amulet, string, Enchant Lvl-3, wear. STAGE list: ruby,ge,mine,craft
import { runScript } from '../../../sdk/runner';
await runScript(async ({ bot, sdk }) => {
  const p = () => sdk.getState()!.player;
  const cnt = (re: RegExp) => sdk.getInventory().filter(i => re.test(i.name)).reduce((a, i) => a + i.count, 0);
  const near = (x: number, z: number, d = 1) => Math.hypot(p().worldX - x, p().worldZ - z) <= d;
  const msg = (n = 2) => ((sdk.getState() as any).gameMessages ?? []).slice(-n).map((m: any) => m.text).join(' | ').slice(0, 160);
  const legs = async (all: number[][]) => { let bi = 0; all.forEach((q, i) => { if (Math.hypot(p().worldX - q[0], p().worldZ - q[1]) < Math.hypot(p().worldX - all[bi][0], p().worldZ - all[bi][1])) bi = i; }); for (const [x, z] of all.slice(bi)) { if (near(x, z, 4)) continue; const r = await bot.walkTo(x, z, 2, { timeout: 150_000 }); console.log('leg', x, z, r.message.slice(0, 40), p().worldX, p().worldZ); if (!near(x, z, 10)) throw new Error(`LEG FAIL ${x},${z}`); } };
  const tele = async (id: number, name: string) => { const x0 = p().worldX, z0 = p().worldZ; for (let t = 0; t < 3 && Math.hypot(p().worldX - x0, p().worldZ - z0) <= 30; t++) { await sdk.waitForTicks(2); await sdk.sendClickComponent(id); await sdk.waitForCondition(() => Math.hypot(p().worldX - x0, p().worldZ - z0) > 30, 8000).catch(() => {}); } console.log('TELE', name, p().worldX, p().worldZ); if (Math.hypot(p().worldX - x0, p().worldZ - z0) <= 30) throw new Error('TELE FAIL ' + name); };
  const wield = async (re: RegExp) => { const s = sdk.findInventoryItem(re); if (s) { await bot.equipItem(s); await sdk.waitForTicks(1); } };
  const shop = async (npcRe: RegExp, buys: [RegExp, number][]) => {
    const n = sdk.getState()!.nearbyNpcs.find((x: any) => npcRe.test(x.name)) as any; console.log('shop npc', n?.name, n?.x, n?.z); if (!n) throw new Error('NO SHOP NPC ' + npcRe.source);
    for (let k = 0; k < 4 && !(sdk.getState() as any).shop?.isOpen; k++) { await bot.interactNpc(n, 'Trade'); await sdk.waitForCondition(s => (s as any).shop?.isOpen, 15000).catch(() => {}); }
    for (const [re, q] of buys) { for (let k = 0; k < q * 2 && cnt(re) < q; k++) { const c0 = cnt(re); await bot.buyFromShop(re, 1); if (cnt(re) === c0) { console.log('cannot buy', re.source); break; } } console.log('have', re.source, cnt(re)); }
    await bot.closeShop();
  };
  const S = (process.env.STAGE ?? 'ruby,ge,mine,craft').split(',');
  if (S.includes('ruby')) {
    await legs([[2667, 3305]]); await shop(/^gem merchant$/i, [[/^ruby$/i, 1]]);
    if (!cnt(/^ball of wool$/i)) { await legs([[2640, 3300], [2614, 3296]]); await shop(/^aemad$/i, [[/^ball of wool$/i, 1]]); }
    if (!cnt(/^ruby$/i) || !cnt(/^ball of wool$/i)) throw new Error('MISSING ruby/wool');
  }
  if (S.includes('ge')) {
    await wield(/^staff of fire$/i); await tele(1164, 'varrock');
    await legs([[3180, 3450], [3164, 3487]]);
    if (!cnt(/^cosmic rune$/i)) { await bot.openGE(); const m: any = await sdk.getMarketItems('cosmic rune'); const it = (m.items ?? m).find((i: any) => i.name.toLowerCase() === 'cosmic rune'); const ask = it?.ask ?? it?.lowestAsk; console.log('cosmic ask', ask);
      if (ask && ask < 2000) console.log('buy', (await bot.placeGEOffer({ item: 564, side: 'buy', quantity: 5, price: Math.ceil(ask * 1.3) })).message.slice(0, 50));
      await sdk.waitForTicks(5); console.log('collect', (await bot.collectGE()).message); await bot.closeInterface(); }
    if (!cnt(/pickaxe/i)) { await bot.openBank(); for (const it of sdk.getInventory().filter(i => /^(bronze arrow|bread|cake|2\/3 cake|spade|bucket|picture|book|warrant|a small key|a scruffy note|gas mask)$/i.test(i.name))) await bot.depositItem(it, -1); console.log('wd', ((await bot.withdrawItem(/bronze pickaxe/i, 1).catch((e: any) => ({ message: String(e) }))) as any).message.slice(0, 40)); await bot.closeBank(); }
    console.log('GE done cosmic', cnt(/^cosmic rune$/i), 'pick', cnt(/pickaxe/i)); if (!cnt(/^cosmic rune$/i) || !cnt(/pickaxe/i)) throw new Error('MISSING cosmic/pickaxe');
  }
  if (S.includes('mine')) {
    if (p().worldX < 3268) {
      await wield(/^staff of air$/i); if (!near(3222, 3218, 30)) await tele(1167, 'lumbridge');
      await legs([[3240, 3226], [3267, 3228]]);
      const gate = sdk.getState()!.nearbyLocs.find((l: any) => /gate/i.test(l.name)) as any; if (gate) { await sdk.sendInteractLoc(gate.x, gate.z, gate.id, 1); await sdk.waitForTicks(2);
        for (let i = 0; i < 10; i++) { const d: any = sdk.getDialog(); if (!d?.isOpen) { await sdk.waitForTicks(1); continue; } const y = d.options?.find((o: any) => /yes/i.test(o.text)); await sdk.sendClickDialog(y?.index ?? 0); await sdk.waitForTicks(1); } }
      await bot.walkTo(3277, 3227, 2, { timeout: 30_000 }); console.log('past gate', p().worldX, p().worldZ); if (p().worldX < 3268) throw new Error('TOLL FAIL');
    }
    await legs([[3290, 3250], [3297, 3285]]);
    for (let k = 0; k < 12 && !cnt(/^gold ore$/i); k++) { const r = sdk.findNearbyLoc(/^gold rocks?$/i, { reachable: true } as any) ?? sdk.findNearbyLoc(/gold/i); if (!r) { console.log('no gold rock'); await sdk.waitForTicks(10); continue; } const m = await bot.mineRock(r); if (k < 2) console.log('mine', m.message?.slice(0, 50)); }
    console.log('GOLD', cnt(/^gold ore$/i)); if (!cnt(/^gold ore$/i)) throw new Error('NO GOLD');
  }
  if (S.includes('craft')) {
    if (!cnt(/^amulet mould$/i)) { await legs([[3303, 3250], [3300, 3210], [3320, 3196]]); await shop(/^dommik$/i, [[/^amulet mould$/i, 1]]); }
    await legs([[3300, 3210], [3289, 3200], [3274, 3186]]);
    const f = sdk.findNearbyLoc(/furnace/i, { withOption: /smelt/i } as any) ?? sdk.findNearbyLoc(/furnace/i); const ore = sdk.findInventoryItem(/^gold ore$/i);
    if (f && ore) { await sdk.sendUseItemOnLoc(ore.slot, f.x, f.z, f.id); await sdk.waitForCondition(s => s.inventory.some((i: any) => /^gold bar$/i.test(i.name)), 15000).catch(() => {}); }
    await bot.dismissBlockingUI(); console.log('BAR', cnt(/^gold bar$/i), msg()); if (!cnt(/^gold bar$/i)) throw new Error('NO BAR');
    const cj = await bot.craftJewelry({ product: 'amulet', gem: 'ruby' }); console.log('craft', cj.success, cj.message?.slice(0, 60));
    const st = await bot.stringAmulet(/ruby amulet/i); console.log('string', st.success, st.message?.slice(0, 60));
    await wield(/^staff of fire$/i);
    const en = await bot.enchantItem(/ruby amulet/i, 3); console.log('enchant', en.success, en.message?.slice(0, 60));
    const a = sdk.findInventoryItem(/amulet of strength/i); if (a) await bot.equipItem(a);
    console.log('EQ', JSON.stringify(((sdk.getState() as any).equipment ?? []).map((e: any) => e?.name).filter(Boolean)));
  }
}, { timeout: 1_500_000 });
