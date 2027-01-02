import { describe, expect, it } from 'vitest';
import { benchOptions, canCraft, SET_RECIPES, setRecipe, tierStat } from '../src/logic/crafting';
import { activeSet, emptyEquipment, equip, equipmentDefense, playerDefense, setBonus, setCount, withSetBonus, wornRamps, type Equipment } from '../src/logic/equipment';
import { ARMOR_SETS, createItem, ITEMS, itemLabel, SET_PIECE_ARMOR, TIERS, type ArmorSet, type Item } from '../src/logic/items';
import { handProfile, itemDefense } from '../src/logic/weapons';
import { Backpack } from '../src/logic/backpack';

const piece = (id: string, set?: ArmorSet, tier: 'iron' | 'gold' = 'iron'): Item => {
  const item = createItem(id, tier);
  if (set) item.set = set;
  return item;
};

function wear(items: Item[]): Equipment {
  let eq = emptyEquipment();
  for (const it of items) eq = equip(eq, it)!.equipment;
  return eq;
}

const fullSet = (set: ArmorSet) => wear(['helmet', 'armor', 'legs', 'boots'].map((id) => piece(id, set)));

describe('armor sets (#29 part 3)', () => {
  it('every wearable armor piece can become a set piece, the shield and weapons cannot', () => {
    for (const id of ['helmet', 'armor', 'legs', 'boots']) expect(setRecipe(piece(id), 'bone')?.set).toBe('bone');
    expect(setRecipe(piece('shield'), 'bone')).toBeNull();
    expect(setRecipe(createItem('sword'), 'orc')).toBeNull();
    expect(setRecipe(piece('helmet', 'bone'), 'bone')).toBeNull();
    expect(setRecipe(piece('helmet', 'bone'), 'orc')?.set).toBe('orc');
  });

  it('keeps the material of the piece', () => {
    expect(setRecipe(piece('boots', undefined, 'gold'), 'orc')?.tier).toBe('gold');
  });

  it('the workbench offers the next material first, then both sets', () => {
    expect(benchOptions(piece('helmet')).map((r) => r.set ?? r.tier)).toEqual(['silver', 'bone', 'orc']);
    expect(benchOptions(createItem('helmet', 'diamond')).map((r) => r.set)).toEqual(['bone', 'orc']);
    expect(benchOptions(createItem('sword')).map((r) => r.tier)).toEqual(['silver']);
    expect(benchOptions(createItem('sword', 'diamond'))).toEqual([]);
  });

  it('bone is cheap, orc needs boss materials and more gold', () => {
    const boss = (set: ArmorSet) => SET_RECIPES[set].materials.some((n) => n.id === 'orcTooth' || n.id === 'orcHorn');
    expect(boss('bone')).toBe(false);
    expect(boss('orc')).toBe(true);
    expect(SET_RECIPES.orc.gold).toBeGreaterThan(SET_RECIPES.bone.gold);
    for (const r of Object.values(SET_RECIPES)) for (const n of r.materials) expect(ITEMS[n.id].kind).toBe('material');
    const recipe = setRecipe(piece('helmet'), 'bone')!;
    expect(canCraft(recipe, [createItem('bone', 'iron', 5), createItem('slimeGel', 'iron', 2)], 40)).toBe(true);
    expect(canCraft(recipe, [createItem('bone', 'iron', 4), createItem('slimeGel', 'iron', 2)], 40)).toBe(false);
  });

  it('a set piece gives one extra armor and is named after its set', () => {
    expect(itemDefense(piece('armor', 'bone'))).toBe(itemDefense(piece('armor')) + SET_PIECE_ARMOR);
    expect(tierStat(piece('armor'), 'iron', 'bone').value).toBe(itemDefense(piece('armor', 'bone')));
    expect(itemLabel(piece('helmet', 'orc', 'gold'))).toBe('Ork-Helm');
    expect(itemLabel(piece('helmet', undefined, 'gold'))).toBe('Gold-Helm');
  });

  it('the set bonus needs all four pieces of the same set', () => {
    expect(activeSet(fullSet('bone'))).toBe('bone');
    const mixed = wear([piece('helmet', 'bone'), piece('armor', 'bone'), piece('legs', 'bone'), piece('boots', 'orc')]);
    expect(activeSet(mixed)).toBeNull();
    expect(setCount(mixed, 'bone')).toBe(3);
    expect(setBonus(mixed)).toEqual({ defense: 0, damage: 0, lifesteal: 0 });
    const three = wear([piece('helmet', 'orc'), piece('armor', 'orc'), piece('legs', 'orc')]);
    expect(activeSet(three)).toBeNull();
  });

  it('a complete set adds its armor to the player', () => {
    const plain = wear(['helmet', 'armor', 'legs', 'boots'].map((id) => piece(id)));
    const bone = fullSet('bone');
    expect(equipmentDefense(bone)).toBe(equipmentDefense(plain) + 4 * SET_PIECE_ARMOR + ARMOR_SETS.bone.bonus.defense);
    expect(playerDefense(bone, undefined)).toBe(equipmentDefense(bone));
  });

  it('the orc set hits harder, the bone set heals on hit; shields and potions stay as they are', () => {
    const bag = new Backpack(6, 4);
    const sword = handProfile(bag, createItem('sword'));
    const orc = withSetBonus(sword, setBonus(fullSet('orc')));
    expect(orc.damage).toBe(Math.round(sword.damage * 1.2));
    const bone = withSetBonus(sword, setBonus(fullSet('bone')));
    expect(bone.damage).toBe(sword.damage);
    expect(bone.lifesteal).toBeCloseTo(0.05);
    const shield = handProfile(bag, createItem('shield'));
    expect(withSetBonus(shield, setBonus(fullSet('orc')))).toBe(shield);
    expect(withSetBonus(sword, setBonus(emptyEquipment()))).toBe(sword);
  });

  it('set pieces show the colour of their set on the knight, other armor its material', () => {
    const eq = wear([piece('helmet', 'bone', 'gold'), piece('legs', undefined, 'gold')]);
    const ramps = wornRamps(eq);
    expect(ramps.helmet).toEqual(ARMOR_SETS.bone.ramp);
    expect(ramps.legs).toEqual(TIERS.gold.ramp);
    expect(ramps.body).toBeNull();
  });
});
