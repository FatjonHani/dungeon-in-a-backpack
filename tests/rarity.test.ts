import { describe, expect, it } from 'vitest';
import { Backpack } from '../src/logic/backpack';
import { createItem, ITEMS } from '../src/logic/items';
import { rollLoot } from '../src/logic/loot';
import { BONUS_VALUES, bonusTotal, MYTHIC_STRENGTH, RARITIES, RARITY_ORDER, rarityChances, rollBonuses, rollRarity, type Rarity } from '../src/logic/rarity';
import { createRng } from '../src/logic/rng';
import { rarityScore } from '../src/logic/storage';
import { handProfile, itemDefense } from '../src/logic/weapons';
import { emptyEquipment, equipmentDefense } from '../src/logic/equipment';

const sources = ['enemy', 'chest', 'treasure', 'boss'] as const;

function share(floor: number, source: (typeof sources)[number], runs = 20000): Record<Rarity, number> {
  const rng = createRng(7);
  const counts = { common: 0, rare: 0, epic: 0, legendary: 0, mythic: 0 };
  for (let i = 0; i < runs; i++) counts[rollRarity(rng, floor, source)]++;
  for (const r of RARITY_ORDER) counts[r] /= runs;
  return counts;
}

describe('loot rarity', () => {
  it('has German names and the colors the owner asked for', () => {
    expect(RARITY_ORDER.map((r) => RARITIES[r].name)).toEqual(['Gewöhnlich', 'Selten', 'Episch', 'Legendär', 'Mythisch']);
    expect(RARITY_ORDER.map((r) => RARITIES[r].bonuses)).toEqual([0, 1, 2, 3, 4]);
  });

  it('gives chances that add up to one for every floor and source', () => {
    for (const source of sources) for (const floor of [1, 3, 5, 10, 30, 100]) {
      const chances = rarityChances(floor, source);
      const sum = RARITY_ORDER.reduce((s, r) => s + chances[r], 0);
      expect(sum).toBeCloseTo(1);
      for (const r of RARITY_ORDER) expect(chances[r]).toBeGreaterThanOrEqual(0);
    }
  });

  it('rolls better rarities deeper down and from better sources', () => {
    const good = (c: Record<Rarity, number>) => c.epic + c.legendary + c.mythic;
    expect(good(rarityChances(8, 'chest'))).toBeGreaterThan(good(rarityChances(1, 'chest')));
    expect(good(rarityChances(3, 'boss'))).toBeGreaterThan(good(rarityChances(3, 'treasure')));
    expect(good(rarityChances(3, 'treasure'))).toBeGreaterThan(good(rarityChances(3, 'chest')));
    expect(good(rarityChances(3, 'chest'))).toBeGreaterThan(good(rarityChances(3, 'enemy')));
  });

  it('keeps mythic extremely rare: only bosses and treasure from floor 5 on, well below 1% of chests', () => {
    for (const floor of [1, 4]) for (const source of sources) expect(rarityChances(floor, source).mythic).toBe(0);
    for (const floor of [5, 20, 100]) {
      expect(rarityChances(floor, 'enemy').mythic).toBe(0);
      expect(rarityChances(floor, 'chest').mythic).toBe(0);
      expect(rarityChances(floor, 'treasure').mythic).toBeLessThanOrEqual(0.01);
      expect(rarityChances(floor, 'boss').mythic).toBeLessThanOrEqual(0.04);
    }
    expect(rarityChances(20, 'boss').mythic).toBeGreaterThan(rarityChances(6, 'boss').mythic);
  });

  it('rolls the rarities as often as the chances say', () => {
    const rolled = share(5, 'boss');
    const chances = rarityChances(5, 'boss');
    for (const r of RARITY_ORDER) expect(rolled[r]).toBeCloseTo(chances[r], 1);
    expect(share(1, 'enemy').common).toBeGreaterThan(0.6);
  });

  it('gives as many bonuses as the rarity says, weapons never get the same bonus twice', () => {
    const rng = createRng(3);
    for (const rarity of RARITY_ORDER) {
      const bonuses = rollBonuses(rng, rarity, ITEMS.sword);
      expect(bonuses).toHaveLength(RARITIES[rarity].bonuses);
      expect(new Set(bonuses.map((b) => b.kind)).size).toBe(bonuses.length);
    }
  });

  it('makes mythic bonuses stronger', () => {
    const mythic = rollBonuses(createRng(1), 'mythic', ITEMS.axe);
    for (const b of mythic) expect(b.value).toBeCloseTo(BONUS_VALUES[b.kind] * MYTHIC_STRENGTH);
    const rare = rollBonuses(createRng(1), 'rare', ITEMS.axe);
    expect(rare[0].value).toBeCloseTo(BONUS_VALUES[rare[0].kind]);
  });

  it('gives armor more armor per bonus', () => {
    expect(rollBonuses(createRng(1), 'common', ITEMS.armor)).toEqual([]);
    expect(rollBonuses(createRng(1), 'epic', ITEMS.armor)).toEqual([{ kind: 'defense', value: 0.5 }]);
    const armor = createItem('armor');
    const epic = { ...createItem('armor'), bonuses: [{ kind: 'defense' as const, value: 0.5 }] };
    expect(itemDefense(epic)).toBeGreaterThan(itemDefense(armor));
    expect(equipmentDefense({ ...emptyEquipment(), body: epic })).toBe(itemDefense(epic));
  });

  it('turns weapon bonuses into damage, speed, crits and life steal', () => {
    const bag = new Backpack(6, 6);
    const plain = handProfile(bag, createItem('sword'));
    const sword = { ...createItem('sword'), bonuses: [{ kind: 'damage' as const, value: 0.5 }, { kind: 'speed' as const, value: 0.2 }, { kind: 'crit' as const, value: 0.1 }, { kind: 'lifesteal' as const, value: 0.06 }] };
    const strong = handProfile(bag, sword);
    expect(strong.damage).toBe(Math.round(plain.damage * 1.5));
    expect(strong.cooldown).toBeCloseTo(plain.cooldown * 0.8);
    expect(strong.critChance).toBeCloseTo(plain.critChance + 0.1);
    expect(strong.lifesteal).toBeCloseTo(0.06);
    expect(plain.lifesteal).toBeUndefined();
    const staff = { ...createItem('fireStaff'), bonuses: [{ kind: 'speed' as const, value: 0.12 }] };
    expect(handProfile(bag, staff).cooldown).toBeLessThan(handProfile(bag, createItem('fireStaff')).cooldown);
  });

  it('adds up bonuses of one kind', () => {
    expect(bonusTotal(undefined, 'damage')).toBe(0);
    expect(bonusTotal([{ kind: 'damage', value: 0.15 }, { kind: 'crit', value: 0.08 }, { kind: 'damage', value: 0.15 }], 'damage')).toBeCloseTo(0.3);
  });

  it('rolls rarity and bonuses only for weapons and armor in loot', () => {
    const rng = createRng(11);
    for (let i = 0; i < 300; i++) {
      for (const item of rollLoot(rng, 6, 'boss').items.concat(rollLoot(rng, 2, 'enemy').items)) {
        const def = ITEMS[item.defId];
        const tiered = def.kind === 'armor' || def.kind === 'melee' || def.kind === 'ranged' || def.kind === 'magic';
        if (!tiered) { expect(item.rarity).toBeUndefined(); continue; }
        expect(RARITY_ORDER).toContain(item.rarity);
        expect(item.bonuses?.length ?? 0).toBe(def.kind === 'armor' ? Math.min(1, RARITIES[item.rarity!].bonuses) : RARITIES[item.rarity!].bonuses);
      }
    }
  });

  it('sorts rarity before material in the storage', () => {
    const ironLegendary = { ...createItem('sword', 'iron'), rarity: 'legendary' as const };
    expect(rarityScore(ironLegendary)).toBeGreaterThan(rarityScore(createItem('sword', 'diamond')));
  });
});
