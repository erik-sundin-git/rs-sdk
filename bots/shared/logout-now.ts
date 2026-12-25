// One-shot safe logout: clicks the Logout button (component 2458) and waits until the server drops the session.
//   bun bots/shared/logout-now.ts <bot>
// Refuses while in combat (the game would refuse too). Exit 0 = logged out, 2 = refused, 1 = failed.
import { runScript } from '../../sdk/runner';

await runScript(async ({ sdk }) => {
    const s = sdk.getState();
    if (!s?.inGame) { console.log('LOGOUT already logged out'); return; }
    if (s.player?.combat?.inCombat) { console.log('LOGOUT refused: in combat'); process.exitCode = 2; return; }
    for (let attempt = 1; attempt <= 3; attempt++) {
        await sdk.sendClickComponent(2458);
        const ok = await sdk.waitForCondition(st => !st.inGame, 8_000).then(() => true).catch(() => false);
        if (ok || !sdk.getState()?.inGame) { console.log(`LOGOUT ok (attempt ${attempt})`); return; }
    }
    console.log('LOGOUT failed: still in game after 3 tries'); process.exitCode = 1;
}, { timeout: 45_000 });
