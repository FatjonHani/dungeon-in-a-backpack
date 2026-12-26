import { describe, expect, it } from 'vitest';
import { Backpack } from '../src/logic/backpack';
import { createItem, ITEMS } from '../src/logic/items';
import { rollLoot } from '../src/logic/loot';
import { RARITY_ORDER, rollUnique, stormChance, UNIQUE_ORDER, UNIQUES, uniquePower } from '../src/logic/rarity';
import { createRng } from '../src/logic/rng';
import { applyElements, handProfile } from '../src/logic/weapons';
import { DROP_FLIGHT, dropFlight, RARITY_GLOW, trailRate, uniqueGlow } from '../src/render/glitter';

describe('unique effects of legendary and mythic weapons', () => {
  it('has German names and one element each', () => {
    expect(UNIQUE_ORDER.map((u) => UNIQUES[u].name)).toEqual(['Glutherz', 'Eisseele', 'Sturmruf', 'Natternbiss']);
    expect(new Set(UNIQUE_ORDER.map((u) => UNIQUES[u].element)).size).toBe(4);
  });

  it('only rolls for legendary and mythic weapons', () => {
    const rng = createRng(3);
    for (const rarity of RARITY_ORDER) {
      const unique = rollUnique(rng, rarity, ITEMS.sword);
      if (rarity === 'legendary' || rarity === 'mythic') expect(unique).toBeDefined();
      else expect(unique).toBeUndefined();
    }
    expect(rollUnique(rng, 'mythic', ITEMS.armor)).toBeUndefined();
    expect(rollUnique(rng, 'legendary', ITEMS.potion)).toBeUndefined();
  });

  it('calls chain lightning more often when mythic', () => {
    expect(stormChance('legendary')).toBe(0.3);
    expect(stormChance('mythic')).toBeGreaterThan(stormChance('legendary'));
  });

  it('never gives a staff the element it already has', () => {
    const rng = createRng(9);
    for (let i = 0; i < 200; i++) expect(UNIQUES[rollUnique(rng, 'legendary', ITEMS.fireStaff)!].element).not.toBe('fire');
  });

  it('builds the element into the weapon, stronger when mythic', () => {
    const bp = new Backpack(6, 4);
    const sword = createItem('sword', 'iron');
    sword.rarity = 'legendary';
    sword.unique = 'inferno';
    const legendary = handProfile(bp, sword);
    expect(legendary.elements).toContain('fire');
    expect(legendary.power?.fire).toBe(1);
    expect(legendary.unique).toBe('inferno');
    expect(legendary.uniqueLevel).toBe(1);
    sword.rarity = 'mythic';
    expect(handProfile(bp, sword).power?.fire).toBe(uniquePower('mythic'));
    const none = { burn: 0, slow: 0, poison: 0 };
    expect(applyElements(none, handProfile(bp, sword).elements, handProfile(bp, sword).power).burn).toBeGreaterThan(applyElements(none, legendary.elements, legendary.power).burn);
    // a combo still needs two gems: the unique element alone is no combo
    expect(legendary.combo).toBeUndefined();
  });

  it('is rolled by the loot and only on legendary or mythic items', () => {
    const rng = createRng(42);
    let seen = 0;
    for (let i = 0; i < 3000; i++) {
      for (const item of rollLoot(rng, 10, 'boss').items) {
        if (item.unique) {
          seen++;
          expect(['legendary', 'mythic']).toContain(item.rarity);
        } else if (ITEMS[item.defId].kind === 'melee' || ITEMS[item.defId].kind === 'ranged' || ITEMS[item.defId].kind === 'magic') {
          expect(['legendary', 'mythic']).not.toContain(item.rarity);
        }
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('glitter trails', () => {
  it('lets dropped loot fly in an arc and land', () => {
    expect(dropFlight(0)).toEqual({ k: 0, z: 0 });
    const mid = dropFlight(DROP_FLIGHT / 2);
    expect(mid.z).toBeCloseTo(16);
    expect(mid.k).toBeGreaterThan(0.5);
    expect(dropFlight(DROP_FLIGHT)).toEqual({ k: 1, z: 0 });
    expect(dropFlight(5)).toEqual({ k: 1, z: 0 });
  });

  it('only leaves trails behind legendary and mythic items', () => {
    expect([0, 1, 2].map(trailRate)).toEqual([0, 0, 0]);
    expect(trailRate(4)).toBeGreaterThan(trailRate(3));
  });

  it('glows in the unique color, mythic in the rainbow', () => {
    const axe = createItem('axe', 'iron');
    expect(uniqueGlow(axe)).toBeNull();
    axe.rarity = 'legendary';
    axe.unique = 'frost';
    expect(uniqueGlow(axe)![1]).toBe(UNIQUES.frost.color);
    axe.rarity = 'mythic';
    expect(uniqueGlow(axe)).toEqual(RARITY_GLOW.mythic);
  });
});
