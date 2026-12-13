import { describe, expect, it } from 'vitest';
import { Backpack } from '../src/logic/backpack';
import { createItem, TIERS } from '../src/logic/items';
import { armorValue, wornArmor } from '../src/logic/weapons';
import { recolorMetal } from '../src/render/recolor';

describe('armor tiers', () => {
  it('gives more armor for better materials', () => {
    const values = (['iron', 'silver', 'gold', 'diamond'] as const).map((tier) => {
      const bag = new Backpack();
      bag.place(createItem('armor', tier), 0, 0);
      return armorValue(bag);
    });
    expect(values).toEqual([...values].sort((a, b) => a - b));
    expect(new Set(values).size).toBe(4);
  });

  it('wears nothing with an empty backpack', () => {
    expect(wornArmor(new Backpack())).toEqual({ helmet: null, body: null });
  });

  it('wears the best helmet and the best chest armor', () => {
    const bag = new Backpack();
    bag.place(createItem('helmet', 'gold'), 0, 0);
    bag.place(createItem('helmet', 'silver'), 2, 0);
    bag.place(createItem('armor', 'silver'), 0, 2);
    expect(wornArmor(bag)).toEqual({ helmet: 'gold', body: 'silver' });
  });

  it('does not count a shield as worn armor', () => {
    const bag = new Backpack();
    bag.place(createItem('shield', 'diamond'), 0, 0);
    expect(wornArmor(bag)).toEqual({ helmet: null, body: null });
  });

  it('gives every material its own colour ramp', () => {
    const mids = Object.values(TIERS).map((t) => t.ramp[1]);
    expect(new Set(mids).size).toBe(4);
  });
});

describe('metal recolouring', () => {
  const pixel = (r: number, g: number, b: number, a = 255) => [r, g, b, a];

  it('repaints metal but keeps outline, warm pixels and transparency', () => {
    // teal knight armor, dark outline, orange plume, transparent
    const data = new Uint8ClampedArray([...pixel(114, 214, 206), ...pixel(34, 34, 34), ...pixel(238, 142, 46), ...pixel(10, 200, 250, 0)]);
    recolorMetal(data, 4, TIERS.gold.ramp, TIERS.gold.ramp, 0);
    expect([...data.slice(0, 3)]).not.toEqual([114, 214, 206]);
    expect(data[0]).toBeGreaterThan(data[2]);
    expect([...data.slice(4, 8)]).toEqual(pixel(34, 34, 34));
    expect([...data.slice(8, 12)]).toEqual(pixel(238, 142, 46));
    expect([...data.slice(12, 16)]).toEqual(pixel(10, 200, 250, 0));
  });

  it('uses the top ramp above the split and the bottom ramp below it', () => {
    const data = new Uint8ClampedArray([...pixel(114, 214, 206), ...pixel(114, 214, 206)]);
    recolorMetal(data, 1, null, TIERS.diamond.ramp, 1);
    expect([...data.slice(0, 3)]).toEqual([114, 214, 206]);
    expect([...data.slice(4, 7)]).not.toEqual([114, 214, 206]);
  });
});
