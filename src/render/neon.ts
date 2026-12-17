/**
 * Pure pixel helpers for neon lettering and crystals: no canvas needed, so they are testable.
 * The title screen turns a text mask into lit, cracked "ruin" letters with these, and the
 * crystal palettes are shared with the dungeon light (crystal blue, ruby red, toxic green).
 */
import { createRng } from '../logic/rng';

/** Colors of one neon letter style, all as '#rrggbb'. */
export type NeonPalette = {
  top: string; mid: string; bottom: string;
  highlight: string; shadow: string; outline: string; depth: string; crack: string; glow: string;
};

export const NEON: Record<'crystal' | 'ruby' | 'toxic', NeonPalette> = {
  crystal: { top: '#e8ffff', mid: '#7ff3ff', bottom: '#2c8fbf', highlight: '#ffffff', shadow: '#1d5f8f', outline: '#040a14', depth: '#0e2f4f', crack: '#06182a', glow: '#3fd8ff' },
  ruby: { top: '#ffd0dc', mid: '#ff4d6a', bottom: '#b0183f', highlight: '#fff0f4', shadow: '#7a0f2c', outline: '#12030a', depth: '#4a0a1c', crack: '#2a0410', glow: '#ff2d55' },
  toxic: { top: '#eaffd0', mid: '#9bff5c', bottom: '#2f9e2a', highlight: '#ffffff', shadow: '#1f6a1c', outline: '#041204', depth: '#0f3a12', crack: '#082008', glow: '#7dff3a' },
};

/** Crystal colors from dark to bright: outline, shadow face, lit face, core sparkle. */
export type CrystalRamp = [string, string, string, string];
export const CRYSTALS: Record<'crystal' | 'ruby' | 'toxic', CrystalRamp> = {
  crystal: ['#0b1f3a', '#2c8fbf', '#7ff3ff', '#e8ffff'],
  ruby: ['#2a0614', '#b0183f', '#ff4d6a', '#ffd0dc'],
  toxic: ['#0a2a0c', '#2f9e2a', '#9bff5c', '#eaffd0'],
};

/**
 * Soft breathing light of a crystal cluster (0..1): a slow main wave plus a faster shimmer, shifted
 * by the seed so neighbouring crystals do not pulse in sync.
 */
export function crystalPulse(time: number, seed: number): number {
  const phase = hash(seed) * Math.PI * 2;
  const v = 0.5 + 0.38 * Math.sin(time * 1.7 + phase) + 0.12 * Math.sin(time * 5.3 + phase * 3);
  return Math.max(0, Math.min(1, v));
}

/**
 * Shards of one crystal cluster as [dx, height, width, tilt], tallest first so smaller shards are
 * drawn in front. lean tilts the cluster away from a side wall (-1, 0 or 1).
 */
export function clusterShards(seed: number, size: 1 | 2 | 3, lean: -1 | 0 | 1, small = false): Array<[number, number, number, number]> {
  const rng = createRng(seed);
  const main = small ? 5 + size * 3 : 8 + size * 4;
  const count = size + (small ? 1 : 2);
  const shards: Array<[number, number, number, number]> = [];
  for (let i = 0; i < count; i++) {
    const center = i === 0;
    const dx = center ? 0 : Math.round((i % 2 ? 1 : -1) * (2 + Math.ceil(i / 2) * 3) + lean * 2 + rng.int(-1, 1));
    const height = center ? main : Math.max(3, Math.round(main * (0.35 + rng.next() * 0.4)));
    const width = center ? 5 + size : Math.max(3, Math.min(5 + size, Math.round(height / 2.2)));
    const tilt = lean * 0.16 + dx / 22 + (rng.next() - 0.5) * 0.12;
    shards.push([dx, height, width, Math.round(tilt * 100) / 100]);
  }
  return shards.sort((a, b) => b[1] - a[1]);
}

function hash(n: number): number {
  let h = Math.imul(n | 0, 374761393) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Brightness of one neon letter at a time (0..1). Most letters burn steadily; a "broken" letter
 * stutters in short bursts every few seconds like an old neon tube.
 */
export function letterFlicker(index: number, time: number, broken: boolean): number {
  if (!broken) return 1;
  const period = 4.5 + (index % 3) * 0.7;
  const phase = (time + index * 1.37) % period;
  if (phase > 0.7) return 1;
  return hash(Math.floor(time * 18) + index * 7919) < 0.5 ? 0.25 : 1;
}

/** Pixels of thin branching cracks across a w×h area, walking from the top or bottom edge. */
export function crackPixels(seed: number, w: number, h: number, count: number): Array<[number, number]> {
  const rng = createRng(seed);
  const out: Array<[number, number]> = [];
  const seen = new Set<number>();
  const add = (x: number, y: number): void => {
    if (x < 0 || y < 0 || x >= w || y >= h || seen.has(y * w + x)) return;
    seen.add(y * w + x);
    out.push([x, y]);
  };
  const walk = (x: number, y: number, dir: number, length: number, depth: number): void => {
    for (let i = 0; i < length; i++) {
      add(x, y);
      y += dir;
      x += rng.int(-1, 1);
      if (depth < 1 && rng.chance(0.12)) walk(x, y, dir, Math.floor(length / 2), depth + 1);
    }
  };
  for (let i = 0; i < count; i++) {
    const fromTop = rng.chance(0.5);
    walk(rng.int(0, w - 1), fromTop ? 0 : h - 1, fromTop ? 1 : -1, rng.int(Math.ceil(h * 0.35), Math.ceil(h * 0.7)), 0);
  }
  return out;
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a: string, b: string, k: number): [number, number, number] {
  const x = rgb(a), y = rgb(b);
  return [0, 1, 2].map((i) => Math.round(x[i] + (y[i] - x[i]) * k)) as [number, number, number];
}

export type StyledGlyphs = {
  /** RGBA pixels of the finished letters (same size as the mask). */
  pixels: Uint8ClampedArray;
  /** Lit letter pixels: where glints may sparkle. */
  lit: Array<[number, number]>;
};

/**
 * Turns a text mask (1 = letter pixel) into neon ruin letters: vertical light gradient, a bright top
 * edge, a shadow edge, chipped corners, dark cracks, a 3 pixel stone depth below and a dark outline.
 * textTop and textHeight give the rows the gradient spans. Small text (worn = false) gets no chips
 * or cracks and only 1 pixel of depth so it stays readable.
 */
export function stylizeMask(mask: Uint8Array, w: number, h: number, palette: NeonPalette, seed: number, textTop: number, textHeight: number, worn = true): StyledGlyphs {
  const rng = createRng(seed);
  const m = mask.slice();
  const at = (src: Uint8Array, x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && src[y * w + x] === 1;
  // chip a few edge pixels so the letters look worn
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!at(mask, x, y)) continue;
    const edges = Number(!at(mask, x - 1, y)) + Number(!at(mask, x + 1, y)) + Number(!at(mask, x, y - 1)) + Number(!at(mask, x, y + 1));
    if (worn && edges >= 2 && rng.chance(0.35)) m[y * w + x] = 0;
  }
  const crack = new Uint8Array(w * h);
  if (worn) for (const [x, y] of crackPixels(seed + 1, w, h, Math.max(2, Math.round(w / 14)))) if (at(m, x, y)) crack[y * w + x] = 1;

  const out = new Uint8ClampedArray(w * h * 4);
  const lit: Array<[number, number]> = [];
  const put = (x: number, y: number, c: [number, number, number]): void => {
    const i = (y * w + x) * 4;
    out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = 255;
  };
  const depthColor = rgb(palette.depth), outline = rgb(palette.outline);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (at(m, x, y)) {
      if (crack[y * w + x]) { put(x, y, rgb(palette.crack)); continue; }
      const k = Math.max(0, Math.min(1, (y - textTop) / Math.max(1, textHeight - 1)));
      let color = k < 0.5 ? mix(palette.top, palette.mid, k * 2) : mix(palette.mid, palette.bottom, (k - 0.5) * 2);
      if (!at(m, x, y - 1)) color = rgb(palette.highlight);
      else if (!at(m, x, y + 1)) color = rgb(palette.shadow);
      else if (crack[y * w + x - 1]) color = mix(palette.highlight, palette.mid, 0.4);
      put(x, y, color);
      lit.push([x, y]);
    } else if (at(m, x, y - 1) || (worn && (at(m, x, y - 2) || at(m, x, y - 3)))) {
      put(x, y, depthColor);
    }
  }
  // outline around letters and their depth
  const filled = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) filled[i] = out[i * 4 + 3] ? 1 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (filled[y * w + x]) continue;
    let near = false;
    for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (at(filled, x + dx, y + dy)) { near = true; break; }
    if (near) put(x, y, outline);
  }
  return { pixels: out, lit };
}
