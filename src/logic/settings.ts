/**
 * Player settings: volume of everything, the music and the sound effects, screen shake and damage
 * numbers. Pure rules (changing a value, the labels, loading a saved copy), so they are testable.
 */
export type Settings = { master: number; music: number; effects: number; shake: boolean; numbers: boolean };
export type SettingKey = keyof Settings;

export const DEFAULT_SETTINGS: Settings = { master: 1, music: 1, effects: 1, shake: true, numbers: true };
export type SettingRow = SettingKey | 'display' | 'back';
/** Rows of the settings window, top to bottom; the last row leaves the window. */
export const SETTING_ROWS: SettingRow[] = ['master', 'music', 'effects', 'shake', 'numbers', 'display', 'back'];
export const SETTING_LABELS: Record<SettingRow, string> = {
  master: 'Lautstärke',
  music: 'Musik',
  effects: 'Effekte',
  shake: 'Bildschirmwackeln',
  numbers: 'Schadenszahlen',
  display: 'Anzeige',
  back: 'Zurück',
};
/** One step of a volume slider. */
export const VOLUME_STEP = 0.1;

/** Left (-1) or right (+1) on a row: volumes move by one step between 0 and 1, switches flip. */
export function changeSetting(settings: Settings, key: SettingKey, delta: number): Settings {
  const value = settings[key];
  if (typeof value === 'boolean') return { ...settings, [key]: !value };
  const next = Math.round(Math.min(1, Math.max(0, value + delta * VOLUME_STEP)) * 10) / 10;
  return { ...settings, [key]: next };
}

/** What a row shows on the right: a percentage or An/Aus. */
export function settingText(settings: Settings, key: SettingKey): string {
  const value = settings[key];
  if (typeof value === 'boolean') return value ? 'An' : 'Aus';
  return `${Math.round(value * 100)}%`;
}

/** Turns saved data into settings; anything missing or broken falls back to the default. */
export function parseSettings(raw: unknown, oldVolume?: number): Settings {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const volume = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, Math.round(v * 10) / 10)) : fallback);
  const flag = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
  // the old N key only knew one volume: keep it as the main volume
  const master = volume(data.master, volume(oldVolume, DEFAULT_SETTINGS.master));
  return {
    master,
    music: volume(data.music, DEFAULT_SETTINGS.music),
    effects: volume(data.effects, DEFAULT_SETTINGS.effects),
    shake: flag(data.shake, DEFAULT_SETTINGS.shake),
    numbers: flag(data.numbers, DEFAULT_SETTINGS.numbers),
  };
}

/**
 * Full screen or window: the browser decides (it needs a click or key press and Esc always leaves
 * full screen), so this is not saved with the settings.
 */
export function displayText(fullscreen: boolean): string {
  return fullscreen ? 'Vollbild' : 'Fenster';
}
