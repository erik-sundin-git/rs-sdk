// Lost City 2: drop axe -> Betty chaos -> Entrana monk -> boat -> cave ladder (2820,3374) + cave monk -> dungeon.
import { runScript } from '../../../sdk/runner';
import { mk } from './lib_crest';
const S = (process.env.STAGE ?? 'drop,betty,boat,cave').split(',');
await runScript(async ({ bot, sdk }) => {
  const h = mk(bot, sdk);
  if (S.includes('drop')) { const a = sdk.findInventoryItem(/axe/i); if (a) { await sdk.sendDropItem(a.slot); await sdk.waitForTicks(2); } }
  if (S.includes('betty')) { await h.legs([[3100, 3240], [3050, 3250], [3014, 3258]]); await h.shop(/^betty$/i, [[/^chaos rune$/i, 30], [/^mind rune$/i, 30]]); console.log('chaos', h.cnt(/^chaos rune$/i), 'mind', h.cnt(/^mind rune$/i), 'gp', h.cnt(/^coins$/i)); }
  if (S.includes('boat')) {
    await h.legs([[3030, 3240], [3045, 3236]]);
    await h.say('^monk of entrana$', ['ready to go'], 40);
    await sdk.waitForCondition(() => h.p().worldX < 2900, 30000).catch(() => {}); await sdk.waitForTicks(3);
    console.log('arrived', h.p().worldX, h.p().worldZ, h.p().level);
    for (let k = 0; k < 3 && h.p().level === 1; k++) { const g = ((await sdk.scanNearbyLocs(10)) as any[]).find(l => /gangplank/i.test(l.name)); if (g) { await bot.interactLoc(g, g.optionsWithIndex?.[0]?.text); await sdk.waitForCondition(() => h.p().level === 0, 8000).catch(() => {}); } }
    console.log('ashore', h.p().worldX, h.p().worldZ, h.p().level);
  }
  if (S.includes('cave')) {
    await h.legs([[2830, 3350], [2822, 3372]]);
    await h.say('^cave monk$', ['risk i will have to take'], 30);
    await sdk.waitForCondition(() => h.p().worldZ > 9000, 10000).catch(() => {});
    if (h.p().worldZ < 9000) { const l = ((await sdk.scanNearbyLocs(6)) as any[]).find(x => /ladder/i.test(x.name)); if (l) { await bot.interactLoc(l, /climb-down/i); await sdk.waitForTicks(3); await h.say('', ['risk i will have to take'], 30); await sdk.waitForCondition(() => h.p().worldZ > 9000, 10000).catch(() => {}); } }
    console.log('dungeon', h.p().worldX, h.p().worldZ, 'prayer', sdk.getSkill('prayer')?.level);
  }
  console.log('INV', h.inv());
}, { timeout: 500_000 });
