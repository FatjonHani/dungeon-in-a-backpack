import { describe, expect, it } from 'vitest';
import { applyElements } from '../src/logic/weapons';
import { iconPixels, iconRow, outlineAlpha, outlineLook, particleRate, poisonPips, poisonStrength, STATUS_ICONS, statusLight, statusLooks, ZAP_TIME } from '../src/render/status';

const none = { burn: 0, poison: 0, slow: 0 };

describe('status effects on enemies', () => {
  it('shows nothing on a healthy enemy', () => {
    expect(statusLooks(none)).toEqual([]);
    expect(outlineLook([], 3)).toBeNull();
  });

  it('shows every effect the rules give, the most eye-catching first', () => {
    const status = applyElements(none, ['fire', 'ice', 'poison']);
    const kinds = statusLooks({ ...status, zap: ZAP_TIME }).map((l) => l.kind);
    expect(kinds).toEqual(['shock', 'burn', 'poison', 'chill']);
  });

  it('gives every effect its own color', () => {
    const colors = statusLooks({ burn: 1, poison: 1, slow: 1, zap: 1 }).map((l) => l.color);
    expect(new Set(colors).size).toBe(4);
    expect(colors).toEqual(['#fff27a', '#ff8a3d', '#9bff5c', '#7ff3ff']);
  });

  it('makes poison look stronger with every stack', () => {
    const strengths = [1, 2, 3, 4, 5].map(poisonStrength);
    for (let i = 1; i < strengths.length; i++) expect(strengths[i]).toBeGreaterThan(strengths[i - 1]);
    expect(strengths[4]).toBe(1);
    expect(poisonStrength(0)).toBe(0);
    expect(poisonStrength(9)).toBe(1);
    const look = (stacks: number) => statusLooks({ ...none, poison: stacks })[0];
    expect(particleRate(look(5))).toBeGreaterThan(particleRate(look(1)));
    expect(statusLight(look(5)).radius).toBeGreaterThan(statusLight(look(1)).radius);
    expect(poisonPips(3)).toBe(3);
    expect(poisonPips(8)).toBe(5);
  });

  it('lets the outline take turns between several effects', () => {
    const looks = statusLooks({ burn: 1, poison: 2, slow: 0 });
    expect(outlineLook(looks, 0)!.kind).toBe('burn');
    expect(outlineLook(looks, 0.6)!.kind).toBe('poison');
    expect(outlineLook(looks, 1.1)!.kind).toBe('burn');
  });

  it('keeps the outline visible but never fully opaque for long', () => {
    for (const look of statusLooks({ burn: 1, poison: 5, slow: 1, zap: ZAP_TIME })) {
      for (let t = 0; t < 2; t += 0.05) {
        const a = outlineAlpha(look, t, 3);
        expect(a).toBeGreaterThan(0.05);
        expect(a).toBeLessThanOrEqual(1);
      }
    }
  });

  it('gives burning, shocked and poisoned enemies light in their own color', () => {
    for (const look of statusLooks({ burn: 1, poison: 1, slow: 1, zap: 0.5 })) {
      const light = statusLight(look);
      expect(light.color.startsWith('#')).toBe(true);
      expect(light.radius).toBeGreaterThan(10);
      expect(light.strength).toBeGreaterThan(0);
    }
  });

  it('draws 5×5 pixel icons that are centered over the enemy', () => {
    for (const rows of Object.values(STATUS_ICONS)) {
      expect(rows).toHaveLength(5);
      for (const row of rows) expect(row).toMatch(/^[#o.]{5}$/);
    }
    expect(iconPixels('burn').some((p) => p.core)).toBe(true);
    expect(iconRow(1, 50)).toEqual([48]);
    const row = iconRow(3, 50);
    expect(row).toEqual([42, 48, 54]);
    expect(Math.abs(row[0] + (row[2] + 5 - row[0]) / 2 - 50)).toBeLessThanOrEqual(0.5);
  });
});
