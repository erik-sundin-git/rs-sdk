// BiS run tracker: a LiveSplit-style TUI for timed BiS runs (plan: runs/bis/TRACKER_PLAN.md).
//   nix develop -c bun bots/shared/tracker/tracker.ts [bot|runDir] [--vs fastest|best|none|<runId>] [--items]
//   ... --once [--color] [--width N] [--height N] [--plain]   print one frame (for agents / pipes; --plain = no big digits)
//   ... --json                                                print the view model as JSON
// Read-only: reads bots/*/run*/ files and the public HTTP endpoints. Never connects to the game as a controller.
import { statSync } from 'fs';
import { join, resolve } from 'path';
import { chargedAt, loadRun, type Run } from '../runcore';
import { discoverRuns, comparisonCycle, type Comparison } from './model';
import { LiveSource, SmoothClock, onAlert, type Health } from './live';
import { renderView, Screen, type View } from './render';
import { buildView as buildViewModel } from './view';

const args = process.argv.slice(2);
const flag = (k: string) => args.includes(k);
const opt = (k: string) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const positional = args.filter((a, i) => !a.startsWith('--') && !['--vs', '--width', '--height'].includes(args[i - 1] ?? ''));
const BOTS = resolve(import.meta.dir, '..', '..');

// ---- runs ----
let runs: Run[] = discoverRuns(BOTS);
if (!runs.length) { console.error(`no BiS runs found under ${BOTS}/*/run*/meta.json`); process.exit(1); }
const liveMtime = (r: Run) => { try { return statSync(join(r.dir, 'live.json')).mtimeMs; } catch { return 0; } };
function pickInitial(): number {
  const want = positional[0];
  if (want) {
    const abs = resolve(want);
    const i = runs.findIndex(r => resolve(r.dir) === abs || r.meta.bot === want || r.name === want || r.dir.split('/').slice(-2)[0] === want);
    if (i < 0) { console.error(`no run matches ${want}; known: ${runs.map(r => r.name).join(', ')}`); process.exit(1); }
    return i;
  }
  return runs.map((r, i) => [liveMtime(r), i]).sort((a, b) => b[0] - a[0])[0][1];
}
let curIdx = pickInitial();
const vs = opt('--vs');
let comparison: Comparison = !vs || vs === 'fastest' ? { kind: 'fastest' } : vs === 'best' ? { kind: 'best' } : vs === 'none' ? { kind: 'none' } : { kind: 'run', name: vs };
let itemMode = flag('--items');
let scroll = 0, help = false;

const botOf = (r: Run) => r.meta.bot ?? r.dir.split('/').slice(-2)[0];
let src = new LiveSource(runs[curIdx].dir, botOf(runs[curIdx]));
let clk = new SmoothClock();
const fileSig = (r: Run) => { try { const s = statSync(join(r.dir, 'events.jsonl')); return `${s.size}:${s.mtimeMs}`; } catch { return ''; } };
let curSig = fileSig(runs[curIdx]);
let lastOthersReload = Date.now();
// Activity: the previous live.json activityTicks sample, to show what grew since.
let prevActivity: Record<string, number> | null = null, lastActivity: Record<string, number> | null = null, lastActivityTick = -1;

function reloadCurrent(force = false) {
  const r = runs[curIdx]; const sig = fileSig(r);
  if (!force && sig === curSig) return false;
  try { runs[curIdx] = loadRun(r.dir); curSig = sig; return true; } catch { return false; }
}
function reloadAll() {
  const keep = runs[curIdx].dir;
  runs = discoverRuns(BOTS);
  curIdx = Math.max(0, runs.findIndex(r => r.dir === keep));
  curSig = fileSig(runs[curIdx]); lastOthersReload = Date.now();
}
function switchRun(d: number) {
  curIdx = (curIdx + d + runs.length) % runs.length;
  src = new LiveSource(runs[curIdx].dir, botOf(runs[curIdx])); clk = new SmoothClock(); curSig = fileSig(runs[curIdx]); scroll = 0;
  prevActivity = lastActivity = null; lastActivityTick = -1;
  void src.poll();
}

function currentTicks(run: Run, h: Health, now: number, smooth: boolean): { ticks: number | null; exact: boolean; seg: number | null } {
  const s = src.sample();
  if (!s) return { ticks: run.nowRow?.ticks ?? null, exact: false, seg: null };
  clk.push(s); clk.online = h.online;
  const t = smooth ? clk.tick(now) : clk.target(now);
  const lastSeg = run.segIds[run.segIds.length - 1] ?? 0;
  const info = run.segInfo.get(lastSeg);
  // A tick lower than the segment's start means a relog the recorder has not logged yet: chain a new segment.
  const seg = info && s.tick < info.start ? lastSeg + 1 : lastSeg;
  const c = chargedAt(run, seg, t ?? s.tick, seg !== lastSeg ? s.tick : undefined);
  if (!c) return { ticks: null, exact: false, seg };
  return { ticks: c.ticks, exact: c.exact && s.source === 'live.json', seg };
}

function view(now: number, smooth: boolean): View {
  const run = runs[curIdx];
  const h = src.health(now);
  const cur = currentTicks(run, h, now, smooth);
  const L = src.live;
  if (L?.activityTicks && L.tick !== lastActivityTick) { prevActivity = lastActivity; lastActivity = L.activityTicks; lastActivityTick = L.tick; }
  return buildViewModel({
    runs, cur: run, comparison, itemMode, scroll, help, live: L, health: h, now,
    nowTicks: cur.ticks, nowExact: cur.exact, seg: cur.seg, stale: clk.stale(now),
    hiscore: src.hiscore, stateMessages: src.stateSample?.gameMessages ?? null, prevActivity, autologout: src.autologoutAlive(),
  });
}

// ---- once / json ----
if (flag('--once') || flag('--json')) {
  await src.poll();
  const v = view(Date.now(), false);
  if (flag('--json')) { console.log(JSON.stringify(v, null, 1)); process.exit(0); }
  const w = Number(opt('--width') ?? (process.stdout.isTTY ? process.stdout.columns : 100)) || 100;
  const hh = Number(opt('--height') ?? 9999) || 9999;
  console.log(renderView(v, w, hh, flag('--color'), !flag('--plain')).join('\n'));
  process.exit(0);
}

// ---- TUI ----
if (!process.stdin.isTTY || !process.stdout.isTTY) { console.error('not a terminal: use --once or --json'); process.exit(2); }
const screen = new Screen();
let done = false;
const cleanup = () => { if (done) return; done = true; screen.leave(); try { process.stdin.setRawMode(false); } catch {} };
process.on('exit', cleanup);
process.on('SIGINT', () => { cleanup(); process.exit(0); });
process.on('SIGTERM', () => { cleanup(); process.exit(0); });
process.on('uncaughtException', e => { cleanup(); console.error(e); process.exit(1); });
screen.enter();
process.stdin.setRawMode(true);
process.stdin.resume();
process.stdin.on('data', (b: Buffer) => {
  const k = b.toString();
  if (k === 'q' || k === '\x03') { cleanup(); process.exit(0); }
  const cyc = comparisonCycle(runs, runs[curIdx]);
  const ci = Math.max(0, cyc.findIndex(x => JSON.stringify(x) === JSON.stringify(comparison)));
  if (k === 'c') comparison = cyc[(ci + 1) % cyc.length];
  else if (k === 'C') comparison = cyc[(ci - 1 + cyc.length) % cyc.length];
  else if (k === 'r') switchRun(1);
  else if (k === 'R') switchRun(-1);
  else if (k === 'i') { itemMode = !itemMode; scroll = 0; }
  else if (k === 'j' || k === '\x1b[B') scroll++;
  else if (k === 'k' || k === '\x1b[A') scroll = Math.max(0, scroll - 1);
  else if (k === 'f') { reloadAll(); clk.reset(); }
  else if (k === '?') help = !help;
  screen.invalidate();
});
process.stdout.on('resize', () => screen.invalidate());

// Alerts: edge-triggered hook (handler is a no-op in this build; later bell + notify-send).
let prevH: Partial<Record<string, boolean>> = {}; let prevDeaths = runs[curIdx].deaths;
function alerts(h: Health) {
  const cur = { offline: !h.online, recorder_down: !h.recorderAlive, idle: h.online && (h.idleSec ?? 0) > 120 };
  for (const [k, v] of Object.entries(cur)) if (v && !prevH[k]) onAlert({ kind: k as any, text: k });
  prevH = cur;
  if (runs[curIdx].deaths > prevDeaths) onAlert({ kind: 'death', text: 'death' });
  prevDeaths = runs[curIdx].deaths;
}

let polling = false;
setInterval(async () => {
  if (polling) return; polling = true;
  try {
    await src.poll();
    reloadCurrent();
    if (Date.now() - lastOthersReload > 60_000) reloadAll();
    alerts(src.health());
  } finally { polling = false; }
}, 1000);
void src.poll();
setInterval(() => {
  const { w, h } = screen.size();
  screen.draw(renderView(view(Date.now(), true), w, h, true));
}, 100);
