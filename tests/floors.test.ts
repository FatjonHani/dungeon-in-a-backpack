import { describe, expect, it } from 'vitest';
import { allRoomsReachable, deadEndRooms, floorGridSize, generateDungeon } from '../src/logic/dungeon';
import { createRng } from '../src/logic/rng';
import { rollLoot } from '../src/logic/loot';
import { TIER_ORDER } from '../src/logic/items';

const avgRooms = (floor: number) => {
  let total = 0;
  for (let seed = 1; seed <= 60; seed++) total += generateDungeon(seed, floor).rooms.length;
  return total / 60;
};

describe('bigger floors deeper down', () => {
  it('keeps floor 1 at 5×4 and grows the grid up to 7×6', () => {
    expect(floorGridSize(1)).toEqual({ width: 5, height: 4 });
    expect(floorGridSize(2)).toEqual({ width: 6, height: 4 });
    expect(floorGridSize(5)).toEqual({ width: 7, height: 6 });
    expect(floorGridSize(40)).toEqual({ width: 7, height: 6 });
    expect(floorGridSize(0)).toEqual({ width: 5, height: 4 });
  });

  it('never shrinks from one floor to the next', () => {
    for (let f = 1; f < 8; f++) {
      const a = floorGridSize(f), b = floorGridSize(f + 1);
      expect(b.width * b.height).toBeGreaterThanOrEqual(a.width * a.height);
    }
  });

  it('builds the dungeon in the grid size of its floor', () => {
    const d = generateDungeon(9, 4);
    expect(d.gridWidth).toBe(7);
    expect(d.gridHeight).toBe(5);
    expect(d.width).toBe(7 * 8 + 1);
  });

  it('has clearly more rooms on floor 5 than on floor 1', () => {
    expect(avgRooms(5)).toBeGreaterThan(avgRooms(1) * 1.6);
  });

  it('keeps big floors fully reachable (100 seeds per size)', () => {
    for (const floor of [3, 4, 5]) for (let seed = 1; seed <= 100; seed++) expect(allRoomsReachable(generateDungeon(seed, floor))).toBe(true);
  });
});

describe('treasure in dead ends', () => {
  it('finds rooms with exactly one door and never the start or boss room', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const d = generateDungeon(seed, 1 + (seed % 5));
      for (const room of deadEndRooms(d)) {
        expect(d.doors.filter((door) => door.a === room.id || door.b === room.id)).toHaveLength(1);
        expect(room.role).toBe('normal');
      }
    }
  });

  it('puts exactly one treasure chest and an extra guard into every dead end', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const d = generateDungeon(seed, 1 + (seed % 5));
      const deadEnds = new Set(deadEndRooms(d).map((r) => r.id));
      const treasures = d.spawns.filter((s) => s.kind === 'chest' && s.treasure);
      expect(treasures.map((t) => t.room).sort()).toEqual([...deadEnds].sort());
      for (const room of deadEnds) {
        expect(d.spawns.filter((s) => s.room === room && s.kind === 'chest')).toHaveLength(1);
        expect(d.spawns.filter((s) => s.room === room && s.kind === 'enemy').length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('most floors have at least one dead end to explore', () => {
    let withTreasure = 0;
    for (let seed = 1; seed <= 100; seed++) if (deadEndRooms(generateDungeon(seed, 1)).length > 0) withTreasure++;
    expect(withTreasure).toBeGreaterThan(70);
  });

  it('treasure chests always hold two items and give more gold and better materials than chests', () => {
    const rank = (tier: string) => TIER_ORDER.indexOf(tier as never);
    const rngT = createRng(5), rngC = createRng(5);
    let tierT = 0, tierC = 0, goldT = 0, goldC = 0;
    for (let i = 0; i < 400; i++) {
      const t = rollLoot(rngT, 2, 'treasure');
      const c = rollLoot(rngC, 2, 'chest');
      expect(t.items).toHaveLength(2);
      expect(t.gold).toBeGreaterThanOrEqual(18);
      tierT += t.items.reduce((s, it) => s + rank(it.tier), 0) / t.items.length;
      tierC += c.items.length ? c.items.reduce((s, it) => s + rank(it.tier), 0) / c.items.length : 0;
      goldT += t.gold; goldC += c.gold;
    }
    expect(goldT).toBeGreaterThan(goldC);
    expect(tierT).toBeGreaterThan(tierC);
  });

  it('never puts a backpack upgrade into a treasure chest on floor 1', () => {
    const rng = createRng(11);
    for (let i = 0; i < 300; i++) expect(rollLoot(rng, 1, 'treasure').backpackUpgrade).toBe(false);
  });
});
