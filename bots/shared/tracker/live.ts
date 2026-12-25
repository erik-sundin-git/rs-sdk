// Live data for the tracker: live.json + events.jsonl (written by runlog.ts), /status polling, a read-only /state
// fallback when the recorder is down, and the hiscore cross-check. Never opens a game controller connection.
import { existsSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { TICK_MS } from '../runcore';

export const EXTRAPOLATE_CAP_MS = 25_000; // freeze (STALE) this long after the last sample
export const SNAP_TICKS = 75;             // > 30 s behind/ahead: snap instead of slewing
export const LIVE_FRESH_MS = 30_000;      // live.json older than this = no live recorder data
export const RECORDER_DOWN_MS = 60_000;

export type Sample = { tick: number; wallMs: number; source: 'live.json' | 'state' };

/** Smooth, monotonic display of a tick counter sampled every ~10 s. */
export class SmoothClock {
  sample: Sample | null = null;
  shown: number | null = null;
  private lastNow = 0;
  online = true;

  push(s: Sample) { if (this.sample && s.tick === this.sample.tick && s.wallMs === this.sample.wallMs) return; this.sample = s; }
  /** Raw target: the sample extrapolated at 1 tick / 400 ms, capped. */
  target(now: number): number | null {
    if (!this.sample) return null;
    if (!this.online) return this.sample.tick;
    return this.sample.tick + Math.min(Math.max(0, now - this.sample.wallMs), EXTRAPOLATE_CAP_MS) / TICK_MS;
  }
  stale(now: number) { return !this.sample || now - this.sample.wallMs > EXTRAPOLATE_CAP_MS; }
  /** Advance the shown value to `now`: follow the target; when ahead of it, slow to 0.5x; never go back
   * unless the gap is over SNAP_TICKS (a re-anchor or a new segment). */
  tick(now: number): number | null {
    const t = this.target(now);
    if (t == null) return null;
    if (this.shown == null || Math.abs(t - this.shown) > SNAP_TICKS) { this.shown = t; this.lastNow = now; return t; }
    const dt = Math.max(0, now - this.lastNow) / TICK_MS; this.lastNow = now;
    if (this.shown <= t) this.shown = t;
    else if (this.online && !this.stale(now)) this.shown += dt * 0.5; // target runs at 1x, so it catches up
    return this.shown;
  }
  reset() { this.shown = null; }
}

export type Health = {
  recorderAlive: boolean; recorderPid: number | null;
  liveAgeMs: number | null; statusInGame: boolean | null; statusAt: number | null;
  online: boolean; offlineSince: number | null; usingStateFallback: boolean;
  idleSec: number | null; script: string | null;
};

export type HiscoreRow = { playtime: number; level: number; at: number };

const pidAlive = (pid: number) => { try { process.kill(pid, 0); return true; } catch (e: any) { return e?.code === 'EPERM'; } };

export class LiveSource {
  live: any = null;
  liveMtime = 0;
  status: any = null; statusAt: number | null = null;
  stateSample: { tick: number; wallMs: number; gameMessages: any[] } | null = null;
  hiscore: HiscoreRow | null = null;
  offlineSince: number | null = null;
  private host: string; private pw: string;
  private lastStatus = 0; private lastState = 0; private lastHiscore = 0;
  constructor(public runDir: string, public bot: string, opts: { host?: string; password?: string; net?: boolean } = {}) {
    let env: Record<string, string> = {};
    try { env = Object.fromEntries(readFileSync(join(runDir, '..', 'bot.env'), 'utf-8').split('\n').filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])); } catch {}
    this.host = opts.host ?? `https://${env.SERVER ?? 'rs-sdk.maxbittker.com'}`;
    this.pw = opts.password ?? env.PASSWORD ?? '';
    this.net = opts.net ?? true;
  }
  net: boolean;

  readLive(): boolean {
    const p = join(this.runDir, 'live.json');
    if (!existsSync(p)) return false;
    const m = statSync(p).mtimeMs; if (m === this.liveMtime) return false;
    try { this.live = JSON.parse(readFileSync(p, 'utf-8')); this.liveMtime = m; return true; } catch { return false; } // partial write: retry next time
  }
  /** bots/shared/autologout.ts watchdog: alive if <runDir>/autologout.pid names a live process; null if never started. */
  autologoutAlive(): boolean | null { try { const n = Number(readFileSync(join(this.runDir, 'autologout.pid'), 'utf-8').trim()); return n > 0 ? pidAlive(n) : false; } catch { return null; } }
  recorderPid(): number | null { try { const n = Number(readFileSync(join(this.runDir, 'runlog.pid'), 'utf-8').trim()); return n > 0 ? n : null; } catch { return null; } }

  private async get(path: string) { try { const r = await fetch(this.host + path, { signal: AbortSignal.timeout(8000) }); return r.ok ? await r.json() : null; } catch { return null; } }

  /** Call often; does its own rate limiting. Returns true when something changed. */
  async poll(now = Date.now()): Promise<boolean> {
    let changed = this.readLive();
    if (!this.net) return changed;
    if (now - this.lastStatus >= 5000) { this.lastStatus = now; const s = await this.get(`/status/${this.bot}`); if (s) { this.status = s; this.statusAt = Date.now(); changed = true; } }
    const h = this.health(now);
    if (h.usingStateFallback && now - this.lastState >= 2000) {
      this.lastState = now;
      const r = await this.get(`/state/${this.bot}?password=${encodeURIComponent(this.pw)}`);
      if (r?.state && typeof r.state.tick === 'number') { this.stateSample = { tick: r.state.tick, wallMs: Date.now() - (r.stateAge ?? 0), gameMessages: r.state.gameMessages ?? [] }; changed = true; }
    }
    if (!h.online && now - this.lastHiscore >= 60_000) {
      this.lastHiscore = now;
      const r = await this.get(`/api/hiscores?player=${this.bot.toLowerCase()}&category=0&limit=1`);
      if (r?.player) { this.hiscore = { playtime: r.player.playtime, level: r.player.level, at: Date.now() }; changed = true; }
    }
    return changed;
  }

  /** The newest tick sample from either live.json or the /state fallback. */
  sample(): Sample | null {
    const a: Sample | null = this.live?.tick != null ? { tick: this.live.tick, wallMs: Date.parse(this.live.updated) - (this.live.stateAgeMs ?? 0), source: 'live.json' } : null;
    const b: Sample | null = this.stateSample ? { tick: this.stateSample.tick, wallMs: this.stateSample.wallMs, source: 'state' } : null;
    if (a && b) return b.wallMs > a.wallMs ? b : a;
    return a ?? b;
  }

  health(now = Date.now()): Health {
    const pid = this.recorderPid();
    const alive = pid != null && pidAlive(pid);
    const liveAge = this.live?.updated ? now - Date.parse(this.live.updated) : null;
    const inGame = this.status ? !!(this.status.status === 'active' && this.status.inGame) : null;
    const liveFresh = liveAge != null && liveAge < LIVE_FRESH_MS;
    const recorderDown = !alive || (liveAge != null && liveAge > RECORDER_DOWN_MS && inGame === true) || (liveAge == null && inGame === true);
    const fallback = recorderDown && inGame === true;
    const stateFresh = !!this.stateSample && now - this.stateSample.wallMs < LIVE_FRESH_MS;
    // Online: status says in game (if known), and some tick source is fresh.
    const online = (inGame ?? true) && (liveFresh || (fallback && stateFresh));
    if (online) this.offlineSince = null; else if (this.offlineSince == null) this.offlineSince = now;
    return { recorderAlive: alive && !recorderDown, recorderPid: pid, liveAgeMs: liveAge, statusInGame: inGame, statusAt: this.statusAt, online, offlineSince: this.offlineSince,
      usingStateFallback: fallback, idleSec: this.live?.idleSec ?? null, script: this.live?.script ?? null };
  }
}

/** Alert hook (not active in this build): called by the tracker on health transitions. Later: bell + notify-send. */
export type Alert = { kind: 'idle' | 'offline' | 'recorder_down' | 'death' | 'low_hp'; text: string };
export let onAlert: (a: Alert) => void = () => {};
export function setAlertHandler(fn: (a: Alert) => void) { onAlert = fn; }
