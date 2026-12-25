// Run recorder (learnings/run-tracking-plan.md). Read-only: polls the gateway's /status, /state and /chat?system=1.
// It never connects to the game, so it is safe next to any controller script.
//   bun bots/shared/runlog.ts <bot> [--run <dir>]       # record (leave running under nohup; pid in <runDir>/runlog.pid)
//   bun bots/shared/runlog.ts <bot> --calibrate         # after a real logout (+5 min API cache): anchor segments from hiscore rows
//   bun bots/shared/runlog.ts <bot> --label "<text>"     # label event at the current tick (e.g. quest name, manual milestone)
// Files in bots/<bot>/<run>/ (default run/): meta.json, events.jsonl, state.json.
// Times: within one unbroken client connection, account charged ticks = segment offset + state.tick.
// Offsets come from anchors (--calibrate) or are estimated by chaining segments (+6 relog ticks each).
import { existsSync, readFileSync, writeFileSync, appendFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { BIS, matches } from './bis-items';

const args = process.argv.slice(2);
const bot = args[0];
if (!bot) { console.error('usage: runlog.ts <bot> [--run dir] [--calibrate | --label text]'); process.exit(2); }
const opt = (k: string) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const root = join(import.meta.dir, '..', bot);
const runDir = join(root, opt('--run') ?? 'run');
mkdirSync(runDir, { recursive: true });
const env = Object.fromEntries(readFileSync(join(root, 'bot.env'), 'utf-8').split('\n').filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const HOST = `https://${env.SERVER ?? 'rs-sdk.maxbittker.com'}`;
const PW = encodeURIComponent(env.PASSWORD ?? '');
const POLL_MS = 10_000, SNAP_MS = 5 * 60_000, TICK_MS = 400;
const SKILLS = ['Attack', 'Defence', 'Strength', 'Hitpoints', 'Ranged', 'Prayer', 'Magic', 'Cooking', 'Woodcutting', 'Fletching', 'Fishing', 'Firemaking', 'Crafting', 'Smithing', 'Mining', 'Herblore', 'Agility', 'Thieving', 'Slayer', null, 'Runecraft'];

const metaPath = join(runDir, 'meta.json'), evPath = join(runDir, 'events.jsonl'), stPath = join(runDir, 'state.json');
if (!existsSync(metaPath)) writeFileSync(metaPath, JSON.stringify({ runId: `${bot}-${opt('--run') ?? 'run'}`, bot, category: process.env.CATEGORY ?? 'bis', tickMs: TICK_MS, startCharged: Number(process.env.START_CHARGED ?? 0), recorderStarted: new Date().toISOString(), notes: process.env.NOTES ?? '' }, null, 2));
type St = { seg: number; segStartTick: number; segStartWall: number; lastTick: number; lastWall: number; seen: string[]; owned: string[]; bisDone: string[]; levels: Record<string, number>; bank: { id: number; name: string; count?: number }[]; lastSnap: number; onlineMs: number; bankWall?: number; lastXp?: number; lastXpWall?: number; activity?: Record<string, number>; goneSince?: Record<string, number>; lost?: string[]; unattended?: number; xpBy?: Record<string, number>; lastPos?: number[] };
const st: St = existsSync(stPath) ? JSON.parse(readFileSync(stPath, 'utf-8')) : { seg: 0, segStartTick: -1, segStartWall: 0, lastTick: -1, lastWall: 0, seen: [], owned: [], bisDone: [], levels: {}, bank: [], lastSnap: 0, onlineMs: 0 };
const save = () => writeFileSync(stPath, JSON.stringify(st));
const ev = (type: string, tick: number | null, extra: Record<string, unknown> = {}) => { const e = { wall: new Date().toISOString(), seg: st.seg, tick, type, ...extra }; appendFileSync(evPath, JSON.stringify(e) + '\n'); console.log(JSON.stringify(e)); };
const get = async (path: string) => { try { const r = await fetch(HOST + path, { signal: AbortSignal.timeout(8000) }); return r.ok ? await r.json() : null; } catch { return null; } };

if (args.includes('--label')) {
  const s = (await get(`/state/${bot}?password=${PW}`))?.state;
  ev('label', s?.tick ?? null, { text: opt('--label') });
  process.exit(0);
}

if (args.includes('--calibrate')) {
  // A skill row's playtime is the charged tick of its last level-up, written at a regular logout.
  // For each skill whose last recorded level event matches the row's level: offset = row.playtime - event.tick.
  const events = readFileSync(evPath, 'utf-8').trim().split('\n').map(l => JSON.parse(l));
  const lastLevel: Record<string, any> = {};
  for (const e of events) if (e.type === 'level' && e.tick != null) lastLevel[e.skill] = e;
  for (const [skill, e] of Object.entries(lastLevel)) {
    const cat = SKILLS.indexOf(skill) + 1; if (cat <= 0) continue;
    const row = (await get(`/api/hiscores?player=${bot.toLowerCase()}&category=${cat}&limit=1`))?.player;
    if (!row) { console.log('no row', skill); continue; }
    if (row.level !== e.level) { console.log(`skip ${skill}: row level ${row.level} != event level ${e.level} (levelled since, or not saved yet)`); continue; }
    const offset = row.playtime - e.tick;
    console.log(`anchor ${skill} seg ${e.seg}: row ${row.playtime} - tick ${e.tick} = offset ${offset}`);
    appendFileSync(evPath, JSON.stringify({ wall: new Date().toISOString(), seg: e.seg, tick: e.tick, type: 'anchor', skill, rowPlaytime: row.playtime, rowLevel: row.level, offset }) + '\n');
  }
  process.exit(0);
}

writeFileSync(join(runDir, 'runlog.pid'), String(process.pid));
console.log(`runlog ${bot} -> ${runDir}`);
const seen = new Set(st.seen);
for (;;) {
  const now = Date.now();
  const status = await get(`/status/${bot}`);
  const sres = status?.status === 'active' && status?.inGame ? await get(`/state/${bot}?password=${PW}`) : null;
  const s = sres?.state;
  if (s && typeof s.tick === 'number' && (sres.stateAge ?? 0) < 30_000) {
    const tick: number = s.tick;
    // Segment: a tick reset, or wall time running >30 s ahead of ticks (client was gone), starts a new one.
    const drift = st.lastTick >= 0 ? (now - st.lastWall) - (tick - st.lastTick) * TICK_MS : 0;
    const sameSeg = !(st.lastTick < 0 || tick < st.lastTick || drift > 30_000); const tickDelta = st.lastTick >= 0 ? tick - st.lastTick : 0;
    if (st.lastTick < 0 || tick < st.lastTick || drift > 30_000) {
      if (st.lastTick >= 0) ev('seg_end', st.lastTick, { reason: tick < st.lastTick ? 'tick reset' : `gap ${Math.round(drift / 1000)}s` });
      st.seg += st.lastTick >= 0 ? 1 : 0; st.segStartTick = tick; st.segStartWall = now;
      ev('seg_start', tick, { pos: [s.player?.worldX, s.player?.worldZ] });
    } else st.onlineMs += now - st.lastWall;
    st.lastTick = tick; st.lastWall = now;

    // Levels from the skills array (exact level numbers; the level-up message has none).
    const lv: Record<string, number> = {}; for (const k of s.skills ?? []) lv[k.name] = k.baseLevel ?? k.level;

    // Activity time: weight each poll interval (ticks) by what the bot did in it, from XP gains + movement.
    {
      const xpBy: Record<string, number> = {}; for (const k of s.skills ?? []) xpBy[k.name] = k.experience ?? 0;
      const pos = [s.player?.worldX ?? 0, s.player?.worldZ ?? 0];
      const dt = st.xpBy && st.lastPos && st.activity !== undefined && sameSeg ? tickDelta : 0;
      if (dt > 0 && dt < 200) {
        const g = (k: string) => (xpBy[k] ?? 0) - (st.xpBy![k] ?? 0);
        const moved = Math.max(Math.abs(pos[0] - st.lastPos![0]), Math.abs(pos[1] - st.lastPos![1]));
        let cat = 'idle';
        if (g('Thieving') > 0) cat = 'money:thieving';
        else if (g('Slayer') > 0) cat = 'slayer';
        else if (['Attack', 'Strength', 'Defence', 'Ranged', 'Hitpoints'].some(k => g(k) > 0)) cat = 'combat';
        else if (g('Magic') > 0) cat = 'magic';
        else if (['Woodcutting', 'Fishing', 'Mining'].some(k => g(k) > 0)) cat = 'gather';
        else if (['Fletching', 'Crafting', 'Smithing', 'Cooking', 'Firemaking', 'Herblore', 'Runecraft'].some(k => g(k) > 0)) cat = 'craft';
        else if (['Agility', 'Prayer'].some(k => g(k) > 0)) cat = 'skill:other';
        else if (s.bank?.isOpen || s.shop?.isOpen || s.ge?.isOpen) cat = 'bank/shop';
        else if (s.player?.isDead) cat = 'dead';
        else if (moved > 30) cat = 'teleport';
        else if (moved > 0) cat = 'travel';
        else if (s.dialog?.isOpen) cat = 'dialog';
        st.activity![cat] = (st.activity![cat] ?? 0) + dt;
      }
      // Unattended: charged ticks while no controller is attached (agent paused, usage limit, between scripts).
      if (sameSeg && tickDelta > 0 && tickDelta < 200 && Array.isArray(status?.controllers) && status.controllers.length === 0) st.unattended = (st.unattended ?? 0) + tickDelta;
      st.activity ??= {}; st.xpBy = xpBy; st.lastPos = pos;
    }
    // Game messages (type 0) from /chat (500 deep) plus state.gameMessages; dedupe by tick|text.
    const chat = (await get(`/chat/${bot}?system=1&password=${PW}`))?.messages ?? [];
    const msgs = [...chat, ...(s.gameMessages ?? [])].filter((m: any) => m && (m.type === 0 || m.type === undefined) && typeof m.tick === 'number' && m.tick >= st.segStartTick && m.tick <= tick);
    for (const m of msgs.sort((a: any, b: any) => a.tick - b.tick)) {
      const key = `${st.seg}|${m.tick}|${m.text}`; if (seen.has(key)) continue; seen.add(key); st.seen.push(key);
      if (/Quest complete!/i.test(m.text)) ev('quest', m.tick, { text: m.text });
      else if (/Oh dear you are dead!/i.test(m.text)) ev('death', m.tick);
      else { const mm = m.text.match(/advanced (?:a|an) (\w+) level/i); if (mm) { const sk = mm[1][0].toUpperCase() + mm[1].slice(1).toLowerCase(); ev('level', m.tick, { skill: sk, level: lv[sk] ?? null }); } }
    }
    if (st.seen.length > 3000) st.seen = st.seen.slice(-2000);
    // Level changes the messages missed (e.g. gateway restart): record without an exact tick.
    for (const [k, v] of Object.entries(lv)) { if (st.levels[k] != null && v > st.levels[k] && !msgs.some((m: any) => new RegExp(`advanced (a|an) ${k} level`, 'i').test(m.text))) ev('level', tick, { skill: k, level: v, approx: true }); st.levels[k] = v; }

    // Ownership: equipment + inventory + last seen bank contents.
    if (s.bank?.isOpen && Array.isArray(s.bank.items)) { st.bank = s.bank.items.filter((i: any) => i?.name).map((i: any) => ({ id: i.id, name: i.name, count: i.count })); st.bankWall = now; }
    const owned = [...(s.equipment ?? []), ...(s.inventory ?? []), ...st.bank].filter((i: any) => i?.name);
    for (const [style, targets] of Object.entries(BIS)) {
      for (const t of targets) {
        const key = `${style}:${t.item}`;
        if (!st.owned.includes(key) && owned.some((i: any) => matches(t, i))) { st.owned.push(key); ev('item', tick, { style, slot: t.slot, item: t.item, preexisting: st.lastSnap === 0 }); }
      }
      if (!st.bisDone.includes(style) && targets.every(t => st.owned.includes(`${style}:${t.item}`))) { st.bisDone.push(style); ev('milestone', tick, { id: `bis:${style}` }); }
    }
    // Held now vs ever owned: an ever-owned item missing from equipment+inventory+last-seen bank for 5 min counts as lost
    // (debounced: a bank open/close between polls can briefly hide an item). Regaining it clears the flag.
    const held: string[] = [];
    st.goneSince ??= {}; st.lost ??= [];
    for (const [style, targets] of Object.entries(BIS)) for (const t of targets) {
      const key = `${style}:${t.item}`; if (!st.owned.includes(key)) continue;
      if (owned.some((i: any) => matches(t, i))) { held.push(key); delete st.goneSince[key];
        if (st.lost.includes(key)) { st.lost = st.lost.filter(k => k !== key); ev('item_regained', tick, { style, item: t.item }); } }
      else { st.goneSince[key] ??= now; if (!st.lost.includes(key) && now - st.goneSince[key] >= 300_000) { st.lost.push(key); ev('item_lost', tick, { style, item: t.item }); } }
    }
    if (!st.bisDone.includes('all') && ['melee', 'ranged', 'magic'].every(x => st.bisDone.includes(x))) { st.bisDone.push('all'); ev('milestone', tick, { id: 'bis:all' }); }

    const PRAYERS = ['Thick Skin','Burst of Strength','Clarity of Thought','Rock Skin','Superhuman Strength','Improved Reflexes','Rapid Restore','Rapid Heal','Protect Item','Steel Skin','Ultimate Strength','Incredible Reflexes','Protect from Magic','Protect from Missiles','Protect from Melee'];
    // live.json: one overwritten snapshot for coordination (lead, driver, user). Read-only, no game connection needed.
    const xpTot = (s.skills ?? []).reduce((a: number, k: any) => a + (k.experience ?? 0), 0);
    if (st.lastXp == null || xpTot !== st.lastXp) { st.lastXp = xpTot; st.lastXpWall = now; }
    const FOOD = /^(shark|lobster|swordfish|monkfish|tuna|salmon|trout|bass|cake|2\/3 cake|slice of cake|bread|meat pizza|.*pie|karambwan|manta ray|sea turtle)$/i;
    const inv = (s.inventory ?? []).filter((i: any) => i?.name);
    const sum = (arr: any[], re: RegExp) => arr.filter((i: any) => re.test(i.name)).reduce((a: number, i: any) => a + (i.count ?? 1), 0);
    let script = '';
    try { script = Bun.spawnSync(['pgrep', '-af', 'bun']).stdout.toString().split('\n').filter(l => /^\d+ bun /.test(l) && l.includes(bot) && !/runlog|playtime|cli\.ts|tracker|runreport|chat\.ts|autologout/.test(l)).map(l => l.replace(/^\d+ bun /, '')).filter((x, i, arr) => arr.indexOf(x) === i).join(' ; '); } catch {}
    const missing: string[] = [];
    for (const [style, targets] of Object.entries(BIS)) for (const t of targets) if (!st.owned.includes(`${style}:${t.item}`)) missing.push(`${style}:${t.item}`);
    const p = s.player ?? {};
    try { writeFileSync(join(runDir, 'live.json'), JSON.stringify({
      updated: new Date(now).toISOString(), tick, stateAgeMs: sres.stateAge ?? null, controllers: status?.controllers?.length ?? null, script: script || null,
      idleSec: Math.round((now - (st.lastXpWall ?? now)) / 1000),
      pos: [p.worldX, p.worldZ, p.level], hp: [p.hp, p.maxHp], prayer: (s.skills ?? []).find((k: any) => k.name === 'Prayer')?.level ?? null,
      inCombat: p.combat?.inCombat ?? null, deaths: p.respawnCount ?? null, lastDeathTick: p.lastDeathTick ?? null, skulled: s.isSkulled ?? null,
      prayerPoints: s.prayers?.prayerPoints ?? null, prayersOn: (Array.isArray(s.prayers?.activePrayers) ? s.prayers.activePrayers : []).flatMap((on: boolean, i: number) => on ? [PRAYERS[i] ?? `#${i}`] : []),
      equipment: (s.equipment ?? []).filter((i: any) => i?.name).map((i: any) => i.name),
      inv: { free: 28 - inv.length, coins: sum(inv, /^coins$/i), food: sum(inv, FOOD), items: inv.map((i: any) => (i.count ?? 1) > 1 ? `${i.name} x${i.count}` : i.name) },
      bank: { seenAt: st.bankWall ? new Date(st.bankWall).toISOString() : null, coins: sum(st.bank, /^coins$/i), food: sum(st.bank, FOOD),
              items: st.bank.map(i => (i.count ?? 1) > 1 ? `${i.name} x${i.count}` : i.name) },
      activityTicks: st.activity ?? {}, unattendedTicks: st.unattended ?? 0, levels: lv, bis: { owned: st.owned, held, lost: st.lost ?? [], missing, missingNow: [...missing, ...(st.lost ?? [])], done: st.bisDone },
      recentMessages: (s.gameMessages ?? []).filter((m: any) => m?.type === 0 && !m.sender).slice(-8).map((m: any) => ({ type: m.type, text: m.text, sender: m.sender ?? '', tick: m.tick })),
    }, null, 1)); } catch (e) { console.error('live.json failed:', e); }

    if (now - st.lastSnap >= SNAP_MS) {
      const coins = (s.inventory ?? []).filter((i: any) => /^coins$/i.test(i?.name)).reduce((a: number, i: any) => a + i.count, 0);
      const total = Object.values(lv).reduce((a, b) => a + b, 0);
      ev('snapshot', tick, { total, levels: lv, xp: Object.fromEntries((s.skills ?? []).map((k: any) => [k.name, k.experience])), coins, bankCoins: st.bank.filter(i => /^coins$/i.test(i.name)).reduce((a, i) => a + (i.count ?? 0), 0), pos: [s.player?.worldX, s.player?.worldZ, s.player?.level], ownedBis: st.owned.length, onlineMs: st.onlineMs, activity: st.activity ?? {}, unattended: st.unattended ?? 0 });
      st.lastSnap = now;
    }
    save();
  }
  await Bun.sleep(POLL_MS);
}
