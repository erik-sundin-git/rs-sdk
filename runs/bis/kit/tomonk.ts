import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk); const P = () => sdk.getState()!.player;
  await h.tele(1170, 'falador');
  console.log('walk', (await bot.walkTo(3028, 3218, 2, { timeout: 120000 })).message);
  const s = sdk.getState()!.nearbyNpcs.filter((n: any) => /seaman|captain tobias|seaman lorris|seaman thresnor/i.test(n.name)).sort((a: any, b: any) => a.distance - b.distance)[0];
  console.log('npc', s?.name, s?.optionsWithIndex?.map((o: any) => o.text).join('/'));
  if (s) { await bot.interactNpc(s, s.optionsWithIndex?.some((o: any) => /pay-fare/i.test(o.text)) ? 'Pay-fare' : 'Talk-to');
    for (let k = 0; k < 20; k++) { await sdk.waitForTicks(1); if (P().worldX < 3000 && P().worldZ < 3200) break; const d: any = sdk.getState()!.dialog; if (!d.isOpen) continue; const o = d.options.find((o: any) => /yes|karamja|ok/i.test(o.text)) ?? d.options.find((o: any) => /continue/i.test(o.text)); if (o) await sdk.sendClickDialog(o.index); } }
  await sdk.waitForCondition(() => P().worldX < 3000, 20000).catch(() => {});
  for (let k = 0; k < 3 && P().level === 1; k++) { const g = ((await sdk.scanNearbyLocs(8)) as any[]).find(l => /gangplank/i.test(l.name)); if (!g) break; await bot.interactLoc(g, /cross/i); await sdk.waitForCondition(() => P().level === 0, 8000).catch(() => {}); }
  console.log('landed', P().worldX, P().worldZ, P().level);
  console.log('walk2', (await bot.walkTo(2895, 3082, 3, { timeout: 150000 })).message, P().worldX, P().worldZ, 'monkeys', sdk.getState()!.nearbyNpcs.filter((n: any) => /^monkey$/i.test(n.name)).length);
}, { timeout: 400_000 });
