// Run report / cross-run comparison from runlog.ts events.
//   bun bots/shared/runreport.ts <runDir> [<runDir>...]     e.g. bots/CDN4GNThA/run bots/NewBot/run
// In-game time = charged ticks x 0.4 s. A segment's offset is exact when anchored (runlog --calibrate);
// otherwise it is chained from the previous segment (+6 relog ticks) and marked '*' (estimate, undercounts grace time).
// Pre-recorder milestones (meta.backfill) are marked '~' (wall-clock estimate).
// The run model lives in runcore.ts (shared with the tracker TUI in tracker/).
import { hms, loadRun } from './runcore';

const dirs = process.argv.slice(2);
if (!dirs.length) { console.error('usage: runreport.ts <runDir> [<runDir>...]'); process.exit(2); }
const runs = dirs.map(loadRun);

const allIds = [...new Set(runs.flatMap(r => [...r.rows.values()].sort((a, b) => a.ticks - b.ticks).map(x => x.id)))];
const order = (id: string) => Math.min(...runs.map(r => r.rows.get(id)?.ticks ?? Infinity));
allIds.sort((a, b) => order(a) - order(b));
const w = Math.max(...allIds.map(i => i.length), 10);
console.log(['milestone'.padEnd(w), ...runs.map(r => r.name.padEnd(16))].join('  '));
// Delta vs the best (fastest) run on each milestone: '+' behind, '-' ahead. Shown when comparing 2+ runs.
const sgn = (t: number) => (t > 0 ? '+' : t < 0 ? '-' : '±') + hms(Math.abs(t)).replace(/^0h/, '');
for (const id of allIds) {
  const best = Math.min(...runs.map(r => r.rows.get(id)?.ticks ?? Infinity));
  console.log([id.padEnd(w), ...runs.map(r => { const x = r.rows.get(id); if (!x) return '-'.padEnd(16);
    const d = runs.length > 1 && Number.isFinite(best) ? ` ${sgn(x.ticks - best)}` : ''; return `${x.mark}${hms(x.ticks)}${d}`.padEnd(16); })].join('  '));
}
console.log(['(latest)'.padEnd(w), ...runs.map(r => (r.nowRow ? `${r.nowRow.mark}${hms(r.nowRow.ticks)}` : '-').padEnd(16))].join('  '));
for (const r of runs) console.log(`${r.name}: ${r.segs} segments, ${r.anchored} anchored, deaths recorded ${r.deaths}${r.meta.deathsBefore ? ` (+${r.meta.deathsBefore} before recorder)` : ''}`);
// Where the time went (recorder activity tags, from the latest snapshot; only covers time since tagging began).
for (const r of runs) { const a = Object.entries(r.activity).sort((x, y) => y[1] - x[1]); const tot = a.reduce((n, [, v]) => n + v, 0);
  if (tot) console.log(`${r.name} time by activity (${hms(tot)} tagged): ` + a.map(([k, v]) => `${k} ${hms(v).replace(/^0h/, '')} (${Math.round(100 * v / tot)}%)`).join(', ')); }
console.log("marks: none = exact, * = estimate (chained segment), <= = owned when recorder started (upper bound), ~ = backfilled from wall-clock notes");
