import { describe, expect, it } from 'vitest';
import { generateDungeon, hasLineOfSight, isWalkable, TILE_PX, TILE_WALL, tileAt, type Dungeon } from '../src/logic/dungeon';
import { chainTargets } from '../src/logic/weapons';

/** Center of a tile in world pixels. */
const px = (t: number) => t * TILE_PX + TILE_PX / 2;

/** Finds a wall tile with floor directly left and right of it (a wall between two spots). */
function wallBetween(d: Dungeon): { x: number; y: number } | null {
  for (let y = 1; y < d.height - 1; y++) for (let x = 1; x < d.width - 1; x++) {
    if (tileAt(d, x, y) === TILE_WALL && isWalkable(d, x - 1, y) && isWalkable(d, x + 1, y)) return { x, y };
  }
  return null;
}

describe('walls stop attacks', () => {
  it('sees along an open floor', () => {
    const d = generateDungeon(5, 1);
    expect(hasLineOfSight(d, px(d.start.x), px(d.start.y), px(d.start.x), px(d.start.y))).toBe(true);
    expect(hasLineOfSight(d, px(d.start.x), px(d.start.y), px(d.start.x) + 1, px(d.start.y))).toBe(true);
  });

  it('never sees through a wall that is only one tile thick (50 seeds)', () => {
    let found = 0;
    for (let seed = 1; seed <= 50; seed++) {
      const d = generateDungeon(seed, 1 + (seed % 3));
      const w = wallBetween(d);
      if (!w) continue;
      found++;
      expect(hasLineOfSight(d, px(w.x - 1), px(w.y), px(w.x + 1), px(w.y))).toBe(false);
      expect(hasLineOfSight(d, px(w.x + 1), px(w.y), px(w.x - 1), px(w.y))).toBe(false);
    }
    expect(found).toBeGreaterThan(40);
  });

  it('is blocked by columns and crates', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const d = generateDungeon(seed, 2);
      for (const key of d.solid) {
        const x = key % d.width, y = Math.floor(key / d.width);
        if (isWalkable(d, x - 1, y) && isWalkable(d, x + 1, y)) {
          expect(hasLineOfSight(d, px(x - 1), px(y), px(x + 1), px(y))).toBe(false);
          return;
        }
      }
    }
    throw new Error('no free standing column or crate found');
  });

  it('lets lightning jump only where nothing blocks the way', () => {
    const first = { id: 0, x: 0, y: 0 };
    const others = [{ id: 1, x: 10, y: 0 }, { id: 2, x: 0, y: 20 }];
    expect(chainTargets(first, others).map((t) => t.id)).toEqual([1, 2]);
    // a wall between the first target and enemy 1: the bolt takes enemy 2 instead
    const blocked = (a: { id: number }, b: { id: number }) => !(a.id === 0 && b.id === 1);
    expect(chainTargets(first, others, 2, 64, blocked).map((t) => t.id)).toEqual([2, 1]);
    expect(chainTargets(first, others, 2, 64, () => false)).toEqual([]);
  });
});
