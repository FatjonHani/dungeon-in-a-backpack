import { describe, expect, it } from 'vitest';
import { flowField, stepsAt } from '../src/logic/ai';
import { isWalkable } from '../src/logic/dungeon';
import { gateEntry, generateHub, HUB_FLOOR, NPCS, unlockedFloors } from '../src/logic/hub';

describe('camp in front of the cave', () => {
  it('has the storage chest, the smith, a campfire, the gate and three people', () => {
    const d = generateHub(1);
    expect(d.floor).toBe(HUB_FLOOR);
    const kinds = d.spawns.map((s) => s.kind);
    for (const k of ['storage', 'smith', 'campfire', 'gate'] as const) expect(kinds.filter((x) => x === k)).toHaveLength(1);
    expect(d.spawns.filter((s) => s.kind === 'npc')).toHaveLength(3);
    expect(d.spawns.some((s) => s.kind === 'enemy')).toBe(false);
  });

  it('lets the player walk from the start to everything in the camp', () => {
    const d = generateHub(7);
    const field = flowField(d, d.start.x, d.start.y);
    for (const s of d.spawns) {
      const reachable = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => stepsAt(d, field, s.x + dx, s.y + dy) >= 0);
      expect(reachable, s.kind).toBe(true);
    }
    expect(isWalkable(d, d.start.x, d.start.y)).toBe(true);
  });

  it('is always the same camp', () => {
    expect(generateHub(1).spawns).toEqual(generateHub(99).spawns);
  });

  it('gives every person a name and something to say', () => {
    for (const npc of Object.values(NPCS)) {
      expect(npc.name.length).toBeGreaterThan(2);
      expect(npc.lines.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('the gate', () => {
  it('opens floor 1 at the start and one more floor for every boss beaten', () => {
    expect(unlockedFloors(0)).toEqual([1]);
    expect(unlockedFloors(1)).toEqual([1, 2]);
    expect(unlockedFloors(4)).toEqual([1, 2, 3, 4, 5]);
  });

  it('shows the biome of each floor', () => {
    expect(gateEntry(1).biome).toBe('stone');
    expect(gateEntry(2).biome).toBe('ice');
    expect(gateEntry(3).biome).toBe('lava');
  });
});
