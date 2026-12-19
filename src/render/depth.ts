/**
 * Depth for the 2D dungeon: soft shadows under walls and characters, small floor details, dust that
 * drifts in layers at different speeds (parallax) and slanted light shafts from cracks in the ceiling.
 * Pure helpers, so the rules are testable without a browser.
 */

export type FloorDetailKind = 'crack' | 'pebbles' | 'moss' | 'bone';
/** One pixel of a detail: offset inside the tile and palette index (0 dark, 1 mid, 2 light). */
export type DetailPixel = [number, number, 0 | 1 | 2];
export type FloorDetail = { kind: FloorDetailKind; dx: number; dy: number; flip: boolean };

/** Palette per detail: dark, mid, light. Dark stone tones, moss in muted green. */
export const DETAIL_COLORS: Record<FloorDetailKind, [string, string, string]> = {
  crack: ['#120e18', '#1d1726', '#4a4058'],
  pebbles: ['#16121e', '#4b4458', '#6e6680'],
  moss: ['#16301e', '#2e5a2c', '#4f8a3a'],
  bone: ['#1e1a24', '#6e6758', '#968e7a'],
};

/** Hand placed pixel patterns, each fits in a 10x8 box so it sits inside one 16 pixel tile. */
export const DETAIL_PIXELS: Record<FloorDetailKind, DetailPixel[]> = {
  crack: [[0, 0, 0], [1, 1, 0], [2, 1, 0], [3, 2, 0], [4, 3, 0], [4, 4, 0], [5, 4, 0], [6, 5, 0], [3, 3, 1], [5, 3, 2], [7, 6, 0], [2, 2, 1], [6, 4, 1], [8, 6, 1]],
  pebbles: [[1, 2, 1], [2, 2, 2], [1, 3, 0], [2, 3, 0], [5, 4, 1], [5, 5, 0], [7, 1, 2], [7, 2, 0], [8, 5, 1]],
  moss: [[2, 5, 1], [3, 5, 2], [4, 5, 1], [1, 6, 0], [2, 6, 1], [3, 6, 1], [4, 6, 2], [5, 6, 1], [6, 6, 0], [3, 4, 1], [5, 5, 0], [7, 6, 1], [8, 6, 0]],
  bone: [[1, 3, 2], [2, 3, 1], [3, 3, 1], [4, 3, 1], [5, 3, 2], [0, 2, 2], [0, 4, 2], [6, 2, 2], [6, 4, 2], [2, 4, 0], [3, 4, 0], [4, 4, 0]],
};

function mix(x: number, y: number, salt: number): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return Math.abs(h ^ (h >>> 16));
}

/**
 * The detail on a floor tile, or null. About one tile in five gets one. Moss grows only at the foot of
 * walls, where it is damp; bones are rare.
 */
export function floorDetail(tx: number, ty: number, nearWall: boolean): FloorDetail | null {
  const h = mix(tx, ty, 7);
  if (h % 100 >= (nearWall ? 34 : 18)) return null;
  const r = (h >>> 8) % 100;
  const kind: FloorDetailKind = nearWall && r < 45 ? 'moss' : r < 8 ? 'bone' : r < 58 ? 'crack' : 'pebbles';
  return { kind, dx: 1 + ((h >>> 4) % 5), dy: kind === 'moss' ? -3 : 1 + ((h >>> 12) % 7), flip: ((h >>> 20) & 1) === 1 };
}

/** A soft shadow band on the floor: rectangle inside the tile and its darkness. */
export type ShadeBand = { x: number; y: number; w: number; h: number; alpha: number };

/**
 * Ambient occlusion on a floor tile from its wall neighbours: walls throw a deep shadow down onto the
 * floor in front of them and a thin one sideways. The shadow fades out in steps, like pixel art.
 */
export function wallShade(north: boolean, west: boolean, east: boolean): ShadeBand[] {
  const bands: ShadeBand[] = [];
  if (north) [0.66, 0.5, 0.36, 0.25, 0.15, 0.07].forEach((alpha, i) => bands.push({ x: 0, y: i * 2, w: 16, h: 2, alpha }));
  if (west) [0.42, 0.26, 0.12].forEach((alpha, i) => bands.push({ x: i, y: 0, w: 1, h: 16, alpha }));
  if (east) [0.42, 0.26, 0.12].forEach((alpha, i) => bands.push({ x: 15 - i, y: 0, w: 1, h: 16, alpha }));
  return bands;
}

/** Size of the soft shadow under a sprite: wider sprites throw wider shadows, height lifts it off the floor. */
export function shadowSize(spriteWidth: number, lift = 0): { rx: number; ry: number; alpha: number } {
  const k = 1 / (1 + Math.max(0, lift) / 8);
  const rx = Math.max(3, Math.round(spriteWidth * 0.38)) * k;
  return { rx, ry: Math.max(1.5, rx * 0.4), alpha: 0.42 * k };
}

/** Dust layers from far to near: far dust moves slowly with the camera, near dust fast and is bigger. */
export const DUST_LAYERS = [
  { parallax: 0.35, count: 26, size: 1, alpha: 0.18, drift: 2 },
  { parallax: 0.7, count: 18, size: 1, alpha: 0.3, drift: 4 },
  { parallax: 1.3, count: 9, size: 2, alpha: 0.22, drift: 7 },
];

/** Screen position and brightness of one dust speck; positions wrap around the screen. */
export function dustSpeck(layer: number, i: number, time: number, camX: number, camY: number, w: number, h: number): { x: number; y: number; alpha: number } {
  const L = DUST_LAYERS[layer];
  const s = mix(i, layer, 3);
  const baseX = s % 1000, baseY = (s >>> 10) % 1000;
  const phase = (s % 628) / 100;
  const x = baseX - camX * L.parallax + Math.sin(time * 0.3 + phase) * 6 + time * L.drift;
  const y = baseY - camY * L.parallax + Math.cos(time * 0.23 + phase) * 4 - time * L.drift * 0.4;
  const wrap = (v: number, m: number) => ((v % m) + m) % m;
  const twinkle = 0.6 + 0.4 * Math.sin(time * 1.7 + phase * 3);
  return { x: wrap(x, w), y: wrap(y, h), alpha: L.alpha * twinkle };
}

/** Light shafts fall through cracks in the ceiling onto floor tiles right below a wall, about one in 14. */
export function hasShaft(tx: number, ty: number, floor: number): boolean {
  return mix(tx, ty, 11 + floor) % 14 === 0;
}

/** Shafts breathe slowly, as if clouds passed far above; always between 0.35 and 1. */
export function shaftStrength(time: number, tx: number, ty: number): number {
  const phase = (mix(tx, ty, 5) % 628) / 100;
  return 0.675 + 0.325 * (0.6 * Math.sin(time * 0.5 + phase) + 0.4 * Math.sin(time * 1.3 + phase * 2));
}
