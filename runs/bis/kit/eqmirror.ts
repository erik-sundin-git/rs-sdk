import { runScript } from '../../../sdk/runner';
await runScript(async ({ bot, sdk }) => { const it = sdk.findInventoryItem(/^mirror shield$/i); if (it) console.log('eq', (await bot.equipItem(it)).message); console.log('EQ', ((sdk.getState() as any).equipment ?? []).filter(Boolean).map((e: any) => e.name).join(',')); }, { timeout: 30_000 });
