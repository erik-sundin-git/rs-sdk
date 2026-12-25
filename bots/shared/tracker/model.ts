// Tracker model: run discovery, comparisons, splits, deltas, gold splits, best possible time.
// Styles and targets come from bis-items.ts; nothing here hardcodes counts.
import { existsSync, readdirSync } from 'fs';
import { join } from 'path';
import { BIS } from '../bis-items';
import { loadRun, type Run } from '../runcore';
import { GATES, xpForLevel } from './world';

export const STYLES = Object.keys(BIS) as (keyof typeof BIS)[];
export const TARGETS: { style: string; item: string; slot: string }[] = STYLES.flatMap(s => BIS[s].map(t => ({ style: s, item: t.item, slot: t.slot })));

export type Time = { ticks: number; mark: string };
/** '<=' (upper bound) and '~' (backfilled) never count as best-ever or gold; '*' estimates do. */
export const countable = (t?: Time | null): t is Time => !!t && (t.mark === '' || t.mark === '*');
const MARK_RANK: Record<string, number> = { '': 0, '*': 1, '~': 2, '<=': 3 };
export const worseMark = (...m: string[]) => m.reduce((a, b) => ((MARK_RANK[b] ?? 0) > (MARK_RANK[a] ?? 0) ? b : a), '');

/** Every bots/<bot>/run* dir with a meta.json in the given category (default bis). */
export function discoverRuns(botsDir: string, category = 'bis'): Run[] {
  const out: Run[] = [];
  if (!existsSync(botsDir)) return out;
  for (const bot of readdirSync(botsDir)) {
    const bd = join(botsDir, bot);
    let subs: string[] = []; try { subs = readdirSync(bd).filter(d => /^run/.test(d)); } catch { continue; }
    for (const d of subs) {
      const dir = join(bd, d);
      if (!existsSync(join(dir, 'meta.json'))) continue;
      try { const r = loadRun(dir); if ((r.meta.category ?? 'bis') === category) out.push(r); } catch { /* unreadable meta */ }
    }
  }
  return out;
}

export function itemTime(run: Run, style: string, item: string): Time | null {
  const r = run.rows.get(`item:${style}:${item}`); return r ? { ticks: r.ticks, mark: r.mark } : null;
}

/** A style split = when its last target was first owned (max of item times; mark of that item). Falls back
 * to the bis:<style> milestone row (e.g. a '~' backfill) when item rows are missing. */
export function styleTime(run: Run, style: string): Time | null {
  const items = BIS[style as keyof typeof BIS].map(t => itemTime(run, style, t.item));
  if (items.every(Boolean)) {
    const max = Math.max(...items.map(t => t!.ticks));
    return { ticks: max, mark: worseMark(...items.filter(t => t!.ticks === max).map(t => t!.mark)) };
  }
  const m = run.rows.get(`bis:${style}`); return m ? { ticks: m.ticks, mark: m.mark } : null;
}

export function totalTime(run: Run): Time | null {
  const st = STYLES.map(s => styleTime(run, s));
  if (st.every(Boolean)) { const max = Math.max(...st.map(t => t!.ticks)); return { ticks: max, mark: worseMark(...st.filter(t => t!.ticks === max).map(t => t!.mark)) }; }
  const m = run.rows.get('bis:all'); return m ? { ticks: m.ticks, mark: m.mark } : null;
}

export type SplitId = string; // 'melee' | 'ranged' | 'magic' | 'total' | 'item:<style>:<item>'
export function splitTime(run: Run, id: SplitId): Time | null {
  if (id === 'total') return totalTime(run);
  if (id.startsWith('item:')) { const [, s, i] = id.split(':'); return itemTime(run, s, i); }
  return styleTime(run, id);
}
export const STYLE_SPLITS: SplitId[] = [...STYLES, 'total'];
export const ITEM_SPLITS: SplitId[] = TARGETS.map(t => `item:${t.style}:${t.item}`);

export type Comparison = { kind: 'fastest' } | { kind: 'best' } | { kind: 'run'; name: string } | { kind: 'none' };
export const runKey = (r: Run) => r.dir;

/** Runs other than `cur`: never compare a run against itself. */
export const others = (runs: Run[], cur: Run) => runs.filter(r => runKey(r) !== runKey(cur));

/** Fastest other run by total; if none finished, the other run with the most splits (then items) done. */
export function fastestRun(runs: Run[], cur: Run): { run: Run; finished: boolean } | null {
  const o = others(runs, cur); if (!o.length) return null;
  const fin = o.map(r => ({ r, t: totalTime(r) })).filter(x => x.t).sort((a, b) => a.t!.ticks - b.t!.ticks);
  if (fin.length) return { run: fin[0].r, finished: true };
  const score = (r: Run) => STYLES.filter(s => styleTime(r, s)).length * 1000 + ITEM_SPLITS.filter(id => splitTime(r, id)).length;
  const best = [...o].sort((a, b) => score(b) - score(a) || (b.nowRow?.ticks ?? 0) - (a.nowRow?.ticks ?? 0))[0];
  return { run: best, finished: false };
}

/** Best countable time for a split among `pool`. */
export function bestOf(pool: Run[], id: SplitId): Time | null {
  let best: Time | null = null;
  for (const r of pool) { const t = splitTime(r, id); if (countable(t) && (!best || t.ticks < best.ticks)) best = t; }
  return best;
}

export type ResolvedComparison = { label: string; time: (id: SplitId) => Time | null; run?: Run };
export function resolveComparison(c: Comparison, runs: Run[], cur: Run): ResolvedComparison | null {
  const o = others(runs, cur);
  if (!o.length || c.kind === 'none') return null;
  if (c.kind === 'best') return { label: 'best splits (other runs)', time: id => bestOf(o, id) };
  let run: Run | undefined; let suffix = '';
  if (c.kind === 'run') run = o.find(r => r.name === c.name);
  else { const f = fastestRun(runs, cur); if (f) { run = f.run; suffix = f.finished ? ' (fastest)' : ' (unfinished)'; } }
  if (!run) return null;
  const r = run;
  return { label: `${r.name}${r.meta.kind ? ` [${r.meta.kind}]` : ''}${suffix}`, time: id => splitTime(r, id), run: r };
}

export function comparisonCycle(runs: Run[], cur: Run): Comparison[] {
  return [{ kind: 'fastest' }, { kind: 'best' }, ...others(runs, cur).map(r => ({ kind: 'run' as const, name: r.name })), { kind: 'none' }];
}

export type SplitRow = {
  id: SplitId; label: string; cur: Time | null; cmp: Time | null;
  delta: Time | null; live: boolean; gold: boolean; bestEver: Time | null;
};

/** nowTicks: the current run's in-game time (for live deltas). */
export function splitRows(runs: Run[], cur: Run, cmp: ResolvedComparison | null, ids: SplitId[], nowTicks: number | null): SplitRow[] {
  const o = others(runs, cur);
  return ids.map(id => {
    const c = splitTime(cur, id), k = cmp?.time(id) ?? null;
    const prevBest = bestOf(o, id);
    const gold = countable(c) && !!prevBest && c.ticks < prevBest.ticks;
    const bestEver = countable(c) && (!prevBest || c.ticks < prevBest.ticks) ? c : prevBest;
    let delta: Time | null = null, live = false;
    if (c && k) delta = { ticks: c.ticks - k.ticks, mark: worseMark(c.mark, k.mark) };
    else if (!c && k && nowTicks != null && nowTicks > k.ticks) { delta = { ticks: nowTicks - k.ticks, mark: k.mark }; live = true; }
    return { id, label: labelOf(id), cur: c, cmp: k, delta, live, gold, bestEver };
  });
}

export function labelOf(id: SplitId) {
  if (id === 'total') return 'Total';
  if (id.startsWith('item:')) { const [, s, i] = id.split(':'); return `${s[0].toUpperCase()}${s.slice(1, 3)} ${i.replace(/_/g, ' ')}`; }
  return id[0].toUpperCase() + id.slice(1);
}

/** Sort style rows by the comparison run's order; splits the current run completed go to their real place. */
export function orderRows(rows: SplitRow[]): SplitRow[] {
  const key = (r: SplitRow) => r.id === 'total' ? Infinity : (r.cur?.ticks ?? r.cmp?.ticks ?? Number.MAX_SAFE_INTEGER - 1);
  return [...rows].sort((a, b) => key(a) - key(b));
}

/** Latest of the best-ever (any run incl. current, countable only) style times. */
export function bestPossible(runs: Run[]): number | null {
  const per = STYLES.map(s => bestOf(runs, s));
  return per.every(Boolean) ? Math.max(...per.map(t => t!.ticks)) : null;
}

/** For the current run: latest of now, its own finished style times, and best-ever of other runs for unfinished styles. */
export function bestRemaining(runs: Run[], cur: Run, nowTicks: number | null): number | null {
  const o = others(runs, cur);
  let m = nowTicks ?? 0;
  for (const s of STYLES) {
    const c = styleTime(cur, s);
    if (c) { m = Math.max(m, c.ticks); continue; }
    const b = bestOf(o, s); if (!b) return null;
    m = Math.max(m, b.ticks);
  }
  return m;
}

/** Projected finish = comparison total + the delta of the latest completed split (null if unknown). */
export function projected(rows: SplitRow[], cmpTotal: Time | null): number | null {
  if (!cmpTotal) return null;
  const done = rows.filter(r => r.id !== 'total' && r.cur && r.delta && !r.live).sort((a, b) => b.cur!.ticks - a.cur!.ticks)[0];
  const liveRow = rows.filter(r => r.live && r.delta).sort((a, b) => b.delta!.ticks - a.delta!.ticks)[0];
  const d = Math.max(done?.delta?.ticks ?? -Infinity, liveRow?.delta?.ticks ?? -Infinity);
  return Number.isFinite(d) ? cmpTotal.ticks + d : null;
}

export function missingTargets(run: Run): string[] {
  return TARGETS.filter(t => !run.rows.has(`item:${t.style}:${t.item}`)).map(t => `${t.style}:${t.item}`);
}

/** Feed of recorded run events (derived from game messages or the recorder itself, never player chat).
 * Level-ups are collapsed (every 5th level, or the latest per skill); duplicates (same skill+level, or same
 * item event) are dropped. */
export type FeedKind = 'item' | 'lost' | 'regained' | 'death' | 'quest' | 'level' | 'milestone' | 'label' | 'autologout' | 'segment';
export type FeedItem = { ticks: number | null; mark: string; text: string; wall: string; kind: FeedKind };
export function eventFeed(run: Run, limit = 50): FeedItem[] {
  const out: FeedItem[] = [];
  const sc = run.meta.startCharged ?? 0;
  const seen = new Set<string>();
  const lastLevel = new Map<string, number>(); // skill -> index of its latest level event
  run.evs.forEach((e, i) => { if (e.type === 'level') lastLevel.set(e.skill, i); });
  run.evs.forEach((e, i) => {
    let text = '', kind: FeedKind, key = '';
    switch (e.type) {
      case 'level':
        key = `level:${e.skill}:${e.level}`;
        if (!(e.level != null && e.level % 5 === 0) && lastLevel.get(e.skill) !== i) return;
        text = `level ${e.skill} ${e.level ?? '?'}`; kind = 'level'; break;
      case 'quest': text = e.text ?? 'quest complete'; kind = 'quest'; key = `quest:${e.seg}:${e.tick}`; break;
      case 'death': text = 'death'; kind = 'death'; key = `death:${e.seg}:${e.tick}`; break;
      case 'item': text = `BiS ${String(e.item).replace(/_/g, ' ')} (${e.style})${e.preexisting ? ' owned at recorder start' : ''}`; kind = 'item'; key = `item:${e.style}:${e.item}`; break;
      case 'item_lost': text = `LOST ${String(e.item).replace(/_/g, ' ')} (${e.style})`; kind = 'lost'; key = `lost:${e.style}:${e.item}:${e.seg}:${e.tick}`; break;
      case 'item_regained': text = `regained ${String(e.item).replace(/_/g, ' ')} (${e.style})`; kind = 'regained'; key = `reg:${e.style}:${e.item}:${e.seg}:${e.tick}`; break;
      case 'milestone': text = `MILESTONE ${e.id}`; kind = 'milestone'; key = `ms:${e.id}`; break;
      case 'label': if (/^auto-logout/i.test(String(e.text))) { text = String(e.text); kind = 'autologout'; } else { text = `label: ${e.text}`; kind = 'label'; } key = `label:${e.seg}:${e.tick}:${e.text}`; break;
      case 'seg_start': text = `relog (segment ${e.seg})`; kind = 'segment'; key = `seg:${e.seg}`; break;
      default: return;
    }
    if (seen.has(key)) return; seen.add(key);
    const o = run.off.get(e.seg);
    const ticks = o && e.tick != null ? o.o + e.tick - sc : null;
    out.push({ ticks, mark: o?.exact && !e.approx ? (e.type === 'item' && e.preexisting ? '<=' : '') : '*', text, wall: e.wall, kind: kind! });
  });
  return out.slice(-limit);
}

export function deathCount(run: Run): { recorded: number; before: number; total: number } {
  const before = Number(run.meta.deathsBefore ?? 0);
  return { recorded: run.deaths, before, total: run.deaths + before };
}

// ---- held now vs lost ----
export type Hold = 'held' | 'lost' | 'away' | 'missing'; // away = owned, not seen now, not yet 5 min gone
export const keyOf = (style: string, item: string) => `${style}:${item}`;

/** Per-target hold state. From live.json bis (owned/held/lost) when given; else from events (item/item_lost/item_regained). */
export function holdStates(run: Run, liveBis?: any): Map<string, Hold> {
  const m = new Map<string, Hold>();
  if (liveBis && Array.isArray(liveBis.owned)) {
    const held = new Set<string>(liveBis.held ?? liveBis.owned), lost = new Set<string>(liveBis.lost ?? []), owned = new Set<string>(liveBis.owned);
    for (const t of TARGETS) { const k = keyOf(t.style, t.item); m.set(k, lost.has(k) ? 'lost' : held.has(k) ? 'held' : owned.has(k) ? 'away' : 'missing'); }
    return m;
  }
  for (const t of TARGETS) m.set(keyOf(t.style, t.item), run.rows.has(`item:${t.style}:${t.item}`) ? 'held' : 'missing');
  for (const e of run.evs) {
    if (e.type === 'item_lost') m.set(keyOf(e.style, e.item), 'lost');
    if (e.type === 'item_regained') m.set(keyOf(e.style, e.item), 'held');
  }
  return m;
}
export const missingNow = (hold: Map<string, Hold>) => [...hold].filter(([, h]) => h === 'missing' || h === 'lost').map(([k]) => k);
/** The run is complete only when every target is held at once. */
export const completeNow = (hold: Map<string, Hold>) => [...hold.values()].every(h => h === 'held');

/** Other styles that share this item (by item key), e.g. amulet_of_glory -> ['magic'] for ranged. */
export function sharedWith(style: string, item: string): string[] {
  return STYLES.filter(s => s !== style && BIS[s].some(t => t.item === item));
}

export type StyleProgress = { style: string; total: number; held: number; ever: number; lost: number; last: Time | null; split: Time | null };
export function styleProgress(run: Run, hold: Map<string, Hold>, style: string): StyleProgress {
  const ts = BIS[style as keyof typeof BIS];
  let held = 0, ever = 0, lost = 0; let last: Time | null = null;
  for (const t of ts) {
    const h = hold.get(keyOf(style, t.item)); if (h === 'held') held++; if (h === 'lost') lost++;
    const it = itemTime(run, style, t.item); if (it) { ever++; if (!last || it.ticks > last.ticks) last = it; }
  }
  return { style, total: ts.length, held, ever, lost, last, split: styleTime(run, style) };
}

/** Latest first-owned BiS item (the "last new item"). */
export function lastNewItem(run: Run): { id: string; time: Time } | null {
  let best: { id: string; time: Time } | null = null;
  for (const t of TARGETS) { const it = itemTime(run, t.style, t.item); if (it && (!best || it.ticks > best.time.ticks)) best = { id: `${t.style}:${t.item}`, time: it }; }
  return best;
}

/** live.json recentMessages: keep only game (system) messages, drop public chat and PMs.
 * Accepts typed objects ({type, text, sender}); plain strings carry no type and are dropped. */
export function gameMessagesOnly(msgs: unknown): string[] {
  if (!Array.isArray(msgs)) return [];
  return msgs.filter((m: any) => m && typeof m === 'object' && typeof m.text === 'string' && (m.type === 0 || (m.type === undefined && !m.sender)))
    .map((m: any) => m.text);
}

// ---- next BiS ----
export type GateProgress = { item: string; styles: string[]; skill: string; level: number; cur: number | null; xp: number | null; pct: number | null };
/** Missing-now targets with a known gate, deduped by item, closest gate first; then ungated ones (pct null). */
export function nextTargets(hold: Map<string, Hold>, levels: Record<string, number> | null, xp: Record<string, number> | null): GateProgress[] {
  const byItem = new Map<string, GateProgress>();
  for (const k of missingNow(hold)) {
    const [style, item] = k.split(':');
    const g = byItem.get(item); if (g) { g.styles.push(style); continue; }
    const gate = GATES[item];
    const cur = gate ? levels?.[gate.skill] ?? null : null;
    const x = gate ? xp?.[gate.skill] ?? null : null;
    const pct = gate && x != null ? Math.min(100, (100 * x) / xpForLevel(gate.level)) : gate && cur != null ? Math.min(100, (100 * xpForLevel(cur)) / xpForLevel(gate.level)) : null;
    byItem.set(item, { item, styles: [style], skill: gate?.skill ?? '', level: gate?.level ?? 0, cur, xp: x, pct });
  }
  return [...byItem.values()].sort((a, b) => (b.skill ? 1 : 0) - (a.skill ? 1 : 0) || (b.pct ?? -1) - (a.pct ?? -1));
}

/** Latest snapshot's xp (live.json carries levels but not xp). */
export function latestXp(run: Run): Record<string, number> | null {
  for (let i = run.evs.length - 1; i >= 0; i--) if (run.evs[i].type === 'snapshot' && run.evs[i].xp) return run.evs[i].xp;
  return null;
}

/** Current activity: the activityTicks key that grew most between two samples (e.g. last snapshot -> live.json). */
export function activityNow(prev: Record<string, number> | null | undefined, cur: Record<string, number> | null | undefined): string | null {
  if (!cur) return null;
  let best: string | null = null, bd = 0;
  for (const [k, v] of Object.entries(cur)) { const d = v - (prev?.[k] ?? 0); if (d > bd) { bd = d; best = k; } }
  return best ? best.replace(/^money:/, '') : null;
}
export function latestSnapshotActivity(run: Run): Record<string, number> | null {
  for (let i = run.evs.length - 1; i >= 0; i--) if (run.evs[i].type === 'snapshot' && run.evs[i].activity) return run.evs[i].activity;
  return null;
}

/** Latest label event (e.g. "auto-logout (idle 12m)" from autologout.ts). */
export function latestLabel(run: Run): string | null {
  for (let i = run.evs.length - 1; i >= 0; i--) if (run.evs[i].type === 'label') return String(run.evs[i].text ?? '');
  return null;
}
/** Unattended ticks (charged while no controller was attached; recorder v3+). `partial` = counting began mid-run:
 * some snapshots predate the field. */
export function unattended(run: Run, live: any): { ticks: number; partial: boolean } | null {
  const snaps = run.evs.filter(e => e.type === 'snapshot');
  const last = [...snaps].reverse().find(e => typeof e.unattended === 'number');
  const ticks = typeof live?.unattendedTicks === 'number' ? live.unattendedTicks : last?.unattended;
  if (typeof ticks !== 'number') return null;
  const firstWith = snaps.findIndex(e => typeof e.unattended === 'number');
  return { ticks, partial: firstWith !== 0 && snaps.length > 0 };
}
