import { describe, expect, it } from 'vitest';
import { Backpack } from '../src/logic/backpack';
import { ENEMIES, scaleEnemy, type EnemyId } from '../src/logic/combat';
import { createItem } from '../src/logic/items';
import { createRng } from '../src/logic/rng';
import { angleDiff, applyElements, armorValue, arrowCount, damageToPlayer, handProfile, meleeHits, rollHit, statusDps, takeArrow } from '../src/logic/weapons';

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

  it('counts armor from the whole backpack', () => {
    const bag = new Backpack();
    bag.place(createItem('helmet'), 0, 0);
    bag.place(createItem('shield', 'gold'), 2, 0);
    expect(armorValue(bag)).toBe(1 + 5);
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

describe('weapon balance (issue #2)', () => {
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

  it('the frost staff kills a slime within the 6 second budget for magic', () => {
    expect(secondsToKill('frostStaff', 'slime')).toBeLessThanOrEqual(6);
  });

  it('the hammer needs at least 12 seconds for the boss', () => {
    expect(secondsToKill('hammer', 'orc')).toBeGreaterThanOrEqual(12);
  });

  it('the frost staff hits harder than the fire staff, which burns instead', () => {
    const bag = new Backpack();
    expect(handProfile(bag, createItem('frostStaff')).damage).toBeGreaterThan(handProfile(bag, createItem('fireStaff')).damage);
  });
});
