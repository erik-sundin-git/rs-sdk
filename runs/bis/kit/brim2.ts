// Pay Saniboch, enter Brimhaven dungeon, then walk to TX,TZ handling vines/stones/logs/stairs by interacting with the obstacle nearest the path frontier.
import { runScript } from '../../../sdk/runner';
await runScript(async ({ bot, sdk }) => {
  const P = () => sdk.getState()!.player;
  const TX = Number(process.env.TX ?? 2735), TZ = Number(process.env.TZ ?? 9486);
  if (!sdk.getInventory().some((i: any) => /axe$/i.test(i.name) && !/pickaxe/i.test(i.name)) && !((sdk.getState() as any).equipment ?? []).some((e: any) => e && /axe$/i.test(e.name))) { console.log('PREFLIGHT: no axe for the vines - fetch one first'); return; }
  if (P().worldZ < 9000) {
    const s = sdk.findNearbyNpc(/saniboch/i)!; await bot.interactNpc(s, 'Pay');
    for (let k = 0; k < 12; k++) { await sdk.waitForTicks(1); const d: any = sdk.getState()!.dialog; if (!d.isOpen) continue; const o = d.options.find((o: any) => /875 coins|ok/i.test(o.text)) ?? d.options.find((o: any) => /continue/i.test(o.text)); if (o) await sdk.sendClickDialog(o.index); }
    await bot.dismissBlockingUI();
    const t = ((await sdk.scanNearbyLocs(10)) as any[]).filter(l => l.optionsWithIndex?.some((o: any) => /chop|enter/i.test(o.text)) && /tree|entrance/i.test(l.name)).sort((a, b) => a.distance - b.distance);
    console.log('trees', t.slice(0, 3).map(l => `${l.name}@${l.x},${l.z}:${l.optionsWithIndex.map((o: any) => o.text).join('/')}`).join(' '));
    if (t[0]) { await bot.interactLoc(t[0], new RegExp(t[0].optionsWithIndex[0].text, 'i')); await sdk.waitForCondition(() => P().worldZ > 9000, 10000).catch(() => {}); }
    console.log('in', P().worldX, P().worldZ, JSON.stringify(sdk.getState()!.gameMessages.slice(-2).map((m: any) => m.text)));
    if (P().worldZ < 9000) return;
  }
  const used = new Set<string>();
  for (let step = 0; step < 30; step++) {
    if (P().hp < P().maxHp * 0.5) { const f = sdk.findInventoryItem(/^shark$/i); if (f) await bot.eatFood(f); }
    const w = await bot.walkTo(TX, TZ, 3, { timeout: 60000 });
    const p = P(); console.log('step', step, p.worldX, p.worldZ, p.level, w.message.slice(0, 90));
    if (Math.hypot(p.worldX - TX, p.worldZ - TZ) <= 4) { console.log('ARRIVED'); return; }
    const m = /stops \d+ tiles short at \((\d+), (\d+)\)/.exec(w.message); const fx = m ? Number(m[1]) : p.worldX, fz = m ? Number(m[2]) : p.worldZ;
    if (m && Math.hypot(p.worldX - fx, p.worldZ - fz) > 3) await bot.walkTo(fx, fz, 1, { timeout: 60000 });
    const obs = ((await sdk.scanNearbyLocs(Number(process.env.R ?? 25))) as any[]).filter(l => /vine|stepping|stone|log|pipe|stair|ladder/i.test(l.name) && l.optionsWithIndex?.length && !used.has(`${l.x},${l.z}`)).sort((a, b) => Math.hypot(a.x - fx, a.z - fz) - Math.hypot(b.x - fx, b.z - fz));
    console.log('  obs', obs.slice(0, 4).map(l => `${l.name}@${l.x},${l.z}:${l.optionsWithIndex.map((o: any) => o.text).join('/')}`).join(' '));
    const o = obs[0]; if (!o) { console.log('no obstacle'); return; }
    const before = `${P().worldX},${P().worldZ},${P().level}`;
    const r = await bot.interactLoc(o, new RegExp(o.optionsWithIndex[0].text, 'i')); 
    await sdk.waitForCondition(() => `${P().worldX},${P().worldZ},${P().level}` !== before, 15000).catch(() => {}); await sdk.waitForTicks(4);
    const tries = (globalThis as any).__t ??= {}; const key = `${o.x},${o.z}`; tries[key] = (tries[key] ?? 0) + 1;
    const moved = Math.abs(P().worldX - Number(before.split(',')[0])) + Math.abs(P().worldZ - Number(before.split(',')[1])) >= 2 || String(P().level) !== before.split(',')[2];
    if (moved || tries[key] >= 5) used.add(key);
    console.log('  used', o.name, o.x, o.z, '->', P().worldX, P().worldZ, P().level, r.message?.slice(0, 40), JSON.stringify(sdk.getState()!.gameMessages.slice(-1).map((x: any) => x.text)));
  }
}, { timeout: 500_000 });
