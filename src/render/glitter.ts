import { defOf, hasTier, type Item } from '../logic/items';
import { RARITY_ORDER, UNIQUES, type Rarity } from '../logic/rarity';

export { RARITY_ORDER, type Rarity };

/**
 * Magic glitter for loot: every chest, dropped item and checkpoint gives off small motes in its own
 * color that rise slowly and wobble like fireflies. Pure helpers, so the rules are testable.
 */


/** Glow colors per rarity: bright core, main color, dim edge. Mythic cycles through the rainbow. */
export const RARITY_GLOW: Record<Rarity, string[]> = {
  common: ['#ffffff', '#e6e9f2', '#9aa1b8'],
  rare: ['#e6f4ff', '#5ba8ff', '#2a5fc4'],
  epic: ['#f6e6ff', '#c06bff', '#6a2aa8'],
  legendary: ['#fff7d0', '#ffc83d', '#c47a12'],
  mythic: ['#ffffff', '#ff4d6a', '#ffd166', '#9bff5c', '#7ff3ff', '#c06bff'],
};

/** Gems and potions keep their own color, whatever their rarity. */
const OWN_GLOW: Record<string, string[]> = {
  ruby: ['#ffd0dc', '#ff4d6a', '#b0183f'],
  sapphire: ['#e6f4ff', '#5b9cff', '#2a4fc4'],
  emerald: ['#eaffd0', '#9bff5c', '#2f9e2a'],
  topaz: ['#fff7c2', '#ffd166', '#c9962e'],
  potion: ['#ffdddd', '#ff4d6a', '#7a1f28'],
  bigPotion: ['#ffdddd', '#ff4d6a', '#7a1f28'],
  // monster materials: a soft glow in their own color, the rare boss parts shine like rare loot
  slimeGel: ['#e4ffe0', '#6be07a', '#2f8a3e'],
  bone: ['#ffffff', '#e8e2cc', '#8d93ab'],
  rottenFlesh: ['#f0ffd0', '#9bbf5a', '#4a6630'],
  pumpkinSeeds: ['#fff3c2', '#ff9b3d', '#b4521c'],
  orcTooth: ['#ffffff', '#ffe9a8', '#c9962e'],
  orcHorn: ['#fff3d0', '#e8a634', '#8a4f14'],
};

/** Boss materials glitter like rare loot. */
const RARE_MATERIALS = new Set(['orcTooth', 'orcHorn']);

export type Glow = { colors: string[]; rank: number };

export const CHEST_GLOW: Glow = { colors: ['#fff7c2', '#ffd166', '#c9962e'], rank: 2 };
/** Treasure chests in dead ends glitter epic purple, so they stand out from normal chests. */
export const TREASURE_GLOW: Glow = { colors: RARITY_GLOW.epic, rank: 3 };
export const CHECKPOINT_GLOW: Glow = { colors: ['#e8ffff', '#7ff3ff', '#2c8fbf'], rank: 2 };
/** Fairy dust drifting through the dungeon light: crystal blue, ruby red, toxic green and a warm white. */
export const FAIRY_DUST: string[][] = [
  ['#e8ffff', '#7ff3ff', '#2c8fbf'],
  ['#ffd0dc', '#ff4d6a', '#b0183f'],
  ['#eaffd0', '#9bff5c', '#2f9e2a'],
  ['#ffffff', '#fff3d6', '#c9b28a'],
];

export function itemGlow(item: Item): Glow {
  const def = defOf(item);
  const own = OWN_GLOW[def.id];
  if (own) return { colors: own, rank: def.id === 'bigPotion' || def.kind === 'gem' || RARE_MATERIALS.has(def.id) ? 1 : 0 };
  if (!hasTier(def)) return { colors: RARITY_GLOW.common, rank: 0 };
  // the rarity rolled with the loot, not the material: an iron sword can glitter gold
  const rarity = item.rarity ?? 'common';
  return { colors: RARITY_GLOW[rarity], rank: RARITY_ORDER.indexOf(rarity) };
}

/** The glow of a pile is the glow of its best item, so the best loot is what you see from afar. */
export function bestGlow(items: Item[]): Glow | null {
  let best: Glow | null = null;
  for (const item of items) {
    const g = itemGlow(item);
    if (!best || g.rank > best.rank) best = g;
  }
  return best;
}

/** Motes per second: better loot glitters more. */
export function glitterRate(rank: number): number {
  return 1.5 + clampRank(rank) * 1.5;
}

/** How bright each mote shines, from 0.55 for common loot to 1 for mythic. */
export function glitterBrightness(rank: number): number {
  return 0.55 + clampRank(rank) * 0.1125;
}

/** Light radius around a glittering pile on the floor. */
export function glowRadius(rank: number): number {
  return 20 + clampRank(rank) * 6;
}

/** Firefly fade: 0 at birth and death, soft in between, with a gentle twinkle. `age` runs from 0 to 1. */
export function moteAlpha(age: number, seed: number, time: number): number {
  if (age <= 0 || age >= 1) return 0;
  const envelope = Math.sin(Math.PI * age);
  const twinkle = 0.7 + 0.3 * Math.sin(time * 7 + seed);
  return envelope * twinkle;
}

/** Sideways firefly wobble in pixels, never more than `amp`. */
export function moteWobble(time: number, seed: number, amp: number): number {
  return amp * (0.7 * Math.sin(time * 2.1 + seed) + 0.3 * Math.sin(time * 5.3 + seed * 1.7));
}

/** The main color of a mote; mythic motes walk through the rainbow. */
export function moteColor(colors: string[], time: number, seed: number): string {
  if (colors.length <= 3) return colors[Math.min(1, colors.length - 1)];
  const rainbow = colors.length - 1;
  return colors[1 + (Math.floor(time * 3 + seed) % rainbow + rainbow) % rainbow];
}

/** Seconds a dropped item flies from the enemy to the floor. */
export const DROP_FLIGHT = 0.55;

/**
 * Where a flying drop is: `k` is the eased way from start to landing spot (0 to 1), `z` the height above
 * the floor in pixels (a parabola, highest halfway). After the flight it lies still: k = 1, z = 0.
 */
export function dropFlight(t: number, peak = 16): { k: number; z: number } {
  if (t >= DROP_FLIGHT) return { k: 1, z: 0 };
  const u = Math.max(0, t) / DROP_FLIGHT;
  return { k: 1 - Math.pow(1 - u, 2), z: 4 * peak * u * (1 - u) };
}

/** Glitter trail motes per second behind flying loot and swung weapons: only legendary and mythic leave one. */
export function trailRate(rank: number): number {
  if (rank >= 4) return 60;
  if (rank >= 3) return 36;
  return 0;
}

/**
 * Colors of the aura around a weapon with a unique effect: mythic stays rainbow, legendary mixes its
 * gold with the color of its unique element. Null for weapons without a unique effect.
 */
export function uniqueGlow(item: Item): string[] | null {
  if (!item.unique) return null;
  if (item.rarity === 'mythic') return RARITY_GLOW.mythic;
  return ['#ffffff', UNIQUES[item.unique].color, RARITY_GLOW.legendary[1]];
}

function clampRank(rank: number): number {
  return Math.max(0, Math.min(RARITY_ORDER.length - 1, rank));
}
