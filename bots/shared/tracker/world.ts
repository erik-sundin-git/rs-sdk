// Small static data tables for the tracker: area names, known BiS gates, XP table, short item names.
// All approximate and easy to extend. Nothing here is a target count; targets come from bis-items.ts.

/** Bounding boxes [x0, x1, z0, z1] (inclusive), first match wins, so put small areas before big ones. */
export const AREAS: [string, number, number, number, number][] = [
  ['Zanaris', 2370, 2490, 4350, 4480],
  ['Kalphite Lair', 3450, 3520, 9470, 9530],
  ['Kalphite tunnels', 3200, 3330, 9460, 9530],
  ['Fremennik Slayer Dungeon', 2690, 2820, 9980, 10030],
  ['Slayer Tower', 3400, 3450, 3530, 3580],
  ['Lumbridge', 3190, 3260, 3195, 3245],
  ['Al Kharid', 3270, 3330, 3140, 3215],
  ['Draynor', 3075, 3125, 3230, 3290],
  ['Port Sarim', 3005, 3060, 3180, 3270],
  ['Falador', 2935, 3070, 3310, 3400],
  ['Taverley', 2875, 2934, 3405, 3470],
  ['Varrock', 3170, 3290, 3370, 3505],
  ['Edgeville', 3075, 3125, 3460, 3519],
  ['Barbarian Village', 3070, 3100, 3405, 3445],
  ['Catherby', 2790, 2830, 3420, 3460],
  ['Camelot', 2690, 2780, 3460, 3520],
  ['Rellekka (Fremennik)', 2600, 2730, 3640, 3740],
  ['Ardougne', 2560, 2700, 3260, 3340],
  ['Yanille', 2530, 2620, 3070, 3110],
  ['Canifis', 3470, 3520, 3460, 3510],
  ['Karamja', 2740, 2970, 2880, 3230],
];

export function areaName(pos?: (number | null | undefined)[] | null): string {
  if (!pos || pos[0] == null || pos[1] == null) return '?';
  const x = pos[0] as number, z = pos[1] as number;
  // Surface Wilderness: z 3520-3967, x 2944-3392. Level = (z - 3520) / 8 + 1.
  if (z >= 3520 && z <= 3967 && x >= 2944 && x <= 3392) return `Wilderness lvl ${Math.floor((z - 3520) / 8) + 1}`;
  if (z >= 9920 && z <= 10367 && x >= 2944 && x <= 3392) return `Wilderness (underground) lvl ${Math.floor((z - 9920) / 8) + 1}`;
  for (const [n, x0, x1, z0, z1] of AREAS) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return n;
  return `${x},${z}${pos[2] ? ',' + pos[2] : ''}`;
}

/** Known requirement gates for BiS targets (by bis-items.ts item key). */
export const GATES: Record<string, { skill: string; level: number }> = {
  rune_boots: { skill: 'Slayer', level: 80 },
  abyssal_whip: { skill: 'Slayer', level: 85 },
  amulet_of_glory: { skill: 'Crafting', level: 80 },
};

/** This server's XP curve (server/engine/src/engine/entity/Player.ts: 2^(level/10), not the classic /7 table),
 * in the units the state API reports (the engine stores tenths). xpForLevel(99) = 998,458. */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  let acc = 0;
  for (let l = 1; l < level; l++) acc += Math.floor(l + Math.pow(2, l / 10) * 300);
  return Math.floor(acc / 4);
}

export const SHORT: Record<string, string> = {
  abyssal_whip: 'whip', unholy_book: 'unholy book', berserker_helm: 'zerker', amulet_of_strength: 'str ammy',
  cape_of_legends: 'legends', dragon_chainbody: 'd chain', dragon_platelegs: 'd legs', family_crest_gauntlets: 'gauntlets',
  rune_boots: 'rune boots', magic_shortbow: 'msb', rune_arrow: 'rune arrows', robin_hood_hat: 'robin hat',
  amulet_of_glory: 'glory', black_dhide_body: 'bd body', black_dhide_chaps: 'bd chaps', black_dhide_vambraces: 'bd vambs',
  ranger_boots: 'rangers', god_staff: 'god staff', farseer_helm: 'farseer', god_cape: 'god cape',
  mystic_robe_top: 'myst top', mystic_robe_bottom: 'myst btm', mystic_gloves: 'myst gloves', wizard_boots: 'wiz boots',
};
export const short = (item: string) => SHORT[item] ?? item.replace(/_/g, ' ');
export const STYLE_SHORT: Record<string, string> = { melee: 'mel', ranged: 'rng', magic: 'mag' };
