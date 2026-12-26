import { describe, expect, it } from 'vitest';
import { MENU_LABELS, moveSelection, titleMenu } from '../src/logic/menu';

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
