// Pure view-model builder: run model + live data -> View (rendered by render.ts). No I/O, so tests can use fixtures.
import type { Run } from '../runcore';
import {
  resolveComparison, splitRows, orderRows, bestPossible, bestRemaining, projected, eventFeed, gameMessagesOnly,
  totalTime, STYLE_SPLITS, STYLES, TARGETS, holdStates, missingNow, completeNow, sharedWith, styleProgress,
  lastNewItem, nextTargets, latestLabel, unattended, latestXp, activityNow, latestSnapshotActivity, deathCount, keyOf, type Comparison,
} from './model';
import type { Health, HiscoreRow } from './live';
import type { View, ItemLine } from './render';
import { areaName, short } from './world';

export type ViewInput = {
  runs: Run[]; cur: Run; comparison: Comparison; itemMode: boolean; scroll: number; help: boolean;
  live: any | null; health: Health | null; now: number;
  nowTicks: number | null; nowExact: boolean; seg: number | null; stale: boolean;
  hiscore: HiscoreRow | null; stateMessages: any[] | null; prevActivity: Record<string, number> | null;
  autologout?: boolean | null;
};

const ago = (ms: number) => { const s = Math.round(ms / 1000); return s < 90 ? `${s}s` : s < 5400 ? `${Math.round(s / 60)}m` : `${(s / 3600).toFixed(1)}h`; };

export function buildView(x: ViewInput): View {
  const { runs, cur: run, live: L, health: h, now } = x;
  const online = h?.online ?? false;
  const cmp = resolveComparison(x.comparison, runs, run);
  const hold = holdStates(run, L?.bis);

  // Style progress rows (ordered by the comparison / completion) and the total.
  const sRows = orderRows(splitRows(runs, run, cmp, STYLE_SPLITS, x.nowTicks));
  const styles = sRows.filter(r => r.id !== 'total').map(row => ({ row, prog: styleProgress(run, hold, row.id) }));
  const totalRow = sRows.find(r => r.id === 'total')!;
  const n = TARGETS.length;
  const heldN = [...hold.values()].filter(v => v === 'held').length, lostN = [...hold.values()].filter(v => v === 'lost').length;
  const everN = TARGETS.filter(t => run.rows.has(`item:${t.style}:${t.item}`)).length;

  // Items: grouped by style in bis-items.ts order.
  const iRows = splitRows(runs, run, cmp, TARGETS.map(t => `item:${t.style}:${t.item}`), x.nowTicks);
  const items: ItemLine[] = TARGETS.map((t, i) => ({ style: t.style, item: t.item, name: t.item.replace(/_/g, ' '), shared: sharedWith(t.style, t.item), hold: hold.get(keyOf(t.style, t.item))!, row: iRows[i] }));
  const checklist = STYLES.map(s => ({ style: s, entries: TARGETS.filter(t => t.style === s).map(t => ({ name: short(t.item), hold: hold.get(keyOf(s, t.item))!, shared: sharedWith(s, t.item) })) }));

  const total = totalTime(run);
  let official: { ticks: number } | null = null;
  if (total && x.hiscore && !online && x.hiscore.playtime >= total.ticks - 150 && x.hiscore.playtime <= total.ticks + 750) official = { ticks: x.hiscore.playtime };

  // Badges.
  const badges: View['badges'] = [];
  if (h) {
    badges.push(online ? { text: '● online', tone: 'ok' } : { text: `○ offline${h.offlineSince ? ' ' + ago(now - h.offlineSince) : ''}`, tone: 'warn' });
    badges.push(h.recorderAlive ? { text: 'recorder ok', tone: 'dim' } : { text: 'RECORDER DOWN: restart runlog.ts', tone: 'bad' });
    if (h.usingStateFallback) badges.push({ text: 'timer from /state', tone: 'warn' });
  }
  if (lostN) badges.push({ text: `${lostN} BiS lost`, tone: 'bad' });
  if (completeNow(hold)) badges.push({ text: 'ALL BiS HELD', tone: 'gold' });

  // Timer state.
  let state: View['now']['state'] = 'nodata', note = '';
  if (x.nowTicks != null) {
    if (h && !online) { state = 'paused'; note = `PAUSED (offline${h.offlineSince ? ' ' + ago(now - h.offlineSince) : ''})`; }
    else if (x.stale) { state = 'stale'; note = 'STALE'; }
    else state = 'running';
  }
  if (h && !online && x.hiscore && x.nowTicks != null) { const d = (x.hiscore.playtime - x.nowTicks) * 0.4; if (Math.abs(d) >= 1) note += `  hiscore says ${d > 0 ? '+' : '-'}${Math.round(Math.abs(d))}s`; }
  if (!x.nowExact && x.seg != null) note += `${note ? '  ' : ''}seg ${x.seg} chained: calibrate after next logout`;

  // Next BiS.
  const last = lastNewItem(run);
  const levels: Record<string, number> | null = L?.levels ?? null;
  const xp: Record<string, number> | null = L?.xp ?? latestXp(run);
  const next = { since: last && x.nowTicks != null ? Math.max(0, x.nowTicks - last.time.ticks) : null, lastName: last ? last.id.split(':')[1].replace(/_/g, ' ') : null, targets: nextTargets(hold, levels, xp) };

  // Status.
  const status = L ? {
    hp: Array.isArray(L.hp) && L.hp[1] ? [L.hp[0], L.hp[1]] as [number, number] : null, inCombat: !!L.inCombat, prayer: L.prayerPoints ?? null,
    food: L.inv?.food ?? null, free: L.inv?.free ?? null, coins: L.inv?.coins ?? null, bank: L.bank?.coins ?? null,
    area: areaName(L.pos), script: L.script ? String(L.script).split(' ; ')[0].replace(/^(\S*\/)?([^/\s]+\.ts)\b.*$/, '$2') : null,
    activity: activityNow(x.prevActivity ?? latestSnapshotActivity(run), L.activityTicks), idleSec: L.idleSec ?? null,
    loggedOutAuto: h?.statusInGame === false && /^auto-logout/i.test(latestLabel(run) ?? ''), autologout: x.autologout ?? null,
  } : null;

  const recent = h?.usingStateFallback && x.stateMessages ? gameMessagesOnly(x.stateMessages) : gameMessagesOnly(L?.recentMessages);
  const lastSeg = x.seg ?? run.segIds[run.segIds.length - 1];
  const segExact = lastSeg != null && run.off.get(lastSeg)?.exact;
  const d = deathCount(run);
  return {
    title: run.name, kind: run.meta.kind ?? '', cmpLabel: cmp?.label ?? null, hasCmp: !!cmp,
    styles, total: { row: totalRow, held: heldN, ever: everN, n, lost: lostN, complete: completeNow(hold) && !!total },
    items, checklist, itemMode: x.itemMode, scroll: x.scroll,
    now: { ticks: x.nowTicks, est: !x.nowExact, state, note }, unattended: unattended(run, L),
    bestPossible: bestPossible(runs), bestRemaining: bestRemaining(runs, run, x.nowTicks), projected: projected(sRows, cmp?.time('total') ?? null), cmpTotal: cmp?.time('total') ?? null,
    official, next, status, activity: Object.entries((L?.activityTicks ?? latestSnapshotActivity(run) ?? {}) as Record<string, number>).map(([k, t]) => [k.replace(/^money:/, ''), t] as [string, number]).sort((a, b) => b[1] - a[1]),
    feed: eventFeed(run), deaths: { total: d.total, before: d.before }, recent, badges,
    footerRight: `seg ${lastSeg ?? '-'}${segExact ? '' : '*'} · ${run.anchored}/${run.segs} anchored · ${missingNow(hold).length} missing`, help: x.help,
  };
}
