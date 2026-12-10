import { Backpack } from './backpack';
import { defOf, TIERS, type Element } from './items';
import type { Rng } from './rng';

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
};

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  slime: { id: 'slime', name: 'Schleim', hp: 28, damage: 3, cooldown: 1.2, armor: 0, sprite: 'slime' },
  skeleton: { id: 'skeleton', name: 'Skelett', hp: 42, damage: 6, cooldown: 1.5, armor: 1, sprite: 'skelet' },
  zombie: { id: 'zombie', name: 'Zombie', hp: 60, damage: 7, cooldown: 2, armor: 0, sprite: 'zombie' },
  pumpkin: { id: 'pumpkin', name: 'Kürbiskopf', hp: 36, damage: 5, cooldown: 1.1, armor: 1, sprite: 'pumpkin' },
  orc: { id: 'orc', name: 'Ork-Häuptling', hp: 170, damage: 12, cooldown: 2.1, armor: 3, boss: true, sprite: 'orc_warrior' },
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

export type WeaponStats = { uid: number; kind: 'melee' | 'ranged' | 'magic'; damage: number; cooldown: number; elements: Element[] };
export type PlayerStats = {
  maxHp: number;
  defense: number;
  weapons: WeaponStats[];
  potions: Array<{ uid: number; heal: number }>;
  arrows: number;
  critChance: number;
};

export const BASE_HP = 100;

/** Reads everything that matters for a fight out of the backpack. */
export function statsFromBackpack(backpack: Backpack, maxHp = BASE_HP): PlayerStats {
  const stats: PlayerStats = { maxHp, defense: 0, weapons: [], potions: [], arrows: 0, critChance: 0.05 };
  for (const { item } of backpack.placements) {
    const def = defOf(item);
    const multiplier = TIERS[item.tier].multiplier;
    if (def.kind === 'melee' || def.kind === 'ranged' || def.kind === 'magic') {
      const elements = backpack.elementsFor(item.uid);
      if (def.element) elements.push(def.element);
      stats.weapons.push({ uid: item.uid, kind: def.kind, damage: Math.round((def.damage ?? 0) * multiplier), cooldown: def.cooldown ?? 1, elements });
      stats.critChance += 0.12 * elements.filter((e) => e === 'crit').length;
    } else if (def.kind === 'armor') {
      stats.defense += Math.round((def.defense ?? 0) * multiplier);
    } else if (def.kind === 'potion') {
      stats.potions.push({ uid: item.uid, heal: def.heal ?? 0 });
    } else if (def.kind === 'ammo') {
      stats.arrows += item.count;
    }
  }
  if (stats.weapons.length === 0) stats.weapons.push({ uid: 0, kind: 'melee', damage: 2, cooldown: 1, elements: [] });
  stats.potions.sort((a, b) => a.heal - b.heal);
  return stats;
}

export type CombatEvent = {
  t: number;
  type: 'hit' | 'crit' | 'enemyHit' | 'miss' | 'heal' | 'burn' | 'poison' | 'slow' | 'noArrows';
  amount: number;
  source: number;
};

export type CombatResult = {
  winner: 'player' | 'enemy';
  duration: number;
  events: CombatEvent[];
  playerHp: number;
  enemyHp: number;
  usedPotions: number[];
  usedArrows: number;
};

const STEP = 0.05;
const MAX_TIME = 90;

/** Simulates an automatic fight. Deterministic for a given random generator. */
export function simulateCombat(player: PlayerStats, startHp: number, enemy: EnemyStats, rng: Rng): CombatResult {
  let hp = startHp;
  let enemyHp = enemy.hp;
  let arrows = player.arrows;
  const potions = [...player.potions];
  const usedPotions: number[] = [];
  const events: CombatEvent[] = [];
  const timers = player.weapons.map(() => 0);
  let enemyTimer = 0;
  let burn = 0;
  let poison = 0;
  let slow = 0;
  let dotTimer = 0;
  let potionCooldown = 0;
  let t = 0;

  while (t < MAX_TIME && hp > 0 && enemyHp > 0) {
    t += STEP;
    player.weapons.forEach((weapon, i) => {
      timers[i] += STEP;
      if (timers[i] < weapon.cooldown || enemyHp <= 0) return;
      timers[i] = 0;
      if (weapon.kind === 'ranged') {
        if (arrows <= 0) { events.push({ t, type: 'noArrows', amount: 0, source: weapon.uid }); return; }
        arrows--;
      }
      const crit = rng.chance(player.critChance);
      const raw = weapon.damage * (crit ? 2 : 1);
      const damage = weapon.kind === 'magic' ? raw : Math.max(1, raw - enemy.armor);
      enemyHp -= damage;
      events.push({ t, type: crit ? 'crit' : 'hit', amount: damage, source: weapon.uid });
      for (const element of weapon.elements) {
        if (element === 'fire') burn = 3;
        if (element === 'ice') { slow = 2; events.push({ t, type: 'slow', amount: 0, source: weapon.uid }); }
        if (element === 'poison') poison = Math.min(5, poison + 1);
      }
    });

    dotTimer += STEP;
    if (dotTimer >= 1) {
      dotTimer = 0;
      if (burn > 0) { enemyHp -= 2; events.push({ t, type: 'burn', amount: 2, source: 0 }); }
      if (poison > 0) { enemyHp -= poison; events.push({ t, type: 'poison', amount: poison, source: 0 }); }
    }
    burn = Math.max(0, burn - STEP);
    slow = Math.max(0, slow - STEP);

    if (enemyHp <= 0) break;
    enemyTimer += STEP;
    const enemyCooldown = enemy.cooldown * (slow > 0 ? 1.35 : 1);
    if (enemyTimer >= enemyCooldown) {
      enemyTimer = 0;
      if (rng.chance(0.1)) {
        events.push({ t, type: 'miss', amount: 0, source: -1 });
      } else {
        const damage = Math.max(1, enemy.damage - player.defense);
        hp -= damage;
        events.push({ t, type: 'enemyHit', amount: damage, source: -1 });
      }
    }

    potionCooldown = Math.max(0, potionCooldown - STEP);
    if (hp > 0 && hp < player.maxHp * 0.4 && potions.length > 0 && potionCooldown === 0) {
      const potion = potions.shift()!;
      const healed = Math.min(potion.heal, player.maxHp - hp);
      hp += healed;
      usedPotions.push(potion.uid);
      potionCooldown = 1;
      events.push({ t, type: 'heal', amount: healed, source: potion.uid });
    }
  }

  return {
    winner: enemyHp <= 0 ? 'player' : 'enemy',
    duration: t,
    events,
    playerHp: Math.max(0, Math.round(hp)),
    enemyHp: Math.max(0, Math.round(enemyHp)),
    usedPotions,
    usedArrows: player.arrows - arrows,
  };
}
