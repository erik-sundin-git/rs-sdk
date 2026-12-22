// Reusable quest dialog driver for execute_code `script`.
// args: { npc?: string (regex source), choices?: string[] (regex sources, tried in order of preference), maxSteps?: number }
// Talks to the NPC (if given), then clicks through dialog: picks the first option matching any
// choice pattern (earlier patterns win), otherwise continues. Returns the transcript.
export default async ({ bot, sdk, args }: any) => {
    const choices: RegExp[] = (args?.choices ?? []).map((c: string) => new RegExp(c, 'i'));
    const used = new Set<number>();
    const transcript: string[] = [];
    if (args?.walk) {
        const w = await bot.walkTo(args.walk[0], args.walk[1], args.walk[2] ?? 3);
        if (!w.success) return { ok: false, msg: `walk: ${w.message}`, transcript };
    }
    if (args?.npc) {
        const r = await bot.talkTo(new RegExp(args.npc, 'i'));
        if (!r.success) return { ok: false, msg: r.message, transcript };
    }
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    let idle = 0;
    let lastPage = '';
    let clicks = 0;
    // Hard caps: dialogs should never take long. Whole dialog <= args.timeoutMs (default 25s);
    // a page that doesn't change after 3 clicks means our click isn't registering -> abort loudly.
    const deadline = Date.now() + (args?.timeoutMs ?? 25_000);
    let samePage = 0;
    while (clicks < (args?.maxSteps ?? 120)) {
        if (Date.now() > deadline) return { ok: false, msg: 'dialog timeout', transcript };
        const d = sdk.getState()?.dialog;
        if (!d?.isOpen) {
            if (++idle > (args?.idle ?? 16)) break;
            await sleep(300);
            continue;
        }
        idle = 0;
        if (d.isWaiting) { await sleep(250); continue; }
        // `text` is usually empty; the page's text lives in allComponents (non-button text components)
        const compText = (d.allComponents ?? []).filter((c: any) => c.text && !c.buttonType && !/^(Select an Option|Click here to continue)$/i.test(c.text)).map((c: any) => c.text).join(' ');
        const text = (d.text || compText).replace(/\s+/g, ' ').trim();
        const opts = d.options.map((o: any) => o.text);
        transcript.push(opts.length > 1 ? `${text} [${opts.join(' | ')}]` : text);
        let pick: any = null;
        if (d.options.length > 1) {
            for (let ci = 0; ci < choices.length && !pick; ci++) {
                if (used.has(ci) && args?.once) continue;
                const o = d.options.find((o: any) => choices[ci].test(o.text));
                if (o) { pick = o; used.add(ci); }
            }
            // Menu with nothing we want (e.g. trailing small-talk menu): close it rather than clicking index 0, which is
            // "continue" and does nothing on an options page.
            if (!pick) {
                if (args?.closeOnNoMatch !== false) { await sdk.sendCloseModal().catch(() => {}); }
                return { ok: true, msg: 'stopped at unmatched menu', options: opts, transcript };
            }
        }
        // A lone 'Click here to continue' button has its own index; clicking 0 does nothing on such pages.
        if (!pick && d.options.length === 1 && /continue/i.test(d.options[0].text)) pick = d.options[0];
        if ((d.pageId ?? '') === lastPage) { if (++samePage >= 3) return { ok: false, msg: `stuck on page: ${opts.join('|')}`, transcript }; } else samePage = 0;
        lastPage = d.pageId ?? '';
        clicks++;
        await sdk.sendClickDialog(pick ? pick.index : 0);
        // wait for the page to change (or the dialog to close) before reading again
        for (let w = 0; w < 15; w++) {
            await sleep(200);
            const n = sdk.getState()?.dialog;
            if (!n?.isOpen || n.pageId !== lastPage) break;
        }
    }
    return { ok: true, transcript };
};
