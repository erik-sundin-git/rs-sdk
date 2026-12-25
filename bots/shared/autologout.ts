// Auto-logout watchdog for timed runs (no AI, so agent usage limits don't stop it).
// Logs the bot out when nobody is driving it: no controller AND no XP for IDLE_MIN minutes (default 10)
// and not in combat. Logged-out time is not charged, so in-game run time stays clean.
// Reads bots/<bot>/run/live.json (written by runlog.ts) + /status; connects only for the one-shot logout.
//   nohup nix develop -c bun bots/shared/autologout.ts <bot> > bots/<bot>/run/autologout.log 2>&1 &
// Re-arms once the bot is back in game. Each logout is recorded as a runlog label "auto-logout (idle Nm)".
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

const bot = process.argv[2];
if (!bot) { console.error('usage: autologout.ts <bot>'); process.exit(2); }
const IDLE_SEC = Number(process.env.IDLE_MIN ?? 10) * 60;
const HOST = 'https://rs-sdk.maxbittker.com';
const runDir = join(import.meta.dir, '..', bot, 'run');
const shared = import.meta.dir;
writeFileSync(join(runDir, 'autologout.pid'), String(process.pid));
const log = (m: string) => console.log(`${new Date().toISOString()} ${m}`);
log(`autologout ${bot}: idle limit ${IDLE_SEC / 60} min`);

let armed = true;
for (;;) {
    await Bun.sleep(30_000);
    try {
        const status: any = await (await fetch(`${HOST}/status/${bot}`, { signal: AbortSignal.timeout(8000) })).json();
        const inGame = status?.status === 'active' && status?.inGame;
        const controllers = Array.isArray(status?.controllers) ? status.controllers.length : -1;
        if (!inGame) { continue; }
        if (!armed) { log('bot back in game: re-armed'); armed = true; }
        const lp = join(runDir, 'live.json');
        if (!existsSync(lp)) continue;
        const live = JSON.parse(readFileSync(lp, 'utf8'));
        const fresh = Date.now() - Date.parse(live.updated) < 60_000;
        if (!fresh || controllers !== 0 || live.script || live.inCombat || (live.idleSec ?? 0) < IDLE_SEC) continue;
        log(`unattended: no controller, idle ${Math.round(live.idleSec / 60)} min at ${live.pos} -> logging out`);
        const r = Bun.spawnSync([process.execPath, join(shared, 'logout-now.ts'), bot], { stdout: 'pipe', stderr: 'pipe', timeout: 60_000 });
        const out = (r.stdout.toString() + r.stderr.toString()).split('\n').filter(l => /LOGOUT/.test(l)).join(' ') || `exit ${r.exitCode}`;
        log(out);
        if (/LOGOUT ok|already/.test(out)) {
            armed = false;
            Bun.spawnSync([process.execPath, join(shared, 'runlog.ts'), bot, '--label', `auto-logout (idle ${Math.round(live.idleSec / 60)}m)`], { timeout: 20_000 });
        }
    } catch (e) { log(`error: ${e}`); }
}
