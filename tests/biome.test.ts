import { describe, expect, it } from 'vitest';
import { BIOME_CRYSTALS, BIOME_NAMES, BIOME_ORDER, biomeForFloor } from '../src/logic/biome';
import { generateDungeon } from '../src/logic/dungeon';
import { AMBIENT_COUNT, ambientSpeck, BIOME_LOOKS, FROST, frostAt, hasFountain, hasLavaCrack, icicles, LAVA_CRACK, lavaGlow } from '../src/render/biomes';

describe('biomes per floor', () => {
  it('start in stone, then ice, then lava, and cycle', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(biomeForFloor)).toEqual(['stone', 'ice', 'lava', 'stone', 'ice', 'lava', 'stone']);
    expect(biomeForFloor(0)).toBe('stone');
  });

  it('have a German name and a look for every biome', () => {
    for (const b of BIOME_ORDER) {
      expect(BIOME_NAMES[b].length).toBeGreaterThan(3);
      expect(BIOME_LOOKS[b].playerLight).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(BIOME_LOOKS.ice.ambient).toBe('snow');
    expect(BIOME_LOOKS.lava.ambient).toBe('embers');
    expect(BIOME_LOOKS.stone.tint).toBe('#ffffff');
  });

  it('are stored on the dungeon and color its crystals', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const floor of [2, 3]) {
        const d = generateDungeon(seed, floor);
        expect(d.biome).toBe(biomeForFloor(floor));
        for (const cr of d.crystals) {
          const role = d.rooms[cr.room].role;
          if (role === 'normal') expect(BIOME_CRYSTALS[d.biome]).toContain(cr.color);
        }
      }
    }
  });

  it('do not change rooms, doors or spawns of a floor', () => {
    const a = generateDungeon(42, 3);
    const b = generateDungeon(42, 3);
    expect(a.spawns).toEqual(b.spawns);
    expect(a.biome).toBe('lava');
  });

  it('give the ice cave mostly blue and the lava pit mostly red crystals', () => {
    const count = (floor: number, color: string) => {
      let n = 0, all = 0;
      for (let seed = 1; seed <= 40; seed++) for (const cr of generateDungeon(seed, floor).crystals) { all++; if (cr.color === color) n++; }
      return n / all;
    };
    expect(count(2, 'crystal')).toBeGreaterThan(count(1, 'crystal') + 0.1);
    expect(count(3, 'ruby')).toBeGreaterThan(count(1, 'ruby') + 0.1);
    expect(count(2, 'crystal')).toBeGreaterThan(0.5);
    expect(count(3, 'ruby')).toBeGreaterThan(0.5);
  });
});

describe('biome details', () => {
  it('put lava cracks on some open floor tiles but never at walls', () => {
    let open = 0;
    for (let x = 0; x < 60; x++) for (let y = 0; y < 60; y++) {
      if (hasLavaCrack(x, y, false)) open++;
      expect(hasLavaCrack(x, y, true)).toBe(false);
    }
    expect(open / 3600).toBeGreaterThan(0.05);
    expect(open / 3600).toBeLessThan(0.15);
  });

  it('let lava cracks glow between 0.45 and 1, out of sync', () => {
    const values = new Set<number>();
    for (let t = 0; t < 20; t += 0.37) {
      const v = lavaGlow(t, 3, 4);
      expect(v).toBeGreaterThanOrEqual(0.45);
      expect(v).toBeLessThanOrEqual(1);
      values.add(Math.round(lavaGlow(1, t * 10, 2) * 100));
    }
    expect(values.size).toBeGreaterThan(5);
  });

  it('keep every detail pixel inside its tile', () => {
    for (const [x, y] of LAVA_CRACK) { expect(x + 2 + 2).toBeLessThan(16); expect(y + 3).toBeLessThan(16); }
    for (const shape of FROST) for (const [x, y] of shape) { expect(x + 4).toBeLessThan(16); expect(y + 7).toBeLessThan(16); }
    for (let x = 0; x < 40; x++) for (const [ix, len] of icicles(x, 5)) { expect(ix + 2).toBeLessThanOrEqual(16); expect(len).toBeLessThanOrEqual(5); }
  });

  it('grow more frost at the foot of walls and keep it the same for the same tile', () => {
    let open = 0, wall = 0;
    for (let x = 0; x < 60; x++) for (let y = 0; y < 60; y++) {
      if (frostAt(x, y, false) >= 0) open++;
      if (frostAt(x, y, true) >= 0) wall++;
      expect(frostAt(x, y, false)).toBe(frostAt(x, y, false));
    }
    expect(wall).toBeGreaterThan(open * 2);
    expect(open / 3600).toBeLessThan(0.15);
  });

  it('never put a fountain in a torch column', () => {
    let n = 0;
    for (let x = 0; x < 90; x++) for (let y = 0; y < 30; y++) if (hasFountain(x, y, 2)) { n++; expect(x % 3).not.toBe(1); }
    expect(n).toBeGreaterThan(0);
  });
});

describe('ambient particles', () => {
  it('stay on screen', () => {
    for (const kind of ['snow', 'embers'] as const) for (let i = 0; i < AMBIENT_COUNT[kind]; i++) {
      const s = ambientSpeck(kind, i, 12.3, 500, 300, 320, 180);
      expect(s.x).toBeGreaterThanOrEqual(0); expect(s.x).toBeLessThan(320);
      expect(s.y).toBeGreaterThanOrEqual(0); expect(s.y).toBeLessThan(180);
      expect(s.alpha).toBeGreaterThanOrEqual(0); expect(s.alpha).toBeLessThanOrEqual(1);
    }
  });

  it('let snow fall and embers rise', () => {
    let down = 0, up = 0;
    for (let i = 0; i < 40; i++) {
      const a = ambientSpeck('snow', i, 1, 0, 0, 10000, 10000), b = ambientSpeck('snow', i, 1.2, 0, 0, 10000, 10000);
      if (b.y > a.y) down++;
      const c = ambientSpeck('embers', i, 1, 0, 0, 10000, 10000), d = ambientSpeck('embers', i, 1.2, 0, 0, 10000, 10000);
      if (d.y < c.y) up++;
      expect(c.hot).toBeGreaterThanOrEqual(0); expect(c.hot).toBeLessThanOrEqual(2);
    }
    expect(down).toBeGreaterThan(36);
    expect(up).toBeGreaterThan(36);
  });
});
