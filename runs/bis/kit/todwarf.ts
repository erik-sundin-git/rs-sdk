import { runScript } from '../../../sdk/runner';
await runScript(async ({ bot, sdk }) => {
  const P = () => sdk.getState()!.player;
  console.log('walk1', (await bot.walkTo(3019, 3448, 3, { timeout: 150000 })).message, P().worldX, P().worldZ);
  for (let k = 0; k < 3 && P().worldZ < 9000; k++) { const l = ((await sdk.scanNearbyLocs(10)) as any[]).filter(x => x.optionsWithIndex?.some((o: any) => /climb-down/i.test(o.text))).sort((a, b) => a.distance - b.distance)[0]; console.log('lad', l?.name, l?.x, l?.z); if (!l) break; await bot.interactLoc(l, /climb-down/i); await sdk.waitForCondition(() => P().worldZ > 9000, 8000).catch(() => {}); }
  console.log('walk2', (await bot.walkTo(3012, 9815, 3, { timeout: 60000 })).message, P().worldX, P().worldZ, 'dwarves', sdk.getState()!.nearbyNpcs.filter((n: any) => /^dwarf$/i.test(n.name)).length);
}, { timeout: 280_000 });
