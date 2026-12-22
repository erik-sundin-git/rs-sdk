import { runScript } from '../../../sdk/runner';
import vamp from '../lib/vampire';
await runScript(async ({ bot, sdk }) => {
    const r: any = await vamp({ bot, sdk });
    for (const l of r.log) console.log('LOG', l.slice(0, 250));
    console.log('hp', sdk.getState()!.player.hp);
}, { timeout: 280_000 });
