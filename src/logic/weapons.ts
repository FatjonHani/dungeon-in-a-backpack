import { Backpack } from './backpack';
import { defOf, TIER_ORDER, TIERS, type Element, type Item, type Tier } from './items';
import type { Rng } from './rng';
import { comboFor, elementPower } from './gems';
import { bonusTotal, UNIQUES, uniquePower, type Unique } from './rarity';

/** How an item behaves when you use it from your hand. */
export type Style = 'swing' | 'thrust' | 'shoot' | 'cast' | 'block' | 'drink' | 'none';

export type HandProfile = {
  style: Style;
  damage: number;
  /** seconds between two uses */
  cooldown: number;
  /** melee reach in pixels */
  reach: number;
  /** melee arc in degrees */
  arc: number;
  knockback: number;
  projectileSpeed: number;
  elements: Element[];
  critChance: number;
  /** how many enemies an arrow flies through after the first one */
  pierce: number;
  /** strength per element from gems: 1 rough, 2 cut, 3 perfect */
  power?: Partial<Record<Element, number>>;
  /** name of the gem combo on this weapon, if any */
  combo?: string;
  /** share of the damage dealt that heals the player (rarity bonus) */
  lifesteal?: number;
  /** unique effect of a legendary or mythic weapon */
  unique?: Unique;
  /** 1 for legendary, 2 for mythic */
  uniqueLevel?: number;
};

const FISTS: HandProfile = { style: 'swing', damage: 2, cooldown: 0.45, reach: 14, arc: 90, knockback: 40, projectileSpeed: 0, elements: [], critChance: 0.05, pierce: 0 };

const MELEE: Record<string, Partial<HandProfile>> = {
  dagger: { style: 'swing', reach: 16, arc: 100, cooldown: 0.32, knockback: 40 },
  sword: { style: 'swing', reach: 22, arc: 120, cooldown: 0.5, knockback: 70 },
  axe: { style: 'swing', reach: 22, arc: 140, cooldown: 0.75, knockback: 110 },
  hammer: { style: 'swing', reach: 24, arc: 160, cooldown: 1.1, knockback: 170 },
  spear: { style: 'thrust', reach: 34, arc: 36, cooldown: 0.6, knockback: 90 },
};

const RANGED: Record<string, Partial<HandProfile>> = {
  bow: { knockback: 50, projectileSpeed: 230, pierce: 0 },
  // the longbow shoots fast, heavy arrows that fly on through enemies
  longbow: { knockback: 80, projectileSpeed: 330, pierce: 2 },
};

/** Turns an item in a hand into numbers for the action fight. Gems touching the item add elements. */
export function handProfile(backpack: Backpack, item: Item | undefined): HandProfile {
  if (!item) return { ...FISTS };
  const def = defOf(item);
  const multiplier = TIERS[item.tier].multiplier;
  // gems touching the weapon and gems set by the smith; the same element twice counts once
  const gems = [...(backpack.find(item.uid) ? backpack.gemsFor(item.uid) : []), ...(item.sockets ?? [])];
  const power = elementPower(gems);
  const gemElements = Object.keys(power) as Element[];
  const elements = [...gemElements];
  if (def.element && !elements.includes(def.element)) elements.push(def.element);
  // the unique effect of legendary and mythic weapons brings its own element (stronger when mythic)
  const unique = item.unique && def.kind !== 'armor' ? item.unique : undefined;
  if (unique) {
    const el = UNIQUES[unique].element;
    if (!elements.includes(el)) elements.push(el);
    if (el !== 'shock') power[el] = Math.max(power[el] ?? 0, uniquePower(item.rarity));
  }
  // rarity bonuses: more damage, faster attacks, more crits, life steal
  const bonus = (kind: 'damage' | 'speed' | 'crit' | 'lifesteal') => bonusTotal(item.bonuses, kind);
  const critChance = round2(0.05 + 0.12 * (power.crit ?? 0) + bonus('crit'));
  const combo = comboFor(gemElements);
  const damage = Math.round((def.damage ?? 0) * multiplier * (1 + (combo?.damage ?? 0)) * (1 + bonus('damage')));
  const lifesteal = bonus('lifesteal');
  const extra = { power, combo: combo?.name, ...(lifesteal ? { lifesteal } : {}), ...(unique ? { unique, uniqueLevel: uniquePower(item.rarity) } : {}) };
  const faster = (cooldown: number) => round2(cooldown * (1 - bonus('speed')));
  if (def.kind === 'melee') return { ...FISTS, ...MELEE[def.id], cooldown: faster(MELEE[def.id].cooldown ?? FISTS.cooldown), damage, elements, critChance, ...extra };
  if (def.kind === 'ranged') return { ...FISTS, style: 'shoot', damage, reach: 0, arc: 0, knockback: 50, projectileSpeed: 230, ...RANGED[def.id], cooldown: faster(def.cooldown ?? 0.6), elements, critChance, ...extra };
  // the frost staff shoots fast ice shards that fly through enemies; fireballs are slow and explode
  if (def.kind === 'magic') return { ...FISTS, style: 'cast', damage, cooldown: faster(def.cooldown ?? 0.9), reach: 0, arc: 0, knockback: 30, projectileSpeed: def.element === 'shock' ? 300 : def.element === 'ice' ? 220 : 150, elements, critChance, pierce: def.element === 'ice' ? FROST_STAFF.pierce : 0, ...extra };
  if (def.kind === 'armor' && def.id === 'shield') return { ...FISTS, style: 'block', damage: 0, cooldown: 0, reach: 0, arc: 140, knockback: 0, elements: [], critChance: 0 };
  if (def.kind === 'potion') return { ...FISTS, style: 'drink', damage: 0, cooldown: 0.5, reach: 0, arc: 0, knockback: 0, elements: [], critChance: 0 };
  return { ...FISTS, style: 'none', damage: 0 };
}

/** Armor from everything in the backpack (worn passively). */
export function armorValue(backpack: Backpack): number {
  let armor = 0;
  for (const { item } of backpack.placements) {
    const def = defOf(item);
    if (def.kind === 'armor') armor += itemDefense(item);
  }
  return armor;
}

/** Armor of one item: base armor times material, plus the rarity bonus. */
export function itemDefense(item: Item): number {
  return Math.round((defOf(item).defense ?? 0) * TIERS[item.tier].multiplier * (1 + bonusTotal(item.bonuses, 'defense')));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export type WornArmor = { helmet: Tier | null; body: Tier | null };

/** The best helmet and the best chest armor in the backpack decide how the player looks. */
export function wornArmor(backpack: Backpack): WornArmor {
  const worn: WornArmor = { helmet: null, body: null };
  for (const { item } of backpack.placements) {
    const slot = item.defId === 'helmet' ? 'helmet' : item.defId === 'armor' ? 'body' : null;
    if (!slot) continue;
    const current = worn[slot];
    if (current === null || TIER_ORDER.indexOf(item.tier) > TIER_ORDER.indexOf(current)) worn[slot] = item.tier;
  }
  return worn;
}

export function arrowCount(backpack: Backpack): number {
  return backpack.items().filter((i) => i.defId === 'arrows').reduce((sum, i) => sum + i.count, 0);
}

/** Removes one arrow from the backpack. Returns false when there is none. */
export function takeArrow(backpack: Backpack): boolean {
  const stack = backpack.items().filter((i) => i.defId === 'arrows').sort((a, b) => a.count - b.count)[0];
  if (!stack) return false;
  stack.count--;
  if (stack.count <= 0) backpack.remove(stack.uid);
  return true;
}

/** Smallest angle between two directions in degrees (0..180). */
export function angleDiff(a: number, b: number): number {
  const d = Math.abs(((a - b) * 180) / Math.PI) % 360;
  return d > 180 ? 360 - d : d;
}

/** Does a melee attack from (x, y) aimed at angle hit a round target? */
export function meleeHits(x: number, y: number, aim: number, profile: HandProfile, tx: number, ty: number, radius: number): boolean {
  const dist = Math.hypot(tx - x, ty - y);
  if (dist > profile.reach + radius) return false;
  if (dist < radius) return true;
  return angleDiff(Math.atan2(ty - y, tx - x), aim) <= profile.arc / 2;
}

export type Hit = { damage: number; crit: boolean };

/** Final damage of one hit. Magic ignores armor, armor never blocks more than 60%. */
export function rollHit(profile: HandProfile, armor: number, rng: Rng): Hit {
  const crit = rng.chance(profile.critChance);
  const raw = profile.damage * (crit ? 2 : 1);
  // armor removes flat damage, but every hit keeps at least 40% of its strength
  const damage = profile.style === 'cast' ? raw : Math.max(Math.ceil(raw * 0.4), raw - armor);
  return { damage, crit };
}

/** Damage the player takes. A raised shield facing the attacker blocks most of it. */
export function damageToPlayer(raw: number, armor: number, blocking: boolean, aim: number, attackAngle: number): { damage: number; blocked: boolean } {
  const blocked = blocking && angleDiff(aim, attackAngle) <= 70;
  const afterArmor = Math.max(1, raw - armor);
  return { damage: blocked ? Math.max(0, Math.round(afterArmor * 0.2)) : afterArmor, blocked };
}

export type Status = { burn: number; poison: number; slow: number };

/** Applies elements of a hit to an enemy's status. */
export function applyElements(status: Status, elements: Element[], power: Partial<Record<Element, number>> = {}): Status {
  const next = { ...status };
  for (const element of new Set(elements)) {
    const level = power[element] ?? 1;
    if (element === 'fire') next.burn = Math.max(next.burn, 2 + level);
    if (element === 'ice') next.slow = Math.max(next.slow, 1 + level);
    if (element === 'poison') next.poison = Math.min(5, next.poison + level);
  }
  return next;
}

/** Damage per second from burning and poison. */
export function statusDps(status: Status): number {
  return (status.burn > 0 ? 2 : 0) + status.poison;
}

/** Lightning: how often a shock hit jumps on, how far a jump reaches and how much damage each jump keeps. */
export const CHAIN = { jumps: 2, range: 64, falloff: 0.6 };

export type ChainTarget = { id: number; x: number; y: number };

/**
 * Order in which a lightning hit jumps from the first target to nearby enemies:
 * always to the nearest enemy that was not hit yet, within range of the last one. `canJump` can
 * forbid a jump, for example through a wall.
 */
export function chainTargets(first: ChainTarget, others: ChainTarget[], jumps = CHAIN.jumps, range = CHAIN.range, canJump: (a: ChainTarget, b: ChainTarget) => boolean = () => true): ChainTarget[] {
  const chain: ChainTarget[] = [];
  const left = others.filter((o) => o.id !== first.id);
  let from = first;
  while (chain.length < jumps) {
    let best = -1, bestDist = range;
    left.forEach((o, i) => {
      const dist = Math.hypot(o.x - from.x, o.y - from.y);
      if (dist <= bestDist && canJump(from, o)) { best = i; bestDist = dist; }
    });
    if (best < 0) break;
    from = left.splice(best, 1)[0];
    chain.push(from);
  }
  return chain;
}

/** The profile of the n-th jump (1, 2, ...): less damage and no knockback, but it still shocks. */
export function chainProfile(profile: HandProfile, jump: number): HandProfile {
  const damage = Math.max(1, Math.round(profile.damage * Math.pow(CHAIN.falloff, jump)));
  return { ...profile, damage, knockback: 0 };
}

/** Heavy blows and lightning interrupt a normal enemy that is winding up an attack. */
export function interruptsWindup(profile: HandProfile): boolean {
  return profile.knockback >= 90 || profile.elements.includes('shock');
}

/** Every enemy an arrow pierces keeps 75% of the damage of the one before. */
export const PIERCE_FALLOFF = 0.75;

/**
 * The profile for the n-th enemy an arrow hits (0 = first), or null when the arrow is used up.
 * Pierced enemies take less damage and less knockback.
 */
export function pierceProfile(profile: HandProfile, index: number): HandProfile | null {
  if (index > profile.pierce) return null;
  if (index === 0) return profile;
  const falloff = Math.pow(PIERCE_FALLOFF, index);
  return { ...profile, damage: Math.max(1, Math.round(profile.damage * falloff)), knockback: Math.round(profile.knockback * falloff) };
}

/** Fireball: explodes where it hits (enemy or wall) and hurts and burns everything around. */
export const FIREBALL = { radius: 28, splash: 0.6 };

/** Damage of the explosion for enemies around the impact: 60% of the hit, a strong push. */
export function splashProfile(profile: HandProfile): HandProfile {
  return { ...profile, damage: Math.max(1, Math.round(profile.damage * FIREBALL.splash)), knockback: 120, pierce: 0 };
}

/** Everyone within the radius of a point, nearest first, except the ids in `skip`. */
export function splashTargets(x: number, y: number, targets: ChainTarget[], radius = FIREBALL.radius, skip: number[] = []): ChainTarget[] {
  return targets
    .filter((t) => !skip.includes(t.id) && Math.hypot(t.x - x, t.y - y) <= radius)
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
}

/**
 * Frost staff: ice shards fly through two more enemies, chill everyone close to each hit, and an
 * enemy that is already chilled freezes solid for a moment (bosses only briefly). After a freeze the
 * enemy cannot be frozen again for a while, so nothing stays frozen forever.
 */
export const FROST_STAFF = { pierce: 2, novaRadius: 20, freeze: 1, bossFreeze: 0.35, cooldown: 2.5 };

/** Seconds an enemy freezes solid from an ice hit: only when it was chilled before and not frozen lately. */
export function freezeTime(wasChilled: boolean, freezeCooldown: number, boss: boolean): number {
  if (!wasChilled || freezeCooldown > 0) return 0;
  return boss ? FROST_STAFF.bossFreeze : FROST_STAFF.freeze;
}
