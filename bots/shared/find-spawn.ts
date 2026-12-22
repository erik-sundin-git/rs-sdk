// Usage: bun bots/yaboi/find-spawn.ts <obj config name regex>   e.g. cadavaberries
// Prints exact world coords of ground-item spawns from server map files.
import { readFileSync, readdirSync } from 'fs';
const pat = new RegExp(process.argv[2] ?? '', 'i');
const pack = readFileSync('server/content/pack/obj.pack', 'utf-8');
const ids = new Map<number, string>();
for (const l of pack.split('\n')) { const m = l.match(/^(\d+)=(.+)$/); if (m && pat.test(m[2]) && !m[2].startsWith('cert_')) ids.set(+m[1], m[2]); }
const dir = 'server/content/maps';
for (const f of readdirSync(dir)) {
    const mm = f.match(/^m(\d+)_(\d+)\.jm2$/); if (!mm) continue;
    const c = readFileSync(`${dir}/${f}`, 'utf-8'); const i = c.indexOf('==== OBJ ===='); if (i < 0) continue;
    const after = c.slice(i + 13); const j = after.indexOf('===='); const block = j < 0 ? after : after.slice(0, j);
    for (const line of block.split('\n')) {
        const m = line.trim().match(/^(\d+)\s+(\d+)\s+(\d+):\s*(\d+)\s+(\d+)$/); if (!m) continue;
        const name = ids.get(+m[4]); if (!name) continue;
        console.log(`${name} x=${+mm[1] * 64 + +m[2]} z=${+mm[2] * 64 + +m[3]} level=${m[1]} qty=${m[5]}`);
    }
}
