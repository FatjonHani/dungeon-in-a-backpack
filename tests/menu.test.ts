import { describe, expect, it } from 'vitest';
import { barValue, inBox, MENU_LABELS, moveSelection, rowAt, titleMenu, titleRows } from '../src/logic/menu';

describe('title menu', () => {
  it('offers a new game and the settings without a save', () => {
    expect(titleMenu(false)).toEqual(['new', 'settings']);
  });

  it('puts continue first when there is a save, so Enter does not start over by accident', () => {
    expect(titleMenu(true)).toEqual(['continue', 'new', 'settings']);
  });

  it('moves with the arrow keys and wraps around at both ends', () => {
    expect(moveSelection(0, 1, 2)).toBe(1);
    expect(moveSelection(1, 1, 2)).toBe(0);
    expect(moveSelection(0, -1, 2)).toBe(1);
    expect(moveSelection(0, -1, 1)).toBe(0);
    expect(moveSelection(3, 0, 0)).toBe(0);
  });

  it('labels every entry in German', () => {
    expect(MENU_LABELS.new).toBe('Neues Spiel');
    expect(MENU_LABELS.continue).toBe('Weiterspielen');
    expect(MENU_LABELS.settings).toBe('Einstellungen');
  });
});

describe('mouse in menus', () => {
  it('finds the row under the mouse and nothing between or beside rows', () => {
    const list = { left: 100, width: 50, top: 20, step: 15, height: 13, count: 3 };
    expect(rowAt(110, 20, list)).toBe(0);
    expect(rowAt(110, 36, list)).toBe(1);
    expect(rowAt(110, 34, list)).toBe(-1); // in the gap below row 0
    expect(rowAt(110, 70, list)).toBe(-1); // below the last row
    expect(rowAt(90, 22, list)).toBe(-1);
    expect(rowAt(150, 22, list)).toBe(-1);
    expect(rowAt(110, 10, list)).toBe(-1);
  });

  it('knows boxes', () => {
    const box = { x: 10, y: 10, w: 5, h: 5 };
    expect(inBox(box, 10, 10)).toBe(true);
    expect(inBox(box, 14.9, 14.9)).toBe(true);
    expect(inBox(box, 15, 12)).toBe(false);
  });

  it('places the title menu so the last entry stays at the same height', () => {
    expect(titleRows(1)).toEqual({ top: 200, step: 10 });
    expect(titleRows(3).top + 2 * titleRows(3).step).toBe(200);
  });

  it('turns a click on a volume bar into a value', () => {
    expect(barValue(100, 100, 10, 5)).toBe(0.1);
    expect(barValue(124, 100, 10, 5)).toBe(0.5);
    expect(barValue(149, 100, 10, 5)).toBe(1);
    expect(barValue(170, 100, 10, 5)).toBe(1);
    expect(barValue(90, 100, 10, 5)).toBe(0);
  });
});
