// Sheep Herder: wear suit, get+wield cattle prod, herd the nearest diseased sheep into the pen gate zone (x2592-2594, z3360-3363).
import { runScript } from '../../../sdk/runner';
import { initPathfinding, getDoorAt, isTileWalkable } from '../../../sdk/pathfinding';
import * as rsmod from '../../../server/vendor/rsmod-pathfinder';
initPathfinding();
const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const okTile = (x: number, z: number) => isTileWalkable(0, x, z) && !getDoorAt(0, x, z);
// BFS for the sheep (cardinal pushes): next push direction from (sx,sz) toward the gate zone, or null.
function nextPush(sx: number, sz: number, bad: Set<string>): [number, number] | null {
    const goal = (x: number, z: number) => x >= 2592 && x <= 2594 && z >= 3360 && z <= 3363;
    const prev = new Map<string, [string, [number, number]]>(); const start = `${sx},${sz}`;
    const q: [number, number][] = [[sx, sz]]; prev.set(start, ['', [0, 0]]);
    while (q.length) {
        const [x, z] = q.shift()!;
        if (goal(x, z)) { let k = `${x},${z}`, d: [number, number] = [0, 0]; while (prev.get(k)![0] !== '') { d = prev.get(k)![1]; k = prev.get(k)![0]; } return d; }
        for (const d of DIRS) {
            const nx = x + d[0], nz = z + d[1], k = `${nx},${nz}`;
            if (prev.has(k) || nx < 2540 || nx > 2650 || nz < 3320 || nz > 3420) continue;
            if (bad.has(`${x},${z},${d[0]},${d[1]}`)) continue;
            if (!okTile(nx, nz) || !okTile(x - d[0], z - d[1])) continue;
            if (!rsmod.canTravel(0, x, z, d[0], d[1], 1, 0, rsmod.CollisionType.NORMAL)) continue;
            if (!rsmod.canTravel(0, x - d[0], z - d[1], d[0], d[1], 1, 0, rsmod.CollisionType.NORMAL)) continue; // player must touch the sheep from the stand tile
            prev.set(k, [`${x},${z}`, d]); q.push([nx, nz]);
        }
    }
    return null;
}
// WPS: 'x,z;x,z;...' route for the sheep, ending in the gate zone. Advances when the sheep reaches each point.
const WPS = (process.env.WPS ?? '2593,3361').split(';').map(t => { const [x, z] = t.split(',').map(Number); return { x, z }; });
let wi = 0; let G = WPS[0];
const MIN = Number(process.env.MINUTES ?? 5);
await runScript(async ({ bot, sdk }) => {
    for (const re of [/^plague jacket$/i, /^plague trousers$/i]) { const it = sdk.findInventoryItem(re); if (it) await bot.equipItem(it); }
    const worn = () => ((sdk.getState() as any).equipment ?? []).filter(Boolean).map((e: any) => e.name);
    if (!worn().some((n: string) => /^(cattle ?)?prod$/i.test(n))) {
        if (!sdk.findInventoryItem(/^(cattle ?)?prod$/i)) {
            await bot.walkTo(2604, 3357, 2);
            for (let k = 0; k < 10 && !sdk.findInventoryItem(/^(cattle ?)?prod$/i); k++) {
                const g = sdk.getState()!.groundItems.find((x: any) => /^(cattle ?)?prod$/i.test(x.name));
                if (g) console.log('pickup', (await bot.pickupItem(g)).message); else await sdk.waitForTicks(5);
            }
        }
        const p = sdk.findInventoryItem(/^(cattle ?)?prod$/i); if (p) console.log('wield', (await bot.equipItem(p)).message);
    }
    console.log('worn', JSON.stringify(worn()));
    const end = Date.now() + MIN * 60_000;
    const sheepList = () => sdk.getState()!.nearbyNpcs.filter((n: any) => n.optionsWithIndex?.some((o: any) => /prod/i.test(o.text)));
    const inGate = (s: any) => s.x >= 2592 && s.x <= 2594 && s.z >= 3360 && s.z <= 3363;
    const inPen = (s: any) => s.x >= 2595 && s.x <= 2609 && s.z >= 3351 && s.z <= 3364;
    let targetName: number | null = null;
    let blocked = new Set<string>(); const stuckIdx = new Set<number>();
    const jumped = () => ((sdk.getState() as any).gameMessages ?? []).filter((m: any) => /jumps over the gate/i.test(m.text)).length;
    const j0 = jumped();
    while (Date.now() < end) {
        if (jumped() > j0) { console.log('\nJUMPED into pen'); break; }
        await bot.dismissBlockingUI();
        const all = sheepList().filter((s: any) => !inPen(s) && !stuckIdx.has(s.index));
        if (!targetName) {
            const t = (process.env.SHEEP_RE ? all.filter((x: any) => new RegExp(process.env.SHEEP_RE!, 'i').test(x.name)) : all).sort((a: any, b: any) => (Math.abs(a.x - G.x) + Math.abs(a.z - G.z)) - (Math.abs(b.x - G.x) + Math.abs(b.z - G.z)))[0];
            if (!t && process.env.SEEK && !(globalThis as any).sought) { (globalThis as any).sought = 1; const [sx, sz] = process.env.SEEK.split(',').map(Number); console.log('seek', (await bot.walkTo(sx, sz, 2, { timeout: 40_000 })).message); continue; }
            if (!t) { console.log('no sheep visible', JSON.stringify(sheepList().map((s: any) => `${s.name}@${s.x},${s.z}`))); break; }
            targetName = t.index; console.log('target', t.name, t.index, t.x, t.z);
        }
        const s: any = sdk.getState()!.nearbyNpcs.find((n: any) => n.index === targetName);
        if (!s) { console.log('lost', targetName); targetName = null; await sdk.waitForTicks(3); continue; }
        if (inPen(s)) { console.log('IN PEN', targetName); targetName = null; blocked.clear(); continue; }
        if (inGate(s)) { await sdk.waitForTicks(4); continue; }
        const key = (d: number[]) => `${s.x},${s.z},${d[0]},${d[1]}`;
        let d = nextPush(s.x, s.z, blocked);
        if (!d) {
            // dislodge: any push the sheep can physically make, from a stand tile we can actually reach
            const opts = DIRS.filter(dd => !blocked.has(key(dd)) && rsmod.canTravel(0, s.x, s.z, dd[0], dd[1], 1, 0, rsmod.CollisionType.NORMAL)
                && (sdk.findPath(s.x - dd[0], s.z - dd[1], 200) as any).reachedDestination);
            if (!opts.length) { console.log('\nstuck at', s.x, s.z, '- switching sheep'); stuckIdx.add(targetName!); targetName = null; blocked.clear(); continue; }
            d = opts[Math.floor(Math.random() * opts.length)];
            console.log('\ndislodge', s.x, s.z, 'dir', d.join(','));
        }
        const stand = { x: s.x - d[0], z: s.z - d[1] };
        const me0 = sdk.getState()!.player;
        if (me0.worldX !== stand.x || me0.worldZ !== stand.z) {
            const fp: any = sdk.findPath(stand.x, stand.z, 100);
            let len = 0, px = me0.worldX, pz = me0.worldZ;
            for (const w of fp.waypoints ?? []) { len += Math.max(Math.abs(w.x - px), Math.abs(w.z - pz)); px = w.x; pz = w.z; }
            const near = Math.max(Math.abs(me0.worldX - s.x), Math.abs(me0.worldZ - s.z)) <= 2;
            if (!fp.reachedDestination || (near && len > Number(process.env.MAXWALK ?? 6))) { if (process.env.DEBUG) console.log(`\n${((Date.now() % 100000) / 1000).toFixed(1)} skip ${d.join(',')} len ${len}`); blocked.add(key(d)); continue; }
            if (len <= 10) {
                await sdk.sendWalk(stand.x, stand.z, true);
                // stop waiting as soon as we arrive OR the sheep moves (then recompute)
                await sdk.waitForCondition(st => (st.player.worldX === stand.x && st.player.worldZ === stand.z) || !st.nearbyNpcs.some((n: any) => n.index === targetName && n.x === s.x && n.z === s.z), 3000).catch(() => {});
            } else await bot.walkTo(stand.x, stand.z, 0, { timeout: 25_000 });
        }
        const me = sdk.getState()!.player;
        if (me.worldX !== stand.x || me.worldZ !== stand.z) { blocked.add(key(d)); continue; }
        const s2: any = sdk.getState()!.nearbyNpcs.find((n: any) => n.index === targetName);
        if (!s2) continue;
        if (s2.x !== s.x || s2.z !== s.z) continue; // moved: recompute and run to the new stand tile at once
        const op = s2.optionsWithIndex.find((o: any) => /prod/i.test(o.text));
        await sdk.sendInteractNpc(s2.index, op.opIndex);
        await sdk.waitForCondition(st => { const n: any = st.nearbyNpcs.find((n: any) => n.index === targetName); return !n || n.x !== s.x || n.z !== s.z; }, 4000).catch(() => {});
        const s3: any = sdk.getState()!.nearbyNpcs.find((n: any) => n.index === targetName);
        if (s3 && s3.x === s.x && s3.z === s.z) blocked.add(key(d));
        else if (s3) process.stdout.write(process.env.DEBUG ? `\n${((Date.now() % 100000) / 1000).toFixed(1)} push ${d.join(',')} -> ${s3.x},${s3.z}` : `${s3.x},${s3.z} `);
        if (sdk.getDialog()?.isOpen) { const d0: any = sdk.getDialog(); console.log('\nDIALOG', JSON.stringify(d0?.allComponents?.map((c: any) => c.text).filter(Boolean)).slice(0, 200)); await bot.dismissBlockingUI(); }
    }
    console.log('\nSHEEP', JSON.stringify(sheepList().map((s: any) => `${s.name}@${s.x},${s.z}`)), 'msgs', JSON.stringify((sdk.getState() as any).gameMessages?.slice(-3).map((m: any) => m.text)));
}, { timeout: MIN * 60_000 + 90_000 });
