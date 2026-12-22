/**
 * How each biome looks: color wash over floor and walls, the color of the darkness, light colors,
 * floor and wall details and the ambient particles (snow in the ice cave, embers in the lava pit).
 * Pure helpers, so the rules are testable without a browser.
 */
import type { BiomeId } from '../logic/biome';
import type { Flame } from '../logic/decor';

export type BiomeLook = {
  /** Multiplied over floor and walls (white keeps the stone colors). */
  tint: string;
  /** Added on top with 'screen', lifts the shadows into the biome color. */
  lift: string;
  /** Color of the darkness between the lights, as r, g, b. */
  dark: [number, number, number];
  playerLight: string;
  torchLight: string;
  dust: string;
  /** Light shafts from the ceiling, as r, g, b. */
  shaft: [number, number, number];
  ambient: 'none' | 'snow' | 'embers';
  /** Wall fountains: none, frozen blue water or flowing red lava. */
  fountain: 'none' | 'blue' | 'red';
};

export const BIOME_LOOKS: Record<BiomeId, BiomeLook> = {
  stone: { tint: '#ffffff', lift: '#000000', dark: [4, 2, 12], playerLight: '#ffe3b0', torchLight: '#ff8a3d', dust: '#d8d0ff', shaft: [190, 220, 255], ambient: 'none', fountain: 'none' },
  ice: { tint: '#9cc8ff', lift: '#0e2a4c', dark: [2, 8, 22], playerLight: '#e6f4ff', torchLight: '#ff9a4d', dust: '#e8f6ff', shaft: [200, 235, 255], ambient: 'snow', fountain: 'blue' },
  lava: { tint: '#ff9f86', lift: '#2a0a04', dark: [16, 3, 2], playerLight: '#ffd2a0', torchLight: '#ff6a1f', dust: '#ffb27a', shaft: [255, 150, 90], ambient: 'embers', fountain: 'red' },
};

function mix(x: number, y: number, salt: number): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return Math.abs(h ^ (h >>> 16));
}

/** Glowing lava cracks in the floor of the lava pit: about one open floor tile in eleven, never at walls. */
export function hasLavaCrack(tx: number, ty: number, nearWall: boolean): boolean {
  return !nearWall && mix(tx, ty, 23) % 11 === 0;
}

/** Lava cracks glow and dim slowly, out of sync with each other; always between 0.45 and 1. */
export function lavaGlow(time: number, tx: number, ty: number): number {
  const phase = (mix(tx, ty, 29) % 628) / 100;
  return 0.725 + 0.275 * (0.7 * Math.sin(time * 1.1 + phase) + 0.3 * Math.sin(time * 3.7 + phase * 2));
}

/** Pixels of a lava crack in a 12x9 box: [x, y, heat] with heat 0 (dark rim) to 2 (white hot core). */
export const LAVA_CRACK: Array<[number, number, 0 | 1 | 2]> = [
  [0, 1, 0], [1, 1, 1], [2, 2, 1], [3, 2, 2], [4, 3, 2], [5, 3, 1], [5, 4, 2], [6, 4, 2], [7, 5, 1], [8, 5, 2],
  [9, 6, 1], [10, 7, 0], [4, 2, 0], [6, 5, 0], [3, 3, 0], [8, 6, 0], [2, 1, 0], [6, 3, 1], [7, 4, 0], [9, 5, 0],
];
export const LAVA_COLORS: [string, string, string] = ['#5a1206', '#ff5a1f', '#fff0a0'];

/**
 * Frost on the floor of the ice cave, thicker at the foot of walls: the index of a frost pattern, or -1.
 * Patterns: a frost patch, a snow flake and a glassy streak of ice.
 */
export function frostAt(tx: number, ty: number, nearWall: boolean): number {
  const h = mix(tx, ty, 31);
  if (h % 100 >= (nearWall ? 40 : 9)) return -1;
  return nearWall ? 0 : (h >>> 8) % FROST.length;
}
/** Frost patterns as [x, y, shade] (0 dark, 1 mid, 2 bright), each inside a 12x8 box. */
export const FROST: Array<Array<[number, number, 0 | 1 | 2]>> = [
  [[1, 3, 1], [2, 3, 2], [3, 2, 1], [3, 4, 0], [4, 3, 2], [5, 3, 1], [6, 2, 2], [7, 3, 1], [8, 4, 0], [8, 2, 1], [9, 3, 2], [10, 3, 1], [5, 4, 0], [2, 4, 0]],
  [[4, 1, 1], [4, 2, 2], [4, 3, 2], [4, 4, 2], [4, 5, 1], [2, 3, 1], [3, 3, 2], [5, 3, 2], [6, 3, 1], [3, 2, 0], [5, 4, 0], [5, 2, 0], [3, 4, 0], [4, 0, 0], [4, 6, 0]],
  [[0, 6, 0], [1, 5, 1], [2, 5, 1], [3, 4, 2], [4, 4, 1], [5, 3, 2], [6, 3, 1], [7, 2, 2], [8, 2, 1], [9, 1, 1], [10, 1, 0], [3, 6, 0], [5, 5, 1], [7, 4, 0]],
];
export const FROST_COLORS: [string, string, string] = ['#4a7fae', '#a9dcff', '#f2fbff'];

/**
 * Icicles hanging from a wall face into the room: [x offset in the tile, length]. Some walls have none,
 * the lengths are fixed per tile, so they never flicker.
 */
export function icicles(tx: number, ty: number): Array<[number, number]> {
  const h = mix(tx, ty, 37);
  if (h % 3 === 0) return [];
  const out: Array<[number, number]> = [];
  for (let i = 0; i < 4; i++) {
    const r = (h >>> (i * 5)) & 31;
    if (r < 12) continue;
    out.push([1 + i * 4 + (r & 1), 2 + (r % 4)]);
  }
  return out;
}

/** Glowing seams of magma in the wall faces of the lava pit, about one wall in five. */
export function hasMagmaSeam(tx: number, ty: number): boolean {
  return mix(tx, ty, 41) % 5 === 0;
}

/** A fountain sits in about one wall face in twelve, never in a torch column (tx % 3 === 1). */
export function hasFountain(tx: number, ty: number, floor: number): boolean {
  return tx % 3 !== 1 && mix(tx, ty, 43 + floor) % 12 === 0;
}

/** Number of ambient particles on screen. */
export const AMBIENT_COUNT = { none: 0, snow: 70, embers: 46 } as const;

/**
 * Screen position of one ambient particle; positions wrap around the screen. Snow falls and sways,
 * embers rise, wobble and flicker. `size` is 1 or 2, `alpha` how bright it is (0..1), `hot` (embers
 * only) picks the color from 0 dark red to 2 yellow.
 */
export function ambientSpeck(kind: 'snow' | 'embers', i: number, time: number, camX: number, camY: number, w: number, h: number): { x: number; y: number; size: 1 | 2; alpha: number; hot: number } {
  const s = mix(i, kind === 'snow' ? 1 : 2, 47);
  const phase = (s % 628) / 100;
  const speed = 0.6 + ((s >>> 9) % 100) / 100; // 0.6 .. 1.6
  const near = speed > 1.25;
  const parallax = near ? 1.15 : 0.8;
  const baseX = s % 997, baseY = (s >>> 11) % 991;
  const wrap = (v: number, m: number) => ((v % m) + m) % m;
  if (kind === 'snow') {
    const x = baseX - camX * parallax + Math.sin(time * 0.9 * speed + phase) * 7 + time * 4;
    const y = baseY - camY * parallax + time * 16 * speed;
    return { x: wrap(x, w), y: wrap(y, h), size: near ? 2 : 1, alpha: 0.35 + 0.35 * (speed - 0.6), hot: 0 };
  }
  const x = baseX - camX * parallax + Math.sin(time * 1.6 * speed + phase) * 4;
  const y = baseY - camY * parallax - time * 18 * speed;
  const flicker = 0.55 + 0.45 * Math.sin(time * 7 * speed + phase * 5);
  return { x: wrap(x, w), y: wrap(y, h), size: near ? 2 : 1, alpha: Math.max(0, flicker) * 0.85, hot: Math.min(2, Math.floor(flicker * 3)) };
}
export const EMBER_COLORS: [string, string, string] = ['#b02a10', '#ff7a2a', '#ffe27a'];

/**
 * Torch flames per floor (see `flameForFloor`): warm keeps the biome's own torch light, witch fire
 * burns toxic green, spirit fire violet. Colors: light, outer flame, inner flame, white core.
 */
export const FLAME_LOOKS: Record<Flame, { light: string | null; outer: string; inner: string; core: string }> = {
  warm: { light: null, outer: '#ff5a1f', inner: '#ffc23d', core: '#fff4b0' },
  witch: { light: '#5fc987', outer: '#1fa64a', inner: '#7dff9a', core: '#e6ffe0' },
  spirit: { light: '#9a7ae0', outer: '#6a2fd0', inner: '#c49aff', core: '#f4e8ff' },
};

/** The torch light of a floor: the biome's warm light or the floor's colored flame. */
export function torchLight(look: BiomeLook, flame: Flame): string {
  return FLAME_LOOKS[flame].light ?? look.torchLight;
}
