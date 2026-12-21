import { defOf, hasTier, type Item, type Tier } from '../logic/items';

/**
 * Magic glitter for loot: every chest, dropped item and checkpoint gives off small motes in its own
 * color that rise slowly and wobble like fireflies. Pure helpers, so the rules are testable.
 */

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export const RARITY_ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary', 'mythic'];

/** Glow colors per rarity: bright core, main color, dim edge. Mythic cycles through the rainbow. */
export const RARITY_GLOW: Record<Rarity, string[]> = {
  common: ['#ffffff', '#e6e9f2', '#9aa1b8'],
  rare: ['#e6f4ff', '#5ba8ff', '#2a5fc4'],
  epic: ['#f6e6ff', '#c06bff', '#6a2aa8'],
  legendary: ['#fff7d0', '#ffc83d', '#c47a12'],
  mythic: ['#ffffff', '#ff4d6a', '#ffd166', '#9bff5c', '#7ff3ff', '#c06bff'],
};

/** Until loot rarity (#31) is rolled, the material tier stands in for it. */
export const TIER_RARITY: Record<Tier, Rarity> = { iron: 'common', silver: 'rare', gold: 'epic', diamond: 'legendary' };

/** Gems and potions keep their own color, whatever their rarity. */
const OWN_GLOW: Record<string, string[]> = {
  ruby: ['#ffd0dc', '#ff4d6a', '#b0183f'],
  sapphire: ['#e6f4ff', '#5b9cff', '#2a4fc4'],
  emerald: ['#eaffd0', '#9bff5c', '#2f9e2a'],
  topaz: ['#fff7c2', '#ffd166', '#c9962e'],
  potion: ['#ffdddd', '#ff4d6a', '#7a1f28'],
  bigPotion: ['#ffdddd', '#ff4d6a', '#7a1f28'],
};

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
  if (own) return { colors: own, rank: def.id === 'bigPotion' ? 1 : def.kind === 'gem' ? 1 : 0 };
  if (!hasTier(def)) return { colors: RARITY_GLOW.common, rank: 0 };
  const rarity = TIER_RARITY[item.tier];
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

function clampRank(rank: number): number {
  return Math.max(0, Math.min(RARITY_ORDER.length - 1, rank));
}
