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

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  slime: { id: 'slime', name: 'Schleim', hp: 28, damage: 3, cooldown: 1.2, armor: 0, sprite: 'slime', speed: 34, reach: 14, windup: 0.5, radius: 6 },
  skeleton: { id: 'skeleton', name: 'Skelett', hp: 42, damage: 6, cooldown: 1.5, armor: 1, sprite: 'skelet', speed: 42, reach: 16, windup: 0.45, radius: 6 },
  zombie: { id: 'zombie', name: 'Zombie', hp: 60, damage: 7, cooldown: 2, armor: 0, sprite: 'zombie', speed: 26, reach: 16, windup: 0.6, radius: 7 },
  pumpkin: { id: 'pumpkin', name: 'Kürbiskopf', hp: 36, damage: 5, cooldown: 1.1, armor: 1, sprite: 'pumpkin', speed: 50, reach: 15, windup: 0.35, radius: 6 },
  orc: { id: 'orc', name: 'Ork-Häuptling', hp: 170, damage: 12, cooldown: 2.1, armor: 3, boss: true, sprite: 'orc_warrior', speed: 30, reach: 34, windup: 0.8, radius: 12 },
};

export type EnemyStats = { def: EnemyDef; hp: number; damage: number; cooldown: number; armor: number };

/** Enemies get tougher on deeper floors. */
export function scaleEnemy(def: EnemyDef, floor: number): EnemyStats {
  const level = Math.max(0, floor - 1);
  return {
    def,
    hp: Math.round(def.hp * (1 + 0.35 * level)),
    damage: Math.round(def.damage * (1 + 0.25 * level)),
    cooldown: def.cooldown,
    armor: def.armor + Math.floor(level / 2),
  };
}

export const BASE_HP = 100;
