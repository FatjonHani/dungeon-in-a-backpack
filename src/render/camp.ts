/**
 * Pure pixel helpers for the campfire (rest spot inside a floor) and the portal home after a boss.
 * Every function returns pixels relative to the foot point of the prop, so they can be tested
 * without a canvas.
 */

export type Pixel = { x: number; y: number; c: string };

/** Ring of stones and two crossed logs, drawn once per frame under the flames. */
export const CAMPFIRE_BASE: Pixel[] = (() => {
  const px: Pixel[] = [];
  // stones: an oval ring with a light top edge
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = Math.round(Math.cos(a) * 7), y = Math.round(Math.sin(a) * 2.5) - 2;
    px.push({ x, y, c: '#4a4658' }, { x: x + 1, y, c: '#4a4658' }, { x, y: y - 1, c: '#8a86a0' });
  }
  // two crossed logs with bark and a bright cut end
  for (let i = -5; i <= 5; i++) {
    const y1 = -1 - Math.round((i + 5) / 4), y2 = -1 - Math.round((5 - i) / 4);
    px.push({ x: i, y: y1, c: '#5a3520' }, { x: i, y: y1 - 1, c: '#8a5a32' });
    px.push({ x: i, y: y2, c: '#4a2a18' }, { x: i, y: y2 - 1, c: '#7a4a28' });
  }
  px.push({ x: -5, y: -2, c: '#e0b070' }, { x: 5, y: -2, c: '#e0b070' });
  return px;
})();

/** Flame colors from the hot core to the dark tip. */
export const FLAME_RAMP = ['#fffbe0', '#ffe066', '#ffa030', '#ff5a1f', '#b02a14'];

/** Height of one flame column at time t: the middle burns highest, every column flickers on its own. */
export function flameHeight(column: number, t: number): number {
  const base = 9 - Math.abs(column) * 1.6;
  const flicker = Math.sin(t * 11 + column * 2.3) * 1.4 + Math.sin(t * 17 + column * 5.1) * 0.8;
  return Math.max(1, Math.round(base + flicker));
}

/** The flames of the campfire at time t, hot and bright at the bottom, red at the tips. */
export function campfireFlame(t: number): Pixel[] {
  const px: Pixel[] = [];
  for (let col = -4; col <= 4; col++) {
    const h = flameHeight(col, t);
    // flames lean a little with a slow draught
    const lean = Math.sin(t * 2 + col * 0.4) * 0.12;
    for (let k = 0; k < h; k++) {
      const shade = Math.min(FLAME_RAMP.length - 1, Math.floor((k / h) * FLAME_RAMP.length + Math.abs(col) * 0.35));
      px.push({ x: col + Math.round(lean * k), y: -3 - k, c: FLAME_RAMP[shade] });
    }
  }
  return px;
}

/** Portal colors: deep violet edge, bright magenta, cyan sparks and a white core. */
export const PORTAL_RAMP = ['#3a1670', '#8a3cff', '#d27bff', '#7ff3ff', '#ffffff'];

/** The portal at time t: an upright oval of swirling pixel arms around a pale core. */
export function portalPixels(t: number): Pixel[] {
  const px: Pixel[] = [];
  const rx = 8, ry = 12, cy = -13;
  // edge ring: dark outer rim and a bright inner rim that brightens where the swirl passes
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const glow = 0.5 + 0.5 * Math.sin(a * 3 - t * 5);
    px.push({ x: Math.round(Math.cos(a) * (rx + 1)), y: cy + Math.round(Math.sin(a) * (ry + 1)), c: PORTAL_RAMP[0] });
    px.push({ x: Math.round(Math.cos(a) * rx), y: cy + Math.round(Math.sin(a) * ry), c: PORTAL_RAMP[glow > 0.7 ? 2 : 1] });
  }
  // three spiral arms turning inwards
  for (let arm = 0; arm < 3; arm++) {
    for (let k = 0; k < 14; k++) {
      const r = 1 - k / 14;
      const a = t * 3 + arm * ((Math.PI * 2) / 3) + k * 0.45;
      const c = k > 10 ? PORTAL_RAMP[4] : k > 6 ? PORTAL_RAMP[3] : PORTAL_RAMP[2];
      px.push({ x: Math.round(Math.cos(a) * rx * 0.85 * r), y: cy + Math.round(Math.sin(a) * ry * 0.85 * r), c });
    }
  }
  return px;
}

/** The smith's anvil with a glowing blade on it; `heat` (0..1) makes the blade glow brighter. */
export function anvilPixels(heat: number): Pixel[] {
  const px: Pixel[] = [];
  const row = (y: number, x0: number, x1: number, c: string) => { for (let x = x0; x <= x1; x++) px.push({ x, y, c }); };
  // wooden block
  row(-1, -4, 4, '#4a2a18'); row(-2, -4, 4, '#6a4026'); row(-3, -4, 4, '#7a4a28');
  // anvil: foot, waist, body with a horn to the left and a light top edge
  row(-4, -5, 5, '#3a3a4e'); row(-5, -3, 3, '#4a4a60'); row(-6, -2, 2, '#4a4a60');
  row(-7, -6, 5, '#5a5a74'); row(-8, -8, 6, '#6a6a88'); row(-9, -7, 6, '#9a9ab8');
  // the hot blade: white at the core, orange at the ends
  const hot = heat > 0.6 ? '#fffbe0' : '#ffe066';
  row(-10, -3, 3, '#ff8a3d'); row(-10, -1, 1, hot);
  return px;
}

/**
 * The workbench in the camp: a wooden table with legs, a vise on the left, a hammer and a saw on top
 * and a small glowing ember pot on the right. `t` makes the ember breathe and lets a spark jump.
 */
export function workbenchPixels(t: number): Pixel[] {
  const px: Pixel[] = [];
  const row = (y: number, x0: number, x1: number, c: string) => { for (let x = x0; x <= x1; x++) px.push({ x, y, c }); };
  // legs with a cross bar and a dark foot
  for (const lx of [-7, 6]) { for (let y = -1; y >= -6; y--) px.push({ x: lx, y, c: '#5a3520' }, { x: lx + 1, y, c: '#4a2a18' }); }
  row(-3, -6, 5, '#4a2a18');
  // the plank top: dark edge, wood with a grain line and a light front edge
  row(-7, -9, 9, '#4a2a18'); row(-8, -9, 9, '#8a5a32'); row(-9, -9, 9, '#a06a3a'); row(-10, -8, 8, '#c08a50');
  for (const gx of [-5, 0, 4]) px.push({ x: gx, y: -9, c: '#7a4a28' });
  // the vise on the left: grey jaws and a handle
  row(-11, -9, -6, '#5a5a74'); row(-12, -9, -8, '#9a9ab8'); row(-12, -6, -6, '#9a9ab8'); px.push({ x: -10, y: -11, c: '#c9cfdd' }, { x: -11, y: -11, c: '#c9cfdd' });
  // a hammer lying across the plank
  row(-11, -3, 1, '#7a4a28'); row(-12, 1, 3, '#6a6a88'); row(-13, 1, 3, '#9a9ab8'); row(-11, 2, 2, '#5a5a74');
  // a saw leaning at the back
  for (let k = 0; k < 5; k++) px.push({ x: -4 + k, y: -12 - Math.floor(k / 2), c: k % 2 ? '#c9cfdd' : '#9a9ab8' });
  // the ember pot: a dark pot with coals that breathe
  const glow = 0.5 + 0.5 * Math.sin(t * 3);
  row(-11, 5, 8, '#3a3a4e'); row(-12, 5, 8, '#4a4a60');
  row(-13, 6, 7, glow > 0.55 ? '#ffe066' : '#ffa030'); px.push({ x: 5, y: -13, c: '#ff5a1f' }, { x: 8, y: -13, c: '#ff5a1f' });
  // a spark that jumps from the coals once per second
  const phase = (t * 1.1) % 1;
  if (phase < 0.45) px.push({ x: 6 + Math.round(Math.sin(t * 7) * 2), y: -14 - Math.round(phase * 10), c: phase < 0.2 ? '#fffbe0' : '#ffd166' });
  return px;
}
