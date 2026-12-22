// Ernest lever maze: bookcase -> ladder -> sequence -> oil can -> back -> exit secret room.
import { runScript } from '../../../sdk/runner';
const SEQ = 'A,B,4to7,D,4to5,5to8,A,B,5to8,5to6,3to6,E,F,2to3,1to2,C,1to2,2to3,E,2to3,2to5,5to8,8to9'.split(',');
const DOOR_ID: Record<string, number> = { '1to2': 137, '2to3': 138, '4to5': 139, '5to6': 140, '8to9': 141, '2to5': 142, '3to6': 143, '4to7': 144, '5to8': 145 };
const LEVER_ID: Record<string, number> = { A: 146, B: 147, C: 148, D: 149, E: 150, F: 151 };
await runScript(async ({ bot, sdk }) => {
    const p = () => sdk.getState()!.player;
    const loc = async (id: number) => ((await sdk.scanNearbyLocs(30)) as any[]).find((l: any) => l.id === id);
    const msg = () => ((sdk.getState() as any).gameMessages ?? []).map((m: any) => m.text).filter((t: string) => !/Paaaa/.test(t)).slice(-1)[0];
    if (p().worldZ < 9000) {
        console.log('to bookcase', (await bot.walkTo(3098, 3358, 1, { timeout: 60_000 })).message, p().worldX, p().worldZ);
        const bc = await loc(155) ?? await loc(156);
        console.log('bookcase', (await bot.interactLoc(bc, bc.optionsWithIndex?.[0]?.text ?? 'Search')).message); await sdk.waitForTicks(4); await bot.dismissBlockingUI();
        console.log('in secret', p().worldX, p().worldZ, msg());
        const lt = await loc(133);
        console.log('ladder down', (await bot.interactLoc(lt, lt.optionsWithIndex?.[0]?.text ?? 'Climb-down')).message);
        await sdk.waitForCondition(() => p().worldZ > 9000, 8000).catch(() => {});
        console.log('basement', p().worldX, p().worldZ);
        if (p().worldZ < 9000) return;
    }
    if (!process.env.SKIP_SEQ) for (const step of SEQ) {
        if (LEVER_ID[step]) {
            const l = await loc(LEVER_ID[step]);
            const r = await bot.interactLoc(l, 'Pull'); await sdk.waitForTicks(2);
            console.log(step, r.message, '|', msg(), '@', p().worldX, p().worldZ);
        } else {
            const d = await loc(DOOR_ID[step]);
            const x0 = p().worldX, z0 = p().worldZ;
            const r = await bot.interactLoc(d, 'Open');
            await sdk.waitForCondition(() => Math.abs(p().worldX - x0) + Math.abs(p().worldZ - z0) >= 1 && (Math.abs(p().worldX - d.x) + Math.abs(p().worldZ - d.z) <= 1), 6000).catch(() => {});
            await sdk.waitForTicks(2);
            console.log(step, r.message, '|', msg(), '@', p().worldX, p().worldZ);
            if (/locked/i.test(msg() ?? '')) { console.log('ABORT: door locked'); return; }
        }
    }
    await bot.walkTo(3092, 9755, 1);
    for (let k = 0; k < 6; k++) { const g = sdk.getState()!.groundItems.find((i: any) => /oil can/i.test(i.name)); if (g) { console.log('oil', (await bot.pickupItem(g)).message); break; } await sdk.waitForTicks(2); }
    console.log('have oil', !!sdk.findInventoryItem(/oil can/i));
}, { timeout: 400_000 });
