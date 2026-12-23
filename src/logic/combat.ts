export type EnemyId = 'slime' | 'skeleton' | 'zombie' | 'pumpkin' | 'orc';

export type EnemyDef = {
  id: EnemyId;
  name: string;
  hp: number;
  damage: number;
  cooldown: number;
  armor: number;
  boss?: boolean;
  sprite: string;
  /** walking speed in pixels per second (action fight) */
  speed: number;
  /** attack reach in pixels */
  reach: number;
  /** warning time before an attack lands */
  windup: number;
  /** body radius in pixels */
  radius: number;
};

// Enemies hit hard but fall fast: fights are short and dangerous, so dodging and blocking matter.
export const ENEMIES: Record<EnemyId, EnemyDef> = {
  slime: { id: 'slime', name: 'Schleim', hp: 24, damage: 5, cooldown: 1.2, armor: 0, sprite: 'slime', speed: 36, reach: 14, windup: 0.5, radius: 6 },
  skeleton: { id: 'skeleton', name: 'Skelett', hp: 36, damage: 9, cooldown: 1.4, armor: 1, sprite: 'skelet', speed: 46, reach: 16, windup: 0.45, radius: 6 },
  zombie: { id: 'zombie', name: 'Zombie', hp: 50, damage: 11, cooldown: 1.9, armor: 0, sprite: 'zombie', speed: 30, reach: 16, windup: 0.6, radius: 7 },
  pumpkin: { id: 'pumpkin', name: 'Kürbiskopf', hp: 30, damage: 7, cooldown: 1.1, armor: 1, sprite: 'pumpkin', speed: 54, reach: 15, windup: 0.35, radius: 6 },
  orc: { id: 'orc', name: 'Ork-Häuptling', hp: 170, damage: 16, cooldown: 2.1, armor: 3, boss: true, sprite: 'orc_warrior', speed: 32, reach: 34, windup: 0.8, radius: 12 },
};

export type EnemyStats = { def: EnemyDef; hp: number; damage: number; cooldown: number; armor: number };

/** Enemies get tougher and faster on deeper floors (speed at most 40% more, so they stay dodgeable). */
export function scaleEnemy(def: EnemyDef, floor: number): EnemyStats {
  const level = Math.max(0, floor - 1);
  return {
    def: { ...def, speed: Math.round(def.speed * (1 + Math.min(0.4, 0.05 * level))) },
    hp: Math.round(def.hp * (1 + 0.3 * level)),
    damage: Math.round(def.damage * (1 + 0.3 * level)),
    cooldown: Math.max(def.cooldown * 0.7, def.cooldown * (1 - 0.04 * level)),
    armor: def.armor + Math.floor(level / 2),
  };
}

/** Enemies in a normal room: more on deeper floors, but never more than the room can hold. */
export function enemiesPerRoom(floor: number, cells: number, roll: number): number {
  return Math.min(cells + 2, roll + Math.floor((floor + 1) / 2));
}

export const BASE_HP = 100;
