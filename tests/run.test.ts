import { describe, expect, it } from 'vitest';
import { generateDungeon } from '../src/logic/dungeon';
import { createItem } from '../src/logic/items';
import { bankBackpack, canFight, goldAfterDeath, restSpot, storageAfterDeath } from '../src/logic/run';
import { campfireFlame, CAMPFIRE_BASE, flameHeight, FLAME_RAMP, portalPixels } from '../src/render/camp';

describe('rest spots', () => {
  it('puts the storage chest only into the start room of floor 1', () => {
    expect(restSpot('start', 1)).toBe('storage');
    for (let floor = 2; floor <= 9; floor++) expect(restSpot('start', floor)).toBeNull();
    expect(restSpot('normal', 1)).toBeNull();
    expect(restSpot('boss', 3)).toBeNull();
  });

  it('turns the middle checkpoint of every floor into a campfire without storage', () => {
    for (let floor = 1; floor <= 9; floor++) expect(restSpot('checkpoint', floor)).toBe('campfire');
  });

  it('has exactly one storage chest on floor 1 and none deeper down (100 seeds)', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const first = generateDungeon(seed, 1);
      expect(first.spawns.filter((s) => s.kind === 'storage')).toHaveLength(1);
      for (const floor of [2, 3, 5]) expect(generateDungeon(seed, floor).spawns.some((s) => s.kind === 'storage')).toBe(false);
    }
  });

  it('places campfires only in checkpoint rooms, and most floors have one', () => {
    let withFire = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const d = generateDungeon(seed, 1 + (seed % 5));
      const fires = d.spawns.filter((s) => s.kind === 'campfire');
      for (const f of fires) expect(d.rooms[f.room].role).toBe('checkpoint');
      expect(fires.length).toBeLessThanOrEqual(1);
      if (fires.length) withFire++;
    }
    expect(withFire).toBeGreaterThan(80);
  });
});

describe('death and the portal home', () => {
  it('halves the gold on death, rounded in the player\'s favor', () => {
    expect(goldAfterDeath(0)).toBe(0);
    expect(goldAfterDeath(1)).toBe(1);
    expect(goldAfterDeath(10)).toBe(5);
    expect(goldAfterDeath(25)).toBe(13);
  });

  it('keeps only the storage after death', () => {
    const sword = createItem('sword');
    const storage = [sword, createItem('armor')];
    const after = storageAfterDeath(storage);
    expect(after).toEqual(storage);
    expect(after).not.toBe(storage);
  });

  it('leaves a plain dagger and a potion when the storage holds nothing to fight with', () => {
    const after = storageAfterDeath([createItem('helmet'), createItem('bow')]);
    expect(after.map((it) => it.defId)).toEqual(['helmet', 'bow', 'dagger', 'potion']);
    expect(after[2].tier).toBe('iron');
    expect(canFight(after)).toBe(true);
  });

  it('counts a bow only as a weapon when arrows are there', () => {
    expect(canFight([createItem('bow')])).toBe(false);
    expect(canFight([createItem('bow'), createItem('arrows', 'iron', 5)])).toBe(true);
    expect(canFight([createItem('fireStaff')])).toBe(true);
    expect(canFight([createItem('potion'), createItem('ruby')])).toBe(false);
  });

  it('brings every item of the backpack home through the portal', () => {
    const storage = [createItem('sword')];
    const bag = [createItem('axe', 'gold'), createItem('ruby'), createItem('potion')];
    const after = bankBackpack(storage, bag);
    expect(after).toHaveLength(4);
    for (const it of [...storage, ...bag]) expect(after).toContain(it);
  });
});

describe('campfire and portal pixels', () => {
  it('lets the middle flame burn highest and every flame flicker', () => {
    for (const t of [0, 0.3, 1.7]) expect(flameHeight(0, t)).toBeGreaterThanOrEqual(flameHeight(4, t));
    const heights = new Set([0, 0.1, 0.2, 0.3, 0.4, 0.5].map((t) => flameHeight(0, t)));
    expect(heights.size).toBeGreaterThan(1);
  });

  it('draws flames above the logs, white hot at the bottom', () => {
    const flame = campfireFlame(0.5);
    expect(flame.length).toBeGreaterThan(30);
    for (const p of flame) { expect(p.y).toBeLessThan(0); expect(FLAME_RAMP).toContain(p.c); }
    expect(flame.filter((p) => p.y === -3 && Math.abs(p.x) <= 1).some((p) => p.c === FLAME_RAMP[0])).toBe(true);
    expect(CAMPFIRE_BASE.every((p) => Math.abs(p.x) <= 8 && p.y <= 1)).toBe(true);
  });

  it('animates the portal and keeps it inside its oval', () => {
    const a = portalPixels(0), b = portalPixels(0.5);
    expect(a).not.toEqual(b);
    for (const p of a) {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(9);
      expect(p.y).toBeLessThanOrEqual(0);
      expect(p.y).toBeGreaterThanOrEqual(-26);
    }
  });
});
