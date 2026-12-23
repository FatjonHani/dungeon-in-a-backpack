import { restSpot, type RestSpot } from './run';
import { createRng, type Rng } from './rng';
import { cellsOf, rotateTimes, SHAPES, TETROMINOES, type ShapeName } from './shapes';
import { enemiesPerRoom, type EnemyId } from './combat';
import { BIOME_CRYSTALS, biomeForFloor, type BiomeId } from './biome';
import { placeDecor, solidTiles, SOLID_DECOR, type Decor } from './decor';

/**
 * A dungeon floor is built like a Tetris board: rooms are block shapes packed into a coarse grid.
 * Every coarse cell becomes ROOM_TILES × ROOM_TILES tiles. Rooms are joined by doors.
 */
export const ROOM_TILES = 8;
export const TILE_WALL = 0;
export const TILE_FLOOR = 1;
export const TILE_DOOR = 2;

export type RoomRole = 'start' | 'normal' | 'checkpoint' | 'boss';
export type Room = { id: number; shape: ShapeName; cells: Array<[number, number]>; role: RoomRole; distance: number };
export type Spawn =
  | { kind: 'enemy'; enemy: EnemyId; x: number; y: number; room: number }
  | { kind: 'chest'; x: number; y: number; room: number; treasure?: boolean }
  | { kind: RestSpot | 'smith'; x: number; y: number; room: number }
  | { kind: 'stairs'; x: number; y: number; room: number };

/** Neon crystal colors: crystal blue, ruby red, toxic green. */
export type CrystalColor = 'crystal' | 'ruby' | 'toxic';
export const CRYSTAL_COLORS: readonly CrystalColor[] = ['crystal', 'ruby', 'toxic'];
/**
 * A glowing crystal cluster (tile coordinates). 'corner' clusters grow on an inner floor corner and
 * lean away from the side wall (lean -1, 0 or 1); 'wall' clusters grow out of the foot of a wall face.
 */
export type CrystalSpot = { x: number; y: number; room: number; color: CrystalColor; size: 1 | 2 | 3; mount: 'corner' | 'wall'; lean: -1 | 0 | 1 };

export type Dungeon = {
  seed: number;
  floor: number;
  biome: BiomeId;
  gridWidth: number;
  gridHeight: number;
  width: number;
  height: number;
  tiles: Uint8Array;
  cellRoom: Int16Array;
  rooms: Room[];
  doors: Array<{ a: number; b: number }>;
  spawns: Spawn[];
  torches: Array<{ x: number; y: number }>;
  crystals: CrystalSpot[];
  /** Columns, crates and skulls; columns and crates block the tiles in `solid`. */
  decor: Decor[];
  solid: Set<number>;
  start: { x: number; y: number };
};

export function tileAt(d: Dungeon, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= d.width || y >= d.height) return TILE_WALL;
  return d.tiles[y * d.width + x];
}

export function isWalkable(d: Dungeon, x: number, y: number): boolean {
  return tileAt(d, x, y) !== TILE_WALL && !d.solid.has(y * d.width + x);
}

/** Pixels per tile in the game world. */
export const TILE_PX = 16;

/**
 * True when nothing solid (wall, column, crate) lies on the straight line between two points in
 * world pixels. Attacks use it so that no hit goes through a wall.
 */
export function hasLineOfSight(d: Dungeon, x1: number, y1: number, x2: number, y2: number): boolean {
  const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 3));
  for (let i = 0; i <= steps; i++) {
    const x = x1 + ((x2 - x1) * i) / steps, y = y1 + ((y2 - y1) * i) / steps;
    if (!isWalkable(d, Math.floor(x / TILE_PX), Math.floor(y / TILE_PX))) return false;
  }
  return true;
}

/** Which room (id) a tile belongs to, or -1. */
export function roomAtTile(d: Dungeon, x: number, y: number): number {
  const gx = Math.floor(x / ROOM_TILES);
  const gy = Math.floor(y / ROOM_TILES);
  if (gx < 0 || gy < 0 || gx >= d.gridWidth || gy >= d.gridHeight) return -1;
  return d.cellRoom[gy * d.gridWidth + gx];
}

/**
 * Floors grow as you go deeper: 5×4 coarse cells on floor 1, then 6×4, 6×5, 7×5 and 7×6 from
 * floor 5 on. More cells means more rooms, more enemies and more dead ends to explore.
 */
const GRID_SIZES: Array<[number, number]> = [[5, 4], [6, 4], [6, 5], [7, 5], [7, 6]];
export function floorGridSize(floor: number): { width: number; height: number } {
  const [width, height] = GRID_SIZES[Math.max(0, Math.min(GRID_SIZES.length - 1, Math.floor(floor) - 1))];
  return { width, height };
}

/** Rooms with exactly one door (never the start or the boss room): dead ends that hide a treasure chest. */
export function deadEndRooms(d: Pick<Dungeon, 'rooms' | 'doors'>): Room[] {
  const doorCount = new Map<number, number>();
  for (const { a, b } of d.doors) { doorCount.set(a, (doorCount.get(a) ?? 0) + 1); doorCount.set(b, (doorCount.get(b) ?? 0) + 1); }
  return d.rooms.filter((r) => r.role === 'normal' && doorCount.get(r.id) === 1);
}

const SMALL_ROOMS: ShapeName[] = ['BAR2', 'DOT'];

function packRooms(rng: Rng, gw: number, gh: number): { cellRoom: Int16Array; rooms: Room[] } {
  const cellRoom = new Int16Array(gw * gh).fill(-1);
  const rooms: Room[] = [];
  const order = Array.from({ length: gw * gh }, (_, i) => i).sort(() => rng.next() - 0.5);
  for (const index of order) {
    if (cellRoom[index] !== -1) continue;
    if (rng.chance(0.22)) continue; // leave some solid rock for variety
    const ox = index % gw;
    const oy = Math.floor(index / gw);
    const candidates = [...[...TETROMINOES].sort(() => rng.next() - 0.5), ...SMALL_ROOMS];
    placed: for (const shape of candidates) {
      for (const rotation of [0, 1, 2, 3].sort(() => rng.next() - 0.5)) {
        const cells = cellsOf(rotateTimes(SHAPES[shape], rotation));
        for (const [ax, ay] of cells) {
          const placedCells = cells.map(([cx, cy]) => [ox + cx - ax, oy + cy - ay] as [number, number]);
          const fits = placedCells.every(([x, y]) => x >= 0 && y >= 0 && x < gw && y < gh && cellRoom[y * gw + x] === -1);
          if (!fits) continue;
          const id = rooms.length;
          placedCells.forEach(([x, y]) => { cellRoom[y * gw + x] = id; });
          rooms.push({ id, shape, cells: placedCells, role: 'normal', distance: 0 });
          break placed;
        }
      }
    }
  }
  return { cellRoom, rooms };
}

function neighbours(rooms: Room[], cellRoom: Int16Array, gw: number, gh: number): Map<number, Set<number>> {
  const graph = new Map<number, Set<number>>(rooms.map((r) => [r.id, new Set<number>()]));
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const a = cellRoom[y * gw + x];
    if (a < 0) continue;
    for (const [nx, ny] of [[x + 1, y], [x, y + 1]]) {
      if (nx >= gw || ny >= gh) continue;
      const b = cellRoom[ny * gw + nx];
      if (b >= 0 && b !== a) { graph.get(a)!.add(b); graph.get(b)!.add(a); }
    }
  }
  return graph;
}

function bfs(graph: Map<number, Set<number>>, start: number, allowed?: Set<string>): Map<number, number> {
  const dist = new Map<number, number>([[start, 0]]);
  const queue = [start];
  while (queue.length) {
    const current = queue.shift()!;
    for (const next of graph.get(current) ?? []) {
      if (dist.has(next)) continue;
      if (allowed && !allowed.has(key(current, next))) continue;
      dist.set(next, dist.get(current)! + 1);
      queue.push(next);
    }
  }
  return dist;
}

const key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

export function generateDungeon(seed: number, floor = 1, gridWidth = floorGridSize(floor).width, gridHeight = floorGridSize(floor).height): Dungeon {
  const rng = createRng(seed * 7919 + floor);
  let { cellRoom, rooms } = packRooms(rng, gridWidth, gridHeight);
  let graph = neighbours(rooms, cellRoom, gridWidth, gridHeight);

  // keep only the biggest connected group of rooms
  let best = new Map<number, number>();
  for (const room of rooms) {
    const reach = bfs(graph, room.id);
    if (reach.size > best.size) best = reach;
  }
  const keep = rooms.filter((r) => best.has(r.id));
  const remap = new Map(keep.map((r, i) => [r.id, i]));
  cellRoom = cellRoom.map((id) => (id >= 0 && remap.has(id) ? remap.get(id)! : -1)) as Int16Array;
  rooms = keep.map((r) => ({ ...r, id: remap.get(r.id)! }));
  graph = neighbours(rooms, cellRoom, gridWidth, gridHeight);

  // doors: a random spanning tree plus a few extra loops
  const startRoom = rng.pick(rooms).id;
  const doors: Array<{ a: number; b: number }> = [];
  const doorKeys = new Set<string>();
  const visited = new Set([startRoom]);
  const frontier = [startRoom];
  while (frontier.length) {
    const current = frontier.splice(rng.int(0, frontier.length - 1), 1)[0];
    for (const next of [...graph.get(current)!].sort(() => rng.next() - 0.5)) {
      if (visited.has(next)) continue;
      visited.add(next);
      frontier.push(next);
      doors.push({ a: current, b: next });
      doorKeys.add(key(current, next));
    }
  }
  for (const [a, set] of graph) for (const b of set) {
    if (a < b && !doorKeys.has(key(a, b)) && rng.chance(0.25)) { doors.push({ a, b }); doorKeys.add(key(a, b)); }
  }

  const distances = bfs(graph, startRoom, doorKeys);
  rooms.forEach((r) => { r.distance = distances.get(r.id) ?? 0; });
  const bossRoom = [...rooms].sort((a, b) => b.distance - a.distance || b.cells.length - a.cells.length)[0];
  rooms[startRoom].role = 'start';
  if (bossRoom.id !== startRoom) bossRoom.role = 'boss';
  const middle = rooms.filter((r) => r.role === 'normal').sort((a, b) => Math.abs(a.distance - bossRoom.distance / 2) - Math.abs(b.distance - bossRoom.distance / 2))[0];
  if (middle && rooms.length > 4) middle.role = 'checkpoint';

  // carve tiles
  const width = gridWidth * ROOM_TILES + 1;
  const height = gridHeight * ROOM_TILES + 1;
  const tiles = new Uint8Array(width * height);
  const set = (x: number, y: number, v: number) => { tiles[y * width + x] = v; };
  for (const room of rooms) {
    for (const [cx, cy] of room.cells) {
      for (let y = 1; y < ROOM_TILES; y++) for (let x = 1; x < ROOM_TILES; x++) set(cx * ROOM_TILES + x, cy * ROOM_TILES + y, TILE_FLOOR);
      // open the wall towards neighbouring cells of the same room
      if (cellRoom[cy * gridWidth + cx + 1] === room.id && cx + 1 < gridWidth) for (let y = 1; y < ROOM_TILES; y++) set((cx + 1) * ROOM_TILES, cy * ROOM_TILES + y, TILE_FLOOR);
      if (cy + 1 < gridHeight && cellRoom[(cy + 1) * gridWidth + cx] === room.id) for (let x = 1; x < ROOM_TILES; x++) set(cx * ROOM_TILES + x, (cy + 1) * ROOM_TILES, TILE_FLOOR);
      if (cx + 1 < gridWidth && cy + 1 < gridHeight && cellRoom[cy * gridWidth + cx + 1] === room.id && cellRoom[(cy + 1) * gridWidth + cx] === room.id && cellRoom[(cy + 1) * gridWidth + cx + 1] === room.id) set((cx + 1) * ROOM_TILES, (cy + 1) * ROOM_TILES, TILE_FLOOR);
    }
  }
  const mid = ROOM_TILES / 2;
  for (const { a, b } of doors) {
    const shared: Array<[number, number, 'h' | 'v']> = [];
    for (const [cx, cy] of rooms[a].cells) {
      if (cellRoom[cy * gridWidth + cx + 1] === b && cx + 1 < gridWidth) shared.push([cx + 1, cy, 'v']);
      if (cx > 0 && cellRoom[cy * gridWidth + cx - 1] === b) shared.push([cx, cy, 'v']);
      if (cy + 1 < gridHeight && cellRoom[(cy + 1) * gridWidth + cx] === b) shared.push([cx, cy + 1, 'h']);
      if (cy > 0 && cellRoom[(cy - 1) * gridWidth + cx] === b) shared.push([cx, cy, 'h']);
    }
    const [sx, sy, dir] = rng.pick(shared);
    if (dir === 'v') { set(sx * ROOM_TILES, sy * ROOM_TILES + mid - 1, TILE_DOOR); set(sx * ROOM_TILES, sy * ROOM_TILES + mid, TILE_DOOR); }
    else { set(sx * ROOM_TILES + mid - 1, sy * ROOM_TILES, TILE_DOOR); set(sx * ROOM_TILES + mid, sy * ROOM_TILES, TILE_DOOR); }
  }

  const dungeon: Dungeon = { seed, floor, biome: biomeForFloor(floor), gridWidth, gridHeight, width, height, tiles, cellRoom, rooms, doors, spawns: [], torches: [], crystals: [], decor: [], solid: new Set(), start: { x: 0, y: 0 } };

  // spawn points away from doors
  const used = new Set<string>();
  const freeTile = (room: Room): { x: number; y: number } => {
    for (let attempt = 0; attempt < 200; attempt++) {
      const [cx, cy] = rng.pick(room.cells);
      const x = cx * ROOM_TILES + rng.int(2, ROOM_TILES - 2);
      const y = cy * ROOM_TILES + rng.int(2, ROOM_TILES - 2);
      const nearDoor = [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dy]) => tileAt(dungeon, x + dx, y + dy) === TILE_DOOR);
      if (tileAt(dungeon, x, y) === TILE_FLOOR && !nearDoor && !used.has(`${x},${y}`)) { used.add(`${x},${y}`); return { x, y }; }
    }
    const [cx, cy] = room.cells[0];
    return { x: cx * ROOM_TILES + mid, y: cy * ROOM_TILES + mid };
  };

  const startCell = rooms[startRoom].cells[0];
  dungeon.start = { x: startCell[0] * ROOM_TILES + mid, y: startCell[1] * ROOM_TILES + mid };
  used.add(`${dungeon.start.x},${dungeon.start.y}`);
  const deadEnds = new Set(deadEndRooms(dungeon).map((r) => r.id));
  const normalEnemies: EnemyId[] = floor === 1 ? ['slime', 'slime', 'skeleton', 'pumpkin'] : ['slime', 'skeleton', 'pumpkin', 'zombie'];
  for (const room of rooms) {
    const rest = restSpot(room.role, floor);
    if (rest) dungeon.spawns.push({ kind: rest, ...freeTile(room), room: room.id });
    // the smith works at home, next to the storage chest
    if (rest === 'storage') dungeon.spawns.push({ kind: 'smith', ...freeTile(room), room: room.id });
    if (room.role === 'boss') {
      dungeon.spawns.push({ kind: 'enemy', enemy: 'orc', ...freeTile(room), room: room.id });
      dungeon.spawns.push({ kind: 'stairs', ...freeTile(room), room: room.id });
      dungeon.spawns.push({ kind: 'chest', ...freeTile(room), room: room.id });
      continue;
    }
    if (room.role === 'start') continue;
    // a treasure in a dead end is always guarded by one extra enemy
    const count = enemiesPerRoom(floor, room.cells.length, rng.int(1, 2)) + (deadEnds.has(room.id) ? 1 : 0);
    for (let i = 0; i < count; i++) dungeon.spawns.push({ kind: 'enemy', enemy: rng.pick(normalEnemies), ...freeTile(room), room: room.id });
    if (deadEnds.has(room.id)) dungeon.spawns.push({ kind: 'chest', ...freeTile(room), room: room.id, treasure: true });
    else if (rng.chance(0.55)) dungeon.spawns.push({ kind: 'chest', ...freeTile(room), room: room.id });
  }

  // torches on walls that face down into a room
  for (let y = 0; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    if (tileAt(dungeon, x, y) === TILE_WALL && tileAt(dungeon, x, y + 1) === TILE_FLOOR && (x % 3 === 1) && rng.chance(0.7)) dungeon.torches.push({ x, y });
  }

  dungeon.crystals = placeCrystals(dungeon);
  // decorations last; drop solid pieces again (newest first) if they would cut off any spawn
  dungeon.decor = placeDecor(dungeon);
  dungeon.solid = solidTiles(dungeon, dungeon.decor);
  while (dungeon.solid.size && !allRoomsReachable(dungeon)) {
    const last = dungeon.decor.map((o) => SOLID_DECOR.has(o.kind)).lastIndexOf(true);
    dungeon.decor.splice(last, 1);
    dungeon.solid = solidTiles(dungeon, dungeon.decor);
  }
  return dungeon;
}

/**
 * Color of a room's crystals: the start glows calm blue, the boss room ruby red, the rest is random
 * from the biome's colors (ice mostly blue, lava mostly red).
 */
export function roomCrystalColor(d: Dungeon, room: Room): CrystalColor {
  if (room.role === 'start' || room.role === 'checkpoint') return 'crystal';
  if (room.role === 'boss') return 'ruby';
  return createRng(d.seed * 104729 + d.floor * 613 + room.id * 31).pick(BIOME_CRYSTALS[d.biome] ?? CRYSTAL_COLORS);
}

/**
 * Crystal clusters in inner room corners and at the foot of walls. Uses its own random stream, so
 * the rooms, doors and spawns of a floor stay exactly the same. Never on or next to doors, spawns,
 * the start or torches.
 */
export function placeCrystals(d: Dungeon): CrystalSpot[] {
  const rng = createRng(d.seed * 15485863 + d.floor * 7 + 3);
  const blocked = new Set<string>([`${d.start.x},${d.start.y}`, ...d.spawns.map((s) => `${s.x},${s.y}`)]);
  const torchAt = new Set(d.torches.map((t) => `${t.x},${t.y}`));
  const wall = (x: number, y: number) => tileAt(d, x, y) === TILE_WALL;
  const nearDoor = (x: number, y: number) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].some(([dx, dy]) => tileAt(d, x + dx, y + dy) === TILE_DOOR);
  const out: CrystalSpot[] = [];
  const size = (boss: boolean): 1 | 2 | 3 => (boss ? rng.pick([2, 3, 3] as const) : rng.pick([1, 2, 2, 3] as const));
  for (let y = 1; y < d.height - 1; y++) for (let x = 1; x < d.width - 1; x++) {
    const tile = tileAt(d, x, y);
    if (tile === TILE_FLOOR) {
      const left = wall(x - 1, y), right = wall(x + 1, y), up = wall(x, y - 1), down = wall(x, y + 1);
      if (!((left || right) && (up || down)) || nearDoor(x, y) || blocked.has(`${x},${y}`)) continue;
      const id = roomAtTile(d, x, y);
      if (id < 0) continue;
      const room = d.rooms[id];
      if (!rng.chance(room.role === 'boss' ? 0.9 : 0.6)) continue;
      out.push({ x, y, room: id, color: roomCrystalColor(d, room), size: size(room.role === 'boss'), mount: 'corner', lean: left ? 1 : -1 });
    } else if (tile === TILE_WALL && tileAt(d, x, y + 1) === TILE_FLOOR) {
      if (torchAt.has(`${x},${y}`) || torchAt.has(`${x - 1},${y}`) || torchAt.has(`${x + 1},${y}`) || nearDoor(x, y + 1)) continue;
      if (wall(x - 1, y + 1) || wall(x + 1, y + 1)) continue; // corners get the bigger floor clusters
      const id = roomAtTile(d, x, y + 1);
      if (id < 0 || !rng.chance(0.1)) continue;
      out.push({ x, y, room: id, color: roomCrystalColor(d, d.rooms[id]), size: rng.pick([1, 1, 2] as const), mount: 'wall', lean: 0 });
    }
  }
  return out;
}

/** Every room must be reachable from the start, otherwise the floor cannot be finished. */
export function allRoomsReachable(d: Dungeon): boolean {
  const seen = new Set<string>([`${d.start.x},${d.start.y}`]);
  const queue = [[d.start.x, d.start.y]];
  while (queue.length) {
    const [x, y] = queue.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!isWalkable(d, nx, ny) || seen.has(`${nx},${ny}`)) continue;
      seen.add(`${nx},${ny}`);
      queue.push([nx, ny]);
    }
  }
  return d.spawns.every((s) => seen.has(`${s.x},${s.y}`));
}
