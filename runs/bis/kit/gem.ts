import { runScript } from '../../../sdk/runner';
await runScript(async ({ bot, sdk }) => {
  const g = sdk.findInventoryItem(/enchanted gem/i); if (!g) { console.log('no gem'); return; }
  await sdk.sendUseItem(g.slot, 1);
  let last = '';
  for (let k = 0; k < 30; k++) {
    await sdk.waitForTicks(1); const d: any = sdk.getState()!.dialog;
    const txt = (d.allComponents ?? []).map((c: any) => c.text).filter(Boolean).join(' | ');
    if (txt !== last) { console.log('PAGE', d.isOpen, txt.slice(0, 250), JSON.stringify(d.options.map((o: any) => o.text))); last = txt; }
    if (!d.isOpen) continue;
    const o = d.options.find((o: any) => /how am i doing/i.test(o.text)) ?? d.options.find((o: any) => /that's all|nothing really/i.test(o.text) && /task|kill|hunt/i.test(txt)) ?? d.options.find((o: any) => /continue/i.test(o.text));
    if (o) await sdk.sendClickDialog(o.index);
  }
  await bot.dismissBlockingUI();
}, { timeout: 60_000 });
