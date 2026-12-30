import type { Ramp } from '../logic/items';

function hex(color: string): [number, number, number] {
  const n = parseInt(color.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Repaints the metal pixels of RGBA sprite data with a colour ramp.
 * Metal means: not transparent, not the dark outline and not warm (plumes, skin, gold buckles and wood stay).
 * Rows above `split` use `top`, the rest use `bottom`; a null ramp keeps the original colours.
 */
export function recolorMetal(data: Uint8ClampedArray, width: number, top: Ramp | null, bottom: Ramp | null, split: number): void {
  recolorBands(data, width, [{ from: 0, ramp: top }, { from: split, ramp: bottom }]);
}

/** A band of rows starting at row `from` that gets one ramp (null keeps the original colours). */
export type Band = { from: number; ramp: Ramp | null };

/** The band a row falls into: the last band whose start is at or above the row. */
export function bandIndex(bands: Band[], row: number): number {
  let index = 0;
  for (let k = 0; k < bands.length; k++) if (row >= bands[k].from) index = k;
  return index;
}

/** Like `recolorMetal`, but with any number of bands from top to bottom (used for the knight's four armor parts). */
export function recolorBands(data: Uint8ClampedArray, width: number, bands: Band[]): void {
  const ramps = bands.map((band) => (band.ramp ? band.ramp.map(hex) : null));
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (data[i + 3] === 0) continue;
    const ramp = ramps[bandIndex(bands, Math.floor(i / 4 / width))];
    if (!ramp) continue;
    const light = (r + g + b) / 765;
    if (light < 0.2 || r > b + 30) continue;
    const t = Math.min(1, (light - 0.2) / 0.75);
    const [from, to, k] = t < 0.5 ? [ramp[0], ramp[1], t * 2] : [ramp[1], ramp[2], (t - 0.5) * 2];
    for (let c = 0; c < 3; c++) data[i + c] = Math.round(from[c] + (to[c] - from[c]) * k);
  }
}

/** The lowest row of RGBA sprite data with a painted pixel (the knight's feet), or -1 when it is empty. */
export function lowestRow(data: Uint8ClampedArray, width: number): number {
  for (let i = data.length - 4; i >= 0; i -= 4) if (data[i + 3] !== 0) return Math.floor(i / 4 / width);
  return -1;
}
