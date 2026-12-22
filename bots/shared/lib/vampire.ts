// Vampire Slayer finale: Draynor Manor crypt, open coffin, kill Count Draynor (stake+hammer+garlic in inv).
export default async ({ bot, sdk }: any) => {
  const log: string[] = [];
  const st = () => sdk.getState();
  const pos = () => `${st().player.worldX},${st().player.worldZ}`;
  if (st().player.worldZ < 9000) {
    let w = await bot.walkTo(3115, 3357, 1);
    log.push(`walk stairs: ${w.success} ${w.message} @${pos()}`);
    const stairs = sdk.findNearbyLoc(/stair/i);
    log.push(`stairs loc: ${stairs?.name} ${stairs?.x},${stairs?.z} ${stairs?.options?.join('/')}`);
    if (!stairs) return { log };
    const r = await bot.interactLoc(stairs, /down|climb/i);
    log.push(`stairs: ${r.message}`);
    await sdk.waitForCondition((s: any) => s.player.worldZ > 9000, 10000).catch(() => {});
    log.push(`now @${pos()}`);
    if (st().player.worldZ < 9000) return { log };
  }
  const helm = sdk.findGroundItem(/bronze med helm/i);
  if (helm) log.push('helm: ' + (await bot.pickupItem(helm)).message);
  const coffin = (st().nearbyLocs ?? []).find((l: any) => /coffin/i.test(l.name));
  log.push(`coffin: ${coffin?.x},${coffin?.z} ${coffin?.options?.join('/')}`);
  const o = await bot.interactLoc(coffin, /open/i);
  log.push(`open: ${o.message}`);
  const end = Date.now() + 120_000;
  while (Date.now() < end) {
    const msgs = (st().gameMessages ?? []).map((m: any) => m.text).slice(-5).join(' | ');
    if (/completed the|hammer the stake/i.test(msgs)) { log.push('DONE: ' + msgs); break; }
    const hp = st().player.hitpoints ?? sdk.getSkill('hitpoints')?.level;
    const count = sdk.findNearbyNpc(/count draynor/i);
    if (!count) { await sdk.waitForTicks(2); continue; }
    if (!st().player.combat?.inCombat) {
      const a = await bot.attack(count);
      log.push(`attack: ${a.message} hp=${hp}`);
    }
    await sdk.waitForTicks(3);
  }
  log.push('msgs: ' + (st().gameMessages ?? []).map((m: any) => m.text).slice(-10).join(' | '));
  log.push('inv: ' + sdk.getInventory().map((i: any) => i.name).join(','));
  return { log };
};
