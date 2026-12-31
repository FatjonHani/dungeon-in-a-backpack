import type { EnemyId } from './combat';
import { createItem, ITEMS, type Item } from './items';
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
