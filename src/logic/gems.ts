import { createItem, defOf, ITEMS, isWeapon, TIER_ORDER, type Element, type Item, type Tier } from './items';

/**
 * Gems: three of the same kind fuse into a better one, and the smith at home sets gems into a
 * weapon for good. The same element twice does not stack any more; a better gem is stronger
 * instead, and two different elements on one weapon make a combo.
 */

/** Gem grades use the item tier: rough (iron), cut (silver), perfect (gold). */
export const GEM_GRADES: Tier[] = ['iron', 'silver', 'gold'];
export const GEM_GRADE_NAMES: Record<string, string> = { iron: 'Roher', silver: 'Geschliffener', gold: 'Perfekter' };

/** Strength of a gem: 1 for rough, 2 for cut, 3 for perfect. */
export function gemLevel(gem: Item): number {
  return Math.max(0, GEM_GRADES.indexOf(gem.tier)) + 1;
}

export function isGem(item: Item): boolean {
  return defOf(item).kind === 'gem';
}

/** A gem as it sits in a weapon socket. */
export type Socket = { defId: string; tier: Tier };

/** Strongest level per element: the same element twice counts once, with the better gem. */
export function elementPower(gems: Array<Item | Socket>): Partial<Record<Element, number>> {
  const power: Partial<Record<Element, number>> = {};
  for (const gem of gems) {
    const element = ITEMS[gem.defId]?.element;
    if (!element || ITEMS[gem.defId].kind !== 'gem') continue;
    const level = Math.max(0, GEM_GRADES.indexOf(gem.tier)) + 1;
    power[element] = Math.max(power[element] ?? 0, level);
  }
  return power;
}

export type Combo = { name: string; damage: number };

/** Two different gem elements on one weapon: a combo with its own name and extra damage. */
export const COMBOS: Record<string, Combo> = {
  'fire+poison': { name: 'Giftbrand', damage: 0.25 },
  'fire+ice': { name: 'Dampfschlag', damage: 0.35 },
  'crit+fire': { name: 'Glutstoß', damage: 0.2 },
  'ice+poison': { name: 'Frostgift', damage: 0.2 },
  'crit+ice': { name: 'Eissplitter', damage: 0.25 },
  'crit+poison': { name: 'Natternbiss', damage: 0.2 },
};

/** The best combo of the elements, or null. */
export function comboFor(elements: Element[]): Combo | null {
  const unique = [...new Set(elements)].sort();
  let best: Combo | null = null;
  for (let i = 0; i < unique.length; i++) for (let j = i + 1; j < unique.length; j++) {
    const combo = COMBOS[`${unique[i]}+${unique[j]}`];
    if (combo && (!best || combo.damage > best.damage)) best = combo;
  }
  return best;
}

/** Gold the smith takes to fuse three gems into one of the next grade. */
export function fuseCost(tier: Tier): number {
  return tier === 'iron' ? 15 : 40;
}

export type Fusion = { used: Item[]; made: Item[]; cost: number };

/**
 * Fuses every group of three equal gems (same kind and grade) into one gem of the next grade,
 * cheapest first, as long as the gold lasts. Perfect gems cannot be fused further.
 */
export function fuseGems(items: Item[], gold: number): Fusion {
  const start = items.filter((it) => isGem(it) && GEM_GRADES.indexOf(it.tier) >= 0);
  let pool = [...start];
  let cost = 0;
  for (const tier of GEM_GRADES.slice(0, -1)) {
    for (const defId of [...new Set(pool.filter((g) => g.tier === tier).map((g) => g.defId))]) {
      let same = pool.filter((g) => g.tier === tier && g.defId === defId);
      while (same.length >= 3 && cost + fuseCost(tier) <= gold) {
        const three = same.slice(0, 3);
        same = same.slice(3);
        pool = pool.filter((g) => !three.includes(g)).concat(createItem(defId, TIER_ORDER[TIER_ORDER.indexOf(tier) + 1]));
        cost += fuseCost(tier);
      }
    }
  }
  return { used: start.filter((g) => !pool.includes(g)), made: pool.filter((g) => !start.includes(g)), cost };
}

/** A weapon holds at most two gems. */
export const MAX_SOCKETS = 2;

/** Gold the smith takes to set one gem: more for better gems. */
export function socketCost(gem: Item): number {
  return 20 * gemLevel(gem);
}

/** Which of the offered gems the smith can set into the weapon (free sockets, enough gold, no element twice). */
export function socketPlan(weapon: Item, gems: Item[], gold: number): { gems: Item[]; cost: number } {
  if (!isWeapon(defOf(weapon))) return { gems: [], cost: 0 };
  const sockets = weapon.sockets ?? [];
  const taken = new Set(sockets.map((s) => ITEMS[s.defId].element));
  const plan: Item[] = [];
  let cost = 0;
  for (const gem of [...gems].sort((a, b) => gemLevel(b) - gemLevel(a))) {
    const element = defOf(gem).element;
    if (!isGem(gem) || !element || taken.has(element)) continue;
    if (sockets.length + plan.length >= MAX_SOCKETS || cost + socketCost(gem) > gold) break;
    plan.push(gem);
    taken.add(element);
    cost += socketCost(gem);
  }
  return { gems: plan, cost };
}

/** Name of a gem with its grade, for example "Perfekter Rubin". */
export function gemName(gem: Item | Socket): string {
  return `${GEM_GRADE_NAMES[gem.tier] ?? ''} ${ITEMS[gem.defId].name}`.trim();
}
