import { ARMOR_SETS, defOf, TIER_ORDER, TIERS, type ArmorSet, type Item, type Ramp, type SetBonus, type Tier } from './items';
import { itemDefense, type HandProfile } from './weapons';

/**
 * The equipment window (#13): armor slots next to the backpack, like in Minecraft. One item per slot.
 * Armor only protects while it is worn here, not while it lies in the backpack, and what is worn
 * decides how the knight looks: helmet, chest armor, greaves and boots each repaint their part of him.
 */
export type ArmorSlot = 'helmet' | 'body' | 'legs' | 'boots';

/** The slots from top to bottom, in the order the window draws them. */
export const ARMOR_SLOTS: readonly ArmorSlot[] = ['helmet', 'body', 'legs', 'boots'];

/** German names of the slots, shown in the window. */
export const SLOT_NAMES: Record<ArmorSlot, string> = { helmet: 'Kopf', body: 'Brust', legs: 'Beine', boots: 'Füße' };

/** Which item definition fits into which slot. */
const SLOT_OF_DEF: Record<string, ArmorSlot> = { helmet: 'helmet', armor: 'body', legs: 'legs', boots: 'boots' };

export type Equipment = Record<ArmorSlot, Item | null>;

export function emptyEquipment(): Equipment {
  return { helmet: null, body: null, legs: null, boots: null };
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

/** Armor of the player: only worn items count, plus the armor of a complete set. */
export function equipmentDefense(equipment: Equipment): number {
  return wornItems(equipment).reduce((sum, item) => sum + itemDefense(item), 0) + setBonus(equipment).defense;
}

/** How many pieces of this set are worn (0 to 4). */
export function setCount(equipment: Equipment, set: ArmorSet): number {
  return wornItems(equipment).filter((item) => item.set === set).length;
}

/** The set whose four pieces are all worn, or null. */
export function activeSet(equipment: Equipment): ArmorSet | null {
  const set = equipment.helmet?.set;
  return set && setCount(equipment, set) === ARMOR_SLOTS.length ? set : null;
}

/** The bonus of the complete set, or nothing. */
export function setBonus(equipment: Equipment): SetBonus {
  const set = activeSet(equipment);
  return set ? ARMOR_SETS[set].bonus : { defense: 0, damage: 0, lifesteal: 0 };
}

/** Adds the set bonus (more damage, life steal) to an attack; shields, potions and empty hands stay as they are. */
export function withSetBonus(profile: HandProfile, bonus: SetBonus): HandProfile {
  if (profile.damage <= 0 || profile.style === 'block' || profile.style === 'drink' || profile.style === 'none') return profile;
  if (!bonus.damage && !bonus.lifesteal) return profile;
  const lifesteal = (profile.lifesteal ?? 0) + bonus.lifesteal;
  return { ...profile, damage: Math.round(profile.damage * (1 + bonus.damage)), ...(lifesteal ? { lifesteal } : {}) };
}

/** The colour ramp of every worn part: a set piece shows its set, other armor its material. */
export function wornRamps(equipment: Equipment): Record<ArmorSlot, Ramp | null> {
  const ramp = (item: Item | null) => (item ? (item.set ? ARMOR_SETS[item.set].ramp : TIERS[item.tier].ramp) : null);
  return { helmet: ramp(equipment.helmet), body: ramp(equipment.body), legs: ramp(equipment.legs), boots: ramp(equipment.boots) };
}

export type WornLook = Record<ArmorSlot, Tier | null>;

/** The materials the knight shows: helmet on the head, chest armor on the body, greaves on the legs, boots on the feet. */
export function wornLook(equipment: Equipment): WornLook {
  return { helmet: equipment.helmet?.tier ?? null, body: equipment.body?.tier ?? null, legs: equipment.legs?.tier ?? null, boots: equipment.boots?.tier ?? null };
}

/** True when anything is worn, so the knight has to be repainted. */
export function wearsAnything(look: WornLook): boolean {
  return ARMOR_SLOTS.some((slot) => look[slot] !== null);
}

/** The brightest gold or diamond piece worn, if any: it decides the glitter and the light in the window. */
export function bestShine(look: WornLook): Tier | null {
  const tiers = ARMOR_SLOTS.map((slot) => look[slot]);
  return tiers.includes('diamond') ? 'diamond' : tiers.includes('gold') ? 'gold' : null;
}

/**
 * Which rows of a knight frame belong to which armor part, measured from the lowest painted row of the
 * frame (so the bands follow the knight when he bobs while running). Rows above `body` are the head,
 * then the body, the legs, and the last two rows are the feet.
 */
export function knightBands(bottom: number): { body: number; legs: number; boots: number } {
  return { body: bottom - 5, legs: bottom - 2, boots: bottom - 1 };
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
