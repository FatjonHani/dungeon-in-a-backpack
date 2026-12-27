/** The title menu: which entries it has and how the selection moves with the arrow keys. */
export type MenuEntry = 'new' | 'continue' | 'settings';

/** With a save game, "Weiterspielen" comes first and is selected, so Enter never starts over by accident. "Einstellungen" is always last. */
export function titleMenu(hasSave: boolean): MenuEntry[] {
  return hasSave ? ['continue', 'new', 'settings'] : ['new', 'settings'];
}

/** Moves the selection up (-1) or down (+1) and wraps around at the ends. */
export function moveSelection(index: number, delta: number, count: number): number {
  if (count <= 0) return 0;
  return (((index + delta) % count) + count) % count;
}

export const MENU_LABELS: Record<MenuEntry, string> = { new: 'Neues Spiel', continue: 'Weiterspielen', settings: 'Einstellungen' };

/** A rectangle on screen in game pixels. */
export type Box = { x: number; y: number; w: number; h: number };

export function inBox(box: Box, x: number, y: number): boolean {
  return x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h;
}

/**
 * Which row of a list the mouse is over: rows start at `top`, are `step` pixels apart and `height`
 * pixels tall, between `left` and `left + width`. -1 when the mouse is over no row.
 */
export function rowAt(x: number, y: number, list: { left: number; width: number; top: number; step: number; height: number; count: number }): number {
  if (x < list.left || x >= list.left + list.width || y < list.top) return -1;
  const i = Math.floor((y - list.top) / list.step);
  if (i >= list.count || y - list.top - i * list.step >= list.height) return -1;
  return i;
}

/** The title menu rows: centered, ten pixels apart, the last one at y = 200 (text baseline). */
export function titleRows(count: number): { top: number; step: number } {
  return { top: 200 - (count - 1) * 10, step: 10 };
}

/** Value of a ten-segment volume bar where the mouse clicks: 0.1 for the first segment up to 1. */
export function barValue(x: number, left: number, segments: number, segmentWidth: number): number {
  const i = Math.floor((x - left) / segmentWidth);
  if (i < 0) return 0;
  return Math.min(segments, i + 1) / segments;
}
