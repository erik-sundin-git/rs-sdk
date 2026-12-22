// CLI dialog driver. env: NPC (regex), CHOICES ('||'-separated regexes, preference order), WALK 'x,z', ONCE=1
import { runScript } from '../../sdk/runner';
import talk from './lib/dialog';
await runScript(async ({ bot, sdk }) => {
    const args: any = { npc: process.env.NPC, choices: (process.env.CHOICES ?? '').split('||').filter(Boolean), once: !!process.env.ONCE, timeoutMs: 40_000 };
    if (process.env.WALK) args.walk = process.env.WALK.split(',').map(Number);
    const r: any = await talk({ bot, sdk, args });
    console.log('TALK', r.ok, r.msg ?? '', r.options ? JSON.stringify(r.options) : '');
    for (const t of r.transcript ?? []) console.log('  >', t.slice(0, 200));
    console.log('INV', sdk.getInventory().map(i => `${i.name}x${i.count}`).join(', '));
    console.log('MSG', JSON.stringify((sdk.getState() as any).gameMessages?.slice(-3).map((m: any) => m.text)));
}, { timeout: 90_000 });
