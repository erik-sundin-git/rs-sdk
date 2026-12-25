import { runScript } from '../../../sdk/runner';
await runScript(async ({ bot, sdk }) => {
  const P = () => sdk.getState()!.player;
  const STAGE = (process.env.STAGE ?? 'jailer,jail,velrak').split(',');
  if (STAGE.includes('jailer') && !sdk.findInventoryItem(/jail key/i)) {
    console.log('walk', (await bot.walkTo(2933, 9697, 3, { timeout: 90000 })).message, P().worldX, P().worldZ);
    for (let k = 0; k < 6 && !sdk.findInventoryItem(/jail key/i); k++) {
      const g = sdk.findGroundItem(/jail key/i); if (g) { console.log('pick', (await bot.pickupItem(g)).message); continue; }
      const j = sdk.findNearbyNpc(/^jailer$/i); if (!j) { await sdk.waitForTicks(5); continue; }
      const r = await bot.attack(j); console.log('atk', r.message?.slice(0, 50));
      await sdk.waitForCondition(() => !sdk.findNearbyNpc(/^jailer$/i) || !!sdk.findGroundItem(/jail key/i) || P().hp < P().maxHp * 0.5, 40000).catch(() => {});
      if (P().hp < P().maxHp * 0.5) { const f = sdk.findInventoryItem(/^shark$/i); if (f) await bot.eatFood(f); }
      await sdk.waitForTicks(2);
    }
    console.log('KEY', !!sdk.findInventoryItem(/jail key/i));
  }
  if (STAGE.includes('jail')) {
    const locs = (await sdk.scanNearbyLocs(15)) as any[];
    const d = locs.filter(l => /door|gate/i.test(l.name)).sort((a, b) => a.distance - b.distance);
    console.log('doors', d.slice(0, 5).map(l => `${l.name}@${l.x},${l.z}:${l.id}`).join(' '));
    const v = sdk.findNearbyNpc(/velrak/i); console.log('velrak', v?.x, v?.z, v?.reachable);
    const key = sdk.findInventoryItem(/jail key/i);
    if (key && v && !v.reachable) { const door = d.sort((a, b) => Math.hypot(a.x - v.x, a.z - v.z) - Math.hypot(b.x - v.x, b.z - v.z))[0]; console.log('use', door.name, door.x, door.z, (await bot.useItemOnLoc(key, door)).message?.slice(0, 50)); await sdk.waitForTicks(3); }
  }
  if (STAGE.includes('velrak')) {
    const v = sdk.findNearbyNpc(/velrak/i); if (!v) { console.log('no velrak'); return; }
    await bot.talkTo(v);
    for (let k = 0; k < 15; k++) { await sdk.waitForTicks(1); const dl: any = sdk.getState()!.dialog; if (!dl.isOpen) { if (k > 3) break; continue; }
      const o = dl.options.find((o: any) => /anywhere good|yes please/i.test(o.text)) ?? dl.options.find((o: any) => /continue/i.test(o.text)); if (o) await sdk.sendClickDialog(o.index); }
    await bot.dismissBlockingUI();
    console.log('DUSTY', !!sdk.findInventoryItem(/dusty key/i), P().worldX, P().worldZ);
  }
}, { timeout: 280_000 });
