import { describe, expect, it } from 'vitest';
import { allRoomsReachable, generateDungeon, ROOM_TILES, roomAtTile, tileAt, TILE_FLOOR } from '../src/logic/dungeon';
import { createRng } from '../src/logic/rng';
import { rollLoot } from '../src/logic/loot';
import { rotate, rotateTimes, SHAPES } from '../src/logic/shapes';

describe('shapes from Tetris', () => {
  it('rotates back to the start after four turns', () => {
    expect(rotateTimes(SHAPES.L, 4)).toEqual(SHAPES.L);
    expect(rotate(SHAPES.I)).toEqual([[1, 1, 1, 1]]);
  });
});

describe('dungeon generation', () => {
  it('is the same for the same seed', () => {
    const a = generateDungeon(42, 1);
    const b = generateDungeon(42, 1);
    expect(Array.from(a.tiles)).toEqual(Array.from(b.tiles));
    expect(a.spawns).toEqual(b.spawns);
  });

  it('starts the player on a floor tile', () => {
    const d = generateDungeon(7, 1);
    expect(tileAt(d, d.start.x, d.start.y)).toBe(TILE_FLOOR);
  });

  it('builds rooms out of block shapes', () => {
    const d = generateDungeon(3, 1);
    expect(d.rooms.length).toBeGreaterThan(2);
    for (const room of d.rooms) {
      for (const [cx, cy] of room.cells) expect(roomAtTile(d, cx * ROOM_TILES + 3, cy * ROOM_TILES + 3)).toBe(room.id);
    }
  });

  it('always has exactly one boss and a checkpoint at the start', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const d = generateDungeon(seed, 1);
      expect(d.spawns.filter((s) => s.kind === 'enemy' && s.enemy === 'orc')).toHaveLength(1);
      expect(d.spawns.some((s) => s.kind === 'checkpoint' && d.rooms[s.room].role === 'start')).toBe(true);
    }
  });

  it('can reach every enemy, chest and checkpoint from the start (200 seeds)', () => {
    for (let seed = 1; seed <= 200; seed++) expect(allRoomsReachable(generateDungeon(seed, 1 + (seed % 3)))).toBe(true);
  });
});

describe('loot', () => {
  it('drops three items and a backpack upgrade from a boss', () => {
    const loot = rollLoot(createRng(1), 1, 'boss');
    expect(loot.items).toHaveLength(3);
    expect(loot.backpackUpgrade).toBe(true);
  });

  it('finds better materials on deeper floors', () => {
    const rank = { iron: 0, silver: 1, gold: 2, diamond: 3 };
    const average = (floor: number) => {
      const rng = createRng(9);
      let sum = 0;
      let count = 0;
      for (let i = 0; i < 400; i++) for (const item of rollLoot(rng, floor, 'chest').items) { sum += rank[item.tier]; count++; }
      return sum / count;
    };
    expect(average(5)).toBeGreaterThan(average(1));
  });
});
