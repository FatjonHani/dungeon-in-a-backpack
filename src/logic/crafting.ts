import type { EnemyId } from './combat';
import { createItem, defOf, hasTier, ITEMS, TIER_ORDER, TIERS, type Item, type Tier } from './items';
import { bonusTotal } from './rarity';
import type { Rng } from './rng';

/**
 * Crafting (#29). Part 1: monsters drop materials. They are small items that stack, so carrying them
 * costs backpack space and the player has to decide what to keep. The workbench that turns them into
 * upgrades follows in part 2.
 */
export type MaterialDrop = { id: string; chance: number; min: number; max: number };

/** What every enemy can drop. Normal enemies drop their material sometimes, the boss always. */
export const MATERIAL_DROPS: Record<EnemyId, MaterialDrop[]> = {
  slime: [{ id: 'slimeGel', chance: 0.45, min: 1, max: 2 }],
  skeleton: [{ id: 'bone', chance: 0.45, min: 1, max: 2 }],
  zombie: [{ id: 'rottenFlesh', chance: 0.45, min: 1, max: 2 }],
  pumpkin: [{ id: 'pumpkinSeeds', chance: 0.45, min: 1, max: 3 }],
  orc: [
    { id: 'orcTooth', chance: 1, min: 1, max: 2 },
    { id: 'orcHorn', chance: 0.6, min: 1, max: 1 },
  ],
};

/** The materials one killed enemy drops, one stack per material. */
export function rollMaterials(rng: Rng, enemy: EnemyId): Item[] {
  const items: Item[] = [];
  for (const drop of MATERIAL_DROPS[enemy] ?? []) {
    if (!rng.chance(drop.chance)) continue;
    items.push(createItem(drop.id, 'iron', rng.int(drop.min, drop.max)));
  }
  return items;
}

/** Average number of materials an enemy drops per kill (used by the metrics report). */
export function expectedMaterials(enemy: EnemyId): number {
  return MATERIAL_DROPS[enemy].reduce((sum, d) => sum + d.chance * (d.min + d.max) / 2, 0);
}

/** The ids of every monster material, in the order of the enemies. */
export const MATERIAL_IDS = Object.values(ITEMS).filter((def) => def.kind === 'material').map((def) => def.id);

/**
 * Part 2: the workbench in the camp lifts a weapon or armor piece to the next material
 * (iron → silver → gold → diamond) for monster materials and gold. Every step needs rarer
 * materials, so the player has to go deeper and beat bosses before gear gets strong.
 */
export type Need = { id: string; count: number };
export type Recipe = { tier: Tier; materials: Need[]; gold: number };

export const UPGRADE_RECIPES: Record<Exclude<Tier, 'iron'>, { materials: Need[]; gold: number }> = {
  silver: { materials: [{ id: 'slimeGel', count: 4 }, { id: 'bone', count: 4 }], gold: 60 },
  gold: { materials: [{ id: 'rottenFlesh', count: 6 }, { id: 'pumpkinSeeds', count: 6 }, { id: 'orcTooth', count: 2 }], gold: 150 },
  diamond: { materials: [{ id: 'bone', count: 8 }, { id: 'orcTooth', count: 5 }, { id: 'orcHorn', count: 2 }], gold: 350 },
};

/** The recipe that lifts this item one material up, or null (no weapon or armor, or already diamond). */
export function upgradeRecipe(item: Item): Recipe | null {
  if (!hasTier(defOf(item))) return null;
  const next = TIER_ORDER[TIER_ORDER.indexOf(item.tier) + 1];
  if (!next || next === 'iron') return null;
  return { tier: next, ...UPGRADE_RECIPES[next] };
}

/** How many of each material lie in these items (stacks add up). */
export function materialCounts(items: Item[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const it of items) if (defOf(it).kind === 'material') counts[it.defId] = (counts[it.defId] ?? 0) + it.count;
  return counts;
}

/** What is still missing for the recipe: materials with the missing amount, and missing gold. */
export function missingFor(recipe: Recipe, items: Item[], gold: number): { materials: Need[]; gold: number } {
  const have = materialCounts(items);
  const materials = recipe.materials
    .filter((n) => (have[n.id] ?? 0) < n.count)
    .map((n) => ({ id: n.id, count: n.count - (have[n.id] ?? 0) }));
  return { materials, gold: Math.max(0, recipe.gold - gold) };
}

export function canCraft(recipe: Recipe, items: Item[], gold: number): boolean {
  const miss = missingFor(recipe, items, gold);
  return miss.materials.length === 0 && miss.gold === 0;
}

/**
 * Which stacks give how many materials. Smaller stacks are used up first, so the backpack gets
 * free cells. Throws if there are not enough (check canCraft first).
 */
export function takePlan(needs: Need[], items: Item[]): Array<{ item: Item; take: number }> {
  const plan: Array<{ item: Item; take: number }> = [];
  for (const need of needs) {
    let left = need.count;
    const stacks = items.filter((it) => it.defId === need.id).sort((a, b) => a.count - b.count);
    for (const it of stacks) {
      if (left <= 0) break;
      const take = Math.min(left, it.count);
      plan.push({ item: it, take });
      left -= take;
    }
    if (left > 0) throw new Error(`Not enough ${need.id}`);
  }
  return plan;
}

export type BenchPlace = 'hand' | 'worn' | 'bag' | 'stash';
export type BenchItem = { item: Item; from: BenchPlace };

/** Everything the workbench can work on: the item in the hand, worn armor, the backpack, the storage. */
export function benchItems(bag: Item[], stash: Item[], worn: Item[], inHand?: Item): BenchItem[] {
  const tiered = (it: Item) => hasTier(defOf(it));
  const list: BenchItem[] = [];
  if (inHand && tiered(inHand)) list.push({ item: inHand, from: 'hand' });
  for (const item of worn) list.push({ item, from: 'worn' });
  for (const item of bag) if (tiered(item) && item !== inHand) list.push({ item, from: 'bag' });
  for (const item of stash) if (tiered(item)) list.push({ item, from: 'stash' });
  return list;
}

/** The main number of an item on a given material: damage for weapons, armor for armor. */
export function tierStat(item: Item, tier: Tier): { label: string; value: number } {
  const def = defOf(item);
  const mult = TIERS[tier].multiplier;
  if (def.kind === 'armor') return { label: 'Rüstung', value: Math.round((def.defense ?? 0) * mult * (1 + bonusTotal(item.bonuses, 'defense'))) };
  return { label: 'Schaden', value: Math.round((def.damage ?? 0) * mult * (1 + bonusTotal(item.bonuses, 'damage'))) };
}
