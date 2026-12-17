import { describe, expect, it } from 'vitest';
import { generateDungeon, placeCrystals, roomAtTile, tileAt, TILE_DOOR, TILE_FLOOR, TILE_WALL } from '../src/logic/dungeon';
import { clusterShards, crystalPulse } from '../src/render/neon';

const seeds = Array.from({ length: 40 }, (_, i) => i + 1);

describe('neon crystals in the dungeon', () => {
  it('places the same crystals for the same floor', () => {
    const a = generateDungeon(42, 2);
    expect(a.crystals).toEqual(generateDungeon(42, 2).crystals);
    expect(placeCrystals(a)).toEqual(a.crystals);
  });

  it('grows corner clusters only on inner floor corners and wall clusters only on wall faces', () => {
    for (const seed of seeds) {
      const d = generateDungeon(seed, 1);
      for (const cr of d.crystals) {
        if (cr.mount === 'corner') {
          expect(tileAt(d, cr.x, cr.y)).toBe(TILE_FLOOR);
          const side = tileAt(d, cr.x - cr.lean, cr.y);
          expect(side).toBe(TILE_WALL);
          expect(tileAt(d, cr.x, cr.y - 1) === TILE_WALL || tileAt(d, cr.x, cr.y + 1) === TILE_WALL).toBe(true);
        } else {
          expect(tileAt(d, cr.x, cr.y)).toBe(TILE_WALL);
          expect(tileAt(d, cr.x, cr.y + 1)).toBe(TILE_FLOOR);
        }
      }
    }
  });

  it('never blocks doors, spawns, the start or torches', () => {
    for (const seed of seeds) {
      const d = generateDungeon(seed, 3);
      const taken = new Set([`${d.start.x},${d.start.y}`, ...d.spawns.map((s) => `${s.x},${s.y}`)]);
      for (const cr of d.crystals) {
        expect(taken.has(`${cr.x},${cr.y}`)).toBe(false);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) expect(tileAt(d, cr.x + dx, cr.y + (cr.mount === 'wall' ? 1 : 0) + dy)).not.toBe(TILE_DOOR);
        if (cr.mount === 'wall') expect(d.torches.some((t) => t.y === cr.y && Math.abs(t.x - cr.x) <= 1)).toBe(false);
      }
    }
  });

  it('gives every room one color: calm blue at the start, ruby red at the boss', () => {
    let total = 0;
    for (const seed of seeds) {
      const d = generateDungeon(seed, 1);
      total += d.crystals.length;
      const colors = new Map<number, string>();
      for (const cr of d.crystals) {
        const room = d.rooms[cr.room];
        const at = cr.mount === 'wall' ? roomAtTile(d, cr.x, cr.y + 1) : roomAtTile(d, cr.x, cr.y);
        expect(at).toBe(cr.room);
        if (colors.has(cr.room)) expect(cr.color).toBe(colors.get(cr.room));
        colors.set(cr.room, cr.color);
        if (room.role === 'start' || room.role === 'checkpoint') expect(cr.color).toBe('crystal');
        if (room.role === 'boss') expect(cr.color).toBe('ruby');
      }
    }
    expect(total / seeds.length).toBeGreaterThan(5);
  });

  it('pulses softly between 0 and 1 and out of sync for different crystals', () => {
    const a = Array.from({ length: 300 }, (_, i) => crystalPulse(i * 0.05, 7));
    const b = Array.from({ length: 300 }, (_, i) => crystalPulse(i * 0.05, 8));
    for (const v of [...a, ...b]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
    expect(Math.max(...a) - Math.min(...a)).toBeGreaterThan(0.5);
    expect(a).not.toEqual(b);
    for (let i = 1; i < a.length; i++) expect(Math.abs(a[i] - a[i - 1])).toBeLessThan(0.15);
  });

  it('builds clusters tallest first, bigger with size and leaning away from the wall', () => {
    const small = clusterShards(3, 1, 0);
    const big = clusterShards(3, 3, 0);
    expect(big.length).toBeGreaterThan(small.length);
    expect(big[0][1]).toBeGreaterThan(small[0][1]);
    for (let i = 1; i < big.length; i++) expect(big[i][1]).toBeLessThanOrEqual(big[i - 1][1]);
    const tilt = (s: Array<[number, number, number, number]>) => s.reduce((sum, sh) => sum + sh[3], 0);
    expect(tilt(clusterShards(5, 2, 1))).toBeGreaterThan(0);
    expect(tilt(clusterShards(5, 2, -1))).toBeLessThan(0);
    expect(clusterShards(5, 2, 1, true)[0][1]).toBeLessThan(clusterShards(5, 2, 1)[0][1]);
  });
});
