import { runScript } from '../../../sdk/runner';
import delrith from '../lib/delrith';
await runScript(async ({ bot, sdk }) => {
    const r: any = await delrith({ bot, sdk });
    for (const l of r.log) console.log('LOG', l.slice(0, 250));
    console.log('hp', r.hp);
}, { timeout: 200_000 });
