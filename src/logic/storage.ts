import { defOf, TIER_ORDER, type Item } from './items';
import { rarityRank } from './rarity';

/**
 * Rules for long item lists (the storage chest and big loot piles): sorting and scrolling.
 */
export type SortMode = 'none' | 'rarity' | 'kind' | 'name';

/** Order the sort button cycles through. */
export const SORT_MODES: SortMode[] = ['none', 'rarity', 'kind', 'name'];
export const SORT_LABELS: Record<SortMode, string> = { none: 'Eingang', rarity: 'Seltenheit', kind: 'Art', name: 'Name' };

export function nextSortMode(mode: SortMode): SortMode {
  return SORT_MODES[(SORT_MODES.indexOf(mode) + 1) % SORT_MODES.length];
}

/**
 * How rare an item is: first its loot rarity, then its material or gem grade; a big potion counts a
 * little more than a small one.
 */
export function rarityScore(item: Item): number {
  const def = defOf(item);
  return rarityRank(item.rarity) * 100 + Math.max(0, TIER_ORDER.indexOf(item.tier)) * 10 + (def.id === 'bigPotion' ? 1 : 0) + (item.sockets?.length ?? 0) * 2;
}

/** Weapons first, then armor, potions, gems, arrows and monster materials. */
const KIND_ORDER = ['melee', 'ranged', 'magic', 'armor', 'potion', 'gem', 'ammo', 'material'];

/** A sorted copy of the items; equal items keep their order. 'none' keeps the order they came in. */
export function sortItems(items: Item[], mode: SortMode): Item[] {
  const list = [...items];
  const name = (it: Item) => defOf(it).name;
  const kind = (it: Item) => KIND_ORDER.indexOf(defOf(it).kind);
  if (mode === 'rarity') list.sort((a, b) => rarityScore(b) - rarityScore(a) || kind(a) - kind(b) || name(a).localeCompare(name(b), 'de'));
  if (mode === 'kind') list.sort((a, b) => kind(a) - kind(b) || rarityScore(b) - rarityScore(a) || name(a).localeCompare(name(b), 'de'));
  if (mode === 'name') list.sort((a, b) => name(a).localeCompare(name(b), 'de') || rarityScore(b) - rarityScore(a));
  return list;
}

/** Highest first row the list can scroll to, so the last row stays at the bottom. */
export function maxScroll(count: number, columns: number, rows: number): number {
  return Math.max(0, Math.ceil(count / columns) - rows);
}

/** Keeps the scroll position (in rows) inside the list. */
export function clampScroll(scroll: number, count: number, columns: number, rows: number): number {
  return Math.max(0, Math.min(maxScroll(count, columns, rows), Math.round(scroll)));
}

/** Indices of the items that are visible at this scroll position. */
export function visibleRange(scroll: number, count: number, columns: number, rows: number): { from: number; to: number } {
  const from = Math.min(count, scroll * columns);
  return { from, to: Math.min(count, from + columns * rows) };
}
