import { cellsOf, rotateTimes, SHAPES } from './shapes';
import { defOf, isWeapon, type Element, type Item } from './items';

/**
 * The backpack is a grid of large cells (default 6×6). Every large cell is split into 2×2 quarter cells,
 * so internally the backpack is a fine grid of 12×12. Large items snap to whole cells, small items
 * (gems, arrows) use a single quarter cell. Four small items fit into one large cell.
 */
export type Placement = { item: Item; x: number; y: number };

export const SUB = 2;
/** Largest backpack in large cells (width and height). */
export const MAX_BACKPACK = 8;

export class Backpack {
  width: number;
  height: number;
  placements: Placement[] = [];

  constructor(width = 6, height = 6) {
    this.width = width;
    this.height = height;
  }

  get fineWidth(): number { return this.width * SUB; }
  get fineHeight(): number { return this.height * SUB; }

  /** Quarter cells an item would cover when its top-left corner is at fine position (x, y). */
  static footprint(item: Item, x: number, y: number): Array<[number, number]> {
    const def = defOf(item);
    if (def.size === 'small') return [[x, y]];
    const cells: Array<[number, number]> = [];
    for (const [cx, cy] of cellsOf(rotateTimes(SHAPES[def.shape], item.rotation))) {
      for (let dy = 0; dy < SUB; dy++) for (let dx = 0; dx < SUB; dx++) cells.push([x + cx * SUB + dx, y + cy * SUB + dy]);
    }
    return cells;
  }

  /** Map from "x,y" fine cell to the uid that occupies it. */
  occupancy(ignoreUid?: number): Map<string, number> {
    const map = new Map<string, number>();
    for (const p of this.placements) {
      if (p.item.uid === ignoreUid) continue;
      for (const [x, y] of Backpack.footprint(p.item, p.x, p.y)) map.set(`${x},${y}`, p.item.uid);
    }
    return map;
  }

  canPlace(item: Item, x: number, y: number): boolean {
    const def = defOf(item);
    if (def.size === 'large' && (x % SUB !== 0 || y % SUB !== 0)) return false;
    const taken = this.occupancy(item.uid);
    return Backpack.footprint(item, x, y).every(([cx, cy]) =>
      cx >= 0 && cy >= 0 && cx < this.fineWidth && cy < this.fineHeight && !taken.has(`${cx},${cy}`));
  }

  place(item: Item, x: number, y: number): boolean {
    if (!this.canPlace(item, x, y)) return false;
    this.remove(item.uid);
    this.placements.push({ item, x, y });
    return true;
  }

  remove(uid: number): Item | undefined {
    const index = this.placements.findIndex((p) => p.item.uid === uid);
    if (index < 0) return undefined;
    return this.placements.splice(index, 1)[0].item;
  }

  find(uid: number): Placement | undefined {
    return this.placements.find((p) => p.item.uid === uid);
  }

  itemAt(x: number, y: number): Placement | undefined {
    const uid = this.occupancy().get(`${x},${y}`);
    return uid === undefined ? undefined : this.find(uid);
  }

  items(): Item[] {
    return this.placements.map((p) => p.item);
  }

  /** Puts arrows onto an existing stack first. Returns how many could not be stacked. */
  stack(item: Item): number {
    const def = defOf(item);
    if (!def.stack) return item.count;
    let rest = item.count;
    for (const p of this.placements) {
      if (p.item.defId !== item.defId) continue;
      const room = def.stack - p.item.count;
      const moved = Math.min(room, rest);
      p.item.count += moved;
      rest -= moved;
      if (rest === 0) break;
    }
    return rest;
  }

  /**
   * Places an item at (x, y); arrows first fill up the stacks already in the backpack, so picking
   * up arrows never makes a new small stack while an old one still has room. Returns true when
   * everything found a place (the item's count holds what is left otherwise).
   */
  placeStacked(item: Item, x: number, y: number): boolean {
    const rest = this.stack(item);
    if (rest === 0) return true;
    item.count = rest;
    return this.place(item, x, y);
  }

  /** Finds the first free spot (trying every rotation) and places the item there. */
  autoPlace(item: Item): boolean {
    const rest = this.stack(item);
    if (rest === 0) return true;
    item.count = rest;
    const def = defOf(item);
    const step = def.size === 'large' ? SUB : 1;
    const rotations = def.size === 'large' ? [0, 1, 2, 3] : [0];
    for (const rotation of rotations) {
      item.rotation = rotation;
      for (let y = 0; y < this.fineHeight; y += step) {
        for (let x = 0; x < this.fineWidth; x += step) {
          if (this.place(item, x, y)) return true;
        }
      }
    }
    item.rotation = 0;
    return false;
  }

  /** Grows the backpack (upgrade). Existing items keep their place. */
  grow(extraColumns: number, extraRows: number): void {
    this.width += extraColumns;
    this.height += extraRows;
  }

  /** True while the backpack can still get another row or column. */
  canUpgrade(): boolean {
    return this.width < MAX_BACKPACK || this.height < MAX_BACKPACK;
  }

  /**
   * One backpack upgrade: adds a column while the backpack is not wider than tall, otherwise a row,
   * so it grows evenly up to MAX_BACKPACK × MAX_BACKPACK. Returns what was added.
   */
  upgrade(): 'column' | 'row' | null {
    const column = this.width < MAX_BACKPACK && (this.width <= this.height || this.height >= MAX_BACKPACK);
    if (column) { this.grow(1, 0); return 'column'; }
    if (this.height < MAX_BACKPACK) { this.grow(0, 1); return 'row'; }
    return null;
  }

  /** How many quarter cells are still free. */
  freeCells(): number {
    return this.fineWidth * this.fineHeight - this.occupancy().size;
  }

  /** Gems that touch a weapon (edge to edge, on the quarter grid). */
  gemsFor(uid: number): Item[] {
    const weapon = this.find(uid);
    if (!weapon || !isWeapon(defOf(weapon.item))) return [];
    const weaponCells = new Set(Backpack.footprint(weapon.item, weapon.x, weapon.y).map(([x, y]) => `${x},${y}`));
    return this.placements.filter((p) => {
      const def = defOf(p.item);
      return def.kind === 'gem' && !!def.element && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => weaponCells.has(`${p.x + dx},${p.y + dy}`));
    }).map((p) => p.item);
  }

  /** Elements a weapon receives from gems that touch it. */
  elementsFor(uid: number): Element[] {
    return this.gemsFor(uid).map((g) => defOf(g).element!);
  }
}
