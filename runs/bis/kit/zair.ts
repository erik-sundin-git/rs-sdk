import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk); const P = () => sdk.getState()!.player;
  const air = () => h.cnt(/^air rune$/i);
  for (let k = 0; k < 60 && air() < 3; k++) {
    if (P().hp < P().maxHp * 0.5) { const f = sdk.findInventoryItem(/^shark$/i); if (f) await bot.eatFood(f); }
    const g = sdk.getState()!.groundItems.find((g: any) => /^air rune$/i.test(g.name) && g.distance < 12); if (g) { console.log('pick', (await bot.pickupItem(g)).message); continue; }
    const z = sdk.findNearbyNpc(/zombie/i); if (!z) { await bot.walkTo(2845, 9762, 3, { timeout: 20000 }); continue; }
    const ar = await bot.attack(z); await sdk.waitForCondition(() => !sdk.getState()!.nearbyNpcs.some((n: any) => n.index === z.index) || P().hp < P().maxHp * 0.5, 30000).catch(() => {}); await sdk.waitForTicks(2);
  }
  console.log('AIR', air(), 'hp', P().hp);
  if (air() >= 3) await h.tele(1167, 'lumbridge');
}, { timeout: 580_000 });
