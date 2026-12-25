// Brimhaven dungeon ordered route to the bronze dragons. Each hop: if the next waypoint is reachable, skip the obstacle.
import { runScript } from '../../../sdk/runner';
await runScript(async ({ bot, sdk }) => {
  const P = () => sdk.getState()!.player;
  const hops: [string, number, number][] = JSON.parse(process.env.HOPS ?? '[["pipe",2655,9571],["stone",2649,9561],["vine",2673,9499],["log",2683,9506],["vine",2694,9482]]');
  const goal = [Number(process.env.TX ?? 2731), Number(process.env.TZ ?? 9486)];
  const eat = async () => { if (P().hp < P().maxHp * 0.5) { const f = sdk.findInventoryItem(/^shark$/i); if (f) await bot.eatFood(f); } };
  for (const [kind, x, z] of hops) {
    const g = await bot.walkTo(goal[0], goal[1], 3, { timeout: 60000 }); if (g.success) { console.log('ARRIVED'); return; }
    for (let t = 0; t < 5; t++) {
      await eat();
      const w = await bot.walkTo(x, z, 2, { timeout: 60000 });
      const loc = ((await sdk.scanNearbyLocs(14)) as any[]).filter(l => l.x === x && l.z === z || (Math.abs(l.x - x) <= 1 && Math.abs(l.z - z) <= 1 && new RegExp(kind, 'i').test(l.name))).find(l => l.optionsWithIndex?.length);
      console.log(kind, x, z, 'walk', w.message.slice(0, 50), 'at', P().worldX, P().worldZ, 'loc', loc?.name, loc?.optionsWithIndex?.map((o: any) => o.text).join('/'));
      if (!loc) break;
      const b = `${P().worldX},${P().worldZ}`;
      await bot.interactLoc(loc, new RegExp(loc.optionsWithIndex[0].text, 'i'));
      await sdk.waitForCondition(() => `${P().worldX},${P().worldZ}` !== b, 15000).catch(() => {}); await sdk.waitForTicks(6);
      console.log('  ->', P().worldX, P().worldZ, JSON.stringify(sdk.getState()!.gameMessages.slice(-1).map((m: any) => m.text)));
      const last = sdk.getState()!.gameMessages.slice(-3).map((m: any) => m.text).join(' ');
      if (/hack your way|safely cross|make it across|squeeze|climb|you walk carefully/i.test(last) && !/fall|lose your footing/i.test(last)) break;
      if (`${P().worldX},${P().worldZ}` !== b && !/fall|lose your footing|try to chop/i.test(last)) break;
    }
  }
  const g = await bot.walkTo(goal[0], goal[1], 3, { timeout: 60000 }); console.log(g.success ? 'ARRIVED' : 'FAIL ' + g.message.slice(0, 100), P().worldX, P().worldZ);
}, { timeout: 590_000 });
