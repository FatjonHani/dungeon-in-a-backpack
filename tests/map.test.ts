import { describe, expect, it } from 'vitest';
import { generateDungeon } from '../src/logic/dungeon';
import { MAP_ICONS, mapScale, roomVisibility, visibleMarkers, type MarkerSource } from '../src/logic/map';

describe('map and fog of war', () => {
  it('shows explored rooms, puts the rooms behind their doors into the fog and hides the rest', () => {
    const d = generateDungeon(3, 3);
    const start = d.rooms.find((r) => r.role === 'start')!;
    const vis = roomVisibility(d, new Set([start.id]));
    expect(vis[start.id]).toBe('explored');
    const neighbors = new Set(d.doors.flatMap((door) => (door.a === start.id ? [door.b] : door.b === start.id ? [door.a] : [])));
    for (const r of d.rooms) {
      if (r.id === start.id) continue;
      expect(vis[r.id]).toBe(neighbors.has(r.id) ? 'fog' : 'hidden');
    }
    expect(vis.filter((v) => v === 'hidden').length).toBeGreaterThan(0);
  });

  it('shows nothing but fog and hidden rooms before anything is explored', () => {
    const d = generateDungeon(8, 1);
    expect(roomVisibility(d, new Set()).every((v) => v === 'hidden')).toBe(true);
  });

  it('always marks the boss, items only in seen rooms, stairs and portal only in explored rooms', () => {
    const vis = ['explored', 'fog', 'hidden'] as const;
    const m = (kind: MarkerSource['kind'], room: number, opened = false): MarkerSource => ({ kind, room, opened });
    const shown = visibleMarkers([m('boss', 2), m('chest', 0), m('chest', 1), m('chest', 2), m('treasure', 0, true), m('stairs', 1), m('stairs', 0), m('portal', 1), m('loot', 1)], [...vis]);
    expect(shown.map((s) => `${s.kind}${s.room}`)).toEqual(['boss2', 'chest0', 'chest1', 'stairs0', 'loot1']);
  });

  it('fits every floor size on the screen', () => {
    for (const floor of [1, 3, 5, 9]) {
      const d = generateDungeon(1, floor);
      const tp = mapScale(d, 360, 168);
      expect(tp).toBeGreaterThanOrEqual(2);
      expect(d.width * tp).toBeLessThanOrEqual(Math.max(360, d.width * 2));
      expect(d.height * tp).toBeLessThanOrEqual(Math.max(168, d.height * 2));
    }
  });

  it('draws every map icon as a 5×5 pixel picture', () => {
    for (const icon of Object.values(MAP_ICONS)) {
      expect(icon.rows).toHaveLength(5);
      for (const row of icon.rows) expect(row).toMatch(/^[.#+]{5}$/);
    }
  });
});
