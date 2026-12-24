// Fixed absolute-BiS targets (learnings/bis-targets.md) as matchers on owned items, for the run recorder.
// Match by exact display name, or by obj id where names collide (black d'hide shares names with other colours).
export type Target = { slot: string; item: string; name?: RegExp; ids?: number[] };
export const BIS: Record<'melee' | 'ranged' | 'magic', Target[]> = {
  melee: [
    { slot: 'weapon', item: 'abyssal_whip', name: /^abyssal whip$/i },
    { slot: 'shield', item: 'unholy_book', name: /^unholy book$/i },
    { slot: 'head', item: 'berserker_helm', name: /^berserker helm$/i },
    { slot: 'neck', item: 'amulet_of_strength', name: /^amulet of strength$/i },
    { slot: 'cape', item: 'cape_of_legends', name: /^cape of legends$/i },
    { slot: 'body', item: 'dragon_chainbody', name: /^dragon chainbody$/i },
    { slot: 'legs', item: 'dragon_platelegs', name: /^dragon platelegs$/i },
    { slot: 'hands', item: 'family_crest_gauntlets', name: /^(steel gauntlets|goldsmith gauntlet|cooking gauntlets|chaos gauntlets|klank's gauntlets)$/i },
    { slot: 'feet', item: 'rune_boots', name: /^rune boots$/i },
  ],
  ranged: [
    { slot: 'weapon', item: 'magic_shortbow', name: /^magic shortbow$/i },
    { slot: 'ammo', item: 'rune_arrow', name: /^rune arrow$/i },
    { slot: 'head', item: 'robin_hood_hat', name: /^robin hood hat$/i },
    { slot: 'neck', item: 'amulet_of_glory', name: /^amulet of glory(\(\d\))?$/i },
    { slot: 'cape', item: 'cape_of_legends', name: /^cape of legends$/i },
    { slot: 'body', item: 'black_dhide_body', ids: [2503] },
    { slot: 'legs', item: 'black_dhide_chaps', ids: [2497] },
    { slot: 'hands', item: 'black_dhide_vambraces', ids: [2491] },
    { slot: 'feet', item: 'ranger_boots', name: /^ranger boots$/i },
  ],
  magic: [
    { slot: 'weapon', item: 'god_staff', name: /^staff of (zamorak|saradomin|guthix)$/i },
    { slot: 'shield', item: 'unholy_book', name: /^unholy book$/i },
    { slot: 'head', item: 'farseer_helm', name: /^farseer helm$/i },
    { slot: 'neck', item: 'amulet_of_glory', name: /^amulet of glory(\(\d\))?$/i },
    { slot: 'cape', item: 'god_cape', name: /^cape of (zamorak|saradomin|guthix)$/i },
    { slot: 'body', item: 'mystic_robe_top', name: /^mystic robe top$/i },
    { slot: 'legs', item: 'mystic_robe_bottom', name: /^mystic robe bottom$/i },
    { slot: 'hands', item: 'mystic_gloves', name: /^mystic gloves$/i },
    { slot: 'feet', item: 'wizard_boots', name: /^wizard's boots$/i },
  ],
};
export const matches = (t: Target, it: { id: number; name: string }) => (t.ids?.includes(it.id) ?? false) || (t.name?.test(it.name) ?? false);
