import { describe, expect, it } from 'vitest';
import { benchItems, canCraft, materialCounts, missingFor, takePlan, tierStat, UPGRADE_RECIPES, upgradeRecipe } from '../src/logic/crafting';
import { generateHub, HUB_SPOTS } from '../src/logic/hub';
import { createItem, ITEMS, TIER_ORDER } from '../src/logic/items';
import { workbenchPixels } from '../src/render/camp';

const mats = (list: Array<[string, number]>) => list.map(([id, n]) => createItem(id, 'iron', n));

describe('workbench (#29 part 2)', () => {
  it('stands in the camp', () => {
    const hub = generateHub(1);
    const bench = hub.spawns.find((s) => s.kind === 'workbench');
    expect(bench).toMatchObject(HUB_SPOTS.workbench);
    expect(hub.solid.has(`${bench!.x},${bench!.y}`)).toBe(false);
  });

  it('lifts weapons and armor one material up, never past diamond', () => {
    expect(upgradeRecipe(createItem('sword'))?.tier).toBe('silver');
    expect(upgradeRecipe(createItem('helmet', 'silver'))?.tier).toBe('gold');
    expect(upgradeRecipe(createItem('boots', 'gold'))?.tier).toBe('diamond');
    expect(upgradeRecipe(createItem('sword', 'diamond'))).toBeNull();
    expect(upgradeRecipe(createItem('potion'))).toBeNull();
    expect(upgradeRecipe(createItem('bone', 'iron', 5))).toBeNull();
  });

  it('every step costs more gold and needs rarer materials; diamond needs the boss horn', () => {
    const golds = TIER_ORDER.slice(1).map((t) => UPGRADE_RECIPES[t as 'silver'].gold);
    expect(golds).toEqual([...golds].sort((a, b) => a - b));
    for (const r of Object.values(UPGRADE_RECIPES)) for (const n of r.materials) expect(ITEMS[n.id].kind).toBe('material');
    expect(UPGRADE_RECIPES.silver.materials.some((n) => n.id === 'orcTooth' || n.id === 'orcHorn')).toBe(false);
    expect(UPGRADE_RECIPES.gold.materials.some((n) => n.id === 'orcTooth')).toBe(true);
    expect(UPGRADE_RECIPES.diamond.materials.some((n) => n.id === 'orcHorn')).toBe(true);
  });

  it('counts stacks together and tells what is missing', () => {
    const pool = mats([['slimeGel', 3], ['slimeGel', 2], ['bone', 1]]);
    expect(materialCounts(pool)).toEqual({ slimeGel: 5, bone: 1 });
    const recipe = upgradeRecipe(createItem('sword'))!;
    expect(missingFor(recipe, pool, 10)).toEqual({ materials: [{ id: 'bone', count: 3 }], gold: 50 });
    expect(canCraft(recipe, pool, 1000)).toBe(false);
    expect(canCraft(recipe, [...pool, createItem('bone', 'iron', 3)], 60)).toBe(true);
    expect(canCraft(recipe, [...pool, createItem('bone', 'iron', 3)], 59)).toBe(false);
  });

  it('takes from the smallest stacks first and exactly as many as needed', () => {
    const [big, small, bone] = mats([['slimeGel', 10], ['slimeGel', 1], ['bone', 6]]);
    const plan = takePlan([{ id: 'slimeGel', count: 4 }, { id: 'bone', count: 4 }], [big, small, bone]);
    expect(plan).toEqual([{ item: small, take: 1 }, { item: big, take: 3 }, { item: bone, take: 4 }]);
    expect(() => takePlan([{ id: 'orcHorn', count: 1 }], [big])).toThrow();
  });

  it('works on the item in the hand first, then worn armor, the backpack and the storage', () => {
    const sword = createItem('sword'), helmet = createItem('helmet'), axe = createItem('axe'), bow = createItem('bow', 'gold');
    const list = benchItems([axe, sword, createItem('potion'), createItem('bone', 'iron', 3)], [bow, createItem('ruby')], [helmet], sword);
    expect(list.map((b) => [b.item, b.from])).toEqual([[sword, 'hand'], [helmet, 'worn'], [axe, 'bag'], [bow, 'stash']]);
  });

  it('shows the gain: damage for weapons, armor for armor', () => {
    expect(tierStat(createItem('sword'), 'iron')).toEqual({ label: 'Schaden', value: 8 });
    expect(tierStat(createItem('sword'), 'silver').value).toBe(10);
    expect(tierStat(createItem('armor'), 'diamond')).toEqual({ label: 'Rüstung', value: 11 });
  });

  it('is pixel art with a breathing ember pot', () => {
    const a = workbenchPixels(0), b = workbenchPixels(0.6);
    expect(a.length).toBeGreaterThan(60);
    for (const p of a) expect(p.y).toBeLessThanOrEqual(0);
    expect(new Set(a.map((p) => p.c)).size).toBeGreaterThan(6);
    expect(JSON.stringify(a)).not.toEqual(JSON.stringify(b));
  });
});
