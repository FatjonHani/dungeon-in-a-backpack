import { biomeForFloor } from './biome';
import { solidTiles, type Decor } from './decor';
import { ROOM_TILES, TILE_FLOOR, TILE_WALL, type CrystalSpot, type Dungeon, type Spawn } from './dungeon';

/**
 * The camp in front of the cave: a run starts here and the portal and death bring you back here.
 * It holds the storage chest, the smith, the workbench, a campfire, a few people to talk to and the gate into the
 * dungeon, where the player picks the floor. Floor number 0 means the camp.
 */
export const HUB_FLOOR = 0;

export type NpcId = 'smith' | 'sage' | 'scout';

/** People in the camp: a name, an animated 0x72 sprite and what they say (German). */
export const NPCS: Record<NpcId, { name: string; sprite: string; lines: string[] }> = {
  smith: { name: 'Brom, der Schmied', sprite: 'dwarf_m_idle_anim', lines: ['Drei gleiche Steine? Ich mach dir einen besseren draus.', 'Leg Steine an deine Waffe, ich setz sie fest ein.', 'Gutes Gold für gute Arbeit.', 'Bring Knochen und Zähne zur Werkbank, dann wird dein Eisen zu Silber.'] },
  sage: { name: 'Meister Alrik', sprite: 'wizzard_m_idle_anim', lines: ['Am Tor wählst du die Etage.', 'Jeder besiegte Boss öffnet die nächste Etage.', 'Stirbst du, bleibt dein Rucksack unten.'] },
  scout: { name: 'Späherin Ysra', sprite: 'lizard_f_idle_anim', lines: ['Tiefer unten liegt bessere Beute.', 'Man sagt, ganz unten ist Etage 100.', 'Das Portal nach dem Boss bringt dich sicher heim.'] },
};

const W = 3 * ROOM_TILES + 1;
const H = 2 * ROOM_TILES + 1;

/** Tile positions in the camp (x, y). */
export const HUB_SPOTS = {
  gate: { x: 12, y: 1 },
  storage: { x: 5, y: 6 },
  smith: { x: 18, y: 6 },
  smithNpc: { x: 20, y: 6 },
  workbench: { x: 20, y: 10 },
  campfire: { x: 12, y: 9 },
  sage: { x: 8, y: 11 },
  scout: { x: 16, y: 11 },
  start: { x: 12, y: 13 },
};

/** Builds the camp: one big hall with the gate in the top wall. Always the same layout. */
export function generateHub(seed: number): Dungeon {
  const tiles = new Uint8Array(W * H).fill(TILE_WALL);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) tiles[y * W + x] = TILE_FLOOR;
  const cellRoom = new Int16Array(3 * 2).fill(0);
  const cells: Array<[number, number]> = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]];
  const s = HUB_SPOTS;
  const spawns: Spawn[] = [
    { kind: 'gate', ...s.gate, room: 0 },
    { kind: 'storage', ...s.storage, room: 0 },
    { kind: 'smith', ...s.smith, room: 0 },
    { kind: 'workbench', ...s.workbench, room: 0 },
    { kind: 'campfire', ...s.campfire, room: 0 },
    { kind: 'npc', npc: 'smith', ...s.smithNpc, room: 0 },
    { kind: 'npc', npc: 'sage', ...s.sage, room: 0 },
    { kind: 'npc', npc: 'scout', ...s.scout, room: 0 },
  ];
  // crates by the storage, columns along the path to the gate, bones near the cave
  const decor: Decor[] = [
    { x: 2, y: 3, room: 0, kind: 'crate' }, { x: 3, y: 3, room: 0, kind: 'crate' }, { x: 2, y: 4, room: 0, kind: 'crate' },
    { x: 22, y: 3, room: 0, kind: 'crate' }, { x: 22, y: 4, room: 0, kind: 'crate' },
    { x: 10, y: 4, room: 0, kind: 'column' }, { x: 14, y: 4, room: 0, kind: 'column' },
    { x: 10, y: 7, room: 0, kind: 'column' }, { x: 14, y: 7, room: 0, kind: 'column' },
    { x: 9, y: 2, room: 0, kind: 'skull' }, { x: 15, y: 2, room: 0, kind: 'skull' },
  ];
  const torches: Array<{ x: number; y: number }> = [];
  for (const x of [3, 7, 17, 21]) torches.push({ x, y: 0 });
  torches.push({ x: 10, y: 0 }, { x: 14, y: 0 });
  const crystals: CrystalSpot[] = [
    { x: 1, y: 1, room: 0, color: 'crystal', size: 2, mount: 'corner', lean: 1 },
    { x: W - 2, y: 1, room: 0, color: 'ruby', size: 2, mount: 'corner', lean: -1 },
    { x: 1, y: H - 2, room: 0, color: 'toxic', size: 1, mount: 'corner', lean: 1 },
    { x: W - 2, y: H - 2, room: 0, color: 'crystal', size: 1, mount: 'corner', lean: -1 },
  ];
  const d: Dungeon = {
    seed, floor: HUB_FLOOR, biome: 'stone', gridWidth: 3, gridHeight: 2, width: W, height: H, tiles, cellRoom,
    rooms: [{ id: 0, shape: 'O', cells, role: 'start', distance: 0 }], doors: [], spawns, torches, crystals, decor, solid: new Set(), start: { ...s.start },
  };
  d.solid = solidTiles(d, decor);
  return d;
}

/** Floors the gate offers: every floor down to one below the deepest boss beaten. */
export function unlockedFloors(deepestBoss: number): number[] {
  return Array.from({ length: Math.max(0, deepestBoss) + 1 }, (_, i) => i + 1);
}

/** One line of the gate menu: floor number and biome. */
export function gateEntry(floor: number): { floor: number; biome: ReturnType<typeof biomeForFloor> } {
  return { floor, biome: biomeForFloor(floor) };
}
