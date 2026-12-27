import { describe, expect, it } from 'vitest';
import { Backpack } from '../src/logic/backpack';
import { createItem } from '../src/logic/items';
import { FIREBALL, FROST_STAFF, freezeTime, handProfile, pierceProfile, splashProfile, splashTargets } from '../src/logic/weapons';

describe('fire staff', () => {
  const profile = handProfile(new Backpack(6, 4), createItem('fireStaff'));

  it('shoots slow fireballs that do not fly through enemies', () => {
    expect(profile.projectileSpeed).toBe(150);
    expect(profile.pierce).toBe(0);
  });

  it('explodes with weaker splash damage and a strong push', () => {
    const splash = splashProfile(profile);
    expect(splash.damage).toBe(Math.round(profile.damage * FIREBALL.splash));
    expect(splash.knockback).toBeGreaterThan(profile.knockback);
    expect(splash.elements).toContain('fire');
  });

  it('hits everyone in the radius, nearest first, except the direct target', () => {
    const targets = [{ id: 1, x: 0, y: 0 }, { id: 2, x: 20, y: 0 }, { id: 3, x: 10, y: 5 }, { id: 4, x: 80, y: 0 }];
    expect(splashTargets(0, 0, targets, FIREBALL.radius, [1]).map((t) => t.id)).toEqual([3, 2]);
    expect(splashTargets(0, 0, targets).map((t) => t.id)).toEqual([1, 3, 2]);
  });
});

describe('frost staff', () => {
  const profile = handProfile(new Backpack(6, 4), createItem('frostStaff'));

  it('shoots fast ice shards that fly through two more enemies with less damage each', () => {
    expect(profile.projectileSpeed).toBeGreaterThan(150);
    expect(profile.pierce).toBe(FROST_STAFF.pierce);
    expect(pierceProfile(profile, 1)!.damage).toBeLessThan(profile.damage);
    expect(pierceProfile(profile, 3)).toBeNull();
  });

  it('freezes only enemies that were already chilled and not frozen lately, bosses briefly', () => {
    expect(freezeTime(false, 0, false)).toBe(0);
    expect(freezeTime(true, 0, false)).toBe(FROST_STAFF.freeze);
    expect(freezeTime(true, 1, false)).toBe(0);
    expect(freezeTime(true, 0, true)).toBeLessThan(FROST_STAFF.freeze);
    // the cooldown is longer than the freeze, so nothing stays frozen forever
    expect(FROST_STAFF.cooldown).toBeGreaterThan(FROST_STAFF.freeze);
  });

  it('keeps the lightning staff as it is', () => {
    const bolt = handProfile(new Backpack(6, 4), createItem('lightningStaff'));
    expect(bolt.projectileSpeed).toBe(300);
    expect(bolt.pierce).toBe(0);
  });
});
