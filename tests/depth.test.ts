import { describe, expect, it } from 'vitest';
import { DETAIL_PIXELS, DUST_LAYERS, dustSpeck, floorDetail, hasShaft, shadowSize, shaftStrength, wallShade, type FloorDetailKind } from '../src/render/depth';

describe('floor details', () => {
  it('are the same for the same tile', () => {
    for (let i = 0; i < 50; i++) expect(floorDetail(i, i * 3, false)).toEqual(floorDetail(i, i * 3, false));
  });

  it('cover some tiles but not too many, and more at the foot of walls', () => {
    let open = 0, wall = 0;
    for (let x = 0; x < 60; x++) for (let y = 0; y < 60; y++) {
      if (floorDetail(x, y, false)) open++;
      if (floorDetail(x, y, true)) wall++;
    }
    expect(open / 3600).toBeGreaterThan(0.1);
    expect(open / 3600).toBeLessThan(0.28);
    expect(wall).toBeGreaterThan(open);
  });

  it('only grow moss at the foot of walls', () => {
    const kinds = new Set<FloorDetailKind>();
    for (let x = 0; x < 80; x++) for (let y = 0; y < 80; y++) {
      const d = floorDetail(x, y, false);
      if (d) kinds.add(d.kind);
    }
    expect(kinds.has('moss')).toBe(false);
    expect(kinds.has('crack')).toBe(true);
    let moss = 0;
    for (let x = 0; x < 80; x++) if (floorDetail(x, 7, true)?.kind === 'moss') moss++;
    expect(moss).toBeGreaterThan(0);
  });

  it('stay inside their 16 pixel tile, also when flipped', () => {
    for (let x = 0; x < 80; x++) for (let y = 0; y < 80; y++) for (const near of [false, true]) {
      const d = floorDetail(x, y, near);
      if (!d) continue;
      for (const [px, py] of DETAIL_PIXELS[d.kind]) {
        const fx = d.dx + (d.flip ? 9 - px : px), fy = d.dy + py;
        expect(fx).toBeGreaterThanOrEqual(0); expect(fx).toBeLessThan(16);
        expect(fy).toBeGreaterThanOrEqual(0); expect(fy).toBeLessThan(16);
      }
    }
  });
});

describe('wall shadows', () => {
  it('are empty without walls around', () => {
    expect(wallShade(false, false, false)).toEqual([]);
  });

  it('fall deep from a wall above and fade out step by step', () => {
    const bands = wallShade(true, false, false);
    expect(bands.length).toBeGreaterThan(3);
    expect(bands[0].y).toBe(0);
    for (let i = 1; i < bands.length; i++) {
      expect(bands[i].alpha).toBeLessThan(bands[i - 1].alpha);
      expect(bands[i].y).toBeGreaterThan(bands[i - 1].y);
    }
  });

  it('are thinner from the side and stay inside the tile', () => {
    const top = wallShade(true, false, false);
    const sides = wallShade(false, true, true);
    const depth = (bs: typeof top, key: 'x' | 'y') => Math.max(...bs.map((b) => b[key] + (key === 'x' ? b.w : b.h)));
    expect(depth(sides.filter((b) => b.x < 8), 'x')).toBeLessThan(depth(top, 'y'));
    for (const b of [...top, ...sides]) {
      expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.w).toBeLessThanOrEqual(16);
      expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.h).toBeLessThanOrEqual(16);
    }
  });
});

describe('shadows under sprites', () => {
  it('grow with the sprite and are flat ovals', () => {
    const small = shadowSize(10), big = shadowSize(24);
    expect(big.rx).toBeGreaterThan(small.rx);
    expect(small.ry).toBeLessThan(small.rx);
  });

  it('shrink and fade when the thing flies higher', () => {
    const ground = shadowSize(16), air = shadowSize(16, 12);
    expect(air.rx).toBeLessThan(ground.rx);
    expect(air.alpha).toBeLessThan(ground.alpha);
  });
});

describe('parallax dust', () => {
  it('near layers move faster with the camera than far ones', () => {
    for (let i = 1; i < DUST_LAYERS.length; i++) expect(DUST_LAYERS[i].parallax).toBeGreaterThan(DUST_LAYERS[i - 1].parallax);
    const moved = (layer: number) => {
      const a = dustSpeck(layer, 3, 0, 0, 0, 1e6, 1e6), b = dustSpeck(layer, 3, 0, -10, 0, 1e6, 1e6);
      return b.x - a.x;
    };
    expect(moved(2)).toBeGreaterThan(moved(0));
  });

  it('stays on screen and is faint', () => {
    for (let l = 0; l < DUST_LAYERS.length; l++) for (let i = 0; i < 20; i++) {
      const s = dustSpeck(l, i, i * 1.7, i * 53 - 400, -i * 31, 384, 216);
      expect(s.x).toBeGreaterThanOrEqual(0); expect(s.x).toBeLessThan(384);
      expect(s.y).toBeGreaterThanOrEqual(0); expect(s.y).toBeLessThan(216);
      expect(s.alpha).toBeGreaterThan(0); expect(s.alpha).toBeLessThanOrEqual(0.5);
    }
  });
});

describe('light shafts', () => {
  it('are rare and reproducible', () => {
    let n = 0;
    for (let x = 0; x < 100; x++) for (let y = 0; y < 30; y++) if (hasShaft(x, y, 1)) n++;
    expect(n).toBeGreaterThan(100);
    expect(n).toBeLessThan(400);
    expect(hasShaft(12, 5, 2)).toBe(hasShaft(12, 5, 2));
  });

  it('breathe slowly between 0.35 and 1', () => {
    for (let t = 0; t < 30; t += 0.37) {
      const k = shaftStrength(t, 4, 9);
      expect(k).toBeGreaterThanOrEqual(0.35 - 1e-9);
      expect(k).toBeLessThanOrEqual(1 + 1e-9);
      expect(Math.abs(shaftStrength(t + 0.05, 4, 9) - k)).toBeLessThan(0.06);
    }
  });
});
