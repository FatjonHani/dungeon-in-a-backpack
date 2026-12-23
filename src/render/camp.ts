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
