import { defOf, hasTier, isWeapon, ITEMS, type Item, type Tier } from './items';
import { gemLevel, isGem, MAX_SOCKETS, socketCost } from './gems';
import { rarityRank } from './rarity';

/**
 * The smith works with everything you own: weapons and gems from the backpack and from the storage
 * chest at home. He also buys weapons and armor for gold.
 */
export type Place = 'bag' | 'stash';
export type Owned = { item: Item; from: Place };

/** Every weapon you own, the one in your hand first, then the backpack, then the storage. */
export function smithWeapons(bag: Item[], stash: Item[], inHand?: Item): Owned[] {
  const list: Owned[] = [
    ...bag.filter((it) => isWeapon(defOf(it))).map((item) => ({ item, from: 'bag' as const })),
    ...stash.filter((it) => isWeapon(defOf(it))).map((item) => ({ item, from: 'stash' as const })),
  ];
  return inHand ? [...list.filter((o) => o.item === inHand), ...list.filter((o) => o.item !== inHand)] : list;
}

/**
 * The gems the smith can set into this weapon, one choice per kind and grade, best first. Gems whose
 * element already sits in the weapon are left out, and a full weapon has no choices.
 */
export function gemChoices(weapon: Item, bag: Item[], stash: Item[]): Owned[] {
  const sockets = weapon.sockets ?? [];
  if (!isWeapon(defOf(weapon)) || sockets.length >= MAX_SOCKETS) return [];
  const taken = new Set(sockets.map((s) => ITEMS[s.defId].element));
  const seen = new Set<string>();
  const all: Owned[] = [...bag.map((item) => ({ item, from: 'bag' as const })), ...stash.map((item) => ({ item, from: 'stash' as const }))];
  return all
    .filter((o) => isGem(o.item) && !taken.has(defOf(o.item).element))
    .sort((a, b) => gemLevel(b.item) - gemLevel(a.item))
    .filter((o) => {
      const key = `${o.item.defId}:${o.item.tier}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/** Gold the smith pays per material, before rarity. */
export const SELL_BASE: Record<Tier, number> = { iron: 6, silver: 15, gold: 35, diamond: 70 };
/** Rarity multiplies the price: common, rare, epic, legendary, mythic. */
export const SELL_RARITY = [1, 1.5, 2.5, 4, 8];

/**
 * What the smith pays for a weapon or armor: material times rarity, plus half of what the set gems
 * cost. Other things (potions, gems, arrows) he does not buy: 0.
 */
export function sellPrice(item: Item): number {
  if (!hasTier(defOf(item))) return 0;
  const gems = (item.sockets ?? []).reduce((sum, s) => sum + socketCost({ uid: -1, defId: s.defId, tier: s.tier, rotation: 0, count: 1 }) / 2, 0);
  return Math.round(SELL_BASE[item.tier] * SELL_RARITY[rarityRank(item.rarity)] + gems);
}

/** Selling a precious item (epic or better, or with set gems) needs a second Enter. */
export function needsConfirm(item: Item): boolean {
  return rarityRank(item.rarity) >= rarityRank('epic') || (item.sockets?.length ?? 0) > 0;
}
