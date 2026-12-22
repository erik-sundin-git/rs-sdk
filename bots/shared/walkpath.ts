// Walk a path of waypoints "x,z;x,z;..." (env PATH_PTS) in short legs, stopping if HP < 40%.
import { runScript } from '../../sdk/runner';
const PTS = (process.env.PATH_PTS ?? '').split(';').filter(Boolean).map(s => s.split(',').map(Number));
await runScript(async ({ bot, sdk }) => {
    const p = () => sdk.getState()!.player;
    for (const [x, z] of PTS) {
        if (p().hp < p().maxHp * Number(process.env.MIN_HP_FRAC ?? 0.4)) { const f = sdk.findInventoryItem(/^(trout|salmon|tuna|swordfish|lobster|shrimps)$/i); if (f) await bot.eatFood(f); else throw new Error('low hp on walk'); }
        let r = await bot.walkTo(x, z, 4);
        if (!r.success) { await sdk.waitForTicks(2); r = await bot.walkTo(x, z, 6); }
        console.log('leg', x, z, r.message, '->', p().worldX, p().worldZ, 'hp', p().hp);
        if (!r.success) throw new Error(`leg failed at ${x},${z}`);
    }
}, { timeout: 600_000 });
