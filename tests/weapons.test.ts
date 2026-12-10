import { describe, expect, it } from 'vitest';
import { Backpack } from '../src/logic/backpack';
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
