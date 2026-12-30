import { describe, expect, it } from 'vitest';
import { createItem, defOf, hasTier, TIER_ORDER } from '../src/logic/items';
import { itemDefense } from '../src/logic/weapons';
import { bestShine, bestToWear, emptyEquipment, equip, equipmentDefense, fits, knightBands, restoreEquipment, SLOT_NAMES, slotFor, wearsAnything, wornLook } from '../src/logic/equipment';
import { rollLoot } from '../src/logic/loot';
import { createRng } from '../src/logic/rng';
import { bandIndex, lowestRow, recolorBands } from '../src/render/recolor';

describe('greaves and boots (#13 part 2)', () => {
  it('are armor with a material and their own slots', () => {
    expect(defOf(createItem('legs')).kind).toBe('armor');
    expect(hasTier(defOf(createItem('boots')))).toBe(true);
    expect(slotFor(createItem('legs'))).toBe('legs');
    expect(slotFor(createItem('boots'))).toBe('boots');
    expect(fits(createItem('boots'), 'legs')).toBe(false);
    expect(fits(createItem('legs'), 'helmet')).toBe(false);
    expect(SLOT_NAMES.legs).toBe('Beine');
    expect(SLOT_NAMES.boots).toBe('Füße');
  });

  it('protect only while worn, more in better materials', () => {
    const legs = createItem('legs', 'gold');
    const boots = createItem('boots', 'diamond');
    let equipment = equip(emptyEquipment(), legs)!.equipment;
    equipment = equip(equipment, boots)!.equipment;
    expect(equipmentDefense(equipment)).toBe(itemDefense(legs) + itemDefense(boots));
    const values = TIER_ORDER.map((tier) => itemDefense(createItem('legs', tier)));
    expect(values).toEqual([...values].sort((a, b) => a - b));
  });

  it('swap with the old pair', () => {
    const old = createItem('boots');
    const better = createItem('boots', 'silver');
    const first = equip(emptyEquipment(), old)!.equipment;
    const result = equip(first, better)!;
    expect(result.replaced).toBe(old);
    expect(result.equipment.boots).toBe(better);
  });

  it('show on the knight and in the glitter', () => {
    const equipment = { ...emptyEquipment(), legs: createItem('legs', 'silver'), boots: createItem('boots', 'gold') };
    const look = wornLook(equipment);
    expect(look).toEqual({ helmet: null, body: null, legs: 'silver', boots: 'gold' });
    expect(wearsAnything(look)).toBe(true);
    expect(wearsAnything(wornLook(emptyEquipment()))).toBe(false);
    expect(bestShine(look)).toBe('gold');
    expect(bestShine({ ...look, helmet: 'diamond' })).toBe('diamond');
    expect(bestShine({ helmet: 'iron', body: 'silver', legs: null, boots: null })).toBeNull();
  });

  it('come back from a save and an old backpack', () => {
    const legs = createItem('legs');
    const boots = createItem('boots');
    expect(restoreEquipment({ legs, boots }).equipment).toEqual({ ...emptyEquipment(), legs, boots });
    expect(restoreEquipment({ legs: boots }).rest).toEqual([boots]);
    expect(bestToWear([legs, createItem('legs', 'gold'), boots]).map((item) => item.defId)).toEqual(['legs', 'boots']);
  });

  it('drop from chests and treasure', () => {
    const rng = createRng(7);
    const found = new Set<string>();
    for (let i = 0; i < 400; i++) for (const item of rollLoot(rng, 3, 'chest').items) found.add(item.defId);
    expect(found.has('legs')).toBe(true);
    expect(found.has('boots')).toBe(true);
  });
});

describe('knight bands', () => {
  it('follow the feet of each frame', () => {
    // the idle knight's feet are on row 27, the running one bobs up to row 25
    expect(knightBands(27)).toEqual({ body: 22, legs: 25, boots: 26 });
    expect(knightBands(25)).toEqual({ body: 20, legs: 23, boots: 24 });
  });

  it('pick the last band that starts at or above a row', () => {
    const bands = [{ from: 0, ramp: null }, { from: 22, ramp: null }, { from: 25, ramp: null }, { from: 26, ramp: null }];
    expect([0, 21, 22, 24, 25, 26, 27].map((row) => bandIndex(bands, row))).toEqual([0, 0, 1, 1, 2, 3, 3]);
  });

  it('find the lowest painted row and repaint each band in its own ramp', () => {
    // a 1 pixel wide sprite: four grey rows and an empty one at the bottom
    const data = new Uint8ClampedArray([150, 150, 150, 255, 150, 150, 150, 255, 150, 150, 150, 255, 150, 150, 150, 255, 0, 0, 0, 0]);
    expect(lowestRow(data, 1)).toBe(3);
    expect(lowestRow(new Uint8ClampedArray(8), 1)).toBe(-1);
    const red: [string, string, string] = ['#400000', '#800000', '#ff0000'];
    const blue: [string, string, string] = ['#000040', '#000080', '#0000ff'];
    recolorBands(data, 1, [{ from: 0, ramp: null }, { from: 2, ramp: red }, { from: 3, ramp: blue }]);
    expect([...data.slice(0, 4)]).toEqual([150, 150, 150, 255]);
    expect(data[8]).toBeGreaterThan(data[10]);
    expect(data[14]).toBeGreaterThan(data[12]);
  });
});
