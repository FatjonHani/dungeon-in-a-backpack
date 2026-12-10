import { describe, expect, it } from 'vitest';
import { Backpack } from '../src/logic/backpack';
import { ENEMIES, scaleEnemy, simulateCombat, statsFromBackpack } from '../src/logic/combat';
import { createItem } from '../src/logic/items';
import { createRng } from '../src/logic/rng';

function bagWith(...items: Array<[string, number, number, ('iron' | 'silver' | 'gold' | 'diamond')?]>): Backpack {
  const bag = new Backpack();
  for (const [id, x, y, tier] of items) bag.place(createItem(id, tier ?? 'iron'), x, y);
  return bag;
}

describe('player stats', () => {
  it('fights with bare hands when there is no weapon', () => {
    const stats = statsFromBackpack(new Backpack());
    expect(stats.weapons).toHaveLength(1);
    expect(stats.weapons[0].damage).toBe(2);
  });

  it('makes gold weapons stronger than iron ones', () => {
    const iron = statsFromBackpack(bagWith(['sword', 0, 0]));
    const gold = statsFromBackpack(bagWith(['sword', 0, 0, 'gold']));
    expect(gold.weapons[0].damage).toBeGreaterThan(iron.weapons[0].damage);
  });

  it('adds up armor and counts arrows and potions', () => {
    const bag = bagWith(['shield', 0, 0], ['helmet', 4, 0], ['potion', 6, 0]);
    bag.place(createItem('arrows', 'iron', 8), 8, 0);
    const stats = statsFromBackpack(bag);
    expect(stats.defense).toBe(4);
    expect(stats.arrows).toBe(8);
    expect(stats.potions).toHaveLength(1);
  });

  it('raises crit chance with a topaz next to a weapon', () => {
    const plain = statsFromBackpack(bagWith(['sword', 0, 0]));
    const withTopaz = statsFromBackpack(bagWith(['sword', 0, 0], ['topaz', 2, 0]));
    expect(withTopaz.critChance).toBeGreaterThan(plain.critChance);
  });
});

describe('automatic combat', () => {
  it('is reproducible with the same seed', () => {
    const stats = statsFromBackpack(bagWith(['sword', 0, 0]));
    const enemy = scaleEnemy(ENEMIES.skeleton, 1);
    const a = simulateCombat(stats, 100, enemy, createRng(5));
    const b = simulateCombat(stats, 100, enemy, createRng(5));
    expect(a).toEqual(b);
  });

  it('lets a sword beat a slime', () => {
    const result = simulateCombat(statsFromBackpack(bagWith(['sword', 0, 0])), 100, scaleEnemy(ENEMIES.slime, 1), createRng(1));
    expect(result.winner).toBe('player');
    expect(result.playerHp).toBeGreaterThan(50);
  });

  it('loses against the orc boss with bare hands', () => {
    const result = simulateCombat(statsFromBackpack(new Backpack()), 100, scaleEnemy(ENEMIES.orc, 1), createRng(1));
    expect(result.winner).toBe('enemy');
  });

  it('drinks a potion when health gets low', () => {
    const bag = bagWith(['dagger', 0, 0], ['bigPotion', 2, 0]);
    const result = simulateCombat(statsFromBackpack(bag), 30, scaleEnemy(ENEMIES.zombie, 1), createRng(3));
    expect(result.usedPotions).toHaveLength(1);
    expect(result.events.some((e) => e.type === 'heal')).toBe(true);
  });

  it('needs arrows to shoot a bow', () => {
    const noArrows = simulateCombat(statsFromBackpack(bagWith(['bow', 0, 0])), 100, scaleEnemy(ENEMIES.slime, 1), createRng(2));
    expect(noArrows.events.some((e) => e.type === 'noArrows')).toBe(true);
    const bag = bagWith(['bow', 0, 0]);
    bag.place(createItem('arrows', 'iron', 10), 4, 0);
    const withArrows = simulateCombat(statsFromBackpack(bag), 100, scaleEnemy(ENEMIES.slime, 1), createRng(2));
    expect(withArrows.usedArrows).toBeGreaterThan(0);
    expect(withArrows.winner).toBe('player');
  });

  it('burns enemies with a ruby next to the weapon', () => {
    const result = simulateCombat(statsFromBackpack(bagWith(['sword', 0, 0], ['ruby', 2, 0])), 100, scaleEnemy(ENEMIES.zombie, 1), createRng(4));
    expect(result.events.some((e) => e.type === 'burn')).toBe(true);
  });

  it('makes enemies tougher on deeper floors', () => {
    expect(scaleEnemy(ENEMIES.skeleton, 4).hp).toBeGreaterThan(scaleEnemy(ENEMIES.skeleton, 1).hp);
  });
});
