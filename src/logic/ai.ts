import { isWalkable, type Dungeon } from './dungeon';
import type { EnemyId } from './combat';

/**
 * Enemy path finding: a flow field from the player's tile. Every walkable tile stores how many
 * steps it is away from the player (walls, columns and crates block). An enemy that cannot see
 * the player walks to the neighbour tile with the smallest number and so finds the way around
 * walls and through doors.
 */
export const UNREACHABLE = -1;

/** Breadth first search from (tx, ty) over walkable tiles, at most `maxSteps` deep. */
export function flowField(d: Dungeon, tx: number, ty: number, maxSteps = 600): Int16Array {
  const field = new Int16Array(d.width * d.height).fill(UNREACHABLE);
  if (!isWalkable(d, tx, ty)) return field;
  const queue = [ty * d.width + tx];
  field[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    const steps = field[i];
    if (steps >= maxSteps) continue;
    const x = i % d.width, y = (i - x) / d.width;
    for (const [dx, dy] of NEIGHBOURS) {
      const nx = x + dx, ny = y + dy;
      const j = ny * d.width + nx;
      if (nx < 0 || ny < 0 || nx >= d.width || ny >= d.height || field[j] !== UNREACHABLE || !isWalkable(d, nx, ny)) continue;
      field[j] = steps + 1;
      queue.push(j);
    }
  }
  return field;
}

const NEIGHBOURS: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Steps from a tile to the player, or UNREACHABLE. */
export function stepsAt(d: Dungeon, field: Int16Array, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= d.width || y >= d.height) return UNREACHABLE;
  return field[y * d.width + x];
}

/** The neighbour tile one step closer to the player, or null when there is none. */
export function nextStep(d: Dungeon, field: Int16Array, x: number, y: number): { x: number; y: number } | null {
  const here = stepsAt(d, field, x, y);
  let best: { x: number; y: number } | null = null;
  let bestSteps = here === UNREACHABLE ? Infinity : here;
  for (const [dx, dy] of NEIGHBOURS) {
    const s = stepsAt(d, field, x + dx, y + dy);
    if (s !== UNREACHABLE && s < bestSteps) { bestSteps = s; best = { x: x + dx, y: y + dy }; }
  }
  return best;
}

/** Enemies close to one that spotted the player join the fight: they hunt in groups. */
export const PACK_RADIUS = 90;

/** Ids of the enemies that wake up together with the one that spotted the player. */
export function packOf<E extends { id: number; x: number; y: number; room: number }>(spotter: E, others: E[], radius = PACK_RADIUS): number[] {
  return others.filter((o) => o.id !== spotter.id && (o.room === spotter.room || Math.hypot(o.x - spotter.x, o.y - spotter.y) <= radius)).map((o) => o.id);
}

/**
 * Tactics per enemy type. Agile enemies do not hug the player while their attack recovers:
 * they keep their distance on a ring around the player and circle (`orbit`, in pixels, 0 = never),
 * and they jump aside when a swing or a projectile comes at them (`dodge`, chance on floor 1).
 * Slimes, zombies and the boss stay simple brutes.
 */
export type Tactics = { orbit: number; dodge: number };
export const TACTICS: Record<EnemyId, Tactics> = {
  slime: { orbit: 0, dodge: 0 },
  zombie: { orbit: 0, dodge: 0 },
  skeleton: { orbit: 34, dodge: 0.2 },
  pumpkin: { orbit: 28, dodge: 0.3 },
  orc: { orbit: 0, dodge: 0 },
};

/** Dodge chance grows by 5 points per floor, at most 55%: some hits must always land. */
export const MAX_DODGE = 0.55;
export function dodgeChance(id: EnemyId, floor: number): number {
  const base = TACTICS[id].dodge;
  if (base === 0) return 0;
  return Math.min(MAX_DODGE, base + 0.05 * Math.max(0, floor - 1));
}

/** Seconds before an enemy can try to dodge again: after a dodge, and after a failed roll. */
export const DODGE_COOLDOWN = 1.6;
export const DODGE_RETRY = 0.5;
/** Speed of the dodge jump in pixels per second (it slows down quickly, about 20 pixels in all). */
export const DODGE_SPEED = 170;

/** Angle an orbiting enemy moves ahead on its ring per target update. */
const ORBIT_STEP = 0.7;

/** The next point on the ring of radius `ring` around the player, a bit further around in direction `dir`. */
export function orbitTarget(ex: number, ey: number, px: number, py: number, ring: number, dir: 1 | -1): { x: number; y: number } {
  const a = Math.atan2(ey - py, ex - px) + dir * ORBIT_STEP;
  return { x: px + Math.cos(a) * ring, y: py + Math.sin(a) * ring };
}

/** An enemy only circles while its attack recovers and it is close; when the attack is ready it closes in. */
export function shouldOrbit(t: Tactics, attackCd: number, dist: number): boolean {
  return t.orbit > 0 && attackCd > 0.3 && dist < t.orbit + 40;
}

/**
 * Does a projectile at (sx, sy) flying with (vx, vy) pass close to the enemy at (ex, ey) within `window` seconds?
 * Uses the closest point of the straight flight path.
 */
export function shotThreatens(sx: number, sy: number, vx: number, vy: number, ex: number, ey: number, radius: number, window = 0.35): boolean {
  const v2 = vx * vx + vy * vy;
  if (v2 === 0) return false;
  const rx = ex - sx, ry = ey - sy;
  const t = (rx * vx + ry * vy) / v2;
  if (t < 0 || t > window) return false;
  return Math.hypot(sx + vx * t - ex, sy + vy * t - ey) < radius + 6;
}

/** Direction of a dodge: a unit vector at a right angle to the attack, to the side the enemy already stands on. */
export function dodgeDirection(ex: number, ey: number, ox: number, oy: number, angle: number): { x: number; y: number } {
  const nx = -Math.sin(angle), ny = Math.cos(angle);
  const side = (ex - ox) * nx + (ey - oy) * ny >= 0 ? 1 : -1;
  return { x: nx * side, y: ny * side };
}
