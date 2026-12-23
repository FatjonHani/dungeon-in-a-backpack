import { describe, expect, it } from 'vitest';
import { flowField, nextStep, packOf, stepsAt, UNREACHABLE } from '../src/logic/ai';
import { ENEMIES, enemiesPerRoom, scaleEnemy } from '../src/logic/combat';
import { generateDungeon, hasLineOfSight, isWalkable, TILE_PX } from '../src/logic/dungeon';

describe('enemy path finding', () => {
  it('counts steps from the player and blocks walls', () => {
    const d = generateDungeon(4, 1);
    const field = flowField(d, d.start.x, d.start.y);
    expect(stepsAt(d, field, d.start.x, d.start.y)).toBe(0);
    for (let i = 0; i < field.length; i++) {
      const x = i % d.width, y = Math.floor(i / d.width);
      if (!isWalkable(d, x, y)) expect(field[i]).toBe(UNREACHABLE);
    }
  });

  it('leads every enemy spawn back to the player, step by step, around walls (40 floors)', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const d = generateDungeon(seed, 1 + (seed % 4));
      const field = flowField(d, d.start.x, d.start.y, 400);
      let blind = 0;
      for (const s of d.spawns.filter((sp) => sp.kind === 'enemy')) {
        let at = { x: s.x, y: s.y };
        if (!hasLineOfSight(d, at.x * TILE_PX + 8, at.y * TILE_PX + 8, d.start.x * TILE_PX + 8, d.start.y * TILE_PX + 8)) blind++;
        for (let guard = 0; guard < 400 && (at.x !== d.start.x || at.y !== d.start.y); guard++) {
          const next = nextStep(d, field, at.x, at.y);
          expect(next).not.toBeNull();
          expect(stepsAt(d, field, next!.x, next!.y)).toBe(stepsAt(d, field, at.x, at.y) - 1);
          at = next!;
        }
        expect(at).toEqual({ x: d.start.x, y: d.start.y });
      }
      expect(blind).toBeGreaterThan(0);
    }
  });

  it('gives up beyond the search depth instead of scanning the whole floor', () => {
    const d = generateDungeon(9, 5);
    const field = flowField(d, d.start.x, d.start.y, 10);
    expect(Math.max(...field)).toBe(10);
  });

  it('wakes enemies of the same room or close by as a pack', () => {
    const spotter = { id: 0, x: 0, y: 0, room: 1 };
    const others = [{ id: 1, x: 300, y: 0, room: 1 }, { id: 2, x: 50, y: 30, room: 2 }, { id: 3, x: 400, y: 400, room: 3 }];
    expect(packOf(spotter, [spotter, ...others])).toEqual([1, 2]);
  });
});

describe('harder enemies', () => {
  it('hits harder than the knight can shrug off: every normal enemy deals at least 5 on floor 1', () => {
    for (const e of Object.values(ENEMIES)) expect(scaleEnemy(e, 1).damage).toBeGreaterThanOrEqual(5);
  });

  it('gets faster and attacks more often deeper down, but stays dodgeable', () => {
    for (const e of Object.values(ENEMIES)) {
      const deep = scaleEnemy(e, 20);
      expect(deep.def.speed).toBeGreaterThan(e.speed);
      expect(deep.def.speed).toBeLessThanOrEqual(Math.round(e.speed * 1.4));
      expect(deep.cooldown).toBeGreaterThanOrEqual(e.cooldown * 0.7);
      expect(deep.cooldown).toBeLessThan(e.cooldown);
      expect(deep.def.windup).toBe(e.windup);
    }
  });

  it('puts more enemies into rooms on deeper floors, capped by the room size', () => {
    expect(enemiesPerRoom(1, 4, 1)).toBe(2);
    expect(enemiesPerRoom(5, 4, 2)).toBe(5);
    expect(enemiesPerRoom(30, 4, 2)).toBe(6);
    expect(enemiesPerRoom(3, 1, 2)).toBe(3);
    const count = (floor: number) => [1, 2, 3, 4, 5].reduce((n, seed) => n + generateDungeon(seed, floor).spawns.filter((s) => s.kind === 'enemy').length, 0);
    expect(count(5)).toBeGreaterThan(count(1) * 1.5);
  });
});
