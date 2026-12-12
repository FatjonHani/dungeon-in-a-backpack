import { hasSprite } from '../render/sprites';

/**
 * Maps the game's own names to sprite names in the 0x72 tileset.
 * The first name that exists in the loaded atlas wins; the last entry is the built-in fallback.
 */
const CANDIDATES: Record<string, string[]> = {
  heroIdle: ['knight_m_idle_anim', 'hero'],
  heroRun: ['knight_m_run_anim', 'hero'],
  heroHit: ['knight_m_hit_anim', 'knight_m_idle_anim', 'hero'],
  slimeIdle: ['swampy_anim', 'swampy_idle_anim', 'slime'],
  slimeRun: ['swampy_anim', 'swampy_run_anim', 'slime'],
  skeletIdle: ['skelet_idle_anim', 'skelet'],
  skeletRun: ['skelet_run_anim', 'skelet'],
  pumpkinIdle: ['pumpkin_dude_idle_anim', 'zombie'],
  pumpkinRun: ['pumpkin_dude_run_anim', 'zombie'],
  zombieIdle: ['zombie_anim', 'zombie_idle_anim', 'zombie'],
  zombieRun: ['zombie_anim', 'zombie_run_anim', 'zombie'],
  orc_warriorIdle: ['ogre_idle_anim', 'orc_warrior_idle_anim', 'orc_warrior'],
  orc_warriorRun: ['ogre_run_anim', 'orc_warrior_run_anim', 'orc_warrior'],
  chest: ['chest_full_open_anim', 'chest'],
  chestOpen: ['chest_empty_open_anim', 'chest_open'],
  checkpoint: ['chest_golden_open_full_anim', 'chest_mimic_open_anim', 'checkpoint'],
  stairs: ['floor_ladder', 'floor_stairs', 'stairs'],
  coin: ['coin_anim', 'gem'],
  backpackUpgrade: ['backpack'],
  shield: ['shield', 'shield'],
  helmet: ['helmet', 'helmet'],
  armor: ['armor', 'armor'],
};

const cache = new Map<string, string>();

export function art(name: string): string {
  const cached = cache.get(name);
  if (cached) return cached;
  const list = CANDIDATES[name] ?? [name];
  const found = list.find((candidate) => hasSprite(candidate)) ?? list[list.length - 1];
  cache.set(name, found);
  return found;
}

export function resetArtCache(): void {
  cache.clear();
}

export const FLOOR_TILES = ['floor_1', 'floor_2', 'floor_3', 'floor_4', 'floor_5', 'floor_6', 'floor_7', 'floor_8'];
