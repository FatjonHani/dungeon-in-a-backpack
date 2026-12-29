import { defOf, TIER_ORDER, type Item, type Tier } from './items';
import { itemDefense } from './weapons';

/**
 * The equipment window (#13): armor slots next to the backpack, like in Minecraft. One item per slot.
 * Armor only protects while it is worn here, not while it lies in the backpack, and what is worn
 * decides how the knight looks. Legs and boots follow as new items in part 2.
 */
export type ArmorSlot = 'helmet' | 'body';

/** The slots from top to bottom, in the order the window draws them. */
export const ARMOR_SLOTS: readonly ArmorSlot[] = ['helmet', 'body'];

/** German names of the slots, shown in the window. */
export const SLOT_NAMES: Record<ArmorSlot, string> = { helmet: 'Kopf', body: 'Brust' };

/** Which item definition fits into which slot. */
const SLOT_OF_DEF: Record<string, ArmorSlot> = { helmet: 'helmet', armor: 'body' };

export type Equipment = Record<ArmorSlot, Item | null>;

export function emptyEquipment(): Equipment {
  return { helmet: null, body: null };
}

/** The slot an item can be worn in, or null (weapons, potions, gems and the shield are not worn). */
export function slotFor(item: Item): ArmorSlot | null {
  return defOf(item).kind === 'armor' ? SLOT_OF_DEF[item.defId] ?? null : null;
}

/** True when the item can go into this slot. */
export function fits(item: Item, slot: ArmorSlot): boolean {
  return slotFor(item) === slot;
}

/**
 * Puts an item on. Returns the new equipment and the item that was worn there before (it has to go
 * back into the backpack or the list), or null when the item cannot be worn at all.
 */
export function equip(equipment: Equipment, item: Item): { equipment: Equipment; replaced: Item | null } | null {
  const slot = slotFor(item);
  if (!slot) return null;
  return { equipment: { ...equipment, [slot]: item }, replaced: equipment[slot] };
}

/** Takes the item out of a slot. */
export function unequip(equipment: Equipment, slot: ArmorSlot): { equipment: Equipment; removed: Item | null } {
  return { equipment: { ...equipment, [slot]: null }, removed: equipment[slot] };
}

/** Everything that is worn, top to bottom. */
export function wornItems(equipment: Equipment): Item[] {
  return ARMOR_SLOTS.map((slot) => equipment[slot]).filter((item): item is Item => item !== null);
}

/** Armor of the player: only worn items count. */
export function equipmentDefense(equipment: Equipment): number {
  return wornItems(equipment).reduce((sum, item) => sum + itemDefense(item), 0);
}

export type WornLook = { helmet: Tier | null; body: Tier | null };

/** The materials the knight shows: the helmet repaints the head, the chest armor the body. */
export function wornLook(equipment: Equipment): WornLook {
  return { helmet: equipment.helmet?.tier ?? null, body: equipment.body?.tier ?? null };
}

/** Rebuilds equipment from a save; anything that does not fit its slot is dropped into `rest`. */
export function restoreEquipment(saved: Partial<Record<string, Item | null>> | undefined): { equipment: Equipment; rest: Item[] } {
  const equipment = emptyEquipment();
  const rest: Item[] = [];
  for (const [key, item] of Object.entries(saved ?? {})) {
    if (!item) continue;
    const slot = slotFor(item);
    if (slot && slot === key && !equipment[slot]) equipment[slot] = item;
    else rest.push(item);
  }
  return { equipment, rest };
}

/**
 * Old saves had armor only in the backpack: the best helmet and the best chest armor there are put on
 * so nobody loses protection by updating. Returns the items to take out of the backpack.
 */
export function bestToWear(items: Item[]): Item[] {
  const best: Partial<Record<ArmorSlot, Item>> = {};
  const score = (item: Item) => TIER_ORDER.indexOf(item.tier) * 1000 + itemDefense(item);
  for (const item of items) {
    const slot = slotFor(item);
    if (!slot) continue;
    const current = best[slot];
    if (!current || score(item) > score(current)) best[slot] = item;
  }
  return ARMOR_SLOTS.map((slot) => best[slot]).filter((item): item is Item => !!item);
}

/** Armor against a hit: everything worn, plus a shield while it is the item in the hand. */
export function playerDefense(equipment: Equipment, held: Item | undefined): number {
  const shield = held && held.defId === 'shield' ? itemDefense(held) : 0;
  return equipmentDefense(equipment) + shield;
}
