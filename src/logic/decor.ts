import { createRng } from './rng';
import { ROOM_TILES, TILE_DOOR, TILE_FLOOR, TILE_WALL, type Dungeon, type Room } from './dungeon';

/**
 * Variation inside one biome: every room gets a theme with its own floor style and decorations,
 * and every floor gets its own flame color. So two stone floors never look the same.
 *
 * - hall: rows of stone columns (solid)
 * - storage: stacks of crates along the walls (solid)
 * - crypt: skulls and bones scattered on a cracked floor
 * - plain: an open room with a clean floor
 */
export type RoomTheme = 'plain' | 'hall' | 'storage' | 'crypt';
export type FloorStyle = 'clean' | 'worn' | 'cracked';
export type DecorKind = 'column' | 'crate' | 'skull';
export type Decor = { x: number; y: number; room: number; kind: DecorKind };

/** Columns and crates block the way (players, enemies and shots); skulls are only decoration. */
export const SOLID_DECOR: ReadonlySet<DecorKind> = new Set<DecorKind>(['column', 'crate']);

export const THEME_FLOOR: Record<RoomTheme, FloorStyle> = { plain: 'clean', hall: 'worn', storage: 'worn', crypt: 'cracked' };

/** Theme of a room: the start and checkpoints stay open, the boss fights in a hall, the rest is random. */
export function roomTheme(seed: number, floor: number, room: Pick<Room, 'id' | 'role'>): RoomTheme {
  if (room.role === 'start' || room.role === 'checkpoint') return 'plain';
  if (room.role === 'boss') return 'hall';
  return createRng(seed * 92821 + floor * 4111 + room.id * 17).pick(['plain', 'hall', 'hall', 'storage', 'storage', 'crypt', 'crypt'] as const);
}

/**
 * Which of the eight 0x72 floor tiles a tile uses (0 is the plain stone). Clean floors are almost
 * plain, worn floors have a crack here and there, cracked floors are broken everywhere.
 */
export function floorTileIndex(style: FloorStyle, hash: number): number {
  const plain = style === 'clean' ? 9 : style === 'worn' ? 7 : 4;
  return hash % 10 < plain ? 0 : (hash % 7) + 1;
}

/** Flame colors of torches and their light. Floor 1 to 3 burn warm, the next round green, then violet. */
export type Flame = 'warm' | 'witch' | 'spirit';
export const FLAMES: readonly Flame[] = ['warm', 'witch', 'spirit'];
export function flameForFloor(floor: number, biomes = 3): Flame {
  return FLAMES[Math.floor((Math.max(1, Math.floor(floor)) - 1) / biomes) % FLAMES.length];
}

/**
 * Places the decorations of a floor. Uses its own random stream, so rooms, doors and spawns stay
 * the same. Solid pieces never stand on or next to doors, spawns, the start or crystals, and a
 * solid piece is dropped again if it would cut off any spawn from the start.
 */
export function placeDecor(d: Dungeon): Decor[] {
  const rng = createRng(d.seed * 49157 + d.floor * 389 + 11);
  const taken = new Set<string>();
  const keep = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) taken.add(`${x + dx},${y + dy}`);
  };
  keep(d.start.x, d.start.y);
  d.spawns.forEach((s) => keep(s.x, s.y));
  d.crystals.forEach((c) => (c.mount === 'corner' ? keep(c.x, c.y) : taken.add(`${c.x},${c.y + 1}`)));
  const tile = (x: number, y: number) => (x < 0 || y < 0 || x >= d.width || y >= d.height ? TILE_WALL : d.tiles[y * d.width + x]);
  const nearDoor = (x: number, y: number) => {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (tile(x + dx, y + dy) === TILE_DOOR) return true;
    return false;
  };
  const free = (x: number, y: number) => tile(x, y) === TILE_FLOOR && !taken.has(`${x},${y}`) && !nearDoor(x, y);
  const out: Decor[] = [];
  const add = (x: number, y: number, room: number, kind: DecorKind) => {
    out.push({ x, y, room, kind });
    taken.add(`${x},${y}`);
  };

  for (const room of d.rooms) {
    const theme = roomTheme(d.seed, d.floor, room);
    for (const [cx, cy] of room.cells) {
      const ox = cx * ROOM_TILES, oy = cy * ROOM_TILES;
      if (theme === 'hall') {
        for (const [lx, ly] of [[2, 2], [6, 2], [2, 6], [6, 6]]) if (free(ox + lx, oy + ly)) add(ox + lx, oy + ly, room.id, 'column');
      } else if (theme === 'storage') {
        // crates lean against the north wall, sometimes stacked two wide
        const spots: Array<[number, number]> = [];
        for (let lx = 1; lx < ROOM_TILES; lx++) if (tile(ox + lx, oy) === TILE_WALL) spots.push([ox + lx, oy + 1]);
        for (let ly = 2; ly < ROOM_TILES; ly++) {
          if (tile(ox, oy + ly) === TILE_WALL) spots.push([ox + 1, oy + ly]);
          if (tile(ox + ROOM_TILES, oy + ly) === TILE_WALL) spots.push([ox + ROOM_TILES - 1, oy + ly]);
        }
        // one or two small stacks per cell: a crate and maybe its neighbour along the wall
        let stacks = rng.int(1, 2);
        for (const [x, y] of spots.sort(() => rng.next() - 0.5)) {
          if (stacks <= 0) break;
          if (!free(x, y)) continue;
          add(x, y, room.id, 'crate');
          stacks--;
          const along: Array<[number, number]> = y === oy + 1 ? [[x + 1, y], [x - 1, y]] : [[x, y + 1], [x, y - 1]];
          const [nx, ny] = rng.pick(along);
          if (rng.chance(0.6) && spots.some(([sx, sy]) => sx === nx && sy === ny) && free(nx, ny)) add(nx, ny, room.id, 'crate');
        }
      }
      const skulls = theme === 'crypt' ? rng.int(2, 4) : rng.chance(0.2) ? 1 : 0;
      for (let i = 0; i < skulls; i++) {
        const x = ox + rng.int(1, ROOM_TILES - 1), y = oy + rng.int(1, ROOM_TILES - 1);
        if (tile(x, y) === TILE_FLOOR && !out.some((o) => o.x === x && o.y === y)) out.push({ x, y, room: room.id, kind: 'skull' });
      }
    }
  }
  return out;
}

/** Tile indexes that solid decorations block. */
export function solidTiles(d: Pick<Dungeon, 'width'>, decor: readonly Decor[]): Set<number> {
  return new Set(decor.filter((o) => SOLID_DECOR.has(o.kind)).map((o) => o.y * d.width + o.x));
}
