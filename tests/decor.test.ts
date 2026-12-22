import { describe, expect, it } from 'vitest';
import { allRoomsReachable, generateDungeon, isWalkable, roomAtTile, TILE_DOOR, TILE_FLOOR, tileAt } from '../src/logic/dungeon';
import { flameForFloor, floorTileIndex, placeDecor, roomTheme, SOLID_DECOR } from '../src/logic/decor';
import { FLAME_LOOKS, torchLight, BIOME_LOOKS } from '../src/render/biomes';

const floors = [1, 2, 3, 4, 5, 8];
const dungeons = floors.flatMap((floor) => Array.from({ length: 40 }, (_, i) => generateDungeon(i + 1, floor)));

describe('room themes and decorations', () => {
  it('keeps the start and checkpoints open and puts the boss in a hall', () => {
    expect(roomTheme(1, 1, { id: 0, role: 'start' })).toBe('plain');
    expect(roomTheme(1, 1, { id: 3, role: 'checkpoint' })).toBe('plain');
    expect(roomTheme(1, 1, { id: 5, role: 'boss' })).toBe('hall');
  });

  it('gives normal rooms every theme across many floors', () => {
    const seen = new Set(dungeons.flatMap((d) => d.rooms.filter((r) => r.role === 'normal').map((r) => roomTheme(d.seed, d.floor, r))));
    expect([...seen].sort()).toEqual(['crypt', 'hall', 'plain', 'storage']);
  });

  it('is reproducible and does not change rooms or spawns', () => {
    const a = generateDungeon(7, 3), b = generateDungeon(7, 3);
    expect(a.decor).toEqual(b.decor);
    expect(placeDecor(a).length).toBeGreaterThanOrEqual(a.decor.length);
  });

  it('places columns, crates and skulls on most floors', () => {
    const count = (kind: string) => dungeons.reduce((n, d) => n + d.decor.filter((o) => o.kind === kind).length, 0) / dungeons.length;
    expect(count('column')).toBeGreaterThan(3);
    expect(count('crate')).toBeGreaterThan(2);
    expect(count('skull')).toBeGreaterThan(2);
  });

  it('keeps every spawn reachable although columns and crates block the way', () => {
    for (const d of dungeons) expect(allRoomsReachable(d)).toBe(true);
  });

  it('never puts solid decor on a door, a spawn, next to a spawn or outside its room', () => {
    // collect problems instead of thousands of expect calls, so the test stays fast
    const problems: string[] = [];
    for (const d of dungeons) {
      for (const o of d.decor) {
        const where = `seed ${d.seed} floor ${d.floor} ${o.kind} at ${o.x},${o.y}`;
        if (tileAt(d, o.x, o.y) !== TILE_FLOOR) problems.push(`${where}: not on floor`);
        if (roomAtTile(d, o.x, o.y) !== o.room) problems.push(`${where}: outside its room`);
        if (!SOLID_DECOR.has(o.kind)) continue;
        if (isWalkable(d, o.x, o.y)) problems.push(`${where}: does not block`);
        if ([...d.spawns, d.start].some((s) => Math.max(Math.abs(s.x - o.x), Math.abs(s.y - o.y)) <= 1)) problems.push(`${where}: next to a spawn`);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (tileAt(d, o.x + dx, o.y + dy) === TILE_DOOR) problems.push(`${where}: next to a door`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('leaves the start room without solid decor', () => {
    for (const d of dungeons) {
      const start = d.rooms.find((r) => r.role === 'start')!;
      expect(d.decor.filter((o) => o.room === start.id && SOLID_DECOR.has(o.kind))).toEqual([]);
    }
  });
});

describe('floor styles and flames', () => {
  const share = (style: 'clean' | 'worn' | 'cracked') => {
    let plain = 0;
    for (let h = 0; h < 1000; h++) if (floorTileIndex(style, h * 2654435761 >>> 0) === 0) plain++;
    return plain / 1000;
  };

  it('uses only the eight floor tiles and cracks the crypt floor the most', () => {
    for (let h = 0; h < 200; h++) for (const style of ['clean', 'worn', 'cracked'] as const) {
      const i = floorTileIndex(style, h);
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(8);
    }
    expect(share('clean')).toBeGreaterThan(share('worn'));
    expect(share('worn')).toBeGreaterThan(share('cracked'));
  });

  it('burns warm on floors 1 to 3, green on 4 to 6, violet on 7 to 9 and then starts again', () => {
    expect([1, 2, 3].map((f) => flameForFloor(f))).toEqual(['warm', 'warm', 'warm']);
    expect([4, 5, 6].map((f) => flameForFloor(f))).toEqual(['witch', 'witch', 'witch']);
    expect([7, 8, 9].map((f) => flameForFloor(f))).toEqual(['spirit', 'spirit', 'spirit']);
    expect(flameForFloor(10)).toBe('warm');
    expect(flameForFloor(0)).toBe('warm');
  });

  it('two stone floors burn in different colors', () => {
    expect(flameForFloor(1)).not.toBe(flameForFloor(4));
    expect(torchLight(BIOME_LOOKS.stone, flameForFloor(1))).not.toBe(torchLight(BIOME_LOOKS.stone, flameForFloor(4)));
  });

  it('keeps the biome torch light for warm flames', () => {
    expect(torchLight(BIOME_LOOKS.lava, 'warm')).toBe(BIOME_LOOKS.lava.torchLight);
    expect(FLAME_LOOKS.witch.light).toMatch(/^#[0-9a-f]{6}$/);
  });
});
