import { describe, expect, it } from 'vitest';
import { Backpack } from '../src/logic/backpack';
import { ENEMIES, scaleEnemy, type EnemyId } from '../src/logic/combat';
import { createItem, ITEMS } from '../src/logic/items';
import { createRng } from '../src/logic/rng';
import { angleDiff, applyElements, arrowCount, CHAIN, chainProfile, chainTargets, interruptsWindup, damageToPlayer, handProfile, meleeHits, PIERCE_FALLOFF, pierceProfile, rollHit, statusDps, takeArrow } from '../src/logic/weapons';
import { emptyEquipment, playerDefense } from '../src/logic/equipment';

describe('hand profiles', () => {
  it('fights with fists when the hand is empty', () => {
    const p = handProfile(new Backpack(), undefined);
    expect(p.style).toBe('swing');
    expect(p.damage).toBe(2);
  });

  it('gives every weapon kind its own style', () => {
    const bag = new Backpack();
    const styles = ['sword', 'spear', 'bow', 'fireStaff', 'shield', 'potion'].map((id) => handProfile(bag, createItem(id)).style);
    expect(styles).toEqual(['swing', 'thrust', 'shoot', 'cast', 'block', 'drink']);
  });

  it('makes diamond hit harder than iron', () => {
    const bag = new Backpack();
    expect(handProfile(bag, createItem('sword', 'diamond')).damage).toBeGreaterThan(handProfile(bag, createItem('sword')).damage);
  });

  it('adds the element of a gem that touches the weapon in the backpack', () => {
    const bag = new Backpack();
    const sword = createItem('sword');
    bag.place(sword, 0, 0);
    bag.place(createItem('sapphire'), 2, 0);
    expect(handProfile(bag, sword).elements).toContain('ice');
  });

  it('a hammer is slower but has more reach and knockback than a dagger', () => {
    const bag = new Backpack();
    const dagger = handProfile(bag, createItem('dagger'));
    const hammer = handProfile(bag, createItem('hammer'));
    expect(hammer.cooldown).toBeGreaterThan(dagger.cooldown);
    expect(hammer.knockback).toBeGreaterThan(dagger.knockback);
  });
});

describe('melee hit test', () => {
  const sword = handProfile(new Backpack(), createItem('sword'));

  it('hits an enemy in front within reach', () => {
    expect(meleeHits(0, 0, 0, sword, 20, 0, 6)).toBe(true);
  });

  it('misses an enemy behind the player', () => {
    expect(meleeHits(0, 0, 0, sword, -20, 0, 6)).toBe(false);
  });

  it('misses an enemy that is too far away', () => {
    expect(meleeHits(0, 0, 0, sword, 60, 0, 6)).toBe(false);
  });

  it('measures angles across the -180/180 border', () => {
    expect(angleDiff(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(11.46, 1);
  });
});

describe('damage', () => {
  it('reduces physical damage by armor but keeps at least 40%', () => {
    const profile = { ...handProfile(new Backpack(), createItem('sword')), critChance: 0 };
    expect(rollHit(profile, 2, createRng(1)).damage).toBe(6);
    expect(rollHit(profile, 99, createRng(1)).damage).toBe(Math.ceil(8 * 0.4));
  });

  it('lets magic ignore armor', () => {
    const profile = { ...handProfile(new Backpack(), createItem('fireStaff')), critChance: 0 };
    expect(rollHit(profile, 5, createRng(1)).damage).toBe(profile.damage);
  });

  it('blocks most damage with a shield facing the attacker', () => {
    const open = damageToPlayer(20, 2, false, 0, 0);
    const blocked = damageToPlayer(20, 2, true, 0, 0.3);
    const fromBehind = damageToPlayer(20, 2, true, 0, Math.PI);
    expect(blocked.blocked).toBe(true);
    expect(blocked.damage).toBeLessThan(open.damage / 2);
    expect(fromBehind.blocked).toBe(false);
  });

  it('counts worn armor and a shield in the hand', () => {
    const worn = { ...emptyEquipment(), helmet: createItem('helmet') };
    expect(playerDefense(worn, createItem('shield', 'gold'))).toBe(1 + 5);
    expect(playerDefense(worn, createItem('sword'))).toBe(1);
  });
});

describe('arrows and statuses', () => {
  it('uses up arrows one by one', () => {
    const bag = new Backpack();
    bag.place(createItem('arrows', 'iron', 2), 0, 0);
    expect(takeArrow(bag)).toBe(true);
    expect(takeArrow(bag)).toBe(true);
    expect(takeArrow(bag)).toBe(false);
    expect(arrowCount(bag)).toBe(0);
  });

  it('stacks poison and refreshes burning', () => {
    let s = { burn: 0, poison: 0, slow: 0 };
    s = applyElements(s, ['fire', 'poison']);
    s = applyElements(s, ['poison']);
    expect(s.poison).toBe(2);
    expect(statusDps(s)).toBe(4);
  });
});

/** Average seconds to kill a floor 1 enemy when every attack hits, like scripts/metrics.ts. */
function secondsToKill(weapon: string, enemy: EnemyId): number {
  const stats = scaleEnemy(ENEMIES[enemy], 1);
  const bag = new Backpack();
  const item = createItem(weapon);
  bag.place(item, 0, 0);
  const profile = handProfile(bag, item);
  let total = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const rng = createRng(seed);
    let hp = stats.hp, t = 0, tick = 0, status = { burn: 0, poison: 0, slow: 0 };
    while (hp > 0) {
      hp -= rollHit(profile, stats.armor, rng).damage;
      status = applyElements(status, profile.elements);
      t += profile.cooldown;
      tick += profile.cooldown;
      while (tick >= 1) { tick -= 1; hp -= statusDps(status); status.burn = Math.max(0, status.burn - 1); }
    }
    total += t;
  }
  return total / 100;
}

describe('weapon balance (issue #2)', () => {
  it('the frost staff kills a slime within the 6 second budget for magic', () => {
    expect(secondsToKill('frostStaff', 'slime')).toBeLessThanOrEqual(6);
  });

  it('the lightning staff kills a slime within the 6 second budget and not the boss too fast', () => {
    expect(secondsToKill('lightningStaff', 'slime')).toBeLessThanOrEqual(6);
    expect(secondsToKill('lightningStaff', 'orc')).toBeGreaterThanOrEqual(12);
  });

  it('the hammer needs at least 12 seconds for the boss', () => {
    expect(secondsToKill('hammer', 'orc')).toBeGreaterThanOrEqual(12);
  });

  it('the frost staff hits harder than the fire staff, which burns instead', () => {
    const bag = new Backpack();
    expect(handProfile(bag, createItem('frostStaff')).damage).toBeGreaterThan(handProfile(bag, createItem('fireStaff')).damage);
  });
});

describe('lightning staff (issue #5)', () => {
  const first = { id: 1, x: 0, y: 0 };

  it('casts fast shock bolts', () => {
    const p = handProfile(new Backpack(), createItem('lightningStaff'));
    expect(p.style).toBe('cast');
    expect(p.elements).toContain('shock');
    expect(p.projectileSpeed).toBeGreaterThan(handProfile(new Backpack(), createItem('fireStaff')).projectileSpeed);
  });

  it('jumps to the nearest enemy first, then on from there', () => {
    const others = [first, { id: 2, x: 50, y: 0 }, { id: 3, x: 20, y: 0 }, { id: 4, x: 0, y: 200 }];
    expect(chainTargets(first, others).map((t) => t.id)).toEqual([3, 2]);
  });

  it('never jumps further than its range and never hits an enemy twice', () => {
    const others = [{ id: 2, x: CHAIN.range + 1, y: 0 }];
    expect(chainTargets(first, others)).toEqual([]);
    const pair = [first, { id: 2, x: 10, y: 0 }];
    expect(chainTargets(first, pair, 5).map((t) => t.id)).toEqual([2]);
  });

  it('measures each jump from the last enemy hit', () => {
    // enemy 3 is out of range of the first target but close to enemy 2
    const others = [{ id: 2, x: 60, y: 0 }, { id: 3, x: 110, y: 0 }];
    expect(chainTargets(first, others).map((t) => t.id)).toEqual([2, 3]);
  });

  it('stops after the allowed number of jumps', () => {
    const others = [1, 2, 3, 4, 5].map((i) => ({ id: i + 1, x: i * 10, y: 0 }));
    expect(chainTargets(first, others)).toHaveLength(CHAIN.jumps);
  });

  it('every jump is weaker, keeps at least 1 damage and has no knockback', () => {
    const p = handProfile(new Backpack(), createItem('lightningStaff', 'gold'));
    const one = chainProfile(p, 1), two = chainProfile(p, 2);
    expect(one.damage).toBeLessThan(p.damage);
    expect(two.damage).toBeLessThan(one.damage);
    expect(two.damage).toBeGreaterThanOrEqual(1);
    expect(one.knockback).toBe(0);
    expect(chainProfile({ ...p, damage: 1 }, 2).damage).toBe(1);
  });

  it('a shock interrupts an attack wind up like a heavy blow, a dagger does not', () => {
    const bag = new Backpack();
    expect(interruptsWindup(handProfile(bag, createItem('lightningStaff')))).toBe(true);
    expect(interruptsWindup(handProfile(bag, createItem('hammer')))).toBe(true);
    expect(interruptsWindup(handProfile(bag, createItem('dagger')))).toBe(false);
  });
});

describe('longbow (issue #5)', () => {
  const bag = new Backpack();
  const bow = handProfile(bag, createItem('bow'));
  const longbow = handProfile(bag, createItem('longbow'));

  it('shoots slower but harder and faster arrows than the bow', () => {
    expect(longbow.style).toBe('shoot');
    expect(longbow.cooldown).toBeGreaterThan(bow.cooldown);
    expect(longbow.damage).toBeGreaterThan(bow.damage);
    expect(longbow.projectileSpeed).toBeGreaterThan(bow.projectileSpeed);
  });

  it('pierces two enemies, the normal bow none', () => {
    expect(bow.pierce).toBe(0);
    expect(longbow.pierce).toBe(2);
    expect(pierceProfile(bow, 0)).toBe(bow);
    expect(pierceProfile(bow, 1)).toBeNull();
    expect(pierceProfile(longbow, 2)).not.toBeNull();
    expect(pierceProfile(longbow, 3)).toBeNull();
  });

  it('every pierced enemy takes less damage and knockback, but at least 1 damage', () => {
    const one = pierceProfile(longbow, 1)!, two = pierceProfile(longbow, 2)!;
    expect(one.damage).toBe(Math.round(longbow.damage * PIERCE_FALLOFF));
    expect(two.damage).toBeLessThan(one.damage);
    expect(two.knockback).toBeLessThan(one.knockback);
    expect(pierceProfile({ ...longbow, damage: 1 }, 2)!.damage).toBe(1);
  });

  it('stays inside the balance budgets', () => {
    expect(secondsToKill('longbow', 'slime')).toBeLessThanOrEqual(6);
    expect(secondsToKill('longbow', 'orc')).toBeGreaterThanOrEqual(12);
  });

  it('both bows have a drawn sprite with the string pulled back', () => {
    expect(ITEMS.bow.drawnSprite).toBe('weapon_bow_2');
    expect(ITEMS.longbow.drawnSprite).toBeDefined();
  });
});
