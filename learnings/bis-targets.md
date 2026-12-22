# Absolute best-in-slot targets (fixed for ALL BiS runs)

Every BiS run aims for exactly these items, so runs are comparable. Never substitute an easier item.
Changing this list needs the user's OK and then applies to every run.

## Ranking rule (decided 2026-12-23: "effective damage")
- **Weapons:** real damage output at max stats. That counts attack speed, two-handed weapons blocking the shield,
  and the spells or ammo the weapon enables. This is why the Abyssal whip (4-tick) beats the higher-bonus
  Dragon halberd (2h, 7-tick), and a god staff (charged god spells, max 30) beats the higher-bonus Slayer's staff (Magic Dart, max 19).
- **Everything else:** highest offensive bonus for the style (melee strength / ranged attack / magic attack),
  then the best accuracy bonus, then total defence.
- Rings: no ring in this game has combat stats, so the slot is not part of BiS.
- Data: item stats from `server/content/**/*.obj`. Re-check with `python3 bots/shared/bis-rank.py [top_n]`.
  Ignore the dev item `poisoned_dagger_p` (all bonuses 255).

## Melee
| Slot | Item | Source (verified in server scripts) |
|---|---|---|
| Weapon | Abyssal whip | Abyssal demon drop (Slayer 85) |
| Shield | Unholy book | Horror from the Deep + 4 Zamorak pages from clue scrolls |
| Head | Berserker helm | Fremennik Trials, then the Rellekka helm shop |
| Neck | Amulet of strength | Brimhaven shop, or enchant a ruby amulet |
| Cape | Cape of legends | Legends' Guild shop (Legends' Quest) |
| Body | Dragon chainbody | Kalphite Queen drop |
| Legs | Dragon platelegs | Metal dragons (bronze/iron/steel) drop |
| Hands | Family Crest gauntlets (any variant: steel/goldsmith/cooking/chaos; Klank's are equal) | Family Crest quest |
| Feet | Rune boots | Nechryael drop (Slayer 80) |

## Ranged
| Slot | Item | Source |
|---|---|---|
| Weapon | Magic shortbow (2h, so no shield) | Fletch from magic logs |
| Ammo | Rune arrows | Catherby archery shop, or smith + fletch |
| Head | Robin hood hat | Hard clue reward |
| Neck | Amulet of glory | Dragonstone amulet charged at the Heroes' Guild fountain (Heroes' Quest) |
| Cape | Cape of legends | Legends' Guild shop |
| Body | Black dragonhide body | Craft from black dragon leather |
| Legs | Black dragonhide chaps | Craft |
| Hands | Black dragon vambraces | Craft |
| Feet | Ranger boots | Medium clue reward |

## Magic
| Slot | Item | Source |
|---|---|---|
| Weapon | God staff (Staff of zamorak/saradomin/guthix, any) | Mage Arena (Magic 60) |
| Shield | Unholy book | Horror from the Deep + clue pages |
| Head | Farseer helm | Fremennik Trials, then the helm shop |
| Neck | Amulet of glory | Heroes' Guild fountain |
| Cape | God cape matching the staff | Mage Arena |
| Body | Mystic robe top | Magic Guild shop (Magic 66) |
| Legs | Mystic robe bottom | Magic Guild shop |
| Hands | Mystic gloves | Magic Guild shop |
| Feet | Wizard boots | Easy clue reward |

Any colour variant of mystic, d'hide or god items with identical stats counts.
A style's split is the moment every item in its table is owned. The run ends when all three are complete.
Timing: in-game time from the server playtime counter. Take the final split by levelling a skill right after the last item, then logging out at once (see bots/CDN4GNThA/lab_log.md).
