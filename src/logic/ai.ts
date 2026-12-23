import { isWalkable, type Dungeon } from './dungeon';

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
