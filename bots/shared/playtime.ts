// In-game time tracker. Polls the gateway's /status/<bot> (no game connection, never takes control)
// and accumulates time into bots/<bot>/playtime.json:
//   onlineMs - bot logged in and its state fresh (the real "in-game time")
//   movingMs - polls where the position changed (rough activity; misses stationary skilling)
// Usage:
//   bun bots/shared/playtime.ts <bot>                 # run the tracker (leave it running, e.g. under nohup)
//   bun bots/shared/playtime.ts <bot> --report        # print totals and splits
//   bun bots/shared/playtime.ts <bot> --split <label> # record a split at the current totals
import { existsSync, readFileSync, writeFileSync, renameSync } from 'fs';
import { join } from 'path';

const POLL_MS = 15_000, MAX_GAP_MS = 45_000, FRESH_MS = 15_000;
const [bot, cmd, ...rest] = process.argv.slice(2);
if (!bot) { console.error('usage: bun bots/shared/playtime.ts <bot> [--report | --split <label>]'); process.exit(2); }

const dir = join(import.meta.dir, '..', bot);
const file = join(dir, 'playtime.json');
type Split = { label: string; at: string; onlineMs: number; movingMs: number };
type Data = { since: string; onlineMs: number; movingMs: number; lastSeen?: string; splits: Split[] };
const load = (): Data => existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { since: new Date().toISOString(), onlineMs: 0, movingMs: 0, splits: [] };
const save = (d: Data) => { writeFileSync(file + '.tmp', JSON.stringify(d, null, 2)); renameSync(file + '.tmp', file); };
const hms = (ms: number) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 3600)}h${String(Math.floor(s / 60) % 60).padStart(2, '0')}m${String(s % 60).padStart(2, '0')}s`; };

function server(): string {
    const env = join(dir, 'bot.env');
    const m = existsSync(env) ? readFileSync(env, 'utf8').match(/^SERVER=(.+)$/m) : null;
    const host = (m?.[1] ?? 'rs-sdk.maxbittker.com').trim();
    return /^https?:/.test(host) ? host : host === 'localhost' ? 'http://localhost' : `https://${host}`;
}

if (cmd === '--report') {
    const d = load();
    console.log(`${bot}: online ${hms(d.onlineMs)}, moving ${hms(d.movingMs)} (measured since ${d.since}; last seen ${d.lastSeen ?? 'never'})`);
    for (const s of d.splits) console.log(`  split ${s.label}: online ${hms(s.onlineMs)}, moving ${hms(s.movingMs)} at ${s.at}`);
    process.exit(0);
}
if (cmd === '--split') {
    const label = rest.join(' ').trim(); if (!label) { console.error('--split needs a label'); process.exit(2); }
    const d = load(); d.splits.push({ label, at: new Date().toISOString(), onlineMs: d.onlineMs, movingMs: d.movingMs }); save(d);
    console.log(`split ${label}: online ${hms(d.onlineMs)}, moving ${hms(d.movingMs)}`);
    process.exit(0);
}

const url = `${server()}/status/${bot}`;
let lastPoll = Date.now(), lastPos = '';
console.log(`tracking ${bot} via ${url} -> ${file}`);
while (true) {
    await new Promise(r => setTimeout(r, POLL_MS));
    const now = Date.now(), dt = Math.min(now - lastPoll, MAX_GAP_MS); lastPoll = now;
    try {
        const j: any = await (await fetch(url, { signal: AbortSignal.timeout(8000) })).json();
        const online = j.status === 'active' && j.inGame === true && (j.stateAge ?? 0) < FRESH_MS;
        const pos = `${j.player?.worldX},${j.player?.worldZ}`;
        // Re-read each poll so a concurrent --split is never overwritten.
        const d = load();
        if (online) {
            d.onlineMs += dt; d.lastSeen = new Date(now).toISOString();
            if (lastPos && pos !== lastPos) d.movingMs += dt;
        }
        lastPos = online ? pos : '';
        save(d);
    } catch { /* status fetch failed: count nothing for this interval */ }
}
