import { Backpack, SUB } from '../logic/backpack';
import { ENEMIES, BASE_HP, scaleEnemy, simulateCombat, statsFromBackpack, type CombatEvent, type CombatResult, type EnemyDef, type EnemyStats } from '../logic/combat';
import { generateDungeon, isWalkable, roomAtTile, tileAt, TILE_WALL, type Dungeon } from '../logic/dungeon';
import { createItem, defOf, hasTier, isWeapon, itemLabel, TIERS, type Item } from '../logic/items';
import { rollLoot, type LootSource } from '../logic/loot';
import { createRng, type Rng } from '../logic/rng';
import { cellsOf, rotateTimes, SHAPES } from '../logic/shapes';
import { Effects, Lighting, type Light } from '../render/effects';
import { drawSprite, drawSpriteTinted, spriteSize } from '../render/sprites';
import { art, FLOOR_TILES } from './art';
import { Input } from './input';

export const W = 384;
export const H = 216;
const T = 16;
const FONT = '8px "Press Start 2P", monospace';

type Scene = 'title' | 'explore' | 'combat' | 'inventory' | 'map' | 'dead';
type Enemy = { id: number; def: EnemyDef; x: number; y: number; room: number; alive: boolean; tx: number; ty: number; wait: number; flip: boolean; moving: boolean };
type Prop = { kind: 'chest' | 'checkpoint' | 'stairs'; x: number; y: number; room: number; opened: boolean };
type Projectile = { x: number; y: number; tx: number; ty: number; t: number; dur: number; kind: 'arrow' | 'fire' | 'ice' };
type InventoryMode = 'bag' | 'loot' | 'stash';
type Drag = { item: Item; from: 'bag' | 'list'; x: number; y: number; rotation: number };

const SAVE_KEY = 'dungeon-in-a-backpack-save';

export class Game {
  scene: Scene = 'title';
  time = 0;
  seed = 1;
  floor = 1;
  dungeon!: Dungeon;
  rng: Rng = createRng(1);
  player = { x: 0, y: 0, hp: BASE_HP, maxHp: BASE_HP, gold: 0, flip: false, moving: false, hurt: 0 };
  checkpoint = { x: 0, y: 0 };
  backpack = new Backpack();
  stash: Item[] = [];
  enemies: Enemy[] = [];
  props: Prop[] = [];
  explored = new Set<number>();
  bossDefeated = false;
  effects = new Effects();
  lighting = new Lighting(W, H);
  toast = { text: '', life: 0 };
  // combat
  fight: { enemy: Enemy; stats: EnemyStats; result: CombatResult; t: number; index: number; hp: number; enemyHp: number; done: number; swing: number; enemySwing: number } | null = null;
  projectiles: Projectile[] = [];
  // inventory
  invMode: InventoryMode = 'bag';
  list: Item[] = [];
  drag: Drag | null = null;
  dragOrigin: { x: number; y: number; rotation: number } | null = null;
  hasSave = false;

  constructor(private ctx: CanvasRenderingContext2D, private input: Input) {
    try { this.hasSave = !!localStorage.getItem(SAVE_KEY); } catch { this.hasSave = false; }
  }

  // ---------------------------------------------------------------- setup
  newGame(): void {
    this.seed = Math.floor(Math.random() * 1e9);
    this.floor = 1;
    this.backpack = new Backpack();
    this.stash = [];
    this.player.gold = 0;
    this.player.maxHp = BASE_HP;
    this.backpack.place(createItem('dagger'), 0, 0);
    this.backpack.place(createItem('potion'), 2, 0);
    this.backpack.place(createItem('potion'), 2, 2);
    this.backpack.place(createItem('helmet'), 4, 0);
    this.backpack.place(createItem('ruby'), 0, 4);
    this.enterFloor();
    this.say('Finde den Boss! Tab: Rucksack');
  }

  enterFloor(): void {
    this.dungeon = generateDungeon(this.seed, this.floor);
    this.rng = createRng(this.seed + this.floor * 101);
    this.bossDefeated = false;
    this.explored.clear();
    this.enemies = [];
    this.props = [];
    let id = 0;
    for (const s of this.dungeon.spawns) {
      const x = s.x * T + T / 2, y = s.y * T + T - 2;
      if (s.kind === 'enemy') this.enemies.push({ id: id++, def: ENEMIES[s.enemy], x, y, room: s.room, alive: true, tx: x, ty: y, wait: Math.random() * 2, flip: false, moving: false });
      else this.props.push({ kind: s.kind, x, y, room: s.room, opened: false });
    }
    this.player.x = this.dungeon.start.x * T + T / 2;
    this.player.y = this.dungeon.start.y * T + T - 2;
    this.player.hp = this.player.maxHp;
    this.checkpoint = { x: this.player.x, y: this.player.y };
    this.scene = 'explore';
  }

  save(): void {
    const data = {
      seed: this.seed, floor: this.floor, gold: this.player.gold, maxHp: this.player.maxHp,
      bag: { w: this.backpack.width, h: this.backpack.height, items: this.backpack.placements.map((p) => ({ ...p.item, x: p.x, y: p.y })) },
      stash: this.stash, checkpoint: this.checkpoint,
    };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); this.hasSave = true; } catch { /* storage may be unavailable */ }
  }

  load(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      this.seed = data.seed;
      this.floor = data.floor;
      this.enterFloor();
      this.player.gold = data.gold;
      this.player.maxHp = data.maxHp;
      this.player.hp = data.maxHp;
      this.backpack = new Backpack(data.bag.w, data.bag.h);
      for (const it of data.bag.items) this.backpack.place(this.revive(it), it.x, it.y);
      this.stash = data.stash.map((it: Item) => this.revive(it));
      this.checkpoint = data.checkpoint;
      this.player.x = data.checkpoint.x;
      this.player.y = data.checkpoint.y;
      this.say('Spielstand geladen');
      return true;
    } catch {
      return false;
    }
  }

  private revive(it: Item): Item {
    const item = createItem(it.defId, it.tier, it.count);
    item.rotation = it.rotation;
    return item;
  }

  say(text: string): void {
    this.toast = { text, life: 2.6 };
  }

  // ---------------------------------------------------------------- loop
  update(dt: number): void {
    this.time += dt;
    this.toast.life -= dt;
    this.effects.update(dt);
    switch (this.scene) {
      case 'title': this.updateTitle(); break;
      case 'explore': this.updateExplore(dt); break;
      case 'combat': this.updateCombat(dt); break;
      case 'inventory': this.updateInventory(); break;
      case 'map': if (this.input.wasPressed('m', 'escape', 'tab')) this.scene = 'explore'; break;
      case 'dead': if (this.input.wasPressed('enter', ' ')) this.respawn(); break;
    }
    this.input.endFrame();
  }

  render(): void {
    const c = this.ctx;
    c.imageSmoothingEnabled = false;
    c.fillStyle = '#05040a';
    c.fillRect(0, 0, W, H);
    if (this.scene === 'title') return this.renderTitle();
    this.renderWorld();
    if (this.scene === 'combat') this.renderCombat();
    if (this.scene === 'inventory') this.renderInventory();
    if (this.scene === 'map') this.renderMap();
    if (this.scene === 'dead') this.renderDead();
    this.renderToast();
    if (this.effects.flash > 0) { c.fillStyle = `rgba(255,60,60,${this.effects.flash * 0.35})`; c.fillRect(0, 0, W, H); }
  }

  // ---------------------------------------------------------------- title
  private updateTitle(): void {
    if (this.input.wasPressed('enter', ' ')) this.newGame();
    if (this.hasSave && this.input.wasPressed('c') && !this.load()) this.newGame();
  }

  private renderTitle(): void {
    const c = this.ctx;
    for (let y = 0; y < H; y += T) for (let x = 0; x < W; x += T) drawSprite(c, y < 64 ? 'wall_mid' : FLOOR_TILES[(x * 7 + y * 3) % 8], x + 8, y + 16);
    const torches = [{ x: 64, y: 56 }, { x: W - 64, y: 56 }];
    for (const t of torches) this.drawTorch(t.x, t.y);
    this.lighting.render(c, [...torches.map((t) => ({ x: t.x, y: t.y, radius: 120, color: '#ff8a3d', strength: 1.2, flicker: 0.35 })), { x: W / 2, y: 140, radius: 70, color: '#7ff3ff', strength: 0.8 }], this.time, 0.9);
    this.effects.drawParticles(c);
    const bob = Math.sin(this.time * 2) * 2;
    this.text('DUNGEON', W / 2, 78 + bob, '#ffd166', 'center', 16);
    this.text('in a', W / 2, 96 + bob, '#c9cfdd', 'center');
    this.text('BACKPACK', W / 2, 118 + bob, '#7ff3ff', 'center', 16);
    drawSprite(c, art('heroIdle'), W / 2 - 30, 172, this.time * 6, false, 2);
    drawSprite(c, art('slimeIdle'), W / 2 + 30, 172, this.time * 6, true, 2);
    if (Math.floor(this.time * 2) % 2 === 0) this.text('ENTER  Neues Spiel', W / 2, 192, '#ffffff', 'center');
    if (this.hasSave) this.text('C  Weiterspielen', W / 2, 206, '#a9b0c8', 'center');
  }

  // ---------------------------------------------------------------- explore
  private updateExplore(dt: number): void {
    const p = this.player;
    let dx = 0, dy = 0;
    if (this.input.isDown('a', 'arrowleft')) dx -= 1;
    if (this.input.isDown('d', 'arrowright')) dx += 1;
    if (this.input.isDown('w', 'arrowup')) dy -= 1;
    if (this.input.isDown('s', 'arrowdown')) dy += 1;
    const len = Math.hypot(dx, dy) || 1;
    const speed = 70;
    p.moving = dx !== 0 || dy !== 0;
    if (dx) p.flip = dx < 0;
    this.moveBody(p, (dx / len) * speed * dt, 0);
    this.moveBody(p, 0, (dy / len) * speed * dt);
    p.hurt = Math.max(0, p.hurt - dt);

    const room = roomAtTile(this.dungeon, Math.floor(p.x / T), Math.floor((p.y - 4) / T));
    if (room >= 0) this.explored.add(room);

    for (const e of this.enemies) {
      if (!e.alive) continue;
      this.updateEnemy(e, dt, room);
      if (Math.hypot(e.x - p.x, e.y - p.y) < 12) { this.startCombat(e); return; }
    }

    // torch sparks
    for (const t of this.dungeon.torches) {
      if (Math.random() < dt * 6) this.effects.emit(t.x * T + 8, t.y * T + 6, 1, { speed: 14, spread: 0.8, max: 0.9, gravity: -10 });
    }

    if (this.input.wasPressed('e', 'enter')) this.interact();
    if (this.input.wasPressed('tab', 'i')) this.openInventory('bag');
    if (this.input.wasPressed('m')) this.scene = 'map';
  }

  private moveBody(body: { x: number; y: number }, dx: number, dy: number): void {
    const nx = body.x + dx, ny = body.y + dy;
    const corners = [[nx - 4, ny - 4], [nx + 4, ny - 4], [nx - 4, ny], [nx + 4, ny]];
    if (corners.every(([x, y]) => isWalkable(this.dungeon, Math.floor(x / T), Math.floor(y / T)))) { body.x = nx; body.y = ny; }
  }

  private updateEnemy(e: Enemy, dt: number, playerRoom: number): void {
    const p = this.player;
    const chase = e.room === playerRoom && Math.hypot(e.x - p.x, e.y - p.y) < 90;
    if (chase) { e.tx = p.x; e.ty = p.y; e.wait = 0; }
    else if (e.wait > 0) { e.wait -= dt; e.moving = false; return; }
    const dx = e.tx - e.x, dy = e.ty - e.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) {
      e.moving = false;
      e.wait = 1 + Math.random() * 2;
      const angle = Math.random() * Math.PI * 2;
      e.tx = e.x + Math.cos(angle) * 30;
      e.ty = e.y + Math.sin(angle) * 30;
      return;
    }
    const speed = (e.def.boss ? 22 : e.def.id === 'slime' ? 28 : 36) * (chase ? 1.2 : 0.6);
    e.moving = true;
    e.flip = dx < 0;
    const before = { x: e.x, y: e.y };
    this.moveBody(e, (dx / dist) * speed * dt, 0);
    this.moveBody(e, 0, (dy / dist) * speed * dt);
    if (roomAtTile(this.dungeon, Math.floor(e.x / T), Math.floor((e.y - 4) / T)) !== e.room) { e.x = before.x; e.y = before.y; e.wait = 0.5; e.tx = e.x; e.ty = e.y; }
  }

  private nearestProp(): Prop | undefined {
    return this.props.filter((pr) => Math.hypot(pr.x - this.player.x, pr.y - this.player.y) < 20).sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y))[0];
  }

  private interact(): void {
    const prop = this.nearestProp();
    if (!prop) return;
    if (prop.kind === 'chest' && !prop.opened) {
      prop.opened = true;
      this.effects.emit(prop.x, prop.y - 8, 24, { colors: ['#fff7c2', '#ffd166', '#c9962e'], speed: 40, gravity: 60 });
      this.giveLoot('chest');
    } else if (prop.kind === 'checkpoint') {
      this.player.hp = this.player.maxHp;
      this.checkpoint = { x: prop.x, y: prop.y + 10 };
      this.effects.emit(prop.x, prop.y - 6, 30, { colors: ['#e8ffff', '#7ff3ff', '#2c8fbf'], speed: 30, gravity: -20 });
      this.save();
      this.say('Gespeichert. Leben voll.');
      this.openInventory('stash');
    } else if (prop.kind === 'stairs') {
      if (!this.bossDefeated) { this.say('Besiege zuerst den Boss!'); return; }
      this.floor++;
      this.enterFloor();
      this.save();
      this.say(`Etage ${this.floor}`);
    }
  }

  private giveLoot(source: LootSource): void {
    const loot = rollLoot(this.rng, this.floor, source);
    this.player.gold += loot.gold;
    if (loot.gold) this.effects.text(this.player.x, this.player.y - 26, `+${loot.gold} Gold`, '#ffd166');
    if (loot.backpackUpgrade && this.backpack.width < 8) {
      this.backpack.grow(1, 1);
      this.say(`Rucksack wächst auf ${this.backpack.width}×${this.backpack.height}!`);
    }
    if (loot.items.length) this.openInventory('loot', loot.items);
  }

  private respawn(): void {
    this.player.hp = this.player.maxHp;
    this.player.x = this.checkpoint.x;
    this.player.y = this.checkpoint.y;
    const lost = Math.floor(this.player.gold / 2);
    this.player.gold -= lost;
    this.scene = 'explore';
    this.say(lost ? `${lost} Gold verloren` : 'Zurück am Checkpoint');
  }

  // ---------------------------------------------------------------- world rendering
  private camera(): { x: number; y: number } {
    const d = this.dungeon;
    const x = Math.round(Math.max(0, Math.min(d.width * T - W, this.player.x - W / 2)));
    const y = Math.round(Math.max(-16, Math.min(d.height * T - H + 16, this.player.y - H / 2)));
    const s = this.effects.shakeOffset();
    return { x: x + s.x, y: y + s.y };
  }

  private renderWorld(): void {
    const c = this.ctx;
    const d = this.dungeon;
    const cam = this.camera();
    const x0 = Math.floor(cam.x / T) - 1, y0 = Math.floor(cam.y / T) - 1;
    for (let ty = y0; ty < y0 + H / T + 3; ty++) for (let tx = x0; tx < x0 + W / T + 3; tx++) {
      const sx = tx * T - cam.x, sy = ty * T - cam.y;
      const tile = tileAt(d, tx, ty);
      if (tile !== TILE_WALL) { drawSprite(c, FLOOR_TILES[hash(tx, ty) % 10 < 7 ? 0 : (hash(tx, ty) % 7) + 1], sx + 8, sy + 16); continue; }
      const below = tileAt(d, tx, ty + 1) !== TILE_WALL;
      if (below) {
        drawSprite(c, 'wall_mid', sx + 8, sy + 16);
        const h = hash(tx, ty) % 23;
        if (h < 3 && tx % 4 !== 2) drawSprite(c, ['wall_banner_red', 'wall_banner_blue', 'wall_banner_green'][h], sx + 8, sy + 16);
        continue;
      }
      let near = false;
      for (let oy = -1; oy <= 2 && !near; oy++) for (let ox = -1; ox <= 1; ox++) if (tileAt(d, tx + ox, ty + oy) !== TILE_WALL) { near = true; break; }
      if (!near) continue;
      // wall seen from above: dark stone with a light rim towards the room
      c.fillStyle = '#231e2e';
      c.fillRect(sx, sy, T, T);
      c.fillStyle = '#3d3550';
      if (tileAt(d, tx - 1, ty) !== TILE_WALL) c.fillRect(sx, sy, 2, T);
      if (tileAt(d, tx + 1, ty) !== TILE_WALL) c.fillRect(sx + T - 2, sy, 2, T);
      if (tileAt(d, tx, ty - 1) !== TILE_WALL) c.fillRect(sx, sy, T, 2);
      if (tileAt(d, tx, ty + 2) !== TILE_WALL && tileAt(d, tx, ty + 1) === TILE_WALL) c.fillRect(sx, sy + T - 2, T, 2);
    }
    for (const t of d.torches) this.drawTorch(t.x * T + 8 - cam.x, t.y * T + 6 - cam.y);

    type Drawable = { y: number; draw: () => void };
    const list: Drawable[] = [];
    for (const pr of this.props) list.push({ y: pr.y - 4, draw: () => this.drawProp(pr, pr.x - cam.x, pr.y - cam.y) });
    for (const e of this.enemies) if (e.alive) list.push({ y: e.y, draw: () => drawSprite(c, art(`${e.def.sprite}${e.moving ? 'Run' : 'Idle'}`), e.x - cam.x, e.y - cam.y, this.time * 7 + e.id, e.flip, e.def.boss ? 1 : 1) });
    const p = this.player;
    list.push({ y: p.y, draw: () => drawSprite(c, art(p.moving ? 'heroRun' : 'heroIdle'), p.x - cam.x, p.y - cam.y, this.time * 8, p.flip) });
    list.sort((a, b) => a.y - b.y).forEach((it) => it.draw());

    const lights: Light[] = [{ x: p.x - cam.x, y: p.y - 10 - cam.y, radius: 120, color: '#ffe3b0', strength: 0.6 }];
    for (const t of d.torches) lights.push({ x: t.x * T + 8 - cam.x, y: t.y * T + 4 - cam.y, radius: 92, color: '#ff8a3d', strength: 1.1, flicker: 0.3 });
    for (const pr of this.props) {
      if (pr.kind === 'checkpoint') lights.push({ x: pr.x - cam.x, y: pr.y - 8 - cam.y, radius: 46, color: '#7ff3ff', strength: 1, flicker: 0.1 });
      if (pr.kind === 'stairs' && this.bossDefeated) lights.push({ x: pr.x - cam.x, y: pr.y - 8 - cam.y, radius: 40, color: '#b78aff', strength: 1, flicker: 0.15 });
      if (pr.kind === 'chest' && !pr.opened) lights.push({ x: pr.x - cam.x, y: pr.y - 6 - cam.y, radius: 22, color: '#ffd166', strength: 0.7, flicker: 0.1 });
    }
    for (const e of this.enemies) if (e.alive && e.def.id === 'slime') lights.push({ x: e.x - cam.x, y: e.y - 6 - cam.y, radius: 20, color: '#6be07a', strength: 0.6 });
    this.lighting.render(c, lights, this.time, 0.86);
    this.effects.drawParticles(c, cam.x, cam.y);
    this.effects.drawTexts(c, cam.x, cam.y);
    if (this.scene === 'explore') {
      const pr = this.nearestProp();
      if (pr) this.text(pr.kind === 'checkpoint' ? 'E  Rasten' : pr.kind === 'stairs' ? 'E  Hinab' : pr.opened ? '' : 'E  Öffnen', pr.x - cam.x, pr.y - 22 - cam.y, '#ffffff', 'center');
    }
    this.renderHud();
  }

  private drawProp(pr: Prop, x: number, y: number): void {
    if (pr.kind === 'chest') drawSprite(this.ctx, art(pr.opened ? 'chestOpen' : 'chest'), x, y, pr.opened ? 2 : 0);
    if (pr.kind === 'checkpoint') {
      drawSpriteTinted(this.ctx, art('chest'), x, y, '#7ff3ff', 0.45, 0);
      if (Math.random() < 0.08) this.effects.emit(pr.x, pr.y - 10, 1, { colors: ['#e8ffff', '#7ff3ff'], speed: 10, gravity: -15, max: 1.2 });
    }
    if (pr.kind === 'stairs') drawSprite(this.ctx, art('stairs'), x, y + 2, 0);
  }

  private drawTorch(x: number, y: number): void {
    const c = this.ctx;
    const f = Math.sin(this.time * 14 + x) * 0.6;
    c.fillStyle = '#5a3a26'; c.fillRect(Math.round(x) - 1, Math.round(y) + 2, 3, 6);
    c.fillStyle = '#ff5a1f'; c.fillRect(Math.round(x) - 2, Math.round(y - 3 + f * 0.3), 5, 5);
    c.fillStyle = '#ffc23d'; c.fillRect(Math.round(x) - 1, Math.round(y - 4 + f * 0.5), 3, 4);
    c.fillStyle = '#fff4b0'; c.fillRect(Math.round(x), Math.round(y - 2), 1, 2);
  }

  private renderHud(): void {
    const c = this.ctx;
    const p = this.player;
    c.fillStyle = 'rgba(8,6,16,0.75)'; c.fillRect(4, 4, 112, 22);
    c.fillStyle = '#3a1820'; c.fillRect(8, 8, 104, 6);
    c.fillStyle = p.hp / p.maxHp < 0.35 ? '#ff4d6a' : '#d0394a'; c.fillRect(8, 8, Math.round(104 * Math.max(0, p.hp) / p.maxHp), 6);
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(8, 8, Math.round(104 * Math.max(0, p.hp) / p.maxHp), 2);
    this.text(`${Math.max(0, Math.ceil(p.hp))}/${p.maxHp}`, 10, 23, '#ffffff', 'left', 6);
    this.text(`${p.gold}G`, 112, 23, '#ffd166', 'right', 6);
    this.text(`Etage ${this.floor}`, W - 6, 12, '#c9cfdd', 'right', 6);
    if (this.scene === 'explore') this.text('Tab Rucksack  M Karte  E Aktion', W / 2, H - 5, 'rgba(201,207,221,0.6)', 'center', 6);
  }

  private renderToast(): void {
    if (this.toast.life <= 0) return;
    const c = this.ctx;
    c.globalAlpha = Math.min(1, this.toast.life);
    c.font = FONT;
    const w = c.measureText(this.toast.text).width + 16;
    c.fillStyle = 'rgba(8,6,16,0.85)'; c.fillRect(W / 2 - w / 2, 30, w, 16);
    c.strokeStyle = '#ffd166'; c.strokeRect(W / 2 - w / 2 + 0.5, 30.5, w - 1, 15);
    this.text(this.toast.text, W / 2, 42, '#ffffff', 'center');
    c.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- combat
  private startCombat(enemy: Enemy): void {
    const stats = scaleEnemy(enemy.def, this.floor);
    const result = simulateCombat(statsFromBackpack(this.backpack, this.player.maxHp), this.player.hp, stats, this.rng);
    this.fight = { enemy, stats, result, t: 0, index: 0, hp: this.player.hp, enemyHp: stats.hp, done: 0, swing: 0, enemySwing: 0 };
    this.projectiles = [];
    this.scene = 'combat';
  }

  private updateCombat(dt: number): void {
    const f = this.fight!;
    const speed = this.input.isDown(' ') ? 6 : 1.4;
    f.swing = Math.max(0, f.swing - dt * 4);
    f.enemySwing = Math.max(0, f.enemySwing - dt * 4);
    this.projectiles = this.projectiles.filter((pr) => (pr.t += dt) < pr.dur);
    if (f.index < f.result.events.length) {
      f.t += dt * speed;
      while (f.index < f.result.events.length && f.result.events[f.index].t <= f.t) this.playEvent(f.result.events[f.index++]);
      return;
    }
    f.done += dt;
    if (f.done < 1.2) return;
    // apply the outcome
    this.player.hp = f.result.playerHp;
    for (const uid of f.result.usedPotions) this.backpack.remove(uid);
    let arrows = f.result.usedArrows;
    for (const pl of [...this.backpack.placements]) {
      if (arrows <= 0 || pl.item.defId !== 'arrows') continue;
      const take = Math.min(arrows, pl.item.count);
      pl.item.count -= take;
      arrows -= take;
      if (pl.item.count <= 0) this.backpack.remove(pl.item.uid);
    }
    this.fight = null;
    if (f.result.winner === 'enemy') { this.scene = 'dead'; return; }
    f.enemy.alive = false;
    this.scene = 'explore';
    this.effects.emit(f.enemy.x, f.enemy.y - 8, 30, { colors: f.enemy.def.id === 'slime' ? ['#c4ffcc', '#6be07a', '#2f8a3e'] : ['#ffffff', '#a9b0c8', '#6a7190'], speed: 50, gravity: 90 });
    if (f.enemy.def.boss) { this.bossDefeated = true; this.say('Boss besiegt! Die Treppe ist offen.'); this.giveLoot('boss'); }
    else this.giveLoot('enemy');
  }

  private playEvent(e: CombatEvent): void {
    const f = this.fight!;
    const px = W / 2 - 70, ex = W / 2 + 70, y = H / 2 + 20;
    const weapon = this.backpack.find(e.source);
    if (e.type === 'hit' || e.type === 'crit') {
      f.enemyHp -= e.amount;
      f.swing = 1;
      const kind = weapon ? defOf(weapon.item).kind : 'melee';
      if (kind === 'ranged' || kind === 'magic') {
        const el = weapon && defOf(weapon.item).element === 'ice' ? 'ice' : kind === 'magic' ? 'fire' : 'arrow';
        this.projectiles.push({ x: px + 14, y: y - 18, tx: ex - 10, ty: y - 18, t: 0, dur: 0.25, kind: el });
      }
      const crit = e.type === 'crit';
      this.effects.emit(ex, y - 18, crit ? 18 : 8, { colors: crit ? ['#ffffff', '#ffd166', '#ff8a3d'] : ['#ffffff', '#ffb347'], speed: crit ? 70 : 45 });
      this.effects.text(ex + (Math.random() - 0.5) * 16, y - 44, crit ? `${e.amount}!` : `${e.amount}`, crit ? '#ffd166' : '#ffffff');
      this.effects.addShake(crit ? 3 : 1.2);
    } else if (e.type === 'enemyHit') {
      f.hp -= e.amount;
      f.enemySwing = 1;
      this.effects.emit(px, y - 16, 10, { colors: ['#ffdddd', '#ff4d6a', '#7a1f28'], speed: 45 });
      this.effects.text(px + (Math.random() - 0.5) * 16, y - 44, `-${e.amount}`, '#ff4d6a');
      this.effects.addShake(2.4);
      this.effects.flash = 0.6;
    } else if (e.type === 'heal') {
      f.hp += e.amount;
      this.effects.emit(px, y - 10, 20, { colors: ['#e9ffe9', '#6be07a'], speed: 20, gravity: -40, max: 1 });
      this.effects.text(px, y - 50, `+${e.amount}`, '#6be07a');
    } else if (e.type === 'burn' || e.type === 'poison') {
      f.enemyHp -= e.amount;
      this.effects.emit(ex, y - 12, 6, { colors: e.type === 'burn' ? ['#fff2a8', '#ff8a3d', '#d0394a'] : ['#e0ffd0', '#9bff5c', '#3f8a1f'], speed: 18, gravity: -40 });
      this.effects.text(ex + 14, y - 34, `${e.amount}`, e.type === 'burn' ? '#ff8a3d' : '#9bff5c');
    } else if (e.type === 'slow') {
      this.effects.emit(ex, y - 16, 6, { colors: ['#ffffff', '#7ff3ff', '#5bb8ff'], speed: 25 });
    } else if (e.type === 'miss') {
      this.effects.text(px, y - 44, 'Daneben', '#a9b0c8');
    } else if (e.type === 'noArrows' && f.index < 40) {
      this.effects.text(px, y - 54, 'Keine Pfeile!', '#ffd166');
    }
  }

  private renderCombat(): void {
    const c = this.ctx;
    const f = this.fight!;
    c.fillStyle = 'rgba(4,2,12,0.7)'; c.fillRect(0, 0, W, H);
    const bx = W / 2 - 130, by = H / 2 - 62, bw = 260, bh = 118;
    c.save();
    c.beginPath(); c.rect(bx, by, bw, bh); c.clip();
    c.fillStyle = '#1c1828'; c.fillRect(bx, by, bw, bh);
    for (let x = bx; x < bx + bw; x += T) { drawSprite(c, 'wall_top_mid', x + 8, by + 16); drawSprite(c, 'wall_mid', x + 8, by + 32); }
    for (let x = bx; x < bx + bw; x += T) for (let y = by + 32; y < by + bh; y += T) drawSprite(c, FLOOR_TILES[hash(x, y) % 10 < 8 ? 0 : 1 + (hash(x, y) % 3)], x + 8, y + 16);
    drawSprite(c, 'wall_banner_red', bx + 72, by + 32);
    drawSprite(c, 'wall_banner_red', bx + bw - 72, by + 32);
    c.restore();
    c.strokeStyle = '#ffd166'; c.lineWidth = 1; c.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    const px = W / 2 - 70, ex = W / 2 + 70, y = H / 2 + 20;
    const lunge = Math.sin(f.swing * Math.PI) * 8, enemyLunge = Math.sin(f.enemySwing * Math.PI) * 8;
    this.lighting.render(c, [
      { x: px, y: y - 16, radius: 80, color: '#ffe3b0', strength: 0.7 },
      { x: ex, y: y - 16, radius: 70, color: f.enemy.def.boss ? '#ff4d3d' : '#8affb0', strength: 0.9, flicker: 0.15 },
      ...this.projectiles.map((pr) => ({ x: pr.x + (pr.tx - pr.x) * (pr.t / pr.dur), y: pr.y, radius: 26, color: pr.kind === 'ice' ? '#7ff3ff' : pr.kind === 'fire' ? '#ff8a3d' : '#ffe3b0', strength: 1 })),
    ], this.time, 0.55);
    drawSprite(c, art('heroIdle'), px + lunge, y, this.time * 8, false, 2);
    drawSprite(c, art(`${f.enemy.def.sprite}Idle`), ex - enemyLunge, y, this.time * 7, true, 2);
    for (const pr of this.projectiles) {
      const k = pr.t / pr.dur;
      const x = pr.x + (pr.tx - pr.x) * k;
      c.fillStyle = pr.kind === 'ice' ? '#bff8ff' : pr.kind === 'fire' ? '#ffb347' : '#e8e1c8';
      if (pr.kind === 'arrow') c.fillRect(Math.round(x) - 5, pr.y, 10, 1);
      else { c.fillRect(Math.round(x) - 2, pr.y - 2, 4, 4); this.effects.emit(x, pr.y, 1, { colors: pr.kind === 'ice' ? ['#ffffff', '#7ff3ff'] : ['#fff2a8', '#ff5a2a'], speed: 8, max: 0.3 }); }
    }
    this.effects.drawParticles(c);
    this.effects.drawTexts(c);
    this.bar(bx + 10, by + 8, 100, Math.max(0, f.hp), this.player.maxHp, '#d0394a', 'Du');
    this.bar(bx + bw - 110, by + 8, 100, Math.max(0, f.enemyHp), f.stats.hp, f.enemy.def.boss ? '#ff8a3d' : '#6be07a', f.enemy.def.name);
    if (f.index >= f.result.events.length) {
      const win = f.result.winner === 'player';
      this.text(win ? 'SIEG!' : 'BESIEGT', W / 2, by + bh / 2 + 4, win ? '#ffd166' : '#ff4d6a', 'center', 16);
    } else this.text('Leertaste: schneller', W / 2, by + bh - 6, 'rgba(201,207,221,0.6)', 'center', 6);
  }

  private bar(x: number, y: number, w: number, value: number, max: number, color: string, label: string): void {
    const c = this.ctx;
    c.fillStyle = '#0b0910'; c.fillRect(x, y, w, 7);
    c.fillStyle = color; c.fillRect(x + 1, y + 1, Math.round((w - 2) * Math.min(1, value / max)), 5);
    this.text(`${label} ${Math.ceil(value)}`, x, y + 17, '#ffffff', 'left', 6);
  }

  // ---------------------------------------------------------------- inventory
  private openInventory(mode: InventoryMode, items: Item[] = []): void {
    this.invMode = mode;
    this.list = mode === 'stash' ? this.stash : items;
    this.drag = null;
    this.scene = 'inventory';
  }

  private bagOrigin(): { x: number; y: number; cell: number } {
    const cell = this.backpack.width > 7 ? 14 : 16;
    return { x: 24, y: 44, cell };
  }

  private listSlot(i: number): { x: number; y: number; s: number } {
    const s = 24;
    return { x: 236 + (i % 5) * (s + 4), y: 52 + Math.floor(i / 5) * (s + 4), s };
  }

  private updateInventory(): void {
    const m = this.input.mouse;
    const bag = this.backpack;
    const o = this.bagOrigin();
    const fine = o.cell / SUB;
    if (this.drag) {
      if (this.input.wasPressed('r') || m.rightClicked) this.drag.rotation = (this.drag.rotation + 1) % 4;
      this.drag.item.rotation = this.drag.rotation;
      if (m.released) {
        const target = this.dropTarget();
        const item = this.drag.item;
        if (target && bag.place(item, target.x, target.y)) { /* placed */ }
        else if (this.overList()) { this.list.push(item); }
        else if (this.drag.from === 'bag' && this.dragOrigin) { item.rotation = this.dragOrigin.rotation; bag.place(item, this.dragOrigin.x, this.dragOrigin.y); }
        else this.list.push(item);
        this.drag = null;
      }
      return;
    }
    if (m.clicked) {
      const fx = Math.floor((m.x - o.x) / fine), fy = Math.floor((m.y - o.y) / fine);
      const placed = fx >= 0 && fy >= 0 ? bag.itemAt(fx, fy) : undefined;
      if (placed) {
        this.dragOrigin = { x: placed.x, y: placed.y, rotation: placed.item.rotation };
        bag.remove(placed.item.uid);
        this.drag = { item: placed.item, from: 'bag', x: 0, y: 0, rotation: placed.item.rotation };
        return;
      }
      const index = this.listIndexAt(m.x, m.y);
      if (index >= 0) {
        const item = this.list.splice(index, 1)[0];
        this.drag = { item, from: 'list', x: 0, y: 0, rotation: item.rotation };
        return;
      }
      if (m.x > W - 70 && m.y < 22) this.closeInventory();
    }
    if (m.rightClicked) {
      const fx = Math.floor((m.x - o.x) / fine), fy = Math.floor((m.y - o.y) / fine);
      const placed = bag.itemAt(fx, fy);
      if (placed && defOf(placed.item).kind === 'potion' && this.player.hp < this.player.maxHp) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + (defOf(placed.item).heal ?? 0));
        bag.remove(placed.item.uid);
        this.say('Getrunken!');
      }
    }
    if (this.input.wasPressed('tab', 'escape', 'i')) this.closeInventory();
    if (this.input.wasPressed('enter') && this.invMode === 'loot') {
      for (const item of [...this.list]) if (bag.autoPlace(item)) this.list.splice(this.list.indexOf(item), 1);
    }
  }

  private closeInventory(): void {
    if (this.invMode === 'loot' && this.list.length) this.say(`${this.list.length} Item(s) liegen gelassen`);
    if (this.invMode === 'stash') this.stash = this.list;
    this.list = [];
    this.scene = 'explore';
  }

  private overList(): boolean {
    const m = this.input.mouse;
    return m.x >= 228 && m.x <= W - 8 && m.y >= 36 && m.y <= H - 32;
  }

  private listIndexAt(x: number, y: number): number {
    for (let i = 0; i < this.list.length; i++) {
      const s = this.listSlot(i);
      if (x >= s.x && x < s.x + s.s && y >= s.y && y < s.y + s.s) return i;
    }
    return -1;
  }

  /** Fine-grid position under the mouse for the dragged item, snapped to whole cells for large items. */
  private dropTarget(): { x: number; y: number } | null {
    if (!this.drag) return null;
    const o = this.bagOrigin();
    const fine = o.cell / SUB;
    const def = defOf(this.drag.item);
    const m = this.input.mouse;
    if (def.size === 'small') {
      const x = Math.floor((m.x - o.x) / fine), y = Math.floor((m.y - o.y) / fine);
      return x >= 0 && y >= 0 && x < this.backpack.fineWidth && y < this.backpack.fineHeight ? { x, y } : null;
    }
    const matrix = rotateTimes(SHAPES[def.shape], this.drag.rotation);
    const cx = Math.round((m.x - o.x) / o.cell - matrix[0].length / 2);
    const cy = Math.round((m.y - o.y) / o.cell - matrix.length / 2);
    if (cx < -matrix[0].length || cy < -matrix.length || cx > this.backpack.width || cy > this.backpack.height) return null;
    return { x: cx * SUB, y: cy * SUB };
  }

  private renderInventory(): void {
    const c = this.ctx;
    const bag = this.backpack;
    const o = this.bagOrigin();
    const fine = o.cell / SUB;
    c.fillStyle = 'rgba(4,2,12,0.82)'; c.fillRect(0, 0, W, H);
    const title = this.invMode === 'loot' ? 'BEUTE' : this.invMode === 'stash' ? 'TRUHE' : 'RUCKSACK';
    this.text(title, W / 2, 16, '#ffd166', 'center', 8);
    // backpack frame
    const bw = bag.width * o.cell, bh = bag.height * o.cell;
    c.fillStyle = '#2b1d14'; c.fillRect(o.x - 8, o.y - 14, bw + 16, bh + 22);
    c.fillStyle = '#5a3a26'; c.fillRect(o.x - 6, o.y - 12, bw + 12, bh + 18);
    c.fillStyle = '#8b5a3c'; c.fillRect(o.x + bw / 2 - 14, o.y - 18, 28, 6);
    this.text(`Rucksack ${bag.width}×${bag.height}`, o.x, o.y - 4, '#f2c6a0', 'left', 6);
    for (let y = 0; y < bag.height; y++) for (let x = 0; x < bag.width; x++) {
      c.fillStyle = (x + y) % 2 ? '#3b2a1e' : '#33241a';
      c.fillRect(o.x + x * o.cell, o.y + y * o.cell, o.cell - 1, o.cell - 1);
      c.fillStyle = '#46321f';
      c.fillRect(o.x + x * o.cell + fine - 0.5, o.y + y * o.cell, 1, o.cell - 1);
      c.fillRect(o.x + x * o.cell, o.y + y * o.cell + fine - 0.5, o.cell - 1, 1);
    }
    for (const p of bag.placements) this.drawItemInBag(p.item, o.x + p.x * fine, o.y + p.y * fine, fine, 1);
    // glow lines between gems and weapons
    for (const p of bag.placements) {
      if (!isWeapon(defOf(p.item))) continue;
      const elements = bag.elementsFor(p.item.uid);
      if (!elements.length) continue;
      const pulse = 0.4 + 0.3 * Math.sin(this.time * 4);
      c.strokeStyle = elementColor(elements[0]);
      c.globalAlpha = pulse;
      for (const [x, y] of Backpack.footprint(p.item, p.x, p.y)) c.strokeRect(o.x + x * fine + 0.5, o.y + y * fine + 0.5, fine - 1, fine - 1);
      c.globalAlpha = 1;
    }
    // right side list
    const listName = this.invMode === 'loot' ? 'Gefunden' : this.invMode === 'stash' ? 'Lager (unbegrenzt)' : 'Ablegen';
    c.fillStyle = 'rgba(20,16,32,0.9)'; c.fillRect(228, 36, W - 236, H - 70);
    c.strokeStyle = '#4c4568'; c.strokeRect(228.5, 36.5, W - 237, H - 71);
    this.text(listName, 234, 47, '#c9cfdd', 'left', 6);
    this.list.forEach((item, i) => {
      const s = this.listSlot(i);
      c.fillStyle = '#2a2537'; c.fillRect(s.x, s.y, s.s, s.s);
      c.strokeStyle = TIERS[item.tier].color; c.strokeRect(s.x + 0.5, s.y + 0.5, s.s - 1, s.s - 1);
      this.drawIcon(item, s.x + 2, s.y + 2, s.s - 4, s.s - 4, 0);
      if (item.count > 1) this.text(`${item.count}`, s.x + s.s - 2, s.y + s.s - 2, '#ffffff', 'right', 6);
    });
    // stats
    const st = statsFromBackpack(bag, this.player.maxHp);
    const dps = st.weapons.reduce((sum, w) => sum + w.damage / w.cooldown, 0);
    this.text(`Leben ${Math.ceil(this.player.hp)}/${this.player.maxHp}  Schaden/s ${dps.toFixed(1)}  Rüstung ${st.defense}  Pfeile ${st.arrows}`, 8, H - 18, '#c9cfdd', 'left', 6);
    this.text(this.invMode === 'loot' ? 'Ziehen: einpacken  R: drehen  Enter: alles rein' : 'Ziehen: verschieben  R: drehen  Rechtsklick Trank: trinken', 8, H - 6, 'rgba(201,207,221,0.6)', 'left', 6);
    c.fillStyle = '#5a3a26'; c.fillRect(W - 66, 6, 60, 14);
    this.text('Fertig', W - 36, 16, '#ffffff', 'center', 6);
    // dragged item + ghost
    const m = this.input.mouse;
    if (this.drag) {
      const target = this.dropTarget();
      if (target) {
        const ok = bag.canPlace(this.drag.item, target.x, target.y);
        c.fillStyle = ok ? 'rgba(107,224,122,0.35)' : 'rgba(255,77,106,0.35)';
        for (const [x, y] of Backpack.footprint(this.drag.item, target.x, target.y)) c.fillRect(o.x + x * fine, o.y + y * fine, fine, fine);
      }
      const def = defOf(this.drag.item);
      const matrix = def.size === 'small' ? [[1]] : rotateTimes(SHAPES[def.shape], this.drag.rotation);
      const scale = def.size === 'small' ? fine : o.cell;
      this.drawItemInBag(this.drag.item, m.x - (matrix[0].length * scale) / 2, m.y - (matrix.length * scale) / 2, fine, 0.85);
    } else {
      const fx = Math.floor((m.x - o.x) / fine), fy = Math.floor((m.y - o.y) / fine);
      const hovered = bag.itemAt(fx, fy)?.item ?? this.list[this.listIndexAt(m.x, m.y)];
      if (hovered) this.tooltip(hovered, m.x, m.y);
    }
  }

  /** Draws an item's sprite inside a box, rotated with the item and tinted by its material. */
  private drawIcon(item: Item, x: number, y: number, w: number, h: number, rotation: number): void {
    const name = this.spriteFor(item);
    const size = spriteSize(name);
    const sw = rotation % 2 ? size.h : size.w, sh = rotation % 2 ? size.w : size.h;
    const scale = Math.min(2, Math.max(1, Math.floor(Math.min(w / sw, h / sh))));
    const fits = sw * scale <= w + 1 && sh * scale <= h + 1;
    const finalScale = fits ? scale : Math.max(0.5, Math.min(w / sw, h / sh));
    const tint = item.tier === 'iron' ? 0 : item.tier === 'silver' ? 0.35 : item.tier === 'gold' ? 0.45 : 0.5;
    drawSpriteTinted(this.ctx, name, x + w / 2, y + h / 2 + (size.h * finalScale) / 2, TIERS[item.tier].color, tint, 0, false, finalScale, rotation);
  }

  private spriteFor(item: Item): string {
    const def = defOf(item);
    return art(def.sprite);
  }

  private drawItemInBag(item: Item, x: number, y: number, fine: number, alpha: number): void {
    const c = this.ctx;
    const def = defOf(item);
    c.globalAlpha = alpha;
    const tierColor = TIERS[item.tier].color;
    const base = def.kind === 'gem' ? '#3a2350' : def.kind === 'potion' ? '#3b1f28' : def.kind === 'armor' ? '#1f2c44' : def.kind === 'ammo' ? '#3a3020' : '#2b2f3e';
    const cells = def.size === 'small' ? [[0, 0]] : cellsOf(rotateTimes(SHAPES[def.shape], item.rotation)).map(([cx, cy]) => [cx * SUB, cy * SUB]);
    const size = def.size === 'small' ? fine : fine * SUB;
    for (const [cx, cy] of cells) {
      c.fillStyle = base;
      c.fillRect(Math.round(x + cx * fine), Math.round(y + cy * fine), size - 1, size - 1);
      c.fillStyle = hasTier(def) ? tierColor : 'rgba(255,255,255,0.15)';
      c.globalAlpha = alpha * (hasTier(def) ? 0.5 : 1);
      c.fillRect(Math.round(x + cx * fine), Math.round(y + cy * fine), size - 1, 1);
      c.globalAlpha = alpha;
    }
    const matrix = def.size === 'small' ? [[1]] : rotateTimes(SHAPES[def.shape], item.rotation);
    const w = matrix[0].length * size, h = matrix.length * size;
    this.drawIcon(item, x, y, w, h, def.size === 'small' ? 0 : item.rotation);
    if (item.tier === 'diamond' || item.tier === 'gold') {
      if (Math.random() < 0.15) this.effects.emit(x + Math.random() * w, y + Math.random() * h, 1, { colors: [item.tier === 'diamond' ? '#ffffff' : '#fff7c2', tierColor], speed: 6, max: 0.6 });
    }
    if (item.count > 1) this.text(`${item.count}`, x + w - 1, y + h - 1, '#ffffff', 'right', 6);
    c.globalAlpha = 1;
    if (def.kind === 'gem') {
      c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, 8);
      g.addColorStop(0, elementColor(def.element!) + '88');
      g.addColorStop(1, elementColor(def.element!) + '00');
      c.fillStyle = g;
      c.fillRect(x - 6, y - 6, w + 12, h + 12);
      c.globalCompositeOperation = 'source-over';
    }
  }

  private tooltip(item: Item, mx: number, my: number): void {
    const c = this.ctx;
    const def = defOf(item);
    const lines: Array<[string, string]> = [[itemLabel(item), hasTier(def) ? TIERS[item.tier].color : '#ffffff']];
    const mult = TIERS[item.tier].multiplier;
    if (def.damage) lines.push([`Schaden ${Math.round(def.damage * mult)} alle ${def.cooldown}s`, '#ffb3a0']);
    if (def.defense) lines.push([`Rüstung +${Math.round(def.defense * mult)}`, '#a0c8ff']);
    if (def.heal) lines.push([`Heilt ${def.heal}`, '#a0ffb0']);
    lines.push([def.description, '#a9b0c8']);
    c.font = '6px "Press Start 2P", monospace';
    const w = Math.max(...lines.map(([t]) => c.measureText(t).width)) + 10;
    const h = lines.length * 10 + 6;
    const x = Math.min(W - w - 2, mx + 8), y = Math.min(H - h - 2, my + 8);
    c.fillStyle = 'rgba(8,6,16,0.95)'; c.fillRect(x, y, w, h);
    c.strokeStyle = lines[0][1]; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    lines.forEach(([t, color], i) => this.text(t, x + 5, y + 11 + i * 10, color, 'left', 6));
  }

  // ---------------------------------------------------------------- map / death
  private renderMap(): void {
    const c = this.ctx;
    const d = this.dungeon;
    c.fillStyle = 'rgba(4,2,12,0.88)'; c.fillRect(0, 0, W, H);
    this.text(`KARTE  Etage ${this.floor}`, W / 2, 18, '#ffd166', 'center');
    const cs = 30;
    const ox = Math.round(W / 2 - (d.gridWidth * cs) / 2), oy = 34;
    const here = roomAtTile(d, Math.floor(this.player.x / T), Math.floor((this.player.y - 4) / T));
    for (const room of d.rooms) {
      if (!this.explored.has(room.id)) continue;
      for (const [cx, cy] of room.cells) {
        c.fillStyle = room.id === here ? '#5b4a8a' : '#2f2944';
        c.fillRect(ox + cx * cs + 1, oy + cy * cs + 1, cs - 2, cs - 2);
      }
    }
    for (const door of d.doors) {
      if (!this.explored.has(door.a) && !this.explored.has(door.b)) continue;
      const a = d.rooms[door.a].cells[0], b = d.rooms[door.b].cells[0];
      c.strokeStyle = 'rgba(201,207,221,0.25)';
      c.beginPath(); c.moveTo(ox + a[0] * cs + cs / 2, oy + a[1] * cs + cs / 2); c.lineTo(ox + b[0] * cs + cs / 2, oy + b[1] * cs + cs / 2); c.stroke();
    }
    for (const pr of this.props) {
      if (!this.explored.has(pr.room)) continue;
      const x = ox + (pr.x / (T * 8)) * cs, y = oy + (pr.y / (T * 8)) * cs;
      c.fillStyle = pr.kind === 'checkpoint' ? '#7ff3ff' : pr.kind === 'stairs' ? '#b78aff' : pr.opened ? '#5a4a30' : '#ffd166';
      c.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
    }
    for (const e of this.enemies) if (e.alive && e.def.boss && this.explored.has(e.room)) { c.fillStyle = '#ff4d3d'; c.fillRect(Math.round(ox + (e.x / (T * 8)) * cs) - 3, Math.round(oy + (e.y / (T * 8)) * cs) - 3, 6, 6); }
    const blink = Math.floor(this.time * 3) % 2 === 0;
    if (blink) { c.fillStyle = '#ffffff'; c.fillRect(Math.round(ox + (this.player.x / (T * 8)) * cs) - 2, Math.round(oy + (this.player.y / (T * 8)) * cs) - 2, 4, 4); }
    this.text('weiß Du  türkis Checkpoint  gelb Truhe  rot Boss  lila Treppe', W / 2, H - 10, '#a9b0c8', 'center', 6);
  }

  private renderDead(): void {
    const c = this.ctx;
    c.fillStyle = 'rgba(30,0,6,0.8)'; c.fillRect(0, 0, W, H);
    this.text('DU BIST GEFALLEN', W / 2, H / 2 - 10, '#ff4d6a', 'center', 16);
    this.text('Enter: zurück zum letzten Checkpoint', W / 2, H / 2 + 16, '#ffffff', 'center');
  }

  // ---------------------------------------------------------------- helpers
  text(text: string, x: number, y: number, color: string, align: CanvasTextAlign = 'left', size = 8): void {
    const c = this.ctx;
    c.font = `${size}px "Press Start 2P", monospace`;
    c.textAlign = align;
    c.fillStyle = 'rgba(0,0,0,0.85)';
    c.fillText(text, Math.round(x) + 1, Math.round(y) + 1);
    c.fillStyle = color;
    c.fillText(text, Math.round(x), Math.round(y));
    c.textAlign = 'left';
  }
}

function hash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return Math.abs(h ^ (h >>> 16));
}

function elementColor(element: string): string {
  return element === 'fire' ? '#ff8a3d' : element === 'ice' ? '#7ff3ff' : element === 'poison' ? '#9bff5c' : '#ffd166';
}
