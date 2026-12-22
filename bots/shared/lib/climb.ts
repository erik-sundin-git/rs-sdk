// Walk to (x,z) then climb stairs/ladders until reaching `level`. args: {walk:[x,z], level, near?:[x,z]}
export default async ({ bot, sdk, args }: any) => {
  const log: string[] = [];
  const st = () => sdk.getState();
  const p = () => st().player;
  if (args.walk && p().level === 0) log.push('walk: ' + (await bot.walkTo(args.walk[0], args.walk[1], 2)).message);
  for (let i = 0; i < 6 && p().level !== args.level; i++) {
    const up = p().level < args.level;
    const re = up ? /climb-up|^up$|walk-up/i : /climb-down|^down$|walk-down/i;
    const near = args.near ?? [p().worldX, p().worldZ];
    const cands = (st().nearbyLocs ?? []).filter((l: any) => /stair|ladder/i.test(l.name) && (l.options ?? []).some((o: string) => re.test(o)));
    cands.sort((a: any, b: any) => Math.hypot(a.x - near[0], a.z - near[1]) - Math.hypot(b.x - near[0], b.z - near[1]));
    const s = cands[0];
    if (!s) { log.push(`no ${up ? 'up' : 'down'} stairs at lvl ${p().level}`); break; }
    const lv = p().level;
    const r = await bot.interactLoc(s, re);
    await sdk.waitForCondition((s: any) => s.player.level !== lv, 12000).catch(() => {});
    log.push(`${s.name}@${s.x},${s.z}: ${r.message} -> lvl ${p().level} @${p().worldX},${p().worldZ}`);
  }
  return { log };
};
