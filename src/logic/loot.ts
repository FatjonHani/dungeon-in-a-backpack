import { createItem, ITEMS, hasTier, TIER_ORDER, type Item, type Tier } from './items';
import { rollBonuses, rollRarity, rollUnique } from './rarity';
import type { Rng } from './rng';

/** 'treasure' is the chest hidden in a dead end: always two items, better materials and more gold. */
export type LootSource = 'enemy' | 'chest' | 'treasure' | 'boss';
export type Loot = { items: Item[]; gold: number; backpackUpgrade: boolean };

const WEIGHTS: Record<LootSource, Array<[string, number]>> = {
  enemy: [['potion', 4], ['arrows', 3], ['ruby', 1], ['sapphire', 1], ['emerald', 0.5], ['topaz', 1], ['dagger', 1]],
  chest: [['sword', 3], ['axe', 2], ['hammer', 1], ['spear', 2], ['bow', 2], ['longbow', 1], ['fireStaff', 1], ['frostStaff', 1], ['lightningStaff', 1], ['shield', 2], ['helmet', 2], ['armor', 1], ['legs', 1.5], ['boots', 1.5], ['bigPotion', 2], ['potion', 2], ['arrows', 2], ['ruby', 1], ['sapphire', 1], ['emerald', 0.5], ['topaz', 1]],
  treasure: [['sword', 2], ['axe', 2], ['hammer', 2], ['spear', 2], ['longbow', 2], ['fireStaff', 2], ['frostStaff', 2], ['lightningStaff', 2], ['shield', 1], ['helmet', 2], ['armor', 2], ['legs', 2], ['boots', 1.5], ['bigPotion', 2], ['ruby', 1], ['sapphire', 1], ['emerald', 0.5], ['topaz', 1]],
  boss: [['hammer', 2], ['axe', 2], ['fireStaff', 2], ['frostStaff', 2], ['lightningStaff', 2], ['longbow', 2], ['armor', 2], ['bigPotion', 2]],
};

function weighted(rng: Rng, table: Array<[string, number]>): string {
  const total = table.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng.next() * total;
  for (const [id, w] of table) { roll -= w; if (roll <= 0) return id; }
  return table[table.length - 1][0];
}

/** Deeper floors and bosses give better materials (iron → silver → gold → diamond). */
export function rollTier(rng: Rng, floor: number, source: LootSource): Tier {
  const bonus = (floor - 1) * 0.12 + (source === 'boss' ? 0.35 : source === 'treasure' ? 0.22 : source === 'chest' ? 0.1 : 0);
  const roll = rng.next() + bonus;
  if (roll > 1.25) return 'diamond';
  if (roll > 0.95) return 'gold';
  if (roll > 0.65) return 'silver';
  return TIER_ORDER[0];
}

/** Chance that a chest holds a backpack upgrade: none on floor 1, then 15% rising by 5% per floor up to 35%. */
export function chestUpgradeChance(floor: number): number {
  if (floor < 2) return 0;
  return Math.min(0.35, 0.15 + (floor - 2) * 0.05);
}

export function rollLoot(rng: Rng, floor: number, source: LootSource): Loot {
  const count = source === 'boss' ? 3 : source === 'treasure' ? 2 : source === 'chest' ? rng.int(1, 2) : (rng.chance(0.6) ? 1 : 0);
  const items: Item[] = [];
  for (let i = 0; i < count; i++) {
    const id = weighted(rng, WEIGHTS[source]);
    const def = ITEMS[id];
    const tier = hasTier(def) ? rollTier(rng, floor, source) : 'iron';
    const item = createItem(id, tier, def.stack ? rng.int(4, def.stack) : 1);
    if (hasTier(def)) {
      item.rarity = rollRarity(rng, floor, source);
      const bonuses = rollBonuses(rng, item.rarity, def);
      if (bonuses.length) item.bonuses = bonuses;
      const unique = rollUnique(rng, item.rarity, def);
      if (unique) item.unique = unique;
    }
    items.push(item);
  }
  const gold = source === 'boss' ? rng.int(40, 60) : source === 'treasure' ? rng.int(18, 32) : source === 'chest' ? rng.int(8, 20) : rng.int(1, 6);
  const chestLike = source === 'chest' || source === 'treasure';
  const backpackUpgrade = source === 'boss' || (chestLike && floor >= 2 && rng.chance(chestUpgradeChance(floor)));
  return { items, gold, backpackUpgrade };
}
