import type { Element, ItemDef } from './items';
import type { Rng } from './rng';

/**
 * Loot rarity (#31): independent of the material tier, so an iron sword can be legendary and a gold
 * sword common. Rarity decides the glow color and how many bonuses an item carries.
 */
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export const RARITY_ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary', 'mythic'];

export const RARITIES: Record<Rarity, { name: string; color: string; bonuses: number }> = {
  common: { name: 'Gewöhnlich', color: '#e6e9f2', bonuses: 0 },
  rare: { name: 'Selten', color: '#5ba8ff', bonuses: 1 },
  epic: { name: 'Episch', color: '#c06bff', bonuses: 2 },
  legendary: { name: 'Legendär', color: '#ffc83d', bonuses: 3 },
  mythic: { name: 'Mythisch', color: '#ff4d6a', bonuses: 4 },
};

export type BonusKind = 'damage' | 'speed' | 'crit' | 'lifesteal' | 'defense';
export type Bonus = { kind: BonusKind; value: number };

/** Strength of one bonus: damage +15%, 12% faster, +8% crit chance, 6% of damage heals, +25% armor. */
export const BONUS_VALUES: Record<BonusKind, number> = { damage: 0.15, speed: 0.12, crit: 0.08, lifesteal: 0.06, defense: 0.25 };
/** Mythic bonuses are half again as strong. */
export const MYTHIC_STRENGTH = 1.5;

export const BONUS_TEXT: Record<BonusKind, (value: number) => string> = {
  damage: (v) => `+${Math.round(v * 100)}% Schaden`,
  speed: (v) => `${Math.round(v * 100)}% schneller`,
  crit: (v) => `+${Math.round(v * 100)}% Krit-Chance`,
  lifesteal: (v) => `${Math.round(v * 100)}% Lebensraub`,
  defense: (v) => `+${Math.round(v * 100)}% Rüstung`,
};

const WEAPON_BONUSES: BonusKind[] = ['damage', 'speed', 'crit', 'lifesteal'];

type Source = 'enemy' | 'chest' | 'treasure' | 'boss';
const SOURCE_BOOST: Record<Source, { rare: number; epic: number; legendary: number }> = {
  enemy: { rare: 0, epic: 0, legendary: 0 },
  chest: { rare: 0.05, epic: 0.03, legendary: 0.01 },
  treasure: { rare: 0.1, epic: 0.08, legendary: 0.03 },
  boss: { rare: 0.2, epic: 0.15, legendary: 0.06 },
};

/**
 * Chance of each rarity for one drop. Deeper floors and better sources roll better rarities.
 * Mythic is true elite class: only from bosses and treasure chests from floor 5 on.
 */
export function rarityChances(floor: number, source: Source): Record<Rarity, number> {
  const depth = Math.max(0, floor - 1);
  const boost = SOURCE_BOOST[source];
  const deep = Math.max(0, floor - 4);
  const mythic = source === 'boss' ? Math.min(0.04, 0.004 * deep) : source === 'treasure' ? Math.min(0.01, 0.001 * deep) : 0;
  const legendary = Math.min(0.15, 0.01 + 0.005 * depth + boost.legendary);
  const epic = Math.min(0.3, 0.06 + 0.01 * depth + boost.epic);
  const rare = Math.min(0.4, 0.22 + 0.01 * depth + boost.rare);
  return { common: Math.max(0, 1 - rare - epic - legendary - mythic), rare, epic, legendary, mythic };
}

export function rollRarity(rng: Rng, floor: number, source: Source): Rarity {
  const chances = rarityChances(floor, source);
  let roll = rng.next();
  for (const r of [...RARITY_ORDER].reverse()) {
    roll -= chances[r];
    if (roll < 0) return r;
  }
  return 'common';
}

/**
 * The bonuses of an item of this rarity. Weapons get different bonuses from damage, speed, crit and
 * life steal; armor gets more armor per bonus. Mythic bonuses are stronger.
 */
export function rollBonuses(rng: Rng, rarity: Rarity, def: ItemDef): Bonus[] {
  const count = RARITIES[rarity].bonuses;
  const strength = rarity === 'mythic' ? MYTHIC_STRENGTH : 1;
  if (count === 0) return [];
  if (def.kind === 'armor') return [{ kind: 'defense', value: round(BONUS_VALUES.defense * count * strength) }];
  const pool = [...WEAPON_BONUSES];
  const picked: Bonus[] = [];
  while (picked.length < count && pool.length) {
    const kind = pool.splice(rng.int(0, pool.length - 1), 1)[0];
    picked.push({ kind, value: round(BONUS_VALUES[kind] * strength) });
  }
  return picked;
}

/**
 * Unique effects (#31): every legendary and mythic weapon carries one named power with an element built
 * in, on top of its bonuses. Mythic uniques are stronger (level 2 instead of 1, like a cut gem).
 */
export type Unique = 'inferno' | 'frost' | 'storm' | 'venom';
export const UNIQUE_ORDER: Unique[] = ['inferno', 'frost', 'storm', 'venom'];
export const UNIQUES: Record<Unique, { name: string; element: Element; text: string; color: string }> = {
  inferno: { name: 'Glutherz', element: 'fire', text: 'Treffer setzen in Brand', color: '#ff8a3d' },
  frost: { name: 'Eisseele', element: 'ice', text: 'Treffer lassen erstarren', color: '#7ff3ff' },
  storm: { name: 'Sturmruf', element: 'shock', text: 'Treffer rufen Kettenblitze', color: '#fff36b' },
  venom: { name: 'Natternbiss', element: 'poison', text: 'Treffer vergiften', color: '#9bff5c' },
};
/** Chance that a hit of a weapon with Sturmruf calls a chain lightning: 30%, mythic 45%. */
export function stormChance(rarity: Rarity | undefined): number {
  return rarity === 'mythic' ? 0.45 : 0.3;
}

/** Rolls the unique effect of a legendary or mythic weapon; never the element the weapon already has. */
export function rollUnique(rng: Rng, rarity: Rarity, def: ItemDef): Unique | undefined {
  if (rarityRank(rarity) < rarityRank('legendary')) return undefined;
  if (def.kind !== 'melee' && def.kind !== 'ranged' && def.kind !== 'magic') return undefined;
  const pool = UNIQUE_ORDER.filter((u) => UNIQUES[u].element !== def.element);
  return pool[rng.int(0, pool.length - 1)];
}

/** Element level of a unique effect: 1 for legendary, 2 for mythic. */
export function uniquePower(rarity: Rarity | undefined): number {
  return rarity === 'mythic' ? 2 : 1;
}

/** Sum of all bonuses of one kind. */
export function bonusTotal(bonuses: Bonus[] | undefined, kind: BonusKind): number {
  return round((bonuses ?? []).filter((b) => b.kind === kind).reduce((sum, b) => sum + b.value, 0));
}

export function rarityRank(rarity: Rarity | undefined): number {
  return RARITY_ORDER.indexOf(rarity ?? 'common');
}

function round(v: number): number {
  return Math.round(v * 1000) / 1000;
}
