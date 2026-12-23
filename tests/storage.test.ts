import { describe, expect, it } from 'vitest';
import { createItem } from '../src/logic/items';
import { clampScroll, maxScroll, nextSortMode, rarityScore, sortItems, visibleRange } from '../src/logic/storage';

describe('sorting the storage', () => {
  const items = () => [createItem('potion'), createItem('sword', 'gold'), createItem('ruby'), createItem('helmet', 'silver'), createItem('axe', 'diamond'), createItem('arrows', 'iron', 5), createItem('dagger')];

  it('puts the rarest items first', () => {
    const sorted = sortItems(items(), 'rarity');
    expect(sorted.slice(0, 3).map((i) => `${i.defId}:${i.tier}`)).toEqual(['axe:diamond', 'sword:gold', 'helmet:silver']);
    for (let k = 1; k < sorted.length; k++) expect(rarityScore(sorted[k - 1])).toBeGreaterThanOrEqual(rarityScore(sorted[k]));
  });

  it('groups by kind: weapons, armor, potions, gems, arrows', () => {
    const kinds = sortItems(items(), 'kind').map((i) => i.defId);
    expect(kinds).toEqual(['axe', 'sword', 'dagger', 'helmet', 'potion', 'ruby', 'arrows']);
  });

  it('sorts by German name and keeps the order with "none"', () => {
    const list = items();
    expect(sortItems(list, 'none')).toEqual(list);
    const names = sortItems(list, 'name').map((i) => i.defId);
    expect(names[0]).toBe('axe');
    expect(names).toContain('potion');
  });

  it('does not change the original list', () => {
    const list = items();
    const copy = [...list];
    sortItems(list, 'rarity');
    expect(list).toEqual(copy);
  });

  it('counts better gems and socketed weapons as rarer', () => {
    expect(rarityScore(createItem('ruby', 'gold'))).toBeGreaterThan(rarityScore(createItem('ruby')));
    const sword = createItem('sword');
    const socketed = createItem('sword');
    socketed.sockets = [{ defId: 'ruby', tier: 'iron' }];
    expect(rarityScore(socketed)).toBeGreaterThan(rarityScore(sword));
  });

  it('cycles the sort button through all modes', () => {
    expect(nextSortMode('none')).toBe('rarity');
    expect(nextSortMode('rarity')).toBe('kind');
    expect(nextSortMode('kind')).toBe('name');
    expect(nextSortMode('name')).toBe('none');
  });
});

describe('scrolling the storage', () => {
  it('scrolls only as far as there are rows', () => {
    expect(maxScroll(15, 5, 3)).toBe(0);
    expect(maxScroll(16, 5, 3)).toBe(1);
    expect(maxScroll(40, 5, 3)).toBe(5);
    expect(clampScroll(-2, 40, 5, 3)).toBe(0);
    expect(clampScroll(99, 40, 5, 3)).toBe(5);
    expect(clampScroll(2, 40, 5, 3)).toBe(2);
  });

  it('shows the 15 items of the current page', () => {
    expect(visibleRange(0, 40, 5, 3)).toEqual({ from: 0, to: 15 });
    expect(visibleRange(5, 40, 5, 3)).toEqual({ from: 25, to: 40 });
    expect(visibleRange(0, 4, 5, 3)).toEqual({ from: 0, to: 4 });
  });
});
