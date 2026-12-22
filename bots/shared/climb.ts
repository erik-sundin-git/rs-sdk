// env: WALK 'x,z' (ground), LEVEL target, NEAR 'x,z' preferred stairs; then optional NPC/CHOICES talk.
import { runScript } from '../../sdk/runner';
import climb from './lib/climb';
import talk from './lib/dialog';
await runScript(async ({ bot, sdk }) => {
    const args: any = { level: Number(process.env.LEVEL ?? 1) };
    if (process.env.WALK) args.walk = process.env.WALK.split(',').map(Number);
    if (process.env.NEAR) args.near = process.env.NEAR.split(',').map(Number);
    const r: any = await climb({ bot, sdk, args });
    for (const l of r.log) console.log('climb', l);
    if (process.env.NPC) {
        const t: any = await talk({ bot, sdk, args: { npc: process.env.NPC, choices: (process.env.CHOICES ?? '').split('||').filter(Boolean), timeoutMs: 40000 } });
        console.log('TALK', t.ok, t.msg ?? ''); for (const x of t.transcript ?? []) console.log('  >', x.slice(0, 180));
    }
    console.log('INV', sdk.getInventory().map(i => i.name).join(','));
}, { timeout: 150_000 });
