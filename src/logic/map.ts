import type { Dungeon } from './dungeon';

/**
 * What the map shows. Explored rooms are drawn in full, rooms behind a door of an explored room
 * are half visible in the fog, the rest stays black. The boss is always marked, so the goal of a
 * floor is clear from the start; items are marked once their room was seen.
 */

export type Visibility = 'explored' | 'fog' | 'hidden';

/** Explored rooms, the rooms next door in the fog, and the rest hidden. */
export function roomVisibility(d: Dungeon, explored: Set<number>): Visibility[] {
  const vis: Visibility[] = d.rooms.map((r) => (explored.has(r.id) ? 'explored' : 'hidden'));
  for (const door of d.doors) {
    if (explored.has(door.a) && vis[door.b] === 'hidden') vis[door.b] = 'fog';
    if (explored.has(door.b) && vis[door.a] === 'hidden') vis[door.a] = 'fog';
  }
  return vis;
}

export type MarkerKind = 'boss' | 'chest' | 'treasure' | 'loot' | 'storage' | 'campfire' | 'portal' | 'stairs' | 'smith';

export type MarkerSource = { kind: MarkerKind; room: number; opened?: boolean };

/** Markers worth showing: opened chests are gone, the boss shows everywhere, the rest only in seen rooms. */
export function visibleMarkers<M extends MarkerSource>(markers: M[], vis: Visibility[]): M[] {
  return markers.filter((m) => {
    if (m.opened) return false;
    if (m.kind === 'boss') return true;
    const v = vis[m.room] ?? 'hidden';
    if (m.kind === 'stairs' || m.kind === 'portal') return v === 'explored';
    return v !== 'hidden';
  });
}

/** Pixels per tile on the big map, so the whole floor fits the screen (2 to 4). */
export function mapScale(d: Dungeon, width: number, height: number): number {
  return Math.max(2, Math.min(4, Math.floor(width / d.width), Math.floor(height / d.height)));
}

/** 5×5 pixel icons for the map: '#' main color, '+' highlight, '.' empty. */
export const MAP_ICONS: Record<MarkerKind, { rows: string[]; color: string; light: string }> = {
  boss: { rows: ['.###.', '#+#+#', '#####', '.#.#.', '.###.'], color: '#ff4d3d', light: '#ffffff' },
  chest: { rows: ['.....', '#####', '#+++#', '##+##', '#####'], color: '#c9962e', light: '#ffd166' },
  treasure: { rows: ['.....', '#####', '#+++#', '##+##', '#####'], color: '#8a3cff', light: '#e0a6ff' },
  loot: { rows: ['..+..', '.+#+.', '+###+', '.+#+.', '..+..'], color: '#7ff3ff', light: '#ffffff' },
  storage: { rows: ['.....', '#####', '#+++#', '#####', '#####'], color: '#2c8fbf', light: '#7ff3ff' },
  campfire: { rows: ['..+..', '.+#+.', '.###.', '#.#.#', '.#.#.'], color: '#ff8a3d', light: '#fff3b0' },
  portal: { rows: ['.###.', '#+.+#', '#.+.#', '#+.+#', '.###.'], color: '#b06bff', light: '#7ff3ff' },
  smith: { rows: ['.....', '#####', '.###.', '..#..', '.###.'], color: '#9a9ab8', light: '#ff9a4a' },
  stairs: { rows: ['....#', '...##', '..###', '.####', '#####'], color: '#b78aff', light: '#ffffff' },
};
