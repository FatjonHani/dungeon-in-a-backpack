import { describe, expect, it } from 'vitest';
import { createItem } from '../src/logic/items';
import { itemDefense } from '../src/logic/weapons';
import { ARMOR_SLOTS, bestToWear, emptyEquipment, equip, equipmentDefense, fits, playerDefense, restoreEquipment, slotFor, unequip, wornItems } from '../src/logic/equipment';

describe('equipment slots (#13)', () => {
  it('has four slots from head to feet', () => {
    expect(ARMOR_SLOTS).toEqual(['helmet', 'body', 'legs', 'boots']);
  });

  it('knows which item goes where', () => {
    expect(slotFor(createItem('helmet'))).toBe('helmet');
    expect(slotFor(createItem('armor'))).toBe('body');
    expect(slotFor(createItem('shield'))).toBeNull();
    expect(slotFor(createItem('sword'))).toBeNull();
    expect(slotFor(createItem('potion'))).toBeNull();
    expect(fits(createItem('helmet'), 'body')).toBe(false);
    expect(fits(createItem('armor'), 'body')).toBe(true);
  });

  it('holds one item per slot and gives back the old one', () => {
    const iron = createItem('helmet');
    const gold = createItem('helmet', 'gold');
    const first = equip(emptyEquipment(), iron)!;
    expect(first.replaced).toBeNull();
    const second = equip(first.equipment, gold)!;
    expect(second.equipment.helmet).toBe(gold);
    expect(second.replaced).toBe(iron);
    expect(first.equipment.helmet).toBe(iron);
  });

  it('refuses items that cannot be worn', () => {
    expect(equip(emptyEquipment(), createItem('dagger'))).toBeNull();
  });

  it('takes items off', () => {
    const helmet = createItem('helmet');
    const { equipment, removed } = unequip({ ...emptyEquipment(), helmet }, 'helmet');
    expect(removed).toBe(helmet);
    expect(equipment.helmet).toBeNull();
    expect(unequip(emptyEquipment(), 'body').removed).toBeNull();
  });

  it('only counts worn armor', () => {
    expect(equipmentDefense(emptyEquipment())).toBe(0);
    const helmet = createItem('helmet', 'silver');
    const armor = createItem('armor', 'gold');
    expect(equipmentDefense({ ...emptyEquipment(), helmet, body: armor })).toBe(itemDefense(helmet) + itemDefense(armor));
    expect(wornItems({ ...emptyEquipment(), body: armor })).toEqual([armor]);
  });

  it('adds a shield only while it is in the hand', () => {
    const shield = createItem('shield');
    expect(playerDefense(emptyEquipment(), shield)).toBe(itemDefense(shield));
    expect(playerDefense(emptyEquipment(), undefined)).toBe(0);
  });

  it('restores a save and moves misplaced items out', () => {
    const helmet = createItem('helmet');
    const armor = createItem('armor');
    const { equipment, rest } = restoreEquipment({ helmet: armor, body: null, legs: helmet });
    expect(equipment).toEqual(emptyEquipment());
    expect(rest).toEqual([armor, helmet]);
    expect(restoreEquipment({ helmet, body: armor }).equipment).toEqual({ ...emptyEquipment(), helmet, body: armor });
    expect(restoreEquipment(undefined).rest).toEqual([]);
  });

  it('wears the best armor from an old backpack', () => {
    const items = [createItem('helmet'), createItem('helmet', 'gold'), createItem('armor', 'silver'), createItem('shield', 'diamond'), createItem('sword')];
    expect(bestToWear(items)).toEqual([items[1], items[2]]);
    expect(bestToWear([])).toEqual([]);
  });
});
