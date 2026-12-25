// bun test bots/shared/tracker
import { describe, expect, test } from 'bun:test';
import { mkdtempSync, mkdirSync, writeFileSync, cpSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { BIS } from '../bis-items';
import { buildRun, chargedAt, hms, loadRun, type Run } from '../runcore';
import {
  TARGETS, STYLES, styleTime, totalTime, resolveComparison, splitRows, fastestRun, bestPossible, bestRemaining,
  gameMessagesOnly, discoverRuns, STYLE_SPLITS, missingTargets, eventFeed, countable,
  holdStates, missingNow, completeNow, styleProgress, sharedWith, nextTargets, activityNow,
} from './model';
import { buildView } from './view';
import { areaName, xpForLevel } from './world';
import { SmoothClock, LiveSource } from './live';
import { renderView, visLen, clock } from './render';

const FIX = join(import.meta.dir, 'fixtures', 'run1');

/** In-memory run: one anchored segment (offset 0), items at the given ticks. */
function makeRun(name: string, items: Record<string, number | [number, { preexisting?: boolean; approx?: boolean }]>, extra: any[] = []): Run {
  const evs: any[] = [{ seg: 0, tick: 0, type: 'seg_start', wall: '' }, { seg: 0, tick: 0, type: 'anchor', offset: 0, wall: '' }];
  for (const [k, v] of Object.entries(items)) {
    const [style, item] = k.split(':'); const [tick, o] = Array.isArray(v) ? v : [v, {}];
    evs.push({ seg: 0, tick, type: 'item', style, item, wall: '', ...o });
  }
  return buildRun(`/x/${name}/run`, { runId: name, bot: name, startCharged: 0 }, [...evs, ...extra]);
}
const allItems = (base: number, step = 10) => Object.fromEntries(TARGETS.map((t, i) => [`${t.style}:${t.item}`, base + i * step]));

describe('runcore', () => {
  const run = loadRun(FIX);
  test('fixture rows match runreport output', () => {
    expect(hms(run.rows.get('item:ranged:magic_shortbow')!.ticks)).toBe('35h01m54s');
    expect(run.rows.get('item:ranged:magic_shortbow')!.mark).toBe('');
    expect(run.rows.get('item:melee:berserker_helm')!.mark).toBe('<=');
    expect(run.rows.get('item:melee:family_crest_gauntlets')!.mark).toBe('*');
    expect(run.segs).toBe(4); expect(run.anchored).toBe(1);
  });
  test('chargedAt: known segment and a not-yet-recorded one', () => {
    const last = run.segIds[run.segIds.length - 1];
    const k = chargedAt(run, last, 120000)!; expect(k.exact).toBe(false);
    const nx = chargedAt(run, last + 1, 50, 10)!;
    expect(nx.ticks).toBe(run.off.get(last)!.o + run.segInfo.get(last)!.last + 6 - 10 + 50);
    expect(chargedAt(run, 0, 3000)!.exact).toBe(true);
  });
});

describe('model', () => {
  test('targets come from bis-items.ts', () => {
    expect(TARGETS.length).toBe(Object.values(BIS).reduce((n, a) => n + a.length, 0));
    expect(STYLES).toEqual(Object.keys(BIS) as any);
  });
  test('style split = last item; total = last style', () => {
    const r = makeRun('a', allItems(100));
    const lastMelee = 100 + (BIS.melee.length - 1) * 10;
    expect(styleTime(r, 'melee')).toEqual({ ticks: lastMelee, mark: '' });
    expect(totalTime(r)!.ticks).toBe(100 + (TARGETS.length - 1) * 10);
    const partial = makeRun('b', { 'melee:abyssal_whip': 5 });
    expect(styleTime(partial, 'melee')).toBeNull();
    expect(missingTargets(partial).length).toBe(TARGETS.length - 1);
  });
  test('never compares a run against itself', () => {
    const cur = makeRun('cur', allItems(100));
    expect(resolveComparison({ kind: 'fastest' }, [cur], cur)).toBeNull();
    expect(resolveComparison({ kind: 'best' }, [cur], cur)).toBeNull();
    expect(resolveComparison({ kind: 'run', name: 'cur' }, [cur], cur)).toBeNull();
    const rows = splitRows([cur], cur, null, STYLE_SPLITS, 5000);
    expect(rows.every(r => r.delta === null && !r.gold)).toBe(true);
  });
  test('fastest = lowest finished total; else most progressed, labelled unfinished', () => {
    const cur = makeRun('cur', {});
    const slow = makeRun('slow', allItems(1000)), fast = makeRun('fast', allItems(500)), part = makeRun('part', { 'melee:abyssal_whip': 1 });
    expect(fastestRun([cur, slow, fast, part], cur)!.run.name).toBe('fast');
    const c = resolveComparison({ kind: 'fastest' }, [cur, part], cur)!;
    expect(c.label).toContain('unfinished');
  });
  test('deltas and live delta', () => {
    const cmp = makeRun('cmp', allItems(1000));
    const cur = makeRun('cur', Object.fromEntries(BIS.melee.map((t, i) => [`melee:${t.item}`, 900 + i])));
    const rc = resolveComparison({ kind: 'fastest' }, [cur, cmp], cur);
    const rows = splitRows([cur, cmp], cur, rc, STYLE_SPLITS, 99999);
    const melee = rows.find(r => r.id === 'melee')!;
    expect(melee.delta!.ticks).toBe(styleTime(cur, 'melee')!.ticks - styleTime(cmp, 'melee')!.ticks);
    expect(melee.gold).toBe(true);
    const ranged = rows.find(r => r.id === 'ranged')!;
    expect(ranged.live).toBe(true);
    expect(ranged.delta!.ticks).toBe(99999 - styleTime(cmp, 'ranged')!.ticks);
  });
  test("'<=' and '~' never count as gold or best-ever; '*' does", () => {
    const upper = makeRun('upper', Object.fromEntries(Object.entries(allItems(10)).map(([k, v]) => [k, [v, { preexisting: true }]])));
    const cur = makeRun('cur', allItems(100));
    expect(countable(totalTime(upper))).toBe(false);
    let rows = splitRows([cur, upper], cur, null, STYLE_SPLITS, null);
    expect(rows.find(r => r.id === 'total')!.gold).toBe(false); // no countable previous best
    expect(rows.find(r => r.id === 'total')!.bestEver!.ticks).toBe(totalTime(cur)!.ticks);
    // current run with only upper bounds: never gold, never best ever
    const est = makeRun('est', Object.fromEntries(Object.entries(allItems(1000)).map(([k, v]) => [k, [v, { approx: true }]])));
    rows = splitRows([upper, est], upper, null, STYLE_SPLITS, null);
    expect(rows.every(r => !r.gold)).toBe(true);
    expect(rows.find(r => r.id === 'total')!.bestEver!.mark).toBe('*');
    expect(bestPossible([upper, est])).toBe(totalTime(est)!.ticks);
  });
  test('best possible and best remaining', () => {
    const a = makeRun('a', allItems(100)), b = makeRun('b', allItems(50));
    expect(bestPossible([a, b])).toBe(totalTime(b)!.ticks);
    const cur = makeRun('cur', Object.fromEntries(BIS.melee.map((t, i) => [`melee:${t.item}`, 5000 + i])));
    expect(bestRemaining([a, b, cur], cur, 6000)).toBe(6000);
    expect(bestRemaining([a, b, cur], cur, 10)).toBe(styleTime(cur, 'melee')!.ticks);
    expect(bestRemaining([cur], cur, 10)).toBeNull();
  });
  test('game messages only: drops public chat, PMs and untyped strings', () => {
    expect(gameMessagesOnly([
      { type: 0, text: 'You pick the pocket.', sender: '' }, { type: 2, text: 'hi', sender: 'Bob' },
      { type: 3, text: 'pm', sender: 'Al' }, 'untyped', { text: 'sys no type' }, { text: 'chat no type', sender: 'Zed' },
    ])).toEqual(['You pick the pocket.', 'sys no type']);
    expect(gameMessagesOnly(undefined)).toEqual([]);
  });
  test('event feed has run events with marks', () => {
    const f = eventFeed(loadRun(FIX), 1000);
    expect(f.some(e => e.text.startsWith('death'))).toBe(true);
    expect(f.find(e => e.text.includes('magic shortbow'))!.mark).toBe('');
  });
  test('discoverRuns finds bots/*/run*/ in category bis', () => {
    const root = mkdtempSync(join(tmpdir(), 'trk-'));
    mkdirSync(join(root, 'A', 'run'), { recursive: true }); cpSync(FIX, join(root, 'A', 'run'), { recursive: true });
    mkdirSync(join(root, 'B', 'run2'), { recursive: true }); writeFileSync(join(root, 'B', 'run2', 'meta.json'), JSON.stringify({ runId: 'B2', category: 'max' }));
    mkdirSync(join(root, 'C', 'notes'), { recursive: true });
    expect(discoverRuns(root).map(r => r.name)).toEqual(['CDN4GNThA-bis1']);
  });
});

describe('SmoothClock', () => {
  test('extrapolates at 400 ms per tick, capped at 25 s', () => {
    const c = new SmoothClock(); c.push({ tick: 1000, wallMs: 0, source: 'live.json' });
    expect(c.tick(4000)).toBe(1010);
    expect(c.target(60_000)).toBe(1000 + 25_000 / 400);
    expect(c.stale(26_000)).toBe(true);
  });
  test('never runs backwards on a slightly late sample; slews at 0.5x', () => {
    const c = new SmoothClock(); c.push({ tick: 1000, wallMs: 0, source: 'live.json' });
    const a = c.tick(10_000)!; // 1025
    c.push({ tick: 1020, wallMs: 10_000, source: 'live.json' }); // 5 ticks behind
    const b = c.tick(10_400)!; expect(b).toBeGreaterThanOrEqual(a);
    expect(b).toBeCloseTo(a + 0.5, 5);
    // target catches up, then follows at 1x
    const d = c.tick(30_000)!; expect(d).toBeCloseTo(1020 + 20_000 / 400, 5);
  });
  test('snaps on a big correction; freezes while offline', () => {
    const c = new SmoothClock(); c.push({ tick: 1000, wallMs: 0, source: 'live.json' }); c.tick(0);
    c.push({ tick: 5000, wallMs: 0, source: 'live.json' }); expect(c.tick(0)).toBe(5000);
    c.push({ tick: 100, wallMs: 0, source: 'live.json' }); expect(c.tick(0)).toBe(100);
    c.online = false; expect(c.tick(20_000)).toBe(100);
  });
});

describe('LiveSource (no network)', () => {
  test('recorder down without a pid; offline without fresh data', () => {
    const d = mkdtempSync(join(tmpdir(), 'trk-')); cpSync(FIX, d, { recursive: true });
    const s = new LiveSource(d, 'X', { net: false }); s.readLive();
    const h = s.health(Date.parse(s.live.updated) + 120_000);
    expect(h.recorderAlive).toBe(false); expect(h.online).toBe(false);
    writeFileSync(join(d, 'runlog.pid'), String(process.pid));
    const h2 = new LiveSource(d, 'X', { net: false }); h2.readLive();
    const hh = h2.health(Date.parse(h2.live.updated) + 1000);
    expect(hh.recorderAlive).toBe(true); expect(hh.online).toBe(true);
    expect(h2.sample()!.tick).toBe(h2.live.tick);
  });
});

describe('v2 model', () => {
  const run = loadRun(FIX);
  const live = JSON.parse(readFileSync(join(FIX, 'live.json'), 'utf-8'));
  test('hold states from live.json and from events agree on lost items', () => {
    const a = holdStates(run, live.bis), b = holdStates(run);
    expect(a.get('melee:amulet_of_strength')).toBe('lost');
    expect(b.get('melee:amulet_of_strength')).toBe('lost');
    expect(a.get('ranged:magic_shortbow')).toBe('held');
    expect(a.get('melee:abyssal_whip')).toBe('missing');
    expect(missingNow(a)).toContain('melee:amulet_of_strength');
    expect(completeNow(a)).toBe(false);
  });
  test('regained clears lost; complete only when all held', () => {
    const r = makeRun('r', allItems(10), [{ seg: 0, tick: 900, type: 'item_lost', style: 'melee', item: 'abyssal_whip' }]);
    expect(completeNow(holdStates(r))).toBe(false);
    expect(totalTime(r)).not.toBeNull(); // split still uses first-owned time
    const r2 = makeRun('r2', allItems(10), [{ seg: 0, tick: 900, type: 'item_lost', style: 'melee', item: 'abyssal_whip' }, { seg: 0, tick: 950, type: 'item_regained', style: 'melee', item: 'abyssal_whip' }]);
    expect(completeNow(holdStates(r2))).toBe(true);
  });
  test('style progress counts held / ever / lost; shared items are flagged', () => {
    const p = styleProgress(run, holdStates(run, live.bis), 'melee');
    expect(p.total).toBe(BIS.melee.length);
    expect(p.ever).toBe(3); expect(p.lost).toBe(2); expect(p.held).toBe(1);
    expect(sharedWith('ranged', 'amulet_of_glory')).toEqual(['magic']);
    expect(sharedWith('melee', 'unholy_book')).toEqual(['magic']);
    expect(sharedWith('melee', 'cape_of_legends')).toEqual(['ranged']);
  });
  test('server XP curve and gate progress', () => {
    expect(xpForLevel(99)).toBe(998458); expect(xpForLevel(80)).toBe(267169); expect(xpForLevel(1)).toBe(0);
    const t = nextTargets(holdStates(run, live.bis), { Slayer: 78, Crafting: 68 }, { Slayer: 238845, Crafting: 121135 });
    expect(t[0].item).toBe('rune_boots'); expect(Math.floor(t[0].pct!)).toBe(89);
    expect(t.find(x => x.item === 'amulet_of_glory')!.styles).toEqual(['ranged', 'magic']);
    expect(t.filter(x => !x.skill).length).toBeGreaterThan(0);
  });
  test('areas', () => {
    expect(areaName([2964, 3383, 0])).toBe('Falador');
    expect(areaName([3100, 3600, 0])).toBe('Wilderness lvl 11');
    expect(areaName([2412, 4434, 0])).toBe('Zanaris');
    expect(areaName([1000, 1000, 0])).toBe('1000,1000');
  });
  test('feed: deduped, levels collapsed, lost items present', () => {
    const f = eventFeed(run, 10000);
    const lv = f.filter(e => e.kind === 'level').map(e => e.text);
    expect(new Set(lv).size).toBe(lv.length);
    expect(lv).toContain('level Slayer 78'); // latest per skill
    expect(lv).not.toContain('level Slayer 77'); // not a multiple of 5, not latest
    expect(lv).toContain('level Slayer 75');
    expect(f.some(e => e.kind === 'lost' && e.text.includes('amulet of strength'))).toBe(true);
    expect(f.filter(e => e.kind === 'item').length).toBe(9);
  });
  test('activity now = key that grew most', () => {
    expect(activityNow({ a: 10, b: 5 }, { a: 12, b: 20 })).toBe('b');
    expect(activityNow({ 'money:thieving': 1 }, { 'money:thieving': 9 })).toBe('thieving');
    expect(activityNow(null, null)).toBeNull();
  });
});

describe('render layouts', () => {
  const run = loadRun(FIX);
  const live = JSON.parse(readFileSync(join(FIX, 'live.json'), 'utf-8'));
  const health = { recorderAlive: true, recorderPid: 1, liveAgeMs: 1000, statusInGame: true, statusAt: 0, online: true, offlineSince: null, usingStateFallback: false, idleSec: 0, script: 'x' };
  const mk = (over: Partial<Parameters<typeof buildView>[0]> = {}) => buildView({
    runs: [run], cur: run, comparison: { kind: 'fastest' }, itemMode: false, scroll: 0, help: false, live, health, now: Date.parse(live.updated),
    nowTicks: 506000, nowExact: false, seg: 3, stale: false, hiscore: null, stateMessages: null, prevActivity: null, ...over,
  });
  const cmpRun = makeRun('cmp', allItems(100000, 1000));
  const sizes: [number, number][] = [[60, 45], [80, 24], [190, 45], [120, 30], [100, 40]];
  for (const [w, h] of sizes) for (const itemMode of [false, true]) for (const withCmp of [false, true]) {
    test(`${w}x${h} ${itemMode ? 'items' : 'splits'} ${withCmp ? 'vs cmp' : 'alone'}: no overflow`, () => {
      const v = mk({ itemMode, runs: withCmp ? [run, cmpRun] : [run] });
      for (const color of [true, false]) {
        const lines = renderView(v, w, h, color);
        expect(lines.length).toBeLessThanOrEqual(h);
        for (const l of lines) expect(visLen(l)).toBeLessThanOrEqual(w);
      }
    });
  }
  test('big timer at 60x45 and 190x45 (also in item mode); est. label, no * glyph', () => {
    for (const [w, h] of [[60, 45], [190, 45]]) for (const itemMode of [false, true]) {
      const t = renderView(mk({ itemMode }), w, h, false).join('\n');
      expect(t).toContain('█'); expect(t).toContain('est.'); expect(t).not.toContain('▄▀▄');
    }
  });
  test('no comparison: no Δ column, says so; extras hidden when undefined', () => {
    const t = renderView(mk(), 80, 40, false).join('\n');
    expect(t).toContain('no comparison yet');
    expect(t).not.toContain('Δ'); expect(t).not.toContain('best ever');
    expect(t).not.toContain('Best possible'); expect(t).not.toContain('Pace');
    const t2 = renderView(mk({ runs: [run, cmpRun] }), 80, 40, false).join('\n');
    expect(t2).toContain('Δ'); expect(t2).toContain('cmp (fastest)');
  });
  test('lost items in red, progress rows, checklist, next BiS colour', () => {
    const plain = renderView(mk(), 60, 45, false).join('\n');
    expect(plain).toMatch(/Melee\s+1\/9 now \(3 ever\) 2 lost/);
    expect(plain).toContain('✗str ammy');
    expect(plain).toContain('glory(+mag)');
    expect(plain).toContain('Slayer 78/80');
    expect(plain).toContain('Falador');
    expect(plain).toContain('thieve.ts');
    const items = renderView(mk({ itemMode: true }), 60, 45, true).join('\n');
    expect(items).toContain('\x1b[31mamulet of strength'); // red
    expect(items).toContain('(also magic)');
    const col = renderView(mk(), 60, 45, true).join('\n');
    expect(col).toMatch(/\x1b\[31m\x1b\[1m\d+h\d+m ago/); // > 10 h since last new item: bold red
  });
  test('unattended line + auto-logout status/feed fit 60/80/190 columns', () => {
    const r = makeRun('al', { 'melee:abyssal_whip': 5 }, [
      { seg: 0, tick: 100, type: 'snapshot', xp: {} },
      { seg: 0, tick: 200, type: 'snapshot', xp: {}, unattended: 50 },
      { seg: 0, tick: 300, type: 'label', text: 'auto-logout (idle 12m)' },
    ]);
    const L = { ...live, unattendedTicks: 9000 };
    const h0 = { ...health, statusInGame: false, online: false, offlineSince: 0 };
    const v = mk({ runs: [r], cur: r, live: L, health: h0, autologout: true });
    expect(v.unattended).toEqual({ ticks: 9000, partial: true });
    expect(v.status!.loggedOutAuto).toBe(true);
    expect(v.feed.find(e => e.kind === 'autologout')!.text).toBe('auto-logout (idle 12m)');
    for (const [w, hh] of [[60, 45], [80, 24], [190, 45]] as const) {
      const lines = renderView(v, w, hh, true);
      expect(lines.length).toBeLessThanOrEqual(hh);
      for (const l of lines) expect(visLen(l)).toBeLessThanOrEqual(w);
      const t = renderView(v, w, 9999, false).join('\n');
      expect(t).toContain('unattended 1h00m'); expect(t).toContain('since recorder v3');
      expect(t).toContain('adjusted ' + clock(506000 - 9000));
      expect(t).toContain('logged out (auto)'); expect(t).toContain('autologout on');
    }
    // in game: no "logged out"; watchdog dead shows "off"; full v3 run has no "since" label
    const r2 = makeRun('v3', {}, [{ seg: 0, tick: 100, type: 'snapshot', unattended: 0 }]);
    const v2 = mk({ runs: [r2], cur: r2, live: { ...live, unattendedTicks: 0 }, autologout: false });
    const t2 = renderView(v2, 80, 9999, false).join('\n');
    expect(t2).not.toContain('logged out (auto)'); expect(t2).toContain('autologout off'); expect(t2).not.toContain('since recorder v3');
  });
  test('clock format', () => { expect(clock(9001, true)).toBe('1:00:00.4'); expect(clock(null)).toBe('-'); });
});
