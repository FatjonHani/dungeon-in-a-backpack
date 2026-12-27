import { describe, expect, it } from 'vitest';
import { changeSetting, DEFAULT_SETTINGS, displayText, parseSettings, SETTING_LABELS, SETTING_ROWS, settingText } from '../src/logic/settings';

describe('settings', () => {
  it('starts with full volume, shake and damage numbers on', () => {
    expect(DEFAULT_SETTINGS).toEqual({ master: 1, music: 1, effects: 1, shake: true, numbers: true });
  });

  it('has a German label for every row and ends with Zurück', () => {
    for (const row of SETTING_ROWS) expect(SETTING_LABELS[row]).toBeTruthy();
    expect(SETTING_ROWS[SETTING_ROWS.length - 1]).toBe('back');
    expect(SETTING_LABELS.music).toBe('Musik');
  });

  it('moves volumes in steps of ten percent between 0 and 100', () => {
    let s = DEFAULT_SETTINGS;
    s = changeSetting(s, 'music', -1);
    expect(s.music).toBe(0.9);
    for (let i = 0; i < 20; i++) s = changeSetting(s, 'music', -1);
    expect(s.music).toBe(0);
    s = changeSetting(s, 'music', 1);
    expect(s.music).toBe(0.1);
    expect(changeSetting(DEFAULT_SETTINGS, 'master', 1).master).toBe(1);
    // the other values stay untouched
    expect(s.effects).toBe(1);
  });

  it('flips switches in both directions', () => {
    const off = changeSetting(DEFAULT_SETTINGS, 'shake', 1);
    expect(off.shake).toBe(false);
    expect(changeSetting(off, 'shake', -1).shake).toBe(true);
  });

  it('has a row for full screen or window that is not saved', () => {
    expect(SETTING_ROWS).toContain('display');
    expect(displayText(true)).toBe('Vollbild');
    expect(displayText(false)).toBe('Fenster');
    expect(Object.keys(DEFAULT_SETTINGS)).not.toContain('display');
  });

  it('shows percentages and An/Aus', () => {
    expect(settingText({ ...DEFAULT_SETTINGS, effects: 0.3 }, 'effects')).toBe('30%');
    expect(settingText({ ...DEFAULT_SETTINGS, numbers: false }, 'numbers')).toBe('Aus');
    expect(settingText(DEFAULT_SETTINGS, 'shake')).toBe('An');
  });

  it('loads saved settings and repairs broken ones', () => {
    expect(parseSettings({ master: 0.5, music: 0.2, effects: 0.8, shake: false, numbers: false })).toEqual({ master: 0.5, music: 0.2, effects: 0.8, shake: false, numbers: false });
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('nonsense')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ master: 7, music: -1, effects: 'loud', shake: 1 })).toEqual({ ...DEFAULT_SETTINGS, master: 1, music: 0 });
  });

  it('keeps the volume of the old N key as the main volume', () => {
    expect(parseSettings(null, 0.5).master).toBe(0.5);
    expect(parseSettings(null, 0).master).toBe(0);
    expect(parseSettings({ master: 0.7 }, 0).master).toBe(0.7);
    expect(parseSettings(null, Number.NaN).master).toBe(1);
  });
});
