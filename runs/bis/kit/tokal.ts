import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk); const P = () => sdk.getState()!.player;
  const STAGE = (process.env.STAGE ?? 'go,shop,pass,burrow').split(',');
  if (STAGE.includes('go')) { if (P().worldX > 3150 && P().worldZ > 9000) await h.tele(1167, 'lumbridge');
    if (P().worldX < 3272) { console.log('walkg', (await bot.walkTo(3267, 3228, 2, { timeout: 120000 })).message);
      const gate = sdk.getState()!.nearbyLocs.find((l: any) => /gate/i.test(l.name)) as any; console.log('gate', gate?.x, gate?.z);
      if (gate) { await sdk.sendInteractLoc(gate.x, gate.z, gate.id, 1); await sdk.waitForTicks(2);
        for (let i = 0; i < 10; i++) { const d: any = sdk.getDialog(); if (!d?.isOpen) { await sdk.waitForTicks(1); continue; } const y = d.options?.find((o: any) => /yes/i.test(o.text)); await sdk.sendClickDialog(y?.index ?? 0); await sdk.waitForTicks(1); } }
      await bot.walkTo(3277, 3227, 2, { timeout: 30_000 });
      await sdk.waitForCondition(() => P().worldX >= 3268, 8000).catch(() => {}); console.log('through', P().worldX, P().worldZ); }
    console.log('walk', (await bot.walkTo(3304, 3125, 3, { timeout: 200000 })).message, P().worldX, P().worldZ); }
  if (STAGE.includes('shop')) { for (const it of sdk.getInventory().filter((i: any) => /disclaimer|uncut sapphire/i.test(i.name))) { await sdk.sendDropItem(it.slot); await sdk.waitForTicks(1); } await sdk.waitForCondition(() => !!sdk.findNearbyNpc(/^shantay$/i), 10000).catch(() => {}); const s = sdk.findNearbyNpc(/^shantay$/i); console.log('shantay', !!s);
    await bot.interactNpc(s!, 'Trade'); await sdk.waitForCondition((st: any) => st.shop?.isOpen, 15000).catch(() => {});
    console.log('stock', JSON.stringify((sdk.getState() as any).shop?.shopItems?.map((i: any) => i.name + ':' + i.count)));
    for (const [re, n] of [[/shantay pass/i, 1]] as [RegExp, number][]) console.log('buy', re.source, (await bot.buyFromShop(re, n)).message?.slice(0, 50));
    await sdk.sendCloseModal(); await sdk.waitForTicks(2); }
  if (STAGE.includes('pass')) { const l = ((await sdk.scanNearbyLocs(12)) as any[]).find(x => /shantay pass/i.test(x.name)); console.log('passloc', l?.x, l?.z, (l?.optionsWithIndex ?? []).map((o: any) => o.text).join('/'));
    for (let t = 0; t < 3 && l && P().worldZ >= 3116; t++) { await bot.interactLoc(l, /go-through/i); await sdk.waitForTicks(3);
      for (let k = 0; k < 10; k++) { const d: any = sdk.getState()!.dialog; if (!d.isOpen) { await sdk.waitForTicks(1); if (P().worldZ < 3116) break; continue; }
        console.log('  dlg', (d.allComponents ?? []).map((c: any) => c.text).filter(Boolean).join(' | ').slice(0, 150));
        const o = d.options.find((o: any) => /yes|continue|proceed/i.test(o.text)); if (o) await sdk.sendClickDialog(o.index); await sdk.waitForTicks(2); }
      console.log('  try', t, P().worldX, P().worldZ, JSON.stringify(sdk.getState()!.gameMessages.slice(-2).map((m: any) => m.text))); }
    console.log('after pass', P().worldX, P().worldZ); }
  if (STAGE.includes('burrow')) { console.log('walk2', (await bot.walkTo(3228, 3110, 2, { timeout: 120000 })).message, P().worldX, P().worldZ);
    const e = ((await sdk.scanNearbyLocs(8)) as any[]).filter(x => x.id === 3827 || /tunnel|entrance|burrow/i.test(x.name)); console.log('ent', e.map(x => `${x.name}@${x.x},${x.z}:${x.id}`).join(' '));
    const r = sdk.findInventoryItem(/^rope$/i); if (r && e[0]) { console.log('rope', (await bot.useItemOnLoc(r, e[0])).message?.slice(0, 40)); await sdk.waitForTicks(3); }
    const e2 = ((await sdk.scanNearbyLocs(8)) as any[]).find(x => x.x === e[0]?.x && x.z === e[0]?.z); console.log('e2', e2?.name, (e2?.optionsWithIndex ?? []).map((o: any) => o.text).join('/'));
    if (e2) { await bot.interactLoc(e2, (e2.optionsWithIndex?.[0]?.text) ? new RegExp(e2.optionsWithIndex[0].text, 'i') : /climb/i); await sdk.waitForCondition(() => P().worldZ > 9000, 8000).catch(() => {}); }
    console.log('IN', P().worldX, P().worldZ, P().level, 'kalph', sdk.getState()!.nearbyNpcs.filter((n: any) => /kalphite/i.test(n.name)).length); }
}, { timeout: 400_000 });
