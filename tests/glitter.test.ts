import { describe, expect, it } from 'vitest';
import { createItem } from '../src/logic/items';
import { RARITY_ORDER, type Rarity } from '../src/logic/rarity';
import { Effects } from '../src/render/effects';
import { bestGlow, CHEST_GLOW, glitterBrightness, glitterRate, glowRadius, itemGlow, moteAlpha, moteColor, moteWobble, RARITY_GLOW } from '../src/render/glitter';

describe('loot glitter', () => {
  it('colors weapons and armor by their rolled rarity, not by their material', () => {
    const withRarity = (id: string, tier: 'iron' | 'gold' | 'diamond', rarity: Rarity) => ({ ...createItem(id, tier), rarity });
    expect(itemGlow(createItem('sword', 'diamond')).colors).toEqual(RARITY_GLOW.common);
    expect(itemGlow(withRarity('sword', 'iron', 'rare')).colors).toEqual(RARITY_GLOW.rare);
    expect(itemGlow(withRarity('armor', 'gold', 'epic')).colors).toEqual(RARITY_GLOW.epic);
    expect(itemGlow(withRarity('bow', 'iron', 'legendary')).colors).toEqual(RARITY_GLOW.legendary);
    const ranks = RARITY_ORDER.map((r) => itemGlow(withRarity('axe', 'iron', r)).rank);
    expect(ranks).toEqual([0, 1, 2, 3, 4]);
  });

  it('lets gems keep their own color', () => {
    expect(itemGlow(createItem('ruby')).colors[1]).toBe('#ff4d6a');
    expect(itemGlow(createItem('emerald')).colors[1]).toBe('#9bff5c');
    expect(itemGlow(createItem('sapphire')).colors[1]).not.toBe(itemGlow(createItem('topaz')).colors[1]);
  });

  it('shows the best item of a pile', () => {
    expect(bestGlow([])).toBeNull();
    const pile = [createItem('arrows', 'iron', 5), { ...createItem('dagger', 'iron'), rarity: 'epic' as const }, createItem('ruby')];
    expect(bestGlow(pile)).toEqual(itemGlow(pile[1]));
  });

  it('makes better loot glitter more often, brighter and wider', () => {
    for (let r = 0; r < 4; r++) {
      expect(glitterRate(r + 1)).toBeGreaterThan(glitterRate(r));
      expect(glitterBrightness(r + 1)).toBeGreaterThan(glitterBrightness(r));
      expect(glowRadius(r + 1)).toBeGreaterThan(glowRadius(r));
    }
    expect(glitterBrightness(4)).toBeCloseTo(1);
    expect(glitterBrightness(99)).toBe(glitterBrightness(4));
    expect(glitterRate(-3)).toBe(glitterRate(0));
    expect(CHEST_GLOW.colors[1]).toBe('#ffd166');
  });
});

describe('firefly motes', () => {
  it('fade in and out and stay between 0 and 1', () => {
    expect(moteAlpha(0, 3, 1)).toBe(0);
    expect(moteAlpha(1, 3, 1)).toBe(0);
    for (let i = 1; i < 100; i++) {
      const a = moteAlpha(i / 100, 5, i * 0.13);
      expect(a).toBeGreaterThan(0);
      expect(a).toBeLessThanOrEqual(1);
    }
    expect(moteAlpha(0.5, 0, 0)).toBeGreaterThan(moteAlpha(0.05, 0, 0));
  });

  it('wobble sideways but never further than the amplitude', () => {
    const xs = Array.from({ length: 200 }, (_, i) => moteWobble(i * 0.05, 7, 3));
    for (const x of xs) expect(Math.abs(x)).toBeLessThanOrEqual(3);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(2);
  });

  it('walk through the rainbow only for mythic colors', () => {
    expect(moteColor(RARITY_GLOW.rare, 3.7, 1)).toBe(RARITY_GLOW.rare[1]);
    const seen = new Set(Array.from({ length: 40 }, (_, i) => moteColor(RARITY_GLOW.mythic, i * 0.4, 2)));
    expect(seen.size).toBe(RARITY_GLOW.mythic.length - 1);
    expect(seen.has(RARITY_GLOW.mythic[0])).toBe(false);
  });

  it('rise slowly and disappear when their life is over', () => {
    const fx = new Effects();
    fx.mote(10, 50, RARITY_GLOW.epic, 1, true, 8, 1);
    const start = fx.motes[0].y;
    fx.update(0.5);
    expect(fx.motes[0].y).toBeLessThan(start);
    fx.update(2);
    expect(fx.motes).toHaveLength(0);
  });

  it('keep the number of motes capped and add glitter to bursts', () => {
    const fx = new Effects();
    for (let i = 0; i < 1000; i++) fx.mote(0, 0, RARITY_GLOW.common);
    expect(fx.motes.length).toBeLessThanOrEqual(320);
    const burst = new Effects();
    burst.glowBurst(0, 0, RARITY_GLOW.legendary, 12);
    expect(burst.particles).toHaveLength(12);
    expect(burst.motes.length).toBe(6);
    expect(burst.motes.every((m) => m.halo)).toBe(true);
  });
});
