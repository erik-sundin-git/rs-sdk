import { runScript } from '../../../sdk/runner';
await runScript(async ({ bot, sdk }) => {
  const P = () => sdk.getState()!.player;
  if (P().worldX < 2924 && P().worldZ > 9800) { console.log('already inside?'); }
  else { await bot.walkTo(2926, 9803, 1, { timeout: 60000 });
    const d = ((await sdk.scanNearbyLocs(6)) as any[]).find(l => l.id === 2623); console.log('door', d?.x, d?.z, d?.name);
    const key = sdk.findInventoryItem(/dusty key/i)!;
    console.log('use', (await bot.useItemOnLoc(key, d)).message?.slice(0, 60)); await sdk.waitForTicks(5);
    console.log('after', P().worldX, P().worldZ, JSON.stringify(sdk.getState()!.gameMessages.slice(-2).map((m: any) => m.text))); }
  console.log('walk2', (await bot.walkTo(Number(process.env.WX ?? 2866), Number(process.env.WZ ?? 9835), 3, { timeout: 90000 })).message, P().worldX, P().worldZ);
}, { timeout: 200_000 });
