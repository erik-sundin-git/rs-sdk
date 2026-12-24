// Shared run model for runlog.ts output (bots/<bot>/run/): segment offsets, milestone rows, activity.
// Used by runreport.ts (CLI table) and tracker/ (TUI). Pure: reads files, never touches the game.
// In-game time = charged ticks x 0.4 s. A segment's offset is exact when anchored (runlog --calibrate);
// otherwise it is chained from the previous segment (+6 relog ticks) and marked '*' (estimate, undercounts grace time).
// Pre-recorder milestones (meta.backfill) are marked '~' (wall-clock estimate); items owned when the recorder
// started are '<=' (upper bound).
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

export const TICK_MS = 400;
export const RELOG_TICKS = 6;
export const hms = (ticks: number) => { const s = Math.round(ticks * 0.4); return `${Math.floor(s / 3600)}h${String(Math.floor(s / 60) % 60).padStart(2, '0')}m${String(s % 60).padStart(2, '0')}s`; };

export type Mark = '' | '*' | '<=' | '~';
export type Row = { id: string; ticks: number; mark: string; wall: string };
export type SegInfo = { start: number; last: number; anchors: number[] };
export type Offset = { o: number; exact: boolean };
export type Run = {
  dir: string; name: string; meta: any; evs: any[];
  rows: Map<string, Row>; deaths: number; nowRow: Row | null; activity: Record<string, number>;
  segs: number; anchored: number;
  segInfo: Map<number, SegInfo>; off: Map<number, Offset>; segIds: number[];
};

export function readEvents(dir: string): any[] {
  const p = join(dir, 'events.jsonl');
  if (!existsSync(p)) return [];
  const out: any[] = [];
  for (const l of readFileSync(p, 'utf-8').trim().split('\n')) { if (!l) continue; try { out.push(JSON.parse(l)); } catch { /* partial trailing write */ } }
  return out;
}

export function loadRun(dir: string): Run {
  const meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf-8'));
  return buildRun(dir, meta, readEvents(dir));
}

export function buildRun(dir: string, meta: any, evs: any[]): Run {
  // Segment offsets.
  const segs = new Map<number, SegInfo>();
  for (const e of evs) { if (e.tick == null) continue; const g = segs.get(e.seg) ?? { start: e.tick, last: e.tick, anchors: [] as number[] }; if (e.type === 'seg_start') g.start = e.tick; g.last = Math.max(g.last, e.tick); if (e.type === 'anchor') g.anchors.push(e.offset); segs.set(e.seg, g); }
  const off = new Map<number, Offset>();
  const ids = [...segs.keys()].sort((a, b) => a - b);
  for (const id of ids) { const g = segs.get(id)!; if (g.anchors.length) { const a = [...g.anchors].sort((x, y) => x - y); off.set(id, { o: a[Math.floor(a.length / 2)], exact: true }); } }
  // Chain forward from the nearest earlier offset, then backward for leading unanchored segments.
  for (let i = 0; i < ids.length; i++) { const id = ids[i]; if (off.has(id)) continue; const prev = i > 0 ? off.get(ids[i - 1]) : undefined;
    if (prev) { const pg = segs.get(ids[i - 1])!; off.set(id, { o: prev.o + pg.last + RELOG_TICKS - segs.get(id)!.start, exact: false }); }
    else if (meta.seg0OffsetEst != null && i === 0) off.set(id, { o: meta.seg0OffsetEst, exact: false }); }
  for (let i = ids.length - 2; i >= 0; i--) { const id = ids[i]; if (off.has(id)) continue; const nx = off.get(ids[i + 1]); if (nx) { const g = segs.get(id)!; off.set(id, { o: nx.o + segs.get(ids[i + 1])!.start - RELOG_TICKS - g.last, exact: false }); } }
  const at = (e: any): Row | null => { const o = off.get(e.seg); if (!o || e.tick == null) return null; return { id: '', ticks: o.o + e.tick - (meta.startCharged ?? 0), mark: o.exact && !e.approx ? '' : '*', wall: e.wall }; };
  const rows = new Map<string, Row>();
  const put = (id: string, r: Row | null) => { if (r && !rows.has(id)) rows.set(id, { ...r, id }); };
  for (const b of meta.backfill ?? []) rows.set(b.id, { id: b.id, ticks: b.ticks, mark: '~', wall: b.wall ?? '' });
  let q = 0, deaths = 0;
  for (const e of evs) {
    if (e.type === 'item') put(`item:${e.style}:${e.item}`, e.preexisting ? (() => { const r = at(e); return r ? { ...r, mark: '<=' } : null; })() : at(e));
    if (e.type === 'milestone') put(e.id, at(e));
    if (e.type === 'quest') put(`quest#${++q}`, at(e));
    if (e.type === 'label') put(`label:${e.text}`, at(e));
    if (e.type === 'death') { deaths++; put(`death#${deaths}`, at(e)); }
  }
  const nowRow = evs.filter(e => e.type !== 'anchor' && e.tick != null && off.has(e.seg)).map(at).filter(Boolean).reduce((a: Row | null, b: any) => (!a || b.ticks > a.ticks ? b : a), null);
  const lastSnap = [...evs].reverse().find(e => e.type === 'snapshot' && e.activity);
  return { dir, name: meta.runId ?? dir, meta, evs, rows, deaths, nowRow, activity: (lastSnap?.activity ?? {}) as Record<string, number>, segs: ids.length, anchored: [...off.values()].filter(x => x.exact).length, segInfo: segs, off, segIds: ids };
}

// Charged ticks (relative to meta.startCharged) for a tick in segment `seg`. A segment newer than any recorded
// event is chained from the last known one, using `segStartTick` (or the tick itself) as its start.
export function chargedAt(run: Run, seg: number, tick: number, segStartTick?: number): { ticks: number; exact: boolean } | null {
  const sc = run.meta.startCharged ?? 0;
  const o = run.off.get(seg);
  if (o) return { ticks: o.o + tick - sc, exact: o.exact };
  const lastId = run.segIds[run.segIds.length - 1];
  if (lastId == null || seg <= lastId) return null;
  const lo = run.off.get(lastId); if (!lo) return null;
  const lg = run.segInfo.get(lastId)!;
  const start = segStartTick ?? tick;
  return { ticks: lo.o + lg.last + RELOG_TICKS * (seg - lastId) - start + tick - sc, exact: false };
}
