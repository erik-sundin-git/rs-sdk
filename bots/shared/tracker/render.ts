// Rendering: a pure view-model -> lines function (used by both the TUI and --once) and an ANSI screen
// with line diffing. Plain ANSI + picocolors; no TUI framework.
// Layout: >= 120 cols two columns (left: splits / items + checklist; right: timer, next BiS, status, events);
// below that one column. The big timer is used whenever there is room.
import pc from 'picocolors';
import { short, STYLE_SHORT } from './world';
import type { SplitRow, Time, FeedItem, StyleProgress, Hold, GateProgress } from './model';

export type StyleLine = { row: SplitRow; prog: StyleProgress };
export type ItemLine = { style: string; item: string; name: string; shared: string[]; hold: Hold; row: SplitRow };
export type CheckEntry = { name: string; hold: Hold; shared: string[] };
export type Status = {
  hp: [number, number] | null; inCombat: boolean; prayer: number | null; food: number | null; free: number | null;
  coins: number | null; bank: number | null; area: string; script: string | null; activity: string | null; idleSec: number | null;
  loggedOutAuto: boolean; autologout: boolean | null;
};
export type View = {
  title: string; kind: string; cmpLabel: string | null; hasCmp: boolean;
  styles: StyleLine[]; total: { row: SplitRow; held: number; ever: number; n: number; lost: number; complete: boolean };
  items: ItemLine[]; checklist: { style: string; entries: CheckEntry[] }[];
  itemMode: boolean; scroll: number;
  now: { ticks: number | null; est: boolean; state: 'running' | 'paused' | 'stale' | 'nodata'; note: string };
  unattended: { ticks: number; partial: boolean } | null;
  bestPossible: number | null; bestRemaining: number | null; projected: number | null; cmpTotal: Time | null;
  official: { ticks: number } | null;
  next: { since: number | null; lastName: string | null; targets: GateProgress[] };
  status: Status | null;
  activity: [string, number][];
  feed: FeedItem[]; deaths: { total: number; before: number }; recent: string[];
  badges: { text: string; tone: Tone }[];
  footerRight: string; help: boolean;
};
type Tone = 'ok' | 'warn' | 'bad' | 'dim' | 'gold';

// ---- formatting ----
export function clock(ticks: number | null, tenths = false): string {
  if (ticks == null || !Number.isFinite(ticks)) return '-';
  const ms = Math.max(0, ticks) * 400;
  const t = Math.floor(ms / 100);
  const s = Math.floor(t / 10), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}${tenths ? `.${t % 10}` : ''}`;
}
export function delta(ticks: number): string { return (ticks > 0 ? '+' : ticks < 0 ? '-' : '±') + clock(Math.abs(ticks)); }
export function dur(ticks: number): string { const s = Math.round(ticks * 0.4); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}h${String(m).padStart(2, '0')}m` : `${m}m${String(s % 60).padStart(2, '0')}s`; }
const kfmt = (n: number | null | undefined) => n == null ? '?' : n >= 1e6 ? `${(n / 1e6).toFixed(1)}m` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n);
const timeCell = (t: Time | null) => (t ? `${t.mark}${clock(t.ticks)}` : '-');

const ANSI = /\x1b\[[0-9;]*m/g;
export const visLen = (s: string) => [...s.replace(ANSI, '')].length;
export function fit(s: string, w: number): string {
  if (w <= 0) return '';
  const len = visLen(s);
  if (len <= w) return s + ' '.repeat(w - len);
  let out = '', n = 0;
  for (const part of s.split(/(\x1b\[[0-9;]*m)/)) {
    if (/^\x1b\[/.test(part)) { out += part; continue; }
    for (const ch of part) { if (n >= w - 1) break; out += ch; n++; }
  }
  return out + '…' + (/\x1b\[/.test(s) ? '\x1b[0m' : '');
}
const padL = (s: string, w: number) => ' '.repeat(Math.max(0, w - visLen(s))) + s;
const center = (s: string, w: number) => fit(' '.repeat(Math.max(0, Math.floor((w - visLen(s)) / 2))) + s, w);

/** Word-wrap pre-coloured tokens into lines of width w (first line prefix, others indent). */
function wrapTokens(tokens: string[], w: number, prefix: string, indent: number): string[] {
  const lines: string[] = []; let cur = prefix;
  for (const t of tokens) {
    if (visLen(cur) + 1 + visLen(t) > w && visLen(cur) > indent) { lines.push(cur); cur = ' '.repeat(indent) + t; }
    else cur += (visLen(cur) > indent || cur === prefix ? ' ' : '') + t;
  }
  lines.push(cur);
  return lines.map(l => fit(l, w));
}

// 3-row block digits.
const BIG: Record<string, string[]> = {
  '0': ['█▀█', '█ █', '▀▀▀'], '1': ['▀█ ', ' █ ', '▀▀▀'], '2': ['▀▀█', '█▀▀', '▀▀▀'], '3': ['▀▀█', ' ▀█', '▀▀▀'],
  '4': ['█ █', '▀▀█', '  ▀'], '5': ['█▀▀', '▀▀█', '▀▀▀'], '6': ['█▀▀', '█▀█', '▀▀▀'], '7': ['▀▀█', '  █', '  ▀'],
  '8': ['█▀█', '█▀█', '▀▀▀'], '9': ['█▀█', '▀▀█', '▀▀▀'], ':': [' ', '▀', '▀'], '.': [' ', ' ', '▄'], '-': ['   ', '▀▀▀', '   '],
};
export function bigText(s: string): string[] {
  const rows = ['', '', ''];
  for (const ch of s) { const g = BIG[ch] ?? [' ', ' ', ' ']; for (let i = 0; i < 3; i++) rows[i] += g[i] + ' '; }
  return rows.map(r => r.trimEnd());
}

// ---- colours ----
type C = ReturnType<typeof pc.createColors>;
function palette(color: boolean) {
  const c: C = pc.createColors(color);
  const gold = (s: string) => color ? `\x1b[38;5;220m${s}\x1b[39m` : s;
  const tone = (t: Tone, s: string) => t === 'ok' ? c.green(s) : t === 'warn' ? c.yellow(s) : t === 'bad' ? c.red(c.bold(s)) : t === 'gold' ? gold(s) : c.dim(s);
  const holdMark = (h: Hold) => h === 'held' ? c.green('✓') : h === 'lost' ? c.red('✗') : h === 'away' ? c.yellow('?') : c.dim('·');
  const bar = (frac: number, w: number, col: (s: string) => string) => { const f = Math.max(0, Math.min(w, Math.round(frac * w))); return col('█'.repeat(f)) + c.dim('░'.repeat(w - f)); };
  return { c, gold, tone, holdMark, bar };
}
type P = ReturnType<typeof palette>;

// ---- blocks ----
function headerBlock(v: View, W: number, p: P): string[] {
  const { c } = p;
  const left = ` ${c.bold('BiS run')}  ${c.cyan(v.title)}${v.kind ? c.dim(` (${v.kind})`) : ''}`;
  const right = `vs ${v.cmpLabel ? c.magenta(v.cmpLabel) : c.dim('no comparison yet')} `;
  const out = visLen(left) + visLen(right) + 1 <= W ? [left + padL(right, W - visLen(left))] : [fit(left, W), fit(padL(right, W), W)];
  out.push(fit(' ' + v.badges.map(b => p.tone(b.tone, b.text)).join(c.dim(' · ')), W));
  return out;
}

function cols(W: number, hasCmp: boolean) {
  const label = W >= 70 ? 8 : 7, d = hasCmp ? 16 : 0, best = hasCmp ? 11 : 0;
  return { label, d, best, value: Math.max(12, W - 1 - label - 1 - (hasCmp ? d + 1 + best + 1 : 0)) };
}
function deltaCell(r: SplitRow, p: P): string {
  const { c } = p;
  if (r.delta) { const s = `${r.delta.mark}${delta(r.delta.ticks)}${r.live ? ' live' : ''}`; return r.delta.ticks > 0 ? c.red(s) : r.delta.ticks < 0 ? c.green(s) : s; }
  return r.cmp ? c.dim(`(${timeCell(r.cmp)})`) : c.dim('-');
}
function rowLine(label: string, value: string, r: SplitRow, W: number, hasCmp: boolean, p: P): string {
  const k = cols(W, hasCmp);
  let s = ` ${fit(label, k.label)} ${fit(value, k.value)}`;
  if (hasCmp) s += ` ${padL(deltaCell(r, p) + (r.gold ? p.gold('◆') : ' '), k.d)} ${padL(r.bestEver ? p.c.dim(timeCell(r.bestEver)) : p.c.dim('-'), k.best)}`;
  return fit(s, W);
}

function splitsBlock(v: View, W: number, p: P): string[] {
  const { c } = p; const out: string[] = [];
  const k = cols(W, v.hasCmp);
  if (v.hasCmp) out.push(fit(c.dim(` ${'Split'.padEnd(k.label)} ${''.padEnd(k.value)} ${'Δ'.padStart(k.d)} ${'best ever'.padStart(k.best)}`), W));
  for (const { row, prog } of v.styles) {
    let val: string;
    if (prog.split) {
      val = (row.gold ? p.gold(timeCell(prog.split)) : c.green(timeCell(prog.split)));
      if (prog.lost) val += c.red(` ${prog.lost} lost`);
      else if (prog.held < prog.total) val += c.yellow(` ${prog.held}/${prog.total} held`);
    } else {
      const narrow = k.value < 40;
      val = `${c.bold(`${prog.held}/${prog.total}`)}${narrow ? '' : ' now'} ${c.dim(`(${prog.ever} ever)`)}`;
      if (prog.lost) val += c.red(` ${prog.lost} lost`);
      if (prog.last && !narrow) val += c.dim(` · last ${prog.last.mark}${clock(prog.last.ticks)}`);
    }
    out.push(rowLine(row.label, val, row, W, v.hasCmp, p));
  }
  out.push(c.dim(' ' + '─'.repeat(Math.min(W - 2, k.label + 1 + Math.min(k.value, 30)))));
  const t = v.total;
  let tv: string;
  if (t.row.cur && t.complete) tv = c.green(c.bold(timeCell(t.row.cur))) + (v.official ? c.green(' official') : '');
  else if (t.row.cur) tv = c.dim(timeCell(t.row.cur)) + c.red(` not complete: ${t.n - t.held} not held`);
  else tv = `${c.bold(`${t.held}/${t.n}`)}${k.value < 40 ? '' : ' now'} ${c.dim(`(${t.ever} ever)`)}` + (t.lost ? c.red(` ${t.lost} lost`) : '');
  out.push(rowLine(c.bold('Total'), tv, t.row, W, v.hasCmp, p));
  return out;
}

function itemsBlock(v: View, W: number, p: P): string[] {
  const { c } = p; const k = cols(W, v.hasCmp);
  return v.items.map(it => {
    const st = it.hold === 'held' ? c.green('✓') : it.hold === 'lost' ? c.red('✗') : it.hold === 'away' ? c.yellow('?') : c.dim('·');
    const sh = it.shared.length ? c.dim(` (also ${it.shared.join(', ')})`) : '';
    const tm = it.row.cur ? p.gold(timeCell(it.row.cur)) : c.dim('-');
    const hs = it.hold === 'lost' ? c.red(' lost') : it.hold === 'away' ? c.yellow(' away') : '';
    const nameW = Math.max(8, k.label + 1 + k.value - 12);
    const name = it.hold === 'lost' ? c.red(it.name) : it.hold === 'missing' ? c.dim(it.name) : it.name;
    const body = ` ${st} ${fit(name + hs + sh, nameW - 3)} ${padL(tm, 11)}`;
    let s = body;
    if (v.hasCmp) s = fit(body, 1 + k.label + 1 + k.value) + ` ${padL(deltaCell(it.row, p) + (it.row.gold ? p.gold('◆') : ' '), k.d)} ${padL(it.row.bestEver ? c.dim(timeCell(it.row.bestEver)) : c.dim('-'), k.best)}`;
    return fit(s, W);
  });
}
function itemsWithHeaders(v: View, W: number, p: P): string[] {
  const lines = itemsBlock(v, W, p); const out: string[] = []; let last = '';
  v.items.forEach((it, i) => { if (it.style !== last) { last = it.style; out.push(fit(p.c.bold(' ' + it.style[0].toUpperCase() + it.style.slice(1)), W)); } out.push(lines[i]); });
  return out;
}

function checklistBlock(v: View, W: number, p: P): string[] {
  const out: string[] = [];
  for (const { style, entries } of v.checklist) {
    const toks = entries.map(e => {
      const n = e.name + (e.shared.length ? `(+${e.shared.map(s => s.slice(0, 3)).join('+')})` : '');
      return p.holdMark(e.hold) + (e.hold === 'lost' ? p.c.red(n) : e.hold === 'missing' ? p.c.dim(n) : e.hold === 'away' ? p.c.yellow(n) : n);
    });
    out.push(...wrapTokens(toks, W, ` ${p.c.bold((style[0].toUpperCase() + style.slice(1)).padEnd(7))}`, 9));
  }
  return out;
}

function unattendedLine(v: View, W: number, p: P): string[] {
  const u = v.unattended; if (!u || v.now.ticks == null) return [];
  const { c } = p;
  const ua = `unattended ${dur(u.ticks)}`;
  const a = `official ${clock(v.now.ticks)} · ${u.ticks > 0 ? c.yellow(ua) : ua}`;
  const b = c.dim(`${u.partial ? '(since recorder v3) · ' : ''}adjusted ${clock(v.now.ticks - u.ticks)}`);
  const one = `${a} ${b}`;
  return visLen(one) <= W - 2 ? [center(one, W)] : [center(a, W), center(b, W)];
}

function timerBlock(v: View, W: number, big: boolean, p: P): string[] {
  const { c } = p;
  const t = clock(v.now.ticks, true);
  const col = (s: string) => v.now.state === 'running' ? (v.now.est ? c.green(s) : c.green(c.bold(s))) : v.now.state === 'paused' ? c.yellow(s) : c.dim(s);
  const est = v.now.est ? c.dim('est. ') : '';
  const note = v.now.note ? p.tone(v.now.state === 'running' ? 'dim' : 'warn', v.now.note) : '';
  if (big && v.now.ticks != null) {
    const g = bigText(t); const gw = visLen(g[0]) + 5;
    if (W >= gw + 2) {
      const lines = g.map((l, i) => center((i === 1 ? est : v.now.est ? '     ' : '') + col(l), W));
      if (note) lines.push(center(note, W));
      lines.push(...unattendedLine(v, W, p));
      return lines;
    }
  }
  return [center(est + col(t) + (note ? '  ' + note : ''), W), ...unattendedLine(v, W, p)];
}
export const bigTimerFits = (v: View, W: number) => v.now.ticks != null && W >= visLen(bigText(clock(v.now.ticks, true))[0]) + 7;

function extrasBlock(v: View, W: number, p: P): string[] {
  const { c } = p; const parts: string[] = [];
  if (v.bestPossible != null) parts.push(`Best possible ${clock(v.bestPossible)}`);
  if (v.bestRemaining != null) parts.push(`Best remaining ${clock(v.bestRemaining)}`);
  if (v.projected != null) parts.push(`Pace ${clock(v.projected)}` + (v.cmpTotal ? ' ' + (v.projected <= v.cmpTotal.ticks ? c.green('PB pace') : c.red('behind PB')) : ''));
  return parts.length ? wrapTokens(parts.map(x => x + '  '), W, ' ', 1) : [];
}

function nextBlock(v: View, W: number, p: P, max: number): string[] {
  const { c } = p; const out: string[] = [];
  const n = v.next;
  if (n.since == null) out.push(fit(` ${c.bold('Next BiS')}  no BiS item yet`, W));
  else {
    const col = n.since * 0.4 > 10 * 3600 ? (s: string) => c.red(c.bold(s)) : n.since * 0.4 > 3 * 3600 ? c.yellow : c.green;
    out.push(fit(` ${c.bold('Next BiS')}  last new item ${col(dur(n.since) + ' ago')} ${c.dim('(' + (n.lastName ?? '') + ')')}`, W));
  }
  const gated = n.targets.filter(t => t.skill);
  for (const t of gated.slice(0, max)) {
    const lvl = t.cur != null ? `${t.cur}/${t.level}` : `?/${t.level}`;
    const pct = t.pct != null ? t.pct : 0;
    const done = t.cur != null && t.cur >= t.level;
    const barW = W >= 70 ? 12 : 8;
    const status = done ? c.green('gate met') : `${p.bar(pct / 100, barW, pct >= 75 ? c.green : pct >= 40 ? c.yellow : c.red)} ${Math.floor(pct)}% xp`;
    const nm = W >= 80 ? t.item.replace(/_/g, ' ') : short(t.item);
    const sty = t.styles.map(s => W >= 80 ? s : STYLE_SHORT[s] ?? s).join('+');
    out.push(fit(`   ${nm} ${c.dim(`(${sty})`)}  ${t.skill} ${lvl} ${status}`, W));
  }
  const ungated = n.targets.filter(t => !t.skill);
  if (ungated.length && out.length < max + 1) out.push(fit(c.dim(`   no known gate: ${ungated.map(t => t.item.replace(/_/g, ' ')).join(', ')}`), W));
  return out;
}

function statusBlock(v: View, W: number, p: P): string[] {
  const { c } = p; const s = v.status;
  if (!s) return [fit(c.dim(' no live data'), W)];
  const out: string[] = [];
  if (s.hp) {
    const f = s.hp[1] ? s.hp[0] / s.hp[1] : 0;
    const col = f < 0.3 ? c.red : f < 0.5 ? c.yellow : c.green;
    out.push(fit(` HP ${p.bar(f, W >= 70 ? 20 : 12, col)} ${col(`${s.hp[0]}/${s.hp[1]}`)}${s.inCombat ? c.red(' in combat') : ''}${s.prayer != null ? c.dim(`  pray ${s.prayer}`) : ''}`, W));
  }
  const food = s.food == null ? '?' : s.food === 0 ? c.red('0') : s.food < 5 ? c.yellow(String(s.food)) : c.green(String(s.food));
  const free = s.free == null ? '?' : s.free === 0 ? c.yellow('0') : String(s.free);
  const idle = (s.idleSec ?? 0) > 120 ? c.yellow(` idle ${Math.round((s.idleSec ?? 0) / 60)}m`) : '';
  const al = s.autologout == null ? '' : s.autologout ? c.green(' · autologout on') : c.dim(' · autologout off');
  const what = s.loggedOutAuto ? c.yellow('logged out (auto)') : `${s.script ? s.script : c.yellow('no script')}${s.activity ? ' · ' + c.bold(s.activity) : ''}${idle}`;
  out.push(fit(` ${c.cyan(s.area)} · ${what}${al}`, W));
  out.push(fit(` food ${food} · free ${free} · coins ${kfmt(s.coins)} + bank ${kfmt(s.bank)}`, W));
  if (v.recent.length) out.push(fit(c.dim(` game: ${v.recent[v.recent.length - 1]}`), W));
  return out;
}

function activityBlock(v: View, W: number, max: number, p: P): string[] {
  const { c } = p;
  const tot = v.activity.reduce((n, [, t]) => n + t, 0);
  if (!tot || max <= 1) return [];
  const nameW = Math.min(16, Math.max(...v.activity.map(([k]) => k.length)));
  const barW = Math.max(6, Math.min(30, W - nameW - 22));
  const lines = v.activity.slice(0, max - 1).map(([k, t]) => fit(`   ${k.padEnd(nameW)} ${p.bar(t / tot, barW, k === 'idle' || k === 'dead' ? c.red : k === 'travel' || k === 'teleport' || k === 'bank/shop' ? c.yellow : c.green)} ${String(Math.round(100 * t / tot)).padStart(3)}% ${c.dim(dur(t))}`, W));
  return [fit(` ${c.bold('Time by activity')} ${c.dim(`(${dur(tot)} tagged)`)}`, W), ...lines];
}

function feedBlock(v: View, W: number, n: number, p: P): string[] {
  const { c } = p;
  if (n <= 0) return [];
  const head = fit(` ${c.bold('Events')}  ${v.deaths.total ? c.red(`${v.deaths.total} deaths`) + (v.deaths.before ? c.dim(` (${v.deaths.before} before recorder)`) : '') : c.dim('no deaths')}`, W);
  const items = v.feed.slice(-(n - 1)).reverse().map(e => {
    const t = c.dim((e.mark + clock(e.ticks)).padStart(11));
    const txt = e.kind === 'item' ? p.gold(e.text) : e.kind === 'death' || e.kind === 'lost' ? c.red(e.text) : e.kind === 'milestone' ? p.gold(c.bold(e.text))
      : e.kind === 'autologout' ? c.yellow(c.bold(e.text)) : e.kind === 'quest' ? c.cyan(e.text) : e.kind === 'regained' ? c.green(e.text) : e.kind === 'segment' ? c.dim(e.text) : e.text;
    return fit(` ${t}  ${txt}`, W);
  });
  return [head, ...items];
}

function footer(v: View, W: number, p: P): string {
  const keys = W >= 90 ? ' [c]ompare [r]un [i]tems [j/k]scroll [f]reload [?]help [q]uit' : W >= 70 ? ' [c]mp [r]un [i]tems [f]rld [?] [q]uit' : ' c r i f ? q';
  return fit(p.c.dim(keys) + padL(p.c.dim(v.footerRight + ' '), W - visLen(keys)), W);
}

function helpLines(W: number): string[] {
  return [
    '  c / C   next / previous comparison: fastest, best splits, each run, none',
    '  r / R   next / previous run to display',
    '  i       toggle item sub-splits;  j / k  scroll them',
    '  f       reload all files now;  q  quit',
    '',
    '  Marks: none = exact, * = estimate (chained segment),',
    '  <= = owned when the recorder started (upper bound), ~ = backfilled.',
    '  <= and ~ never count as gold or best ever. est. = timer is an estimate.',
    '  Items: ✓ held now, ✗ lost (gone 5+ min), ? away (gone < 5 min), · never owned.',
    '  Splits use first-owned times; the run is complete only when all are held.',
    '  Timer: in-game time (charged ticks x 0.4 s); frozen while logged out.',
  ].map(l => fit(l, W));
}

// ---- layout ----
export function renderView(v: View, width: number, height: number, color: boolean, big = true): string[] {
  const p = palette(color);
  const W = Math.max(40, width);
  const once = height >= 9999;
  const rule = (w: number) => p.c.dim('─'.repeat(w));
  const head = headerBlock(v, W, p);
  if (v.help) return [...head, rule(W), ...helpLines(W), rule(W), footer(v, W, p)];

  if (W >= 120) {
    // Two columns.
    const L = Math.min(Math.max(60, Math.floor(W * 0.5)), W - 60), R = W - L - 3;
    const bodyH = once ? 9999 : height - head.length - 3;
    // Left: splits, then items (scrolling) or the checklist + event feed.
    const left: string[] = [...splitsBlock(v, L, p), rule(L)];
    if (v.itemMode) {
      const leftRest = itemsWithHeaders(v, L, p);
      const room = bodyH - left.length;
      if (leftRest.length > room && !once) { const s = Math.max(0, Math.min(v.scroll, leftRest.length - room)); left.push(...leftRest.slice(s, s + Math.max(0, room))); }
      else left.push(...leftRest);
    } else {
      left.push(...checklistBlock(v, L, p), rule(L));
      left.push(...feedBlock(v, L, once ? 13 : Math.max(0, bodyH - left.length), p));
    }
    // Right: timer, extras, next, status, then the feed (item mode) or time by activity.
    const right: string[] = [];
    right.push(...timerBlock(v, R, big && bigTimerFits(v, R) && bodyH >= 16, p));
    right.push(...extrasBlock(v, R, p), rule(R), ...nextBlock(v, R, p, 3), rule(R), ...statusBlock(v, R, p), rule(R));
    if (v.itemMode) right.push(...feedBlock(v, R, once ? 13 : Math.max(0, bodyH - right.length), p));
    else right.push(...activityBlock(v, R, once ? 10 : Math.max(0, bodyH - right.length), p));
    const n = once ? Math.max(left.length, right.length) : bodyH;
    const body: string[] = [];
    for (let i = 0; i < n; i++) body.push(fit(left[i] ?? '', L) + p.c.dim(' │ ') + fit(right[i] ?? '', R));
    return [...head, rule(W), ...body, rule(W), footer(v, W, p)];
  }

  // One column: required lines first, then optional extras by priority while they fit.
  const splits = splitsBlock(v, W, p);
  const extras = extrasBlock(v, W, p);
  const nextAll = nextBlock(v, W, p, 3);
  const statusAll = statusBlock(v, W, p);
  const rest = v.itemMode ? itemsWithHeaders(v, W, p) : checklistBlock(v, W, p);
  const nStatusReq = Math.min(2, statusAll.length);
  const hasGame = v.recent.length > 0 && !!v.status;
  // head, rule, splits, rule, timer(1), extras, next line 1, rule, status (2 required), rule, footer
  const required = head.length + 1 + splits.length + 1 + timerBlock(v, W, false, p).length + extras.length + 1 + 1 + nStatusReq + 1 + 1;
  let budget = once ? 1e9 : height - required;
  const take = (n: number) => { if (n <= budget) { budget -= n; return true; } return false; };
  const bigN = timerBlock(v, W, true, p).length - 1;
  let useBig = false, gates = 0, statusN = nStatusReq, restN = 0, feedN = 0;
  const moneyIdx = nStatusReq < statusAll.length - (hasGame ? 1 : 0) ? 1 : 0; // food/coins line available
  const steps: (() => void)[] = v.itemMode ? [
    () => { const n = Math.min(rest.length, 4); if (take(n + 1)) restN = n; },
    () => { if (big && bigTimerFits(v, W) && take(bigN)) useBig = true; },
    () => { if (moneyIdx && take(1)) statusN++; },
    () => { if (take(1)) gates = 1; },
    () => { const n = Math.min(rest.length - restN, budget - (restN ? 0 : 1)); if (n > 0) { take(n + (restN ? 0 : 1)); restN += n; } },
    () => { if (budget >= 3) { feedN = budget - 1; take(budget); } },
  ] : [
    () => { if (moneyIdx && take(1)) statusN++; },
    () => { if (big && bigTimerFits(v, W) && take(bigN)) useBig = true; },
    () => { while (gates < nextAll.length - 1 && gates < 2 && take(1)) gates++; },
    () => { if (take(rest.length + 1)) restN = rest.length; },
    () => { if (budget >= 4) { take(1); feedN = 3; take(3); } },
    () => { if (hasGame && take(1)) statusN++; },
    () => { while (gates < nextAll.length - 1 && take(1)) gates++; },
    () => { if (feedN) { feedN += budget; take(budget); } else if (budget >= 3) { feedN = budget - 1; take(budget); } },
  ];
  for (const s of steps) s();
  if (once) { gates = nextAll.length - 1; statusN = statusAll.length; restN = rest.length; feedN = 13; useBig = big && bigTimerFits(v, W); }
  const timer = timerBlock(v, W, useBig, p);
  let restLines = rest.slice(0, restN);
  if (!once && restN < rest.length && restN > 0) { const s0 = Math.max(0, Math.min(v.scroll, rest.length - restN)); restLines = rest.slice(s0, s0 + restN); }
  const out = [...head, rule(W), ...splits, rule(W), ...timer, ...extras, ...nextAll.slice(0, 1 + gates), rule(W), ...statusAll.slice(0, statusN)];
  if (restLines.length) out.push(rule(W), ...restLines);
  const feed = feedBlock(v, W, feedN, p);
  if (feed.length) out.push(rule(W), ...feed);
  out.push(rule(W), footer(v, W, p));
  if (!once && out.length > height) return [...out.slice(0, Math.max(0, height - 2)), rule(W), footer(v, W, p)];
  return out;
}

// ---- screen ----
export class Screen {
  private prev: string[] = [];
  enter() { process.stdout.write('\x1b[?1049h\x1b[?25l\x1b[2J'); }
  leave() { process.stdout.write('\x1b[0m\x1b[?25h\x1b[?1049l'); }
  size() { return { w: process.stdout.columns || 80, h: process.stdout.rows || 24 }; }
  invalidate() { this.prev = []; process.stdout.write('\x1b[2J'); }
  draw(lines: string[]) {
    const { h } = this.size();
    let buf = '';
    for (let i = 0; i < h; i++) {
      const l = lines[i] ?? '';
      if (this.prev[i] !== l) buf += `\x1b[${i + 1};1H\x1b[2K${l}`;
    }
    this.prev = lines.slice(0, h);
    if (buf) process.stdout.write(buf);
  }
}
