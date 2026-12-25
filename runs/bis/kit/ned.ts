import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk); const P = () => sdk.getState()!.player;
  if (P().worldX < 3000 || P().worldZ > 3400 || P().worldZ < 3200) await h.tele(1167, 'lumbridge');
  console.log('walk', (await bot.walkTo(3099, 3257, 3, { timeout: 120000 })).message, P().worldX, P().worldZ);
  const ned = sdk.findNearbyNpc(/^ned$/i); console.log('ned', !!ned); if (!ned) return;
  await bot.talkTo(ned); const seen = new Set<string>();
  for (let k = 0; k < 25; k++) { await sdk.waitForTicks(1); const d: any = sdk.getState()!.dialog; if (!d.isOpen) { if (k > 5) break; continue; }
    const txt = (d.allComponents ?? []).map((c: any) => c.text).filter(Boolean).join(' | '); if (!seen.has(txt)) { console.log('  >', txt.slice(0, 160)); seen.add(txt); }
    const o = d.options.find((o: any) => /rope/i.test(o.text) && !/wool|no/i.test(o.text)) ?? d.options.find((o: any) => /okay|yes|please|i have the money|here/i.test(o.text)) ?? d.options.find((o: any) => /continue/i.test(o.text)); if (o) await sdk.sendClickDialog(o.index); }
  await bot.dismissBlockingUI();
  console.log('ROPE', sdk.getInventory().filter((i: any) => /^rope$/i.test(i.name)).length);
}, { timeout: 200_000 });
