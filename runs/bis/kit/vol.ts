// Zanaris -> Ardougne tele -> Barnaby -> Brimhaven -> Karamja volcano -> dungeon (lesser demons).
import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
const S = (process.env.STAGE ?? 'tele,boat,walk,down').split(',');
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk);
  if (S.includes('tele') && h.p().worldX > 2700) await h.tele(1540, 'ardougne');
  if (S.includes('boat') && h.p().worldX < 2700) {
    await h.legs([[2662, 3300], [2675, 3280], [2681, 3275]]);
    await h.say('^captain barnaby$', ['journey', 'search away', 'yes', 'ok', 'brimhaven'], 40);
    await sdk.waitForCondition(() => h.p().worldX > 2740, 20000).catch(() => {});
    for (let k = 0; k < 3 && h.p().level === 1; k++) { const g = ((await sdk.scanNearbyLocs(8)) as any[]).find(l => /gangplank/i.test(l.name)); if (!g) break; await bot.interactLoc(g, g.optionsWithIndex?.[0]?.text ?? 'Cross'); await sdk.waitForCondition(() => h.p().level === 0, 8000).catch(() => {}); }
    console.log('landed', h.p().worldX, h.p().worldZ, h.p().level);
  }
  if (S.includes('walk')) await h.legs([[2790, 3210], [2820, 3190], [2845, 3175], [2856, 3170]]);
  if (S.includes('down')) {
    const l = ((await sdk.scanNearbyLocs(10)) as any[]).filter(x => x.optionsWithIndex?.some((o: any) => /climb-down|climb down/i.test(o.text)));
    console.log('entr', JSON.stringify(l.map(x => [x.name, x.x, x.z])));
    if (l[0]) { await bot.interactLoc(l[0], /climb.down/i); await sdk.waitForCondition(() => h.p().worldZ > 9000, 10000).catch(() => {}); }
    console.log('down', h.p().worldX, h.p().worldZ);
  }
}, { timeout: 400_000 });
