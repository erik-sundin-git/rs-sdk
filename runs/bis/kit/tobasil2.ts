import { runScript } from '../../../sdk/runner';
await runScript(async ({ bot, sdk }) => { const P = () => sdk.getState()!.player; console.log('walk', (await bot.walkTo(2741, 10010, 3, { timeout: 120000 })).message, P().worldX, P().worldZ, 'cock', sdk.getState()!.nearbyNpcs.filter((n: any) => /basilisk/i.test(n.name)).length); }, { timeout: 150_000 });
