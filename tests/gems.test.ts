import { describe, expect, it } from 'vitest';
import { Backpack } from '../src/logic/backpack';
import { comboFor, elementPower, fuseCost, fuseGems, gemLevel, gemName, MAX_SOCKETS, socketCost, socketPlan } from '../src/logic/gems';
import { createItem } from '../src/logic/items';
import { createRng } from '../src/logic/rng';
import { rollLoot } from '../src/logic/loot';
import { applyElements, handProfile } from '../src/logic/weapons';

describe('gems do not stack any more', () => {
  it('counts the same element once, with the better gem', () => {
    expect(elementPower([createItem('emerald'), createItem('emerald')])).toEqual({ poison: 1 });
    expect(elementPower([createItem('emerald'), createItem('emerald', 'gold')])).toEqual({ poison: 3 });
  });

  it('gives two emeralds next to a sword the same poison as one', () => {
    const one = new Backpack(), two = new Backpack();
    const a = createItem('sword'), b = createItem('sword');
    one.place(a, 0, 0); one.place(createItem('emerald'), 2, 0);
    two.place(b, 0, 0); two.place(createItem('emerald'), 2, 0); two.place(createItem('emerald'), 2, 1);
    expect(handProfile(two, b).elements).toEqual(['poison']);
    expect(applyElements({ burn: 0, poison: 0, slow: 0 }, handProfile(two, b).elements, handProfile(two, b).power)).toEqual(applyElements({ burn: 0, poison: 0, slow: 0 }, handProfile(one, a).elements, handProfile(one, a).power));
  });

  it('makes better gems stronger: more poison, longer burn and slow, more crits', () => {
    const fresh = { burn: 0, poison: 0, slow: 0 };
    expect(applyElements(fresh, ['poison'], { poison: 3 }).poison).toBe(3);
    expect(applyElements(fresh, ['fire'], { fire: 3 }).burn).toBeGreaterThan(applyElements(fresh, ['fire']).burn);
    expect(applyElements(fresh, ['ice'], { ice: 2 }).slow).toBeGreaterThan(applyElements(fresh, ['ice']).slow);
    const bag = new Backpack();
    const sword = createItem('sword');
    bag.place(sword, 0, 0);
    bag.place(createItem('topaz', 'gold'), 2, 0);
    expect(handProfile(bag, sword).critChance).toBeCloseTo(0.05 + 0.36);
  });
});

describe('combos', () => {
  it('names a combo for two different elements and adds damage instead of simply stacking', () => {
    expect(comboFor(['fire', 'poison'])?.name).toBe('Giftbrand');
    expect(comboFor(['poison', 'fire'])?.name).toBe('Giftbrand');
    expect(comboFor(['fire'])).toBeNull();
    expect(comboFor(['fire', 'fire'])).toBeNull();
    const bag = new Backpack();
    const sword = createItem('sword');
    bag.place(sword, 0, 0);
    const plain = handProfile(bag, sword).damage;
    bag.place(createItem('ruby'), 2, 0);
    bag.place(createItem('emerald'), 2, 1);
    const profile = handProfile(bag, sword);
    expect(profile.combo).toBe('Giftbrand');
    expect(profile.damage).toBeGreaterThan(plain);
  });

  it('picks the strongest combo when three elements touch the weapon', () => {
    expect(comboFor(['fire', 'ice', 'poison'])?.name).toBe('Dampfschlag');
  });
});

describe('fusion at the smith', () => {
  it('fuses three equal gems into one of the next grade', () => {
    const gems = [createItem('emerald'), createItem('emerald'), createItem('emerald'), createItem('ruby')];
    const f = fuseGems(gems, 100);
    expect(f.used).toHaveLength(3);
    expect(f.made.map((g) => [g.defId, g.tier])).toEqual([['emerald', 'silver']]);
    expect(f.cost).toBe(fuseCost('iron'));
    expect(gemName(f.made[0])).toBe('Geschliffener Smaragd');
  });

  it('fuses nine rough gems all the way to one perfect gem', () => {
    const gems = Array.from({ length: 9 }, () => createItem('ruby'));
    const f = fuseGems(gems, 999);
    expect(f.used).toHaveLength(9);
    expect(f.made.map((g) => g.tier)).toEqual(['gold']);
    expect(gemLevel(f.made[0])).toBe(3);
    expect(f.cost).toBe(3 * fuseCost('iron') + fuseCost('silver'));
  });

  it('stops when the gold runs out and never fuses different gems or perfect ones', () => {
    expect(fuseGems([createItem('ruby'), createItem('ruby'), createItem('ruby')], 5).made).toEqual([]);
    expect(fuseGems([createItem('ruby'), createItem('emerald'), createItem('topaz')], 999).made).toEqual([]);
    expect(fuseGems([createItem('ruby', 'gold'), createItem('ruby', 'gold'), createItem('ruby', 'gold')], 999).made).toEqual([]);
    expect(fuseGems([createItem('sword'), createItem('sword'), createItem('sword')], 999).made).toEqual([]);
  });
});

describe('sockets at the smith', () => {
  it('sets at most two gems, never the same element twice, better gems first', () => {
    const sword = createItem('sword');
    const plan = socketPlan(sword, [createItem('ruby'), createItem('ruby', 'silver'), createItem('emerald'), createItem('topaz')], 999);
    expect(plan.gems).toHaveLength(MAX_SOCKETS);
    expect(plan.gems[0].tier).toBe('silver');
    expect(new Set(plan.gems.map((g) => g.defId)).size).toBe(2);
    expect(plan.cost).toBe(plan.gems.reduce((sum, g) => sum + socketCost(g), 0));
  });

  it('respects gold and full sockets, and works only for weapons', () => {
    const sword = createItem('sword');
    expect(socketPlan(sword, [createItem('ruby')], 10).gems).toEqual([]);
    sword.sockets = [{ defId: 'ruby', tier: 'iron' }, { defId: 'emerald', tier: 'iron' }];
    expect(socketPlan(sword, [createItem('topaz')], 999).gems).toEqual([]);
    expect(socketPlan(createItem('helmet'), [createItem('topaz')], 999).gems).toEqual([]);
  });

  it('keeps the power of socketed gems without any gem in the backpack', () => {
    const bag = new Backpack();
    const sword = createItem('sword');
    bag.place(sword, 0, 0);
    sword.sockets = [{ defId: 'ruby', tier: 'gold' }, { defId: 'sapphire', tier: 'iron' }];
    const profile = handProfile(bag, sword);
    expect(profile.elements.sort()).toEqual(['fire', 'ice']);
    expect(profile.power).toEqual({ fire: 3, ice: 1 });
    expect(profile.combo).toBe('Dampfschlag');
  });
});

describe('fewer emeralds', () => {
  it('drops emeralds about half as often as rubies', () => {
    const rng = createRng(11);
    const counts = { ruby: 0, emerald: 0 };
    for (let i = 0; i < 4000; i++) for (const it of rollLoot(rng, 1, 'enemy').items) if (it.defId === 'ruby' || it.defId === 'emerald') counts[it.defId]++;
    expect(counts.emerald).toBeLessThan(counts.ruby * 0.7);
    expect(counts.emerald).toBeGreaterThan(0);
  });
});
