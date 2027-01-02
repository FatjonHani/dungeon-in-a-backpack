import type { Bonus, Rarity, Unique } from './rarity';
import type { ShapeName } from './shapes';

export type ItemKind = 'melee' | 'ranged' | 'magic' | 'armor' | 'potion' | 'gem' | 'ammo' | 'material';
export type Tier = 'iron' | 'silver' | 'gold' | 'diamond';
export type Element = 'fire' | 'ice' | 'poison' | 'crit' | 'shock';
/** large items snap to whole backpack cells, small items to quarter cells. */
export type ItemSize = 'large' | 'small';

export type ItemDef = {
  id: string;
  name: string;
  kind: ItemKind;
  size: ItemSize;
  shape: ShapeName;
  sprite: string;
  /** Bows only: the sprite with the string pulled back, shown while the next arrow is ready. */
  drawnSprite?: string;
  damage?: number;
  cooldown?: number;
  defense?: number;
  heal?: number;
  element?: Element;
  stack?: number;
  description: string;
};

/** A metal colour ramp: shadow, base and highlight. */
export type Ramp = [string, string, string];

/** Armor sets from the workbench (#29 part 3): every armor piece can be turned into a set piece. */
export type ArmorSet = 'bone' | 'orc';

/** What wearing all four pieces of a set gives: flat armor, more damage and life steal. */
export type SetBonus = { defense: number; damage: number; lifesteal: number };

/** Name, look and bonus of every set. The ramp repaints the armor like a material does. */
export const ARMOR_SETS: Record<ArmorSet, { name: string; color: string; ramp: Ramp; bonus: SetBonus; text: string }> = {
  bone: { name: 'Knochen', color: '#f2e6c4', ramp: ['#5e523c', '#c9bb94', '#fff8e4'], bonus: { defense: 4, damage: 0, lifesteal: 0.05 }, text: '+4 Rüstung, 5% Lebensraub' },
  orc: { name: 'Ork', color: '#9bd15a', ramp: ['#2a3619', '#6f8a3a', '#d4ec86'], bonus: { defense: 2, damage: 0.2, lifesteal: 0 }, text: '+20% Schaden, +2 Rüstung' },
};

/** Every set piece gives one extra armor on its own, even before the set is complete. */
export const SET_PIECE_ARMOR = 1;

export const TIERS: Record<Tier, { name: string; multiplier: number; color: string; ramp: Ramp }> = {
  iron: { name: 'Eisen', multiplier: 1, color: '#a9b0c8', ramp: ['#454a60', '#8d93ab', '#dde2ee'] },
  silver: { name: 'Silber', multiplier: 1.3, color: '#dfe7ff', ramp: ['#5d6a92', '#c2cff0', '#ffffff'] },
  gold: { name: 'Gold', multiplier: 1.65, color: '#ffd166', ramp: ['#8a4f14', '#e8a634', '#fff3b0'] },
  diamond: { name: 'Diamant', multiplier: 2.1, color: '#7ff3ff', ramp: ['#2f5fc4', '#78d4ff', '#ffffff'] },
};

export const TIER_ORDER: Tier[] = ['iron', 'silver', 'gold', 'diamond'];

export const ITEMS: Record<string, ItemDef> = {
  dagger: { id: 'dagger', name: 'Dolch', kind: 'melee', size: 'large', shape: 'BAR2', sprite: 'weapon_knife', damage: 4, cooldown: 0.8, description: 'Schnell und klein.' },
  sword: { id: 'sword', name: 'Schwert', kind: 'melee', size: 'large', shape: 'BAR3', sprite: 'weapon_regular_sword', damage: 8, cooldown: 1.4, description: 'Solider Allrounder.' },
  axe: { id: 'axe', name: 'Axt', kind: 'melee', size: 'large', shape: 'L', sprite: 'weapon_axe', damage: 12, cooldown: 2, description: 'Langsam, aber hart.' },
  hammer: { id: 'hammer', name: 'Kriegshammer', kind: 'melee', size: 'large', shape: 'T', sprite: 'weapon_big_hammer', damage: 18, cooldown: 2.8, description: 'Zerschmettert alles.' },
  spear: { id: 'spear', name: 'Speer', kind: 'melee', size: 'large', shape: 'I', sprite: 'weapon_spear', damage: 10, cooldown: 1.6, description: 'Lang und unhandlich.' },
  bow: { id: 'bow', name: 'Bogen', kind: 'ranged', size: 'large', shape: 'J', sprite: 'weapon_bow', drawnSprite: 'weapon_bow_2', damage: 9, cooldown: 1.2, description: 'Braucht Pfeile im Rucksack.' },
  longbow: { id: 'longbow', name: 'Langbogen', kind: 'ranged', size: 'large', shape: 'I', sprite: 'weapon_longbow', drawnSprite: 'weapon_longbow_drawn', damage: 13, cooldown: 1.7, description: 'Langsam, aber Pfeile durchschlagen Gegner.' },
  fireStaff: { id: 'fireStaff', name: 'Feuerstab', kind: 'magic', size: 'large', shape: 'I', sprite: 'weapon_red_magic_staff', damage: 6, cooldown: 1.5, element: 'fire', description: 'Feuerbälle explodieren und setzen alles ringsum in Brand.' },
  frostStaff: { id: 'frostStaff', name: 'Froststab', kind: 'magic', size: 'large', shape: 'I', sprite: 'weapon_green_magic_staff', damage: 7, cooldown: 1.3, element: 'ice', description: 'Eissplitter durchbohren Gegner und frieren sie ein.' },
  lightningStaff: { id: 'lightningStaff', name: 'Blitzstab', kind: 'magic', size: 'large', shape: 'I', sprite: 'weapon_lightning_staff', damage: 6, cooldown: 1.1, element: 'shock', description: 'Blitze springen auf nahe Gegner über.' },
  shield: { id: 'shield', name: 'Schild', kind: 'armor', size: 'large', shape: 'O', sprite: 'shield', defense: 3, description: 'Blockt Schaden.' },
  helmet: { id: 'helmet', name: 'Helm', kind: 'armor', size: 'large', shape: 'DOT', sprite: 'helmet', defense: 1, description: 'Etwas Schutz für den Kopf.' },
  armor: { id: 'armor', name: 'Rüstung', kind: 'armor', size: 'large', shape: 'T', sprite: 'armor', defense: 5, description: 'Schwer, aber sicher.' },
  legs: { id: 'legs', name: 'Beinschienen', kind: 'armor', size: 'large', shape: 'BAR2', sprite: 'legs', defense: 2, description: 'Schützt die Beine.' },
  boots: { id: 'boots', name: 'Stiefel', kind: 'armor', size: 'large', shape: 'DOT', sprite: 'boots', defense: 1, description: 'Feste Stiefel aus Metall.' },
  potion: { id: 'potion', name: 'Heiltrank', kind: 'potion', size: 'large', shape: 'DOT', sprite: 'flask_red', heal: 25, description: 'Heilt automatisch bei wenig Leben.' },
  bigPotion: { id: 'bigPotion', name: 'Großer Heiltrank', kind: 'potion', size: 'large', shape: 'BAR2', sprite: 'flask_big_red', heal: 60, description: 'Heilt viel.' },
  ruby: { id: 'ruby', name: 'Rubin', kind: 'gem', size: 'small', shape: 'DOT', sprite: 'gem_ruby', element: 'fire', description: 'Neben einer Waffe: Feuerschaden.' },
  sapphire: { id: 'sapphire', name: 'Saphir', kind: 'gem', size: 'small', shape: 'DOT', sprite: 'gem_sapphire', element: 'ice', description: 'Neben einer Waffe: verlangsamt.' },
  emerald: { id: 'emerald', name: 'Smaragd', kind: 'gem', size: 'small', shape: 'DOT', sprite: 'gem_emerald', element: 'poison', description: 'Neben einer Waffe: Gift.' },
  topaz: { id: 'topaz', name: 'Topas', kind: 'gem', size: 'small', shape: 'DOT', sprite: 'gem_topaz', element: 'crit', description: 'Neben einer Waffe: mehr kritische Treffer.' },
  // monster materials (#29): small, they stack, and later the workbench turns them into upgrades
  slimeGel: { id: 'slimeGel', name: 'Schleimklumpen', kind: 'material', size: 'small', shape: 'DOT', sprite: 'mat_slime_gel', stack: 20, description: 'Klebriger Schleim. Material für die Werkbank.' },
  bone: { id: 'bone', name: 'Knochen', kind: 'material', size: 'small', shape: 'DOT', sprite: 'mat_bone', stack: 20, description: 'Ein alter Knochen. Material für die Werkbank.' },
  rottenFlesh: { id: 'rottenFlesh', name: 'Fauliges Fleisch', kind: 'material', size: 'small', shape: 'DOT', sprite: 'mat_rotten_flesh', stack: 20, description: 'Stinkt fürchterlich. Material für die Werkbank.' },
  pumpkinSeeds: { id: 'pumpkinSeeds', name: 'Kürbiskerne', kind: 'material', size: 'small', shape: 'DOT', sprite: 'mat_pumpkin_seeds', stack: 20, description: 'Glühen noch ein wenig. Material für die Werkbank.' },
  orcTooth: { id: 'orcTooth', name: 'Orkzahn', kind: 'material', size: 'small', shape: 'DOT', sprite: 'mat_orc_tooth', stack: 20, description: 'Seltener Zahn eines Ork-Häuptlings. Material für die Werkbank.' },
  orcHorn: { id: 'orcHorn', name: 'Orkhorn', kind: 'material', size: 'small', shape: 'DOT', sprite: 'mat_orc_horn', stack: 20, description: 'Seltenes Horn eines Ork-Häuptlings. Material für die Werkbank.' },
  arrows: { id: 'arrows', name: 'Pfeile', kind: 'ammo', size: 'small', shape: 'DOT', sprite: 'weapon_arrow', stack: 10, description: 'Munition für Bögen. Stapelt sich.' },
};

export type Item = {
  uid: number;
  defId: string;
  tier: Tier;
  /** Number of clockwise quarter turns. */
  rotation: number;
  /** Stack size for ammo, otherwise 1. */
  count: number;
  /** Gems the smith set into a weapon for good (at most two). */
  sockets?: Array<{ defId: string; tier: Tier }>;
  /** Loot rarity of weapons and armor (#31); missing means common. */
  rarity?: Rarity;
  bonuses?: Bonus[];
  /** Unique effect of legendary and mythic weapons. */
  unique?: Unique;
  /** Armor set this piece belongs to (crafted at the workbench). */
  set?: ArmorSet;
};

let nextUid = 1;
export function createItem(defId: string, tier: Tier = 'iron', count = 1): Item {
  if (!ITEMS[defId]) throw new Error(`Unknown item ${defId}`);
  return { uid: nextUid++, defId, tier, rotation: 0, count };
}

export function defOf(item: Item): ItemDef {
  return ITEMS[item.defId];
}

export function isWeapon(def: ItemDef): boolean {
  return def.kind === 'melee' || def.kind === 'ranged' || def.kind === 'magic';
}

/** Tiers only matter for weapons and armor; potions, gems, ammo and materials are always iron. */
export function hasTier(def: ItemDef): boolean {
  return isWeapon(def) || def.kind === 'armor';
}

export function isMaterial(def: ItemDef): boolean {
  return def.kind === 'material';
}

export function itemLabel(item: Item): string {
  const def = defOf(item);
  if (def.kind === 'gem' && item.tier !== 'iron') return `${item.tier === 'gold' ? 'Perfekter' : 'Geschliffener'} ${def.name}`;
  const tier = item.set ? `${ARMOR_SETS[item.set].name}-` : hasTier(def) && item.tier !== 'iron' ? `${TIERS[item.tier].name}-` : '';
  const count = item.count > 1 ? ` ×${item.count}` : '';
  return `${tier}${def.name}${count}`;
}
