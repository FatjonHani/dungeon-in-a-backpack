import type { CrystalColor } from './dungeon';

/**
 * Biomes: every floor belongs to one. The stone dungeon is joined by an ice cave (blue light, snow)
 * and a lava pit (red glow, embers). Floors switch between them as the player goes deeper.
 */
export type BiomeId = 'stone' | 'ice' | 'lava';
export const BIOME_ORDER: readonly BiomeId[] = ['stone', 'ice', 'lava'];

/** Names shown to the player (German). */
export const BIOME_NAMES: Record<BiomeId, string> = { stone: 'Steinverlies', ice: 'Eishöhle', lava: 'Lavaschlund' };

/** Floor 1 is stone, floor 2 ice, floor 3 lava, then the cycle starts again. */
export function biomeForFloor(floor: number): BiomeId {
  const i = (((Math.max(1, Math.floor(floor)) - 1) % BIOME_ORDER.length) + BIOME_ORDER.length) % BIOME_ORDER.length;
  return BIOME_ORDER[i];
}

/** Crystal colors normal rooms can have in a biome: ice glows mostly blue, lava mostly red. */
export const BIOME_CRYSTALS: Record<BiomeId, readonly CrystalColor[]> = {
  stone: ['crystal', 'ruby', 'toxic'],
  ice: ['crystal', 'crystal', 'crystal', 'toxic'],
  lava: ['ruby', 'ruby', 'ruby', 'toxic'],
};
