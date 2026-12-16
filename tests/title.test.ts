import { describe, expect, it } from 'vitest';
import { crackPixels, letterFlicker, NEON, stylizeMask } from '../src/render/neon';

/** A 12×12 mask with a solid 6×6 block in the middle. */
function block(): { mask: Uint8Array; w: number; h: number } {
  const w = 12, h = 12;
  const mask = new Uint8Array(w * h);
  for (let y = 3; y < 9; y++) for (let x = 3; x < 9; x++) mask[y * w + x] = 1;
  return { mask, w, h };
}

describe('neon title letters', () => {
  it('keeps steady letters fully lit', () => {
    for (let t = 0; t < 10; t += 0.13) expect(letterFlicker(2, t, false)).toBe(1);
  });

  it('lets a broken letter stutter in short bursts but stay mostly lit', () => {
    const samples = Array.from({ length: 2000 }, (_, i) => letterFlicker(1, i * 0.01, true));
    const dim = samples.filter((b) => b < 1).length;
    expect(dim).toBeGreaterThan(0);
    expect(dim / samples.length).toBeLessThan(0.15);
    expect(letterFlicker(1, 3.21, true)).toBe(letterFlicker(1, 3.21, true));
  });

  it('draws the same cracks for the same seed and keeps them inside the area', () => {
    const a = crackPixels(5, 40, 20, 3);
    expect(a).toEqual(crackPixels(5, 40, 20, 3));
    expect(a.length).toBeGreaterThan(0);
    for (const [x, y] of a) {
      expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(40);
      expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThan(20);
    }
    expect(new Set(a.map(([x, y]) => `${x},${y}`)).size).toBe(a.length);
  });

  it('turns a mask into lit letters with a bright top edge, depth below and a dark outline', () => {
    const { mask, w, h } = block();
    const { pixels, lit } = stylizeMask(mask, w, h, NEON.crystal, 1, 3, 6, false);
    const color = (x: number, y: number): string => {
      const i = (y * w + x) * 4;
      return pixels[i + 3] ? '#' + [pixels[i], pixels[i + 1], pixels[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('') : 'none';
    };
    expect(color(5, 3)).toBe(NEON.crystal.highlight);
    expect(color(5, 9)).toBe(NEON.crystal.depth);
    expect(color(5, 2)).toBe(NEON.crystal.outline);
    expect(color(5, 10)).toBe(NEON.crystal.outline);
    expect(color(0, 0)).toBe('none');
    expect(lit.length).toBe(36);
  });

  it('only chips and cracks pixels of the letters themselves', () => {
    const { mask, w, h } = block();
    const { pixels, lit } = stylizeMask(mask, w, h, NEON.ruby, 7, 3, 6, true);
    expect(lit.length).toBeLessThan(36);
    expect(lit.length).toBeGreaterThan(18);
    for (const [x, y] of lit) expect(mask[y * w + x]).toBe(1);
    for (let i = 0; i < w * h; i++) {
      const y = Math.floor(i / w), x = i % w;
      const nearLetter = x >= 2 && x <= 9 && y >= 2 && y <= 12;
      if (!nearLetter) expect(pixels[i * 4 + 3]).toBe(0);
    }
  });
});
