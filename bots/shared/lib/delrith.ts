// Demon Slayer finale: stone circle south of Varrock. Silverlight + incantation.
export default async ({ bot, sdk }: any) => {
  const log: string[] = [];
  const st = () => sdk.getState();
  const hp = () => sdk.getSkill('hitpoints')?.level ?? 99;
  log.push('equip: ' + (await bot.equipItem(/silverlight/i)).message);
  log.push('walk: ' + (await bot.walkTo(3227, 3372, 4)).message);
  const end = Date.now() + 150_000;
  while (Date.now() < end) {
    const d = st().dialog;
    if (d?.isOpen && !d.isWaiting) {
      const o = d.options?.find((o: any) => /Carlem Aber Camerinthum Purchai Gabindo/i.test(o.text));
      if (o) { log.push('incantation!'); await sdk.clickDialogByText(/Carlem Aber Camerinthum Purchai Gabindo/i); }
      else await sdk.sendClickDialog(0);
      await sdk.waitForTicks(1);
      continue;
    }
    const msgs = (st().gameMessages ?? []).map((m: any) => m.text).slice(-6).join(' | ');
    if (/Quest complete|completed the/i.test(msgs)) { log.push('DONE'); break; }
    if (hp() < 12) { log.push('LOW HP, fleeing'); await bot.walkTo(3212, 3420, 3); break; }
    const dem = sdk.findNearbyNpc(/^delrith$/i);
    if (dem && !st().player.combat?.inCombat) {
      const a = await bot.attack(dem);
      log.push(`attack: ${a.message} hp=${hp()}`);
    }
    await sdk.waitForTicks(2);
  }
  log.push('msgs: ' + (st().gameMessages ?? []).map((m: any) => m.text).slice(-8).join(' | '));
  return { log, hp: hp() };
};
