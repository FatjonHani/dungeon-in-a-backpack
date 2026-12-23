import { createItem, ITEMS, type Item } from './items';
import type { RoomRole } from './dungeon';

/**
 * The run loop: a run starts at home (the start room of floor 1) with the storage chest. Inside the
 * dungeon there is no storage, only campfires. Dying costs the whole backpack, the portal after a
 * boss brings everything home.
 */

/** What stands in a room to rest at: the storage chest at home, a campfire in the middle of a floor. */
export type RestSpot = 'storage' | 'campfire';

/** The storage chest only stands in the start room of floor 1; deeper floors start empty. */
export function restSpot(role: RoomRole, floor: number): RestSpot | null {
  if (role === 'start') return floor === 1 ? 'storage' : null;
  if (role === 'checkpoint') return 'campfire';
  return null;
}

/** Gold left after dying: half of it is lost, rounded in the player's favor. */
export function goldAfterDeath(gold: number): number {
  return gold - Math.floor(gold / 2);
}

/** True when the items hold something to fight with: a melee weapon, a staff, or a bow with arrows. */
export function canFight(items: Item[]): boolean {
  const kinds = new Set(items.map((it) => ITEMS[it.defId]?.kind));
  return kinds.has('melee') || kinds.has('magic') || (kinds.has('ranged') && kinds.has('ammo'));
}

/**
 * Death: everything in the backpack is gone, only the storage stays. If the storage holds no
 * weapon, a plain iron dagger and one potion wait there so the next run can start at all.
 */
export function storageAfterDeath(storage: Item[]): Item[] {
  if (canFight(storage)) return [...storage];
  return [...storage, createItem('dagger'), createItem('potion')];
}

/** Portal home: the backpack is emptied into the storage, nothing is lost. */
export function bankBackpack(storage: Item[], backpack: Item[]): Item[] {
  return [...storage, ...backpack];
}
