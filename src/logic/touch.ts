/**
 * Touch controls for phones: where the buttons sit (in the game's 384×216 pixels),
 * which control a finger hits and how the move stick turns a finger into a direction.
 */

export const TOUCH_W = 384;
export const TOUCH_H = 216;

export type Circle = { x: number; y: number; r: number };
export type Box = { x: number; y: number; w: number; h: number };

export type TouchControl = 'stick' | 'attack' | 'dash' | 'action' | 'bag' | 'settings' | 'map' | `slot${number}`;

/** How far the stick knob can move away from where the finger landed, and the dead zone in the middle. */
export const STICK = { radius: 24, dead: 4, home: { x: 52, y: 160 } };

export const TOUCH_BUTTONS = {
  attack: { x: TOUCH_W - 42, y: TOUCH_H - 46, r: 20 },
  dash: { x: TOUCH_W - 88, y: TOUCH_H - 24, r: 13 },
  action: { x: TOUCH_W - 86, y: TOUCH_H - 74, r: 12 },
  bag: { x: TOUCH_W - 20, y: 90, r: 12 },
  settings: { x: TOUCH_W - 48, y: 90, r: 10 },
} satisfies Record<string, Circle>;

/** The minimap in the top right corner opens the big map. */
export const MINIMAP_BOX: Box = { x: TOUCH_W - 70, y: 22, w: 70, h: 50 };
/** Left part of the screen where a finger starts the move stick. */
export const STICK_ZONE: Box = { x: 0, y: 60, w: 132, h: TOUCH_H - 60 };
/** A "back" button in the top right corner of the map, the smith and the gate. */
export const BACK_BOX: Box = { x: TOUCH_W - 26, y: 2, w: 24, h: 18 };

/** Hotbar slot rectangles, the same as the HUD draws them. */
export function hotbarSlots(count: number): Box[] {
  const bx = TOUCH_W / 2 - (count * 22) / 2;
  return Array.from({ length: count }, (_, i) => ({ x: bx + i * 22, y: TOUCH_H - 24, w: 20, h: 20 }));
}

export function inCircle(c: Circle, x: number, y: number, extra = 4): boolean {
  return Math.hypot(x - c.x, y - c.y) <= c.r + extra;
}

export function inRect(b: Box, x: number, y: number): boolean {
  return x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
}

/** Which control a finger that just touched the screen hits while exploring (null: none, the touch acts like a mouse click). */
export function controlAt(x: number, y: number, slots = 5): TouchControl | null {
  for (const name of ['attack', 'dash', 'action', 'bag', 'settings'] as const) if (inCircle(TOUCH_BUTTONS[name], x, y)) return name;
  const slot = hotbarSlots(slots).findIndex((b) => inRect(b, x, y));
  if (slot >= 0) return `slot${slot}`;
  if (inRect(MINIMAP_BOX, x, y)) return 'map';
  if (inRect(STICK_ZONE, x, y)) return 'stick';
  return null;
}

/**
 * Direction of the move stick: the finger's offset from where it landed, clamped to the stick radius.
 * Returns the knob position (for drawing) and a direction of length 0 (dead zone) to 1.
 */
export function stickVector(ox: number, oy: number, x: number, y: number): { kx: number; ky: number; dx: number; dy: number } {
  const ddx = x - ox, ddy = y - oy;
  const len = Math.hypot(ddx, ddy);
  const k = len > STICK.radius ? STICK.radius / len : 1;
  const kx = ox + ddx * k, ky = oy + ddy * k;
  if (len < STICK.dead) return { kx, ky, dx: 0, dy: 0 };
  const strength = Math.min(1, (len - STICK.dead) / (STICK.radius - STICK.dead));
  return { kx, ky, dx: (ddx / len) * strength, dy: (ddy / len) * strength };
}

/** Auto aim: the closest target within reach, or null. */
export function autoAimTarget<T extends { x: number; y: number }>(px: number, py: number, targets: T[], reach = 150): T | null {
  let best: T | null = null, bestD = reach;
  for (const t of targets) {
    const d = Math.hypot(t.x - px, t.y - py);
    if (d < bestD) { best = t; bestD = d; }
  }
  return best;
}
