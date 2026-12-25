// shared helpers for crest scripts
import talk from '../../../bots/shared/lib/dialog';
export const mk = (bot: any, sdk: any) => {
  const p = () => sdk.getState()!.player;
  const cnt = (re: RegExp) => sdk.getInventory().filter((i: any) => re.test(i.name)).reduce((a: number, i: any) => a + i.count, 0);
  const near = (x: number, z: number, d = 4) => Math.hypot(p().worldX - x, p().worldZ - z) <= d;
  const legs = async (all: number[][]) => { let bi = 0; all.forEach((q, i) => { if (Math.hypot(p().worldX - q[0], p().worldZ - q[1]) < Math.hypot(p().worldX - all[bi][0], p().worldZ - all[bi][1])) bi = i; }); for (const [x, z] of all.slice(bi)) { if (near(x, z)) continue; if (p().hp < 55 && sdk.findInventoryItem(/^shark$/i)) { await bot.eatFood(/^shark$/i); } const r = await bot.walkTo(x, z, 2, { timeout: 120_000 }); console.log('leg', x, z, r.message.slice(0, 40), p().worldX, p().worldZ, 'hp', p().hp); if (!near(x, z, 10)) throw new Error(`LEG FAIL ${x},${z}`); } };
  const shop = async (npcRe: RegExp, buys: [RegExp, number][], opt = 'Trade') => {
    const n = sdk.getState()!.nearbyNpcs.find((x: any) => npcRe.test(x.name)) as any; console.log('shop npc', n?.name); if (!n) throw new Error('NO SHOP NPC ' + npcRe.source);
    for (let k = 0; k < 4 && !(sdk.getState() as any).shop?.isOpen; k++) { await bot.interactNpc(n, opt); await sdk.waitForCondition((s: any) => s.shop?.isOpen, 15000).catch(() => {}); }
    console.log('stock', ((sdk.getState() as any).shop?.shopItems ?? []).map((i: any) => `${i.name}x${i.count}`).join(', ').slice(0, 400));
    for (const [re, q] of buys) { for (let k = 0; k < q * 2 && cnt(re) < q; k++) { const c0 = cnt(re); const want = q - c0; await bot.buyFromShop(re, want >= 10 ? 10 : want >= 5 ? 5 : 1); if (cnt(re) === c0) { console.log('cannot buy', re.source); break; } } console.log('have', re.source, cnt(re)); }
    await sdk.sendCloseModal(); await sdk.waitForTicks(2);
  };
  const DEST: Record<number, [number, number]> = { 1164: [3213, 3424], 1167: [3221, 3218], 1170: [2965, 3379], 1174: [2757, 3478], 1540: [2661, 3301] };
  const tele = async (id: number, name: string) => { const dd = DEST[id]; if (dd && Math.hypot(p().worldX - dd[0], p().worldZ - dd[1]) < 25 && p().worldZ < 6000) { console.log('TELE skip (already at)', name); return; } await bot.dismissBlockingUI(); const x0 = p().worldX, z0 = p().worldZ; for (let t = 0; t < 3 && Math.hypot(p().worldX - x0, p().worldZ - z0) <= 30; t++) { await sdk.waitForTicks(2); await sdk.sendClickComponent(id); await sdk.waitForCondition(() => Math.hypot(p().worldX - x0, p().worldZ - z0) > 30, 8000).catch(() => {}); } console.log('TELE', name, p().worldX, p().worldZ); if (Math.hypot(p().worldX - x0, p().worldZ - z0) <= 30) throw new Error('TELE FAIL ' + name); };
  const say = async (npc: string, choices: string[], max = 60) => { const t: any = await talk({ bot, sdk, args: { npc, choices, maxSteps: max, timeoutMs: 150_000 } }); for (const l of (t.transcript ?? [])) console.log('  >', l.slice(0, 160)); return t; };
  const bank = async (dep: RegExp | null, wd: [RegExp, number][]) => { await bot.openBank(); await sdk.waitForCondition((s: any) => s.bank.isOpen, 30000).catch(() => {}); if (dep) for (const it of sdk.getInventory().filter((i: any) => dep.test(i.name))) await bot.depositItem(it, -1); for (const [re, n] of wd) console.log('wd', re.source, (await bot.withdrawItem(re, n)).message?.slice(0, 50)); await sdk.sendCloseModal(); await sdk.waitForTicks(2); };
  const inv = () => sdk.getInventory().map((i: any) => `${i.name}x${i.count}`).join(', ');
  return { p, cnt, near, legs, shop, tele, say, bank, inv };
};
