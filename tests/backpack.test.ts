import { describe, expect, it } from 'vitest';
import { Backpack, MAX_BACKPACK } from '../src/logic/backpack';
import { createItem } from '../src/logic/items';

describe('Backpack grid', () => {
  it('has a 6×6 grid of large cells, split into 12×12 quarter cells', () => {
    const bag = new Backpack();
    expect(bag.fineWidth).toBe(12);
    expect(bag.fineHeight).toBe(12);
    expect(bag.freeCells()).toBe(144);
  });

  it('places a large item on whole cells only', () => {
    const bag = new Backpack();
    const sword = createItem('sword');
    expect(bag.canPlace(sword, 1, 0)).toBe(false);
    expect(bag.place(sword, 0, 0)).toBe(true);
    expect(bag.freeCells()).toBe(144 - 3 * 4);
  });

  it('lets four small items share one large cell', () => {
    const bag = new Backpack();
    const gems = ['ruby', 'sapphire', 'emerald', 'topaz'].map((id) => createItem(id));
    expect(bag.place(gems[0], 0, 0)).toBe(true);
    expect(bag.place(gems[1], 1, 0)).toBe(true);
    expect(bag.place(gems[2], 0, 1)).toBe(true);
    expect(bag.place(gems[3], 1, 1)).toBe(true);
    expect(bag.canPlace(createItem('helmet'), 0, 0)).toBe(false);
  });

  it('refuses overlapping and out of bounds placements', () => {
    const bag = new Backpack();
    bag.place(createItem('shield'), 0, 0);
    expect(bag.canPlace(createItem('helmet'), 2, 2)).toBe(false);
    expect(bag.canPlace(createItem('helmet'), 4, 0)).toBe(true);
    expect(bag.canPlace(createItem('spear'), 0, 6)).toBe(false);
  });

  it('rotates items so a long spear fits sideways', () => {
    const bag = new Backpack(4, 2);
    const spear = createItem('spear');
    expect(bag.canPlace(spear, 0, 0)).toBe(false);
    spear.rotation = 1;
    expect(bag.place(spear, 0, 0)).toBe(true);
  });

  it('moves an item without colliding with itself', () => {
    const bag = new Backpack();
    const shield = createItem('shield');
    bag.place(shield, 0, 0);
    expect(bag.place(shield, 2, 0)).toBe(true);
    expect(bag.placements).toHaveLength(1);
  });

  it('stacks arrows up to ten per quarter cell', () => {
    const bag = new Backpack();
    bag.autoPlace(createItem('arrows', 'iron', 7));
    bag.autoPlace(createItem('arrows', 'iron', 6));
    const stacks = bag.items().filter((i) => i.defId === 'arrows').map((i) => i.count).sort();
    expect(stacks).toEqual([10, 3]);
  });

  it('stacks dropped arrows onto the stack already in the backpack', () => {
    const bag = new Backpack();
    bag.place(createItem('arrows', 'iron', 4), 0, 0);
    const picked = createItem('arrows', 'iron', 5);
    expect(bag.placeStacked(picked, 6, 6)).toBe(true);
    expect(bag.items().filter((i) => i.defId === 'arrows').map((i) => i.count)).toEqual([9]);
  });

  it('puts only the arrows that do not fit on the old stack into the new spot', () => {
    const bag = new Backpack();
    bag.place(createItem('arrows', 'iron', 8), 0, 0);
    const picked = createItem('arrows', 'iron', 7);
    expect(bag.placeStacked(picked, 6, 6)).toBe(true);
    expect(bag.items().filter((i) => i.defId === 'arrows').map((i) => i.count).sort()).toEqual([10, 5]);
    expect(bag.find(picked.uid)).toMatchObject({ x: 6, y: 6 });
  });

  it('places items that do not stack normally', () => {
    const bag = new Backpack();
    const sword = createItem('sword');
    expect(bag.placeStacked(sword, 2, 0)).toBe(true);
    expect(bag.find(sword.uid)).toMatchObject({ x: 2, y: 0 });
  });

  it('auto places items until the backpack is full', () => {
    const bag = new Backpack(2, 2);
    expect(bag.autoPlace(createItem('shield'))).toBe(true);
    expect(bag.autoPlace(createItem('helmet'))).toBe(false);
  });

  it('turns an item when it only fits rotated (Shift click)', () => {
    const bag = new Backpack(4, 1);
    const spear = createItem('spear');
    expect(bag.autoPlace(spear)).toBe(true);
    expect(spear.rotation % 2).toBe(1);
    expect(bag.find(spear.uid)).toBeDefined();
  });

  it('fills the top left free spot first and leaves a full backpack untouched', () => {
    const bag = new Backpack(3, 2);
    bag.place(createItem('helmet'), 0, 0);
    const shield = createItem('shield');
    expect(bag.autoPlace(shield)).toBe(true);
    expect(bag.find(shield.uid)).toMatchObject({ x: 2, y: 0 });
    const before = bag.placements.map((p) => ({ uid: p.item.uid, x: p.x, y: p.y }));
    const axe = createItem('axe');
    expect(bag.autoPlace(axe)).toBe(false);
    expect(axe.rotation).toBe(0);
    expect(bag.placements.map((p) => ({ uid: p.item.uid, x: p.x, y: p.y }))).toEqual(before);
  });

  it('gives a weapon the element of a gem that touches it', () => {
    const bag = new Backpack();
    const sword = createItem('sword');
    bag.place(sword, 0, 0);
    bag.place(createItem('ruby'), 2, 0);
    bag.place(createItem('sapphire'), 5, 5);
    expect(bag.elementsFor(sword.uid)).toEqual(['fire']);
  });

  it('grows with a backpack upgrade and keeps items', () => {
    const bag = new Backpack();
    bag.place(createItem('helmet'), 10, 10);
    bag.grow(1, 1);
    expect(bag.width).toBe(7);
    expect(bag.placements).toHaveLength(1);
    expect(bag.canPlace(createItem('helmet'), 12, 12)).toBe(true);
  });

  it('adds a column first, then a row, so the backpack grows evenly', () => {
    const bag = new Backpack();
    expect(bag.upgrade()).toBe('column');
    expect([bag.width, bag.height]).toEqual([7, 6]);
    expect(bag.upgrade()).toBe('row');
    expect([bag.width, bag.height]).toEqual([7, 7]);
  });

  it('stops growing at the maximum size', () => {
    const bag = new Backpack();
    let upgrades = 0;
    while (bag.upgrade()) upgrades++;
    expect(upgrades).toBe(4);
    expect([bag.width, bag.height]).toEqual([MAX_BACKPACK, MAX_BACKPACK]);
    expect(bag.canUpgrade()).toBe(false);
    expect(bag.upgrade()).toBeNull();
  });

  it('fills the missing side when only one side is at the maximum', () => {
    const bag = new Backpack(8, 6);
    expect(bag.upgrade()).toBe('row');
    const tall = new Backpack(6, 8);
    expect(tall.upgrade()).toBe('column');
  });
});
