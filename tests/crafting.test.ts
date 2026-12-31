import { describe, expect, it } from 'vitest';
import { Backpack } from '../src/logic/backpack';
import { expectedMaterials, MATERIAL_DROPS, MATERIAL_IDS, rollMaterials } from '../src/logic/crafting';
import { ENEMIES, type EnemyId } from '../src/logic/combat';
import { createItem, hasTier, isMaterial, ITEMS, itemLabel } from '../src/logic/items';
import { createRng } from '../src/logic/rng';
import { sortItems } from '../src/logic/storage';

describe('monster materials (#29 part 1)', () => {
  it('every enemy has a material and every material is a small stacking item without tier', () => {
    for (const id of Object.keys(ENEMIES) as EnemyId[]) expect(MATERIAL_DROPS[id].length).toBeGreaterThan(0);
    expect(MATERIAL_IDS).toEqual(['slimeGel', 'bone', 'rottenFlesh', 'pumpkinSeeds', 'orcTooth', 'orcHorn']);
    for (const id of MATERIAL_IDS) {
      const def = ITEMS[id];
      expect(isMaterial(def)).toBe(true);
      expect(def.size).toBe('small');
      expect(def.stack).toBe(20);
      expect(hasTier(def)).toBe(false);
    }
  });

  it('each enemy drops only its own material', () => {
    const own: Record<EnemyId, string[]> = { slime: ['slimeGel'], skeleton: ['bone'], zombie: ['rottenFlesh'], pumpkin: ['pumpkinSeeds'], orc: ['orcTooth', 'orcHorn'] };
    const rng = createRng(7);
    for (const enemy of Object.keys(own) as EnemyId[]) {
      for (let i = 0; i < 200; i++) for (const item of rollMaterials(rng, enemy)) expect(own[enemy]).toContain(item.defId);
    }
  });

  it('normal enemies drop their material about every second kill, the boss always drops a tooth', () => {
    const rng = createRng(42);
    let slimeDrops = 0;
    for (let i = 0; i < 1000; i++) if (rollMaterials(rng, 'slime').length) slimeDrops++;
    expect(slimeDrops).toBeGreaterThan(380);
    expect(slimeDrops).toBeLessThan(520);
    for (let i = 0; i < 100; i++) {
      const boss = rollMaterials(rng, 'orc');
      const tooth = boss.find((it) => it.defId === 'orcTooth')!;
      expect(tooth.count).toBeGreaterThanOrEqual(1);
      expect(tooth.count).toBeLessThanOrEqual(2);
    }
    expect(expectedMaterials('orc')).toBeCloseTo(2.1);
    expect(expectedMaterials('skeleton')).toBeCloseTo(0.675);
  });

  it('is deterministic for the same seed', () => {
    const a = rollMaterials(createRng(5), 'pumpkin').map((it) => [it.defId, it.count]);
    const b = rollMaterials(createRng(5), 'pumpkin').map((it) => [it.defId, it.count]);
    expect(a).toEqual(b);
  });

  it('materials stack on each other in the backpack up to 20 and take a quarter cell', () => {
    const bag = new Backpack(4, 3);
    expect(bag.autoPlace(createItem('bone', 'iron', 15))).toBe(true);
    expect(bag.autoPlace(createItem('bone', 'iron', 3))).toBe(true);
    expect(bag.items()).toHaveLength(1);
    expect(bag.items()[0].count).toBe(18);
    expect(bag.autoPlace(createItem('bone', 'iron', 5))).toBe(true);
    expect(bag.items().map((it) => it.count).sort()).toEqual([20, 3]);
    // a different material never joins the bone stack
    expect(bag.autoPlace(createItem('slimeGel', 'iron', 2))).toBe(true);
    expect(bag.items()).toHaveLength(3);
    expect(itemLabel(bag.items()[0])).toBe('Knochen ×20');
  });

  it('sorting by kind puts materials last', () => {
    const sorted = sortItems([createItem('bone'), createItem('sword'), createItem('arrows', 'iron', 3)], 'kind');
    expect(sorted.map((it) => it.defId)).toEqual(['sword', 'arrows', 'bone']);
  });
});
