import { deepestAfter, recordMessage, recordNews } from '../logic/quest';
import { drawDepthGauge } from './depth-gauge';
import { Backpack, SUB } from '../logic/backpack';
import { ENEMIES, BASE_HP, scaleEnemy, type EnemyDef } from '../logic/combat';
import { generateDungeon, hasLineOfSight, isWalkable, ROOM_TILES, roomAtTile, tileAt, TILE_DOOR, TILE_WALL, type CrystalSpot, type Dungeon } from '../logic/dungeon';
import { ARMOR_SETS, createItem, defOf, hasTier, isWeapon, itemLabel, ITEMS, TIER_ORDER, TIERS, type ArmorSet, type Element, type Item, type Tier } from '../logic/items';
import { rollLoot, type LootSource } from '../logic/loot';
import { benchItems, benchOptions, canCraft, missingFor, materialCounts, rollMaterials, takePlan, tierStat, type BenchItem, type Recipe } from '../logic/crafting';
import { DODGE_COOLDOWN, DODGE_RETRY, DODGE_SPEED, TACTICS, dodgeChance, dodgeDirection, flowField, nextStep, orbitTarget, packOf, shotThreatens, shouldOrbit } from '../logic/ai';
import { barValue, inBox, moveSelection, rowAt, titleMenu, titleRows, type Box } from '../logic/menu';
import { changeSetting, displayText, SETTING_LABELS, SETTING_ROWS, settingText, type SettingKey } from '../logic/settings';
import { clampScroll, maxScroll, nextSortMode, SORT_LABELS, sortItems, visibleRange, type SortMode } from '../logic/storage';
import { gateEntry, generateHub, HUB_FLOOR, NPCS, unlockedFloors, type NpcId } from '../logic/hub';
import { fuseGems, gemLevel, gemName, MAX_SOCKETS, socketPlan } from '../logic/gems';
import { gemChoices, needsConfirm, sellPrice, smithWeapons, type Owned } from '../logic/smith';
import { SoundBoard } from './audio';
import { battleLevel, fireLevel } from '../render/sound';
import { MAP_ICONS, mapScale, roomVisibility, visibleMarkers, type MarkerKind, type MarkerSource, type Visibility } from '../logic/map';
import { createRng, type Rng } from '../logic/rng';
import { cellsOf, rotateTimes, SHAPES } from '../logic/shapes';
import { FIREBALL, FROST_STAFF, freezeTime, splashProfile, splashTargets, applyElements, itemDefense, chainProfile, chainTargets, interruptsWindup, pierceProfile, arrowCount, damageToPlayer, handProfile, meleeHits, rollHit, statusDps, takeArrow, type HandProfile, type Status } from '../logic/weapons';
import { activeSet, ARMOR_SLOTS, bestShine, bestToWear, emptyEquipment, equip, fits, playerDefense, restoreEquipment, setBonus, setCount, SLOT_NAMES, slotFor, unequip, wearsAnything, withSetBonus, wornItems, wornLook, wornRamps, type ArmorSlot, type Equipment } from '../logic/equipment';
import { Effects, Lighting, type Light } from '../render/effects';
import { drawKnightMetal, drawSprite, drawSpriteMetal, drawSpriteTinted, spriteSize } from '../render/sprites';
import { art, FLOOR_TILES } from './art';
import { Input } from './input';
import { CRYSTALS, NEON, clusterShards, crystalPulse } from '../render/neon';
import { drawCrystal, TitleScreen } from './title';
import { DETAIL_COLORS, DETAIL_PIXELS, DUST_LAYERS, dustSpeck, floorDetail, hasShaft, shadowSize, shaftStrength, wallShade } from '../render/depth';
import { BIOME_NAMES } from '../logic/biome';
import { flameForFloor, floorTileIndex, roomTheme, THEME_FLOOR, type Decor, type Flame, type FloorStyle } from '../logic/decor';
import { AMBIENT_COUNT, ambientSpeck, BIOME_LOOKS, EMBER_COLORS, FROST, FROST_COLORS, frostAt, hasFountain, hasLavaCrack, hasMagmaSeam, icicles, LAVA_COLORS, LAVA_CRACK, lavaGlow, FLAME_LOOKS, torchLight, type BiomeLook } from '../render/biomes';
import { bankBackpack, goldAfterDeath, storageAfterDeath } from '../logic/run';
import { anvilPixels, CAMPFIRE_BASE, campfireFlame, portalPixels, workbenchPixels, type Pixel } from '../render/camp';
import { bestGlow, CHECKPOINT_GLOW, CHEST_GLOW, DROP_FLIGHT, dropFlight, FAIRY_DUST, RARITY_GLOW, TREASURE_GLOW, glitterBrightness, glitterRate, glowRadius, itemGlow, moteColor, trailRate, uniqueGlow, type Glow } from '../render/glitter';
import { iconPixels, iconRow, outlineAlpha, outlineLook, particleRate, poisonPips, statusLight, statusLooks, ZAP_TIME, type StatusLook } from '../render/status';
import { autoAimTarget, BACK_BOX, STICK, TOUCH_BUTTONS } from '../logic/touch';
import { BONUS_TEXT, RARITIES, rarityRank, stormChance, UNIQUES } from '../logic/rarity';

export const W = 384;
export const H = 216;
/** Where the smith window puts its weapon panel and its cards (renderSmith draws them there). */
const SMITH_LAYOUT = {
  panel: { x: 32, y: 46, w: 112, h: H - 48 - 42 },
  card: (i: number): { x: number; y: number; w: number; h: number } => ({ x: 152, y: 46 + (i - 1) * 31, w: W - 24 - 8 - 152, h: 28 }),
};
/** The workbench window: the item panel on the left (click a half to switch), the recipe tabs on top and the craft button. */
const BENCH_LAYOUT = {
  panel: { x: 32, y: 46, w: 120, h: 126 },
  button: { x: 160, y: 152, w: W - 32 - 160, h: 18 },
  tab: (i: number): { x: number; y: number; w: number; h: number } => ({ x: 130 + i * 52, y: 28, w: 48, h: 12 }),
};
/** The button on the death screen. */
const DEAD_BUTTON = { x: W / 2 - 80, y: H / 2 + 20, w: 160, h: 17 };
const T = 16;

type Scene = 'title' | 'explore' | 'inventory' | 'map' | 'dead' | 'smith' | 'workbench' | 'gate' | 'settings';
type EnemyState = 'idle' | 'chase' | 'windup' | 'attack' | 'recover';
type Enemy = {
  id: number; def: EnemyDef; x: number; y: number; room: number; alive: boolean;
  hp: number; maxHp: number; damage: number; armor: number; cooldown: number;
  state: EnemyState; stateT: number; attackCd: number; tx: number; ty: number; wait: number;
  vx: number; vy: number; flip: boolean; moving: boolean; flash: number; status: Status; dotT: number; aggro: boolean;
  /** circling direction around the player, time until the next dodge try, afterimages of a dodge */
  orbitDir: 1 | -1; dodgeCd: number; ghosts: Array<{ x: number; y: number; t: number }>;
  /** frozen solid by the frost staff (seconds left) and time until it can freeze again */
  frozen?: number; freezeCd?: number;
  /** crackles with lightning after a shock hit (seconds left) */
  zap?: number;
};
/** A spell blast that grows and fades: the fireball explosion and the frost nova. */
type Blast = { x: number; y: number; t: number; life: number; radius: number; kind: 'fire' | 'ice' };
type Prop = { kind: 'chest' | 'storage' | 'campfire' | 'stairs' | 'portal' | 'smith' | 'workbench' | 'gate' | 'npc'; x: number; y: number; room: number; opened: boolean; treasure?: boolean; npc?: NpcId; line?: number };
type Shot = { x: number; y: number; vx: number; vy: number; life: number; kind: 'arrow' | 'fire' | 'ice' | 'shock' | 'magic'; profile: HandProfile; hit: Set<number> };
/** Loot on the floor; `sx`/`sy` is where it flew from (it lands at x/y after DROP_FLIGHT seconds). */
type Drop = { x: number; y: number; items: Item[]; t: number; sx?: number; sy?: number };
type Coin = { x: number; y: number; vx: number; vy: number; t: number; value: number };
/** A backpack upgrade that pops out of a chest or boss, hovers for a moment and then flies to the player. */
type Upgrade = { x: number; y: number; vx: number; vy: number; z: number; vz: number; t: number; steps: number };
/** A short lived lightning bolt between two points, drawn as a jagged glowing line. */
type Arc = { points: Array<{ x: number; y: number }>; t: number; life: number };
type Swing = { t: number; dur: number; angle: number; profile: HandProfile; hit: Set<number> };
type InventoryMode = 'bag' | 'loot' | 'stash';
type Drag = { item: Item; from: 'bag' | 'list' | 'equip'; rotation: number };
/** The equipment window between the backpack and the list: armor slots on the left, the knight on the right. */
const EQUIP_PANEL = { x: 148, y: 24, w: 76, h: 150 };
/** The faint outline an empty slot shows. */
const SLOT_SPRITES: Record<ArmorSlot, string> = { helmet: 'helmet', body: 'armor', legs: 'legs', boots: 'boots' };

const PORTAL_GLOW: Glow = { colors: ['#ffffff', '#d27bff', '#8a3cff', '#7ff3ff'], rank: 3 };
const PROMPTS: Partial<Record<Prop['kind'], string>> = { gate: 'F  Hinab', npc: 'F  Reden', smith: 'F  Schmied', workbench: 'F  Werkbank', storage: 'F  Lager', campfire: 'F  Rasten', stairs: 'F  Hinab', portal: 'F  Nach Hause' };
const SAVE_KEY = 'dungeon-in-a-backpack-save-v3';
/** The player's deepest floor ever; kept apart from the save so a new game does not erase it. */
const BEST_KEY = 'dungeon-in-a-backpack-best';
const HOTBAR = 5;
/** The item list next to the backpack shows 5 columns and 3 rows at a time and scrolls. */
const LIST_COLS = 5;
const LIST_ROWS = 3;

export class Game {
  scene: Scene = 'title';
  time = 0;
  freeze = 0;
  seed = 1;
  floor = 1;
  dungeon!: Dungeon;
  rng: Rng = createRng(1);
  player = { x: 0, y: 0, hp: BASE_HP, maxHp: BASE_HP, gold: 0, flip: false, moving: false, iframes: 0, kx: 0, ky: 0, dash: 0, dashCd: 0, dx: 1, dy: 0, aim: 0, blocking: false, hurt: 0 };
  /** Item uids on the hotbar keys 1 to 5. The selected one is in the player's hand. */
  hotbar: Array<number | null> = Array(HOTBAR).fill(null);
  active = 0;
  useCd = 0;
  recoil = 0;
  swings: Swing[] = [];
  checkpoint = { x: 0, y: 0 };
  /** Deepest floor whose boss was beaten; the gate in the camp opens every floor down to one below it. */
  deepest = 0;
  /** Deepest floor the player ever reached (the main quest goes to floor 100). */
  bestFloor = 0;
  /** Selected floor in the gate menu. */
  gateIndex = 0;
  /** Selected row of the settings window and the scene it goes back to. */
  settingsIndex = 0;
  settingsFrom: 'title' | 'explore' = 'title';
  /** Steps from every tile to the player, rebuilt when the player enters another tile. */
  private flow: Int16Array | null = null;
  private flowAt = -1;
  backpack = new Backpack();
  /** Worn armor (#13): only what sits in these slots protects and shows on the knight. */
  equipment: Equipment = emptyEquipment();
  stash: Item[] = [];
  enemies: Enemy[] = [];
  props: Prop[] = [];
  shots: Shot[] = [];
  arcs: Arc[] = [];
  blasts: Blast[] = [];
  drops: Drop[] = [];
  /** A short bright flash when legendary or mythic loot appears. */
  private lootFlash = { t: 0, color: '#ffc83d' };
  /** The loot list as it was when the loot window opened, to see what was picked up. */
  private lootBefore: Item[] = [];
  coins: Coin[] = [];
  upgrades: Upgrade[] = [];
  explored = new Set<number>();
  bossDefeated = false;
  bossIntro = 0;
  effects = new Effects();
  lighting = new Lighting(W, H);
  private vignetteArt: HTMLCanvasElement | null = null;
  private crystalArt = new Map<CrystalSpot, HTMLCanvasElement>();
  private wallCrystals = new Set<string>();
  private flame: Flame = 'warm';
  private roomFloors: FloorStyle[] = [];
  title = new TitleScreen(W, H);
  toast = { text: '', life: 0 };
  invMode: InventoryMode = 'bag';
  /** First visible row of the item list and how it is sorted (kept between visits). */
  listScroll = 0;
  sortMode: SortMode = 'none';
  list: Item[] = [];
  drag: Drag | null = null;
  dragOrigin: { x: number; y: number; rotation: number } | null = null;
  /** A slot that was just filled glows for a moment. */
  equipFlash: { slot: ArmorSlot; t: number } = { slot: 'helmet', t: 0 };
  activeDrop: Drop | null = null;
  hasSave = false;
  /** Sound effects and music (Web Audio, starts after the first key press). */
  audio = new SoundBoard();
  /** Selected entry of the title menu. */
  menuIndex = 0;
  /** Selected line in the smith window. */
  smithIndex = 0;
  /** Which owned weapon and which gem the smith works with, and the item waiting for a second Enter to be sold. */
  smithWeapon = 0;
  smithGem = 0;
  sellArmed: number | null = null;
  /** Which item the workbench shows, and the time left of the flash after crafting. */
  benchIndex = 0;
  /** Which recipe of the item the workbench shows: next material, bone set or orc set. */
  benchOption = 0;
  benchFlash = 0;
  /** Screen pixels per game pixel; set by main.ts */
  pixelScale = 1;

  constructor(private ctx: CanvasRenderingContext2D, private input: Input) {
    try { this.hasSave = !!localStorage.getItem(SAVE_KEY); } catch { this.hasSave = false; }
    try { this.bestFloor = Math.max(0, Number(localStorage.getItem(BEST_KEY)) || 0); } catch { this.bestFloor = 0; }
    this.effects.shakeEnabled = this.audio.settings.shake;
  }

  // ---------------------------------------------------------------- setup
  newGame(): void {
    this.seed = Math.floor(Math.random() * 1e9);
    this.floor = HUB_FLOOR;
    this.deepest = 0;
    this.backpack = new Backpack();
    this.equipment = { ...emptyEquipment(), helmet: createItem('helmet') };
    this.stash = [];
    this.player.gold = 0;
    this.player.maxHp = BASE_HP;
    const dagger = createItem('dagger');
    const bow = createItem('bow');
    const potionA = createItem('potion');
    const potionB = createItem('potion');
    this.backpack.place(dagger, 0, 0);
    this.backpack.place(bow, 2, 0);
    this.backpack.place(createItem('arrows', 'iron', 10), 6, 0);
    this.backpack.place(potionA, 6, 2);
    this.backpack.place(potionB, 8, 2);
    this.backpack.place(createItem('ruby'), 0, 4);
    this.hotbar = [potionA.uid, dagger.uid, bow.uid, potionB.uid, null];
    this.active = 1;
    this.enterFloor();
    this.say('Willkommen im Lager! Das Tor führt hinab.');
  }

  enterFloor(): void {
    this.dungeon = this.floor === HUB_FLOOR ? generateHub(this.seed) : generateDungeon(this.seed, this.floor);
    this.crystalArt.clear();
    this.wallCrystals = new Set(this.dungeon.crystals.filter((cr) => cr.mount === 'wall').map((cr) => `${cr.x},${cr.y}`));
    this.flame = flameForFloor(this.floor);
    this.roomFloors = this.dungeon.rooms.map((r) => THEME_FLOOR[roomTheme(this.dungeon.seed, this.floor, r)]);
    this.rng = createRng(this.seed + this.floor * 101);
    this.bossDefeated = false;
    this.flow = null;
    this.explored.clear();
    this.enemies = [];
    this.props = [];
    this.shots = [];
    this.arcs = [];
    this.blasts = [];
    this.drops = [];
    this.coins = [];
    this.upgrades = [];
    let id = 0;
    for (const s of this.dungeon.spawns) {
      const x = s.x * T + T / 2, y = s.y * T + T - 2;
      if (s.kind === 'enemy') {
        const stats = scaleEnemy(ENEMIES[s.enemy], this.floor);
        this.enemies.push({ id: id++, def: stats.def, x, y, room: s.room, alive: true, hp: stats.hp, maxHp: stats.hp, damage: stats.damage, armor: stats.armor, cooldown: stats.cooldown, state: 'idle', stateT: 0, attackCd: 1, tx: x, ty: y, wait: Math.random() * 2, vx: 0, vy: 0, flip: false, moving: false, flash: 0, status: { burn: 0, poison: 0, slow: 0 }, dotT: 0, aggro: false, orbitDir: id % 2 === 0 ? 1 : -1, dodgeCd: 0, ghosts: [] });
      } else this.props.push({ kind: s.kind, x, y, room: s.room, opened: false, treasure: s.kind === 'chest' && s.treasure, npc: s.kind === 'npc' ? s.npc : undefined, line: 0 });
    }
    this.player.x = this.dungeon.start.x * T + T / 2;
    this.player.y = this.dungeon.start.y * T + T - 2;
    this.player.hp = this.player.maxHp;
    this.checkpoint = { x: this.player.x, y: this.player.y };
    this.scene = 'explore';
  }

  save(): void {
    const index = (uid: number | null) => (uid === null ? -1 : this.backpack.placements.findIndex((p) => p.item.uid === uid));
    const data = {
      seed: this.seed, floor: this.floor, gold: this.player.gold, maxHp: this.player.maxHp,
      bag: { w: this.backpack.width, h: this.backpack.height, items: this.backpack.placements.map((p) => ({ ...p.item, x: p.x, y: p.y })) },
      hotbar: this.hotbar.map(index), active: this.active, worn: this.equipment,
      stash: this.stash, checkpoint: this.checkpoint, deepest: this.deepest,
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
      this.deepest = data.deepest ?? Math.max(0, data.floor - 1);
      this.bestFloor = deepestAfter(Math.max(this.bestFloor, this.deepest), data.floor);
      this.enterFloor();
      this.player.gold = data.gold;
      this.player.maxHp = data.maxHp;
      this.player.hp = data.maxHp;
      this.backpack = new Backpack(data.bag.w, data.bag.h);
      for (const it of data.bag.items) this.backpack.place(this.revive(it), it.x, it.y);
      this.hotbar = Array.from({ length: HOTBAR }, (_, k) => { const i = data.hotbar?.[k] ?? -1; return i >= 0 ? this.backpack.placements[i]?.item.uid ?? null : null; });
      this.active = data.active ?? 0;
      this.loadEquipment(data.worn);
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

  /** Puts the saved armor back on; a save from before the armor slots wears the best armor from the backpack. */
  private loadEquipment(saved: Record<string, Item | null> | undefined): void {
    if (saved) {
      const revived = Object.fromEntries(Object.entries(saved).map(([k, it]) => [k, it ? this.revive(it) : null]));
      const { equipment, rest } = restoreEquipment(revived);
      this.equipment = equipment;
      for (const it of rest) if (!this.backpack.autoPlace(it)) this.stash.push(it);
      return;
    }
    this.equipment = emptyEquipment();
    for (const it of bestToWear(this.backpack.items())) {
      this.backpack.remove(it.uid);
      this.equipment = equip(this.equipment, it)!.equipment;
    }
  }

  private revive(it: Item): Item {
    const item = createItem(it.defId, it.tier, it.count);
    item.rotation = it.rotation;
    if (it.sockets) item.sockets = it.sockets.map((sk) => ({ ...sk }));
    if (it.rarity) item.rarity = it.rarity;
    if (it.bonuses) item.bonuses = it.bonuses.map((b) => ({ ...b }));
    if (it.unique && UNIQUES[it.unique]) item.unique = it.unique;
    if (it.set && ARMOR_SETS[it.set]) item.set = it.set;
    return item;
  }

  say(text: string): void {
    this.toast = { text, life: 2.6 };
  }

  private slotItem(index: number): Item | undefined {
    const uid = this.hotbar[index];
    return uid === null || uid === undefined ? undefined : this.backpack.find(uid)?.item;
  }

  private activeItem(): Item | undefined {
    return this.slotItem(this.active);
  }

  /** Forget hotbar items that are no longer in the backpack. */
  private validateHands(): void {
    for (let i = 0; i < HOTBAR; i++) if (this.hotbar[i] !== null && !this.backpack.find(this.hotbar[i]!)) this.hotbar[i] = null;
  }

  /** Only weapons, shields and potions can be held. */
  private holdable(item: Item): boolean {
    const def = defOf(item);
    return isWeapon(def) || def.id === 'shield' || def.kind === 'potion';
  }

  private assignHotbar(index: number, item: Item): void {
    if (!this.holdable(item)) { this.say('Das kann man nicht halten'); return; }
    for (let i = 0; i < HOTBAR; i++) if (this.hotbar[i] === item.uid) this.hotbar[i] = null;
    this.hotbar[index] = item.uid;
  }

  // ---------------------------------------------------------------- loop
  update(dt: number): void {
    this.time += dt;
    this.toast.life -= dt;
    this.equipFlash.t -= dt;
    if (this.freeze > 0) { this.freeze -= dt; this.input.endFrame(); return; }
    this.effects.update(dt);
    this.lootFlash.t = Math.max(0, this.lootFlash.t - dt);
    this.audio.music(this.scene === 'title' || !this.dungeon || this.floor === HUB_FLOOR ? 'title' : this.dungeon.biome);
    this.updateSoundscape();
    this.audio.update();
    if (this.input.wasPressed('n') && this.scene !== 'title') { const v = this.audio.toggleVolume(); this.say(v === 0 ? 'Ton aus' : v < 1 ? 'Ton leise' : 'Ton an'); }
    this.input.touchControls = this.scene === 'explore';
    this.input.touchBack = this.input.touch.active && (this.scene === 'map' || this.scene === 'smith' || this.scene === 'workbench' || this.scene === 'gate');
    switch (this.scene) {
      case 'title': this.title.update(dt); this.updateTitle(); break;
      case 'explore': this.updateExplore(dt); break;
      case 'inventory': this.updateInventory(); break;
      case 'map': if (this.input.wasPressed('m', 'escape', 'tab') || this.input.mouse.rightClicked) this.scene = 'explore'; break;
      case 'dead': if (this.input.wasPressed('enter', ' ') || (this.input.mouse.clicked && inBox(DEAD_BUTTON, this.input.mouse.x, this.input.mouse.y))) this.respawn(); break;
      case 'smith': this.updateSmith(); break;
      case 'workbench': this.benchFlash = Math.max(0, this.benchFlash - dt); this.updateWorkbench(); break;
      case 'gate': this.updateGate(); break;
      case 'settings': this.updateSettings(); break;
    }
    this.input.endFrame();
  }

  render(): void {
    const c = this.ctx;
    c.setTransform(this.pixelScale, 0, 0, this.pixelScale, 0, 0);
    c.imageSmoothingEnabled = false;
    c.fillStyle = '#05040a';
    c.fillRect(0, 0, W, H);
    c.canvas.style.cursor = this.scene === 'explore' ? 'none' : 'default';
    if (this.scene === 'title' || (this.scene === 'settings' && this.settingsFrom === 'title')) {
      this.renderTitle();
      if (this.scene === 'settings') this.renderSettings();
      return;
    }
    this.renderWorld();
    if (this.scene === 'inventory') this.renderInventory();
    if (this.scene === 'map') this.renderMap();
    if (this.scene === 'dead') this.renderDead();
    if (this.scene === 'smith') this.renderSmith();
    if (this.scene === 'workbench') this.renderWorkbench();
    if (this.scene === 'gate') this.renderGate();
    if (this.scene === 'settings') this.renderSettings();
    if (this.scene !== 'map' && this.scene !== 'smith' && this.scene !== 'workbench' && this.scene !== 'gate' && this.scene !== 'settings') this.renderToast();
    if (this.input.touch.active) this.renderTouch();
    if (this.effects.flash > 0) { c.fillStyle = `rgba(255,40,60,${this.effects.flash * 0.3})`; c.fillRect(0, 0, W, H); }
    if (this.lootFlash.t > 0) {
      c.globalAlpha = Math.min(1, this.lootFlash.t / 0.45) * 0.45;
      c.fillStyle = this.lootFlash.color; c.fillRect(0, 0, W, H);
      c.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------- title
  private updateTitle(): void {
    const menu = titleMenu(this.hasSave);
    if (this.input.wasPressed('arrowup', 'w')) { this.menuIndex = moveSelection(this.menuIndex, -1, menu.length); this.audio.play('menu'); }
    if (this.input.wasPressed('arrowdown', 's')) { this.menuIndex = moveSelection(this.menuIndex, 1, menu.length); this.audio.play('menu'); }
    this.menuIndex = Math.min(this.menuIndex, menu.length - 1);
    // the mouse: pointing at an entry selects it, a click starts it
    const m = this.input.mouse;
    const { top, step } = titleRows(menu.length);
    const hover = rowAt(m.x, m.y, { left: W / 2 - 80, width: 160, top: top - 9, step, height: step, count: menu.length });
    if (hover >= 0 && m.moved && hover !== this.menuIndex) { this.menuIndex = hover; this.audio.play('menu'); }
    const clicked = m.clicked && hover >= 0;
    if (clicked) this.menuIndex = hover;
    const choice = this.input.wasPressed('enter', ' ') || clicked ? menu[this.menuIndex] : this.hasSave && this.input.wasPressed('c') ? 'continue' : this.input.wasPressed('n') ? 'new' : null;
    if (choice === 'continue' && !this.load()) this.newGame();
    else if (choice === 'new') this.newGame();
    else if (choice === 'settings') this.openSettings('title');
  }

  // ---------------------------------------------------------------- settings
  private openSettings(from: 'title' | 'explore'): void {
    this.settingsFrom = from;
    this.settingsIndex = 0;
    this.scene = 'settings';
    this.audio.play('menu');
  }

  /** Up and down pick a row, left and right change it, Enter flips a switch or leaves, Esc leaves. */
  private updateSettings(): void {
    const row = SETTING_ROWS[this.settingsIndex];
    const leave = () => { this.scene = this.settingsFrom; this.audio.play('menu'); };
    if (this.input.wasPressed('escape')) return leave();
    if (this.input.wasPressed('arrowup', 'w')) { this.settingsIndex = moveSelection(this.settingsIndex, -1, SETTING_ROWS.length); this.audio.play('menu'); }
    if (this.input.wasPressed('arrowdown', 's')) { this.settingsIndex = moveSelection(this.settingsIndex, 1, SETTING_ROWS.length); this.audio.play('menu'); }
    if (this.settingsMouse(leave)) return;
    if (row === 'back') { if (this.input.wasPressed('enter', ' ')) leave(); return; }
    if (row === 'display') { if (this.input.wasPressed('enter', ' ', 'arrowleft', 'arrowright', 'a', 'd')) this.toggleFullscreen(); return; }
    const delta = this.input.wasPressed('arrowleft', 'a') ? -1 : this.input.wasPressed('arrowright', 'd') ? 1 : 0;
    const flip = typeof this.audio.settings[row] === 'boolean' && this.input.wasPressed('enter', ' ');
    if (!delta && !flip) return;
    this.applySettings(changeSetting(this.audio.settings, row, delta || 1));
    // a short beep at the new volume, so you hear what you set
    this.audio.play(row === 'music' ? 'menu' : 'coin');
  }

  /** Screen box of one settings row (the same numbers as in renderSettings). */
  private settingsRowBox(i: number): Box {
    const x = 92, y = 34, w = W - 184;
    const ly = y + 34 + i * 15 + (SETTING_ROWS[i] === 'back' ? 4 : 0);
    return { x: x + 6, y: ly - 10, w: w - 12, h: 15 };
  }

  /**
   * The mouse in the settings: pointing selects a row, a click on a volume bar sets it, left or right
   * of the bar steps it, a click flips a switch, and the wheel turns a volume up or down.
   */
  private settingsMouse(leave: () => void): boolean {
    const m = this.input.mouse;
    const i = SETTING_ROWS.findIndex((_, k) => inBox(this.settingsRowBox(k), m.x, m.y));
    if (i < 0) return false;
    if (m.moved && i !== this.settingsIndex) { this.settingsIndex = i; this.audio.play('menu'); }
    const row = SETTING_ROWS[i];
    if (!m.clicked && !m.wheel) return false;
    this.settingsIndex = i;
    if (row === 'back') { if (m.clicked) leave(); return true; }
    if (row === 'display') { if (m.clicked) this.toggleFullscreen(); return true; }
    const value = this.audio.settings[row];
    if (typeof value === 'boolean') { if (m.clicked) { this.applySettings(changeSetting(this.audio.settings, row, 1)); this.audio.play('coin'); } return true; }
    if (m.wheel) this.applySettings(changeSetting(this.audio.settings, row, -m.wheel));
    else {
      const right = 92 + (W - 184) - 12, left = right - 36 - 50;
      if (m.x >= left && m.x < left + 50) this.applySettings({ ...this.audio.settings, [row]: barValue(m.x, left, 10, 5) });
      else this.applySettings(changeSetting(this.audio.settings, row, m.x < left ? -1 : 1));
    }
    this.audio.play(row === 'music' ? 'menu' : 'coin');
    return true;
  }

  /** Switches between full screen and window (the browser allows it only right after a key press). */
  private toggleFullscreen(): void {
    try {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen().catch(() => this.say('Vollbild nicht möglich'));
      this.audio.play('menu');
    } catch { this.say('Vollbild nicht möglich'); }
  }

  private applySettings(settings: typeof this.audio.settings): void {
    this.audio.apply(settings);
    this.effects.shakeEnabled = settings.shake;
  }

  private renderSettings(): void {
    const c = this.ctx;
    const x = 92, y = 34, w = W - 184, h = H - 68;
    c.fillStyle = 'rgba(8,6,16,0.94)'; c.fillRect(x, y, w, h);
    c.strokeStyle = '#7ff3ff'; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    c.strokeStyle = 'rgba(127,243,255,0.3)'; c.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
    this.text('EINSTELLUNGEN', W / 2, y + 16, '#7ff3ff', 'center', 8);
    const settings = this.audio.settings;
    SETTING_ROWS.forEach((row, i) => {
      const on = i === this.settingsIndex;
      const ly = y + 34 + i * 15 + (row === 'back' ? 4 : 0);
      if (on) { c.fillStyle = 'rgba(127,243,255,0.12)'; c.fillRect(x + 6, ly - 10, w - 12, 15); this.text('>', x + 11, ly, '#ffd166', 'left', 7); }
      if (row === 'back') { this.text(SETTING_LABELS.back, W / 2, ly, on ? '#ffffff' : '#8a8fa8', 'center', 7); return; }
      if (row === 'display') {
        this.text(SETTING_LABELS.display, x + 22, ly, on ? '#ffffff' : '#a9b0c8', 'left', 6);
        const full = typeof document !== 'undefined' && !!document.fullscreenElement;
        this.text(displayText(full), x + w - 12, ly, on ? '#ffd166' : '#8a8fa8', 'right', 6);
        if (on) this.text('<', x + w - 70, ly, '#ffd166', 'center', 6);
        return;
      }
      this.text(SETTING_LABELS[row], x + 22, ly, on ? '#ffffff' : '#a9b0c8', 'left', 6);
      this.drawSettingValue(row as SettingKey, settings[row as SettingKey], x + w - 12, ly, on);
    });
    this.text('Pfeile oder Maus  Klick auf Balken  Esc zurück', W / 2, y + h - 7, 'rgba(169,176,200,0.6)', 'center', 5);
  }

  /** Volumes as a glowing bar of ten segments, switches as a small lamp. */
  private drawSettingValue(key: SettingKey, value: number | boolean, right: number, y: number, on: boolean): void {
    const c = this.ctx;
    const label = settingText(this.audio.settings, key);
    if (typeof value === 'boolean') {
      const color = value ? '#9bff5c' : '#ff4d6a';
      this.text(label, right, y, on ? color : '#6a7190', 'right', 6);
      c.fillStyle = value ? color : '#3a2030';
      c.fillRect(right - 34, y - 6, 5, 5);
      if (value) { c.globalAlpha = 0.35 + 0.15 * Math.sin(this.time * 5); c.fillRect(right - 36, y - 8, 9, 9); c.globalAlpha = 1; }
      return;
    }
    const segs = 10, sw = 4, gap = 1;
    const left = right - 36 - segs * (sw + gap);
    for (let i = 0; i < segs; i++) {
      const lit = i < Math.round(value * segs);
      const sx = left + i * (sw + gap), height = 3 + Math.round(i * 0.5);
      c.fillStyle = lit ? (on ? (i >= 8 ? '#ffd166' : '#7ff3ff') : '#4fa8c4') : '#1c2232';
      c.fillRect(sx, y - height, sw, height);
      if (lit && on) { c.globalAlpha = 0.25; c.fillRect(sx - 1, y - height - 1, sw + 2, height + 2); c.globalAlpha = 1; }
    }
    if (on) { this.text('<', left - 7, y, '#ffd166', 'center', 6); this.text('>', right - 31, y, '#ffd166', 'center', 6); }
    this.text(label, right, y, on ? '#ffffff' : '#8a8fa8', 'right', 6);
  }

  private renderTitle(): void {
    this.title.render(this.ctx, this.lighting, this.time, titleMenu(this.hasSave), this.menuIndex, (x, y) => this.drawTorch(x, y), this.bestFloor);
  }

  // ---------------------------------------------------------------- explore
  private camera(): { x: number; y: number } {
    const d = this.dungeon;
    const x = Math.round(Math.max(0, Math.min(d.width * T - W, this.player.x - W / 2)));
    const y = Math.round(Math.max(-16, Math.min(d.height * T - H + 16, this.player.y - H / 2)));
    const s = this.effects.shakeOffset();
    return { x: x + s.x, y: y + s.y };
  }

  private updateExplore(dt: number): void {
    const p = this.player;
    if (this.input.wasPressed('escape')) { this.openSettings('explore'); return; }
    this.validateHands();
    const cam = this.camera();
    const touch = this.input.touch;
    if (!touch.active) p.aim = Math.atan2(this.input.mouse.y + cam.y - (p.y - 10), this.input.mouse.x + cam.x - p.x);

    let dx = 0, dy = 0;
    if (this.input.isDown('a', 'arrowleft')) dx -= 1;
    if (this.input.isDown('d', 'arrowright')) dx += 1;
    if (this.input.isDown('w', 'arrowup')) dy -= 1;
    if (this.input.isDown('s', 'arrowdown')) dy += 1;
    // the move stick on a phone: a small push walks slowly, a full push runs
    const stick = touch.stick;
    const throttle = !dx && !dy && (stick.dx || stick.dy) ? Math.min(1, Math.hypot(stick.dx, stick.dy)) : 1;
    if (!dx && !dy) { dx = stick.dx; dy = stick.dy; }
    const len = Math.hypot(dx, dy);
    if (touch.active) p.aim = this.touchAim(len ? Math.atan2(dy, dx) : p.aim);
    p.flip = Math.cos(p.aim) < 0;
    if (len) { p.dx = dx / len; p.dy = dy / len; }
    p.moving = len > 0;
    p.dashCd = Math.max(0, p.dashCd - dt);
    if (this.input.wasPressed(' ') && p.dashCd === 0) {
      p.dash = 0.18; p.dashCd = 0.75;
      this.audio.play('dash');
      if (!len) { p.dx = Math.cos(p.aim); p.dy = Math.sin(p.aim); }
      this.effects.emit(p.x, p.y - 2, 10, { colors: ['#c9cfdd', '#6a7190'], speed: 25, max: 0.4 });
    }
    // hotbar: 1-5 or mouse wheel select the item in the hand
    for (let i = 0; i < HOTBAR; i++) if (this.input.wasPressed(`${i + 1}`)) this.active = i;
    if (this.input.mouse.wheel) this.active = (this.active + this.input.mouse.wheel + HOTBAR) % HOTBAR;
    const held = handProfile(this.backpack, this.activeItem());
    // a shield blocks while the button is held
    const useDown = touch.active ? touch.attackId !== null : this.input.mouse.down;
    const useClicked = touch.active ? touch.attackPressed : this.input.mouse.clicked;
    p.blocking = held.style === 'block' && useDown && !!this.activeItem();
    let speed = (p.blocking ? 40 : 75) * throttle;
    let mx = len ? (dx / len) * speed : 0, my = len ? (dy / len) * speed : 0;
    if (p.dash > 0) { p.dash -= dt; speed = 230; mx = p.dx * speed; my = p.dy * speed; if (Math.random() < 0.6) this.effects.emit(p.x, p.y - 2, 1, { colors: ['#a9b0c8', '#4c4568'], speed: 5, max: 0.3 }); }
    this.moveBody(p, (mx + p.kx) * dt, 0);
    this.moveBody(p, 0, (my + p.ky) * dt);
    p.kx *= Math.pow(0.001, dt); p.ky *= Math.pow(0.001, dt);
    p.iframes = Math.max(0, p.iframes - dt);
    p.hurt = Math.max(0, p.hurt - dt);

    this.useCd = Math.max(0, this.useCd - dt);
    this.recoil = Math.max(0, this.recoil - dt);
    if (useDown && held.style !== 'block') this.useActive(held.style === 'drink' ? useClicked : true);
    this.updateSwings(dt);
    this.updateShots(dt);

    const room = roomAtTile(this.dungeon, Math.floor(p.x / T), Math.floor((p.y - 4) / T));
    if (room >= 0) this.explored.add(room);
    const ptx = Math.floor(p.x / T), pty = Math.floor((p.y - 2) / T);
    if (!this.flow || this.flowAt !== pty * this.dungeon.width + ptx) { this.flow = flowField(this.dungeon, ptx, pty); this.flowAt = pty * this.dungeon.width + ptx; }
    for (const e of this.enemies) if (e.alive) this.updateEnemy(e, dt, room);
    this.separateEnemies();
    this.updateCoins(dt);
    this.updateUpgrades(dt);
    this.bossIntro = Math.max(0, this.bossIntro - dt);

    for (const cr of this.dungeon.crystals) {
      const pos = crystalBase(cr);
      if (Math.abs(pos.x - p.x) > W * 0.6 || Math.abs(pos.y - p.y) > H * 0.6 || Math.random() > dt * (0.8 + cr.size * 0.6)) continue;
      const ramp = CRYSTALS[cr.color];
      this.effects.emit(pos.x + (Math.random() - 0.5) * 10, pos.y - 4 - Math.random() * cr.size * 5, 1, { colors: [ramp[3], ramp[2], ramp[1]], speed: 5, spread: 1.2, max: 1.6, gravity: -4 });
    }
    if (this.dungeon.biome === 'lava') this.updateLavaSparks(dt);
    const fl = FLAME_LOOKS[this.flame];
    for (const t of this.dungeon.torches) if (Math.random() < dt * 6) this.effects.emit(t.x * T + 8, t.y * T + 4, 1, { colors: [fl.outer, fl.inner, fl.core], speed: 14, spread: 0.8, max: 0.9, gravity: -10 });
    this.updateGlitter(dt);

    if (this.input.wasPressed('f', 'enter')) this.interact();
    if (this.input.wasPressed('e', 'tab', 'i')) this.openInventory('bag');
    if (this.input.wasPressed('m')) this.scene = 'map';
  }

  /** Auto aim on a phone: the closest enemy in sight, otherwise the way the player walks. */
  private touchAim(fallback: number): number {
    const p = this.player;
    const near = this.enemies.filter((e) => e.alive && Math.abs(e.x - p.x) < 150 && Math.abs(e.y - p.y) < 150 && this.clearLine(p.x, p.y - 6, e.x, e.y - 6));
    const target = autoAimTarget(p.x, p.y - 6, near.map((e) => ({ x: e.x, y: e.y - 6 })));
    return target ? Math.atan2(target.y - (p.y - 10), target.x - p.x) : fallback;
  }

  private moveBody(body: { x: number; y: number }, dx: number, dy: number): boolean {
    const nx = body.x + dx, ny = body.y + dy;
    const corners = [[nx - 4, ny - 4], [nx + 4, ny - 4], [nx - 4, ny], [nx + 4, ny]];
    if (corners.every(([x, y]) => isWalkable(this.dungeon, Math.floor(x / T), Math.floor(y / T)))) { body.x = nx; body.y = ny; return true; }
    return false;
  }

  // ---------------------------------------------------------------- player actions
  private useActive(allowed: boolean): void {
    if (this.useCd > 0 || !allowed) return;
    const item = this.activeItem();
    const profile = withSetBonus(handProfile(this.backpack, item), setBonus(this.equipment));
    const p = this.player;
    if (profile.style === 'none' || profile.style === 'block') return;
    if (profile.style === 'drink') { if (item) this.drink(item); this.useCd = profile.cooldown; return; }
    this.useCd = profile.cooldown;
    if (profile.style === 'swing' || profile.style === 'thrust') {
      this.audio.play(profile.style === 'thrust' ? 'thrust' : 'swing');
      this.swings.push({ t: 0, dur: profile.style === 'thrust' ? 0.16 : Math.min(0.28, 0.14 + profile.cooldown * 0.12), angle: p.aim, profile, hit: new Set() });
      for (const e of this.enemies) if (e.alive && Math.hypot(e.x - p.x, e.y - p.y) < profile.reach + 14) this.tryDodge(e, p.x, p.y, p.aim);
      return;
    }
    if (profile.style === 'shoot' && !takeArrow(this.backpack)) { this.say('Keine Pfeile!'); this.useCd = 0.6; return; }
    // the element of a unique effect does not change what a staff shoots
    const uniqueEl = profile.unique ? UNIQUES[profile.unique].element : undefined;
    const own = profile.elements.filter((el) => el !== uniqueEl);
    const kind: Shot['kind'] = profile.style === 'shoot' ? 'arrow' : own.includes('shock') ? 'shock' : own.includes('ice') ? 'ice' : own.includes('fire') ? 'fire' : 'magic';
    const ox = p.x + Math.cos(p.aim) * 10, oy = p.y - 10 + Math.sin(p.aim) * 10;
    if (!this.clearLine(p.x, p.y - 2, ox, oy + 4)) { this.effects.emit(ox, oy, 6, { colors: ['#ffffff', '#a9b0c8'], speed: 30, max: 0.3 }); return; }
    this.shots.push({ x: ox, y: oy, vx: Math.cos(p.aim) * profile.projectileSpeed, vy: Math.sin(p.aim) * profile.projectileSpeed, life: 1.6, kind, profile, hit: new Set() });
    this.recoil = 0.12;
    this.audio.play(kind === 'arrow' ? 'shoot' : kind === 'shock' ? 'zap' : kind === 'fire' ? 'fireball' : kind === 'ice' ? 'frost' : 'cast');
    this.effects.emit(ox, oy, kind === 'shock' ? 8 : 4, { colors: shotColors(kind), speed: kind === 'shock' ? 45 : 20, max: 0.3 });
    if (kind === 'shock') this.arcs.push({ points: jagged(ox, oy, ox + Math.cos(p.aim) * 14, oy + Math.sin(p.aim) * 14, 3), t: 0, life: 0.08 });
  }

  private drink(item: Item): void {
    const p = this.player;
    if (p.hp >= p.maxHp) { this.say('Leben ist schon voll'); return; }
    const heal = defOf(item).heal ?? 0;
    p.hp = Math.min(p.maxHp, p.hp + heal);
    this.audio.play('drink');
    this.backpack.remove(item.uid);
    this.validateHands();
    this.effects.emit(p.x, p.y - 8, 22, { colors: ['#e9ffe9', '#6be07a', '#2f8a3e'], speed: 22, gravity: -40, max: 1 });
    this.effects.text(p.x, p.y - 30, `+${heal}`, '#6be07a');
  }

  private updateSwings(dt: number): void {
    const p = this.player;
    for (const s of this.swings) {
      s.t += dt;
      if (s.t < s.dur * 0.25) continue;
      for (const e of this.enemies) {
        if (!e.alive || s.hit.has(e.id)) continue;
        if (meleeHits(p.x, p.y - 8, s.angle, s.profile, e.x, e.y - 6, e.def.radius) && this.clearLine(p.x, p.y - 4, e.x, e.y - 4)) { s.hit.add(e.id); this.hitEnemy(e, s.profile, s.angle); this.stormChain(e, s.profile); }
      }
    }
    this.swings = this.swings.filter((s) => s.t < s.dur);
  }

  private updateShots(dt: number): void {
    for (const s of this.shots) {
      s.life -= dt;
      const fromX = s.x, fromY = s.y;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.kind === 'arrow' && s.profile.pierce > 0 && Math.random() < 0.5) this.effects.emit(s.x, s.y, 1, { colors: ['#ffffff', '#fff3b0'], speed: 6, max: 0.25 });
      if (s.kind !== 'arrow' && Math.random() < 0.8) this.effects.emit(s.x, s.y, s.kind === 'shock' ? 2 : 1, { colors: shotColors(s.kind), speed: s.kind === 'shock' ? 24 : 8, max: s.kind === 'shock' ? 0.2 : 0.35 });
      // check the whole way of this frame, so fast arrows cannot jump over a thin wall
      if (!this.clearLine(fromX, fromY + 4, s.x, s.y + 4)) {
        s.life = 0;
        if (s.kind === 'fire') this.explode(fromX, fromY, s.profile, []);
        else if (s.kind === 'ice') this.shatter(fromX, fromY, s.vx, s.vy);
        else this.effects.emit(s.x, s.y, 6, { colors: ['#ffffff', '#a9b0c8'], speed: 30, max: 0.3 });
        continue;
      }
      for (const e of this.enemies) {
        if (!e.alive || s.hit.has(e.id)) continue;
        if (e.dodgeCd === 0 && shotThreatens(s.x, s.y, s.vx, s.vy, e.x, e.y - 6, e.def.radius)) this.tryDodge(e, s.x, s.y, Math.atan2(s.vy, s.vx));
        if (Math.hypot(e.x - s.x, e.y - 6 - s.y) < e.def.radius + 3) {
          const profile = pierceProfile(s.profile, s.hit.size) ?? s.profile;
          s.hit.add(e.id);
          const chilled = e.status.slow > 0;
          this.hitEnemy(e, profile, Math.atan2(s.vy, s.vx));
          if (s.kind === 'shock') this.chainLightning(e, s.profile);
          else this.stormChain(e, s.profile);
          if (s.kind === 'fire') { this.explode(s.x, s.y, s.profile, [e.id]); s.life = 0; break; }
          if (s.kind === 'ice') this.frostHit(e, chilled, s.profile);
          if (pierceProfile(s.profile, s.hit.size)) {
            if (s.kind === 'ice') continue;
            // the arrow flies on through the enemy with a burst of splinters
            this.effects.emit(e.x, e.y - 8, 10, { colors: ['#ffffff', '#fff3b0', '#ffd166'], speed: 60, max: 0.3 });
            continue;
          }
          s.life = 0;
          break;
        }
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
    for (const a of this.arcs) a.t += dt;
    this.arcs = this.arcs.filter((a) => a.t < a.life);
    for (const b of this.blasts) b.t += dt;
    this.blasts = this.blasts.filter((b) => b.t < b.life);
  }

  /** The fireball bursts: a ring of fire, embers and smoke; everyone around takes splash damage and burns. */
  private explode(x: number, y: number, profile: HandProfile, skip: number[]): void {
    this.blasts.push({ x, y, t: 0, life: 0.35, radius: FIREBALL.radius, kind: 'fire' });
    this.audio.play('fireball', 1);
    this.audio.play('kill', 0.5);
    this.effects.addShake(3);
    this.effects.emit(x, y, 30, { colors: ['#ffffff', '#fff2a8', '#ffb347', '#ff8a3d', '#d0394a'], speed: 90, gravity: -20, max: 0.5 });
    this.effects.emit(x, y, 14, { colors: ['#ffb347', '#ff5a1f'], speed: 40, gravity: -60, max: 1.1 });
    this.effects.emit(x, y - 4, 10, { colors: ['#4a3a3a', '#2a2228', '#6a5a5a'], speed: 18, gravity: -25, max: 1.4 });
    const alive = this.enemies.filter((e) => e.alive);
    const splash = splashProfile(profile);
    for (const t of splashTargets(x, y, alive.map((e) => ({ id: e.id, x: e.x, y: e.y - 6 })), FIREBALL.radius, skip)) {
      const e = alive.find((en) => en.id === t.id)!;
      if (e.alive && this.clearLine(x, y + 4, e.x, e.y)) this.hitEnemy(e, splash, Math.atan2(e.y - 6 - y, e.x - x));
    }
  }

  /** An ice shard hit: a small frost nova chills everyone close, and a chilled target freezes solid. */
  private frostHit(e: Enemy, chilled: boolean, profile: HandProfile): void {
    this.blasts.push({ x: e.x, y: e.y - 6, t: 0, life: 0.3, radius: FROST_STAFF.novaRadius, kind: 'ice' });
    this.effects.emit(e.x, e.y - 8, 12, { colors: ['#ffffff', '#bff8ff', '#7ff3ff'], speed: 55, max: 0.45 });
    const freeze = e.alive ? freezeTime(chilled, e.freezeCd ?? 0, !!e.def.boss) : 0;
    if (freeze > 0) {
      e.frozen = freeze;
      e.freezeCd = FROST_STAFF.cooldown;
      if (e.state === 'windup' && !e.def.boss) { e.state = 'recover'; e.stateT = 0.3; }
      this.audio.play('block', 0.8);
      this.effects.text(e.x, e.y - 30, 'Eingefroren', '#bff8ff');
    }
    for (const t of splashTargets(e.x, e.y, this.enemies.filter((o) => o.alive).map((o) => ({ id: o.id, x: o.x, y: o.y })), FROST_STAFF.novaRadius, [e.id])) {
      const o = this.enemies.find((en) => en.id === t.id)!;
      o.status = applyElements(o.status, ['ice'], profile.power);
      this.effects.emit(o.x, o.y - 8, 4, { colors: ['#ffffff', '#7ff3ff'], speed: 20, max: 0.4 });
    }
  }

  /** An ice shard breaks on a wall into glittering splinters. */
  private shatter(x: number, y: number, vx: number, vy: number): void {
    this.blasts.push({ x, y, t: 0, life: 0.2, radius: 10, kind: 'ice' });
    const back = Math.atan2(-vy, -vx);
    for (let i = 0; i < 10; i++) {
      const a = back + (Math.random() - 0.5) * 2.2, sp = 40 + Math.random() * 50;
      this.effects.emit(x + Math.cos(a) * 2, y + Math.sin(a) * 2, 1, { colors: ['#ffffff', '#bff8ff', '#7ff3ff'], speed: sp * 0.3, gravity: 120, max: 0.5 });
    }
    this.audio.play('frost', 0.5);
  }

  /** No wall, column or crate between two points (feet height, where bodies collide). */
  private clearLine(x1: number, y1: number, x2: number, y2: number): boolean {
    return hasLineOfSight(this.dungeon, x1, y1, x2, y2);
  }

  /** Room for a whole body (8 pixels wide) to walk straight from one point to the other. */
  private clearPath(x1: number, y1: number, x2: number, y2: number): boolean {
    return [-4, 4].every((ox) => [-4, 0].every((oy) => this.clearLine(x1 + ox, y1 + oy, x2 + ox, y2 + oy)));
  }

  /** Sturmruf (unique effect): a direct hit sometimes calls a chain lightning, whatever the weapon. */
  private stormChain(e: Enemy, profile: HandProfile): void {
    if (profile.unique !== 'storm' || !this.rng.chance(stormChance(profile.uniqueLevel === 2 ? 'mythic' : 'legendary'))) return;
    this.audio.play('zap', 0.7);
    this.chainLightning(e, profile);
  }

  /** A lightning hit jumps on to the nearest enemies with weaker bolts. */
  private chainLightning(first: Enemy, profile: HandProfile): void {
    const alive = this.enemies.filter((e) => e.alive || e === first);
    const chain = chainTargets({ id: first.id, x: first.x, y: first.y - 6 }, alive.map((e) => ({ id: e.id, x: e.x, y: e.y - 6 })), undefined, undefined, (a, b) => this.clearLine(a.x, a.y + 2, b.x, b.y + 2));
    let from = { x: first.x, y: first.y - 8 };
    chain.forEach((target, i) => {
      this.audio.play('zapJump', 0.9 - i * 0.2);
      const e = alive.find((en) => en.id === target.id)!;
      const to = { x: e.x, y: e.y - 8 };
      this.arcs.push({ points: jagged(from.x, from.y, to.x, to.y, 7), t: 0, life: 0.22 + i * 0.05 });
      this.effects.emit(to.x, to.y, 10, { colors: shotColors('shock'), speed: 55, max: 0.35 });
      if (e.alive) this.hitEnemy(e, chainProfile(profile, i + 1), Math.atan2(to.y - from.y, to.x - from.x));
      from = to;
    });
    this.effects.addShake(chain.length ? 2 : 1);
  }

  private hitEnemy(e: Enemy, profile: HandProfile, angle: number): void {
    const hit = rollHit(profile, e.armor, this.rng);
    e.hp -= hit.damage;
    if (profile.lifesteal) this.player.hp = Math.min(this.player.maxHp, this.player.hp + hit.damage * profile.lifesteal);
    e.flash = 0.12;
    this.audio.play(hit.crit ? 'crit' : 'hit');
    if (!e.aggro) this.alert(e);
    e.status = applyElements(e.status, profile.elements, profile.power);
    if (profile.elements.includes('shock')) e.zap = ZAP_TIME;
    const kb = profile.knockback * (e.def.boss ? 0.25 : 1);
    e.vx += Math.cos(angle) * kb;
    e.vy += Math.sin(angle) * kb;
    if (e.state === 'windup' && !e.def.boss && interruptsWindup(profile)) { e.state = 'recover'; e.stateT = 0.4; }
    this.effects.emit(e.x, e.y - 8, hit.crit ? 16 : 8, { colors: hit.crit ? ['#ffffff', '#ffd166', '#ff8a3d'] : e.def.id === 'slime' ? ['#ffffff', '#c4ffcc', '#6be07a'] : ['#ffffff', '#ffb347'], speed: hit.crit ? 70 : 45 });
    if (this.audio.settings.numbers) this.effects.text(e.x + (Math.random() - 0.5) * 10, e.y - 24, hit.crit ? `${hit.damage}!` : `${hit.damage}`, hit.crit ? '#ffd166' : '#ffffff');
    this.effects.addShake(hit.crit ? 2.5 : 1);
    this.freeze = hit.crit ? 0.06 : 0.03;
    for (const el of profile.elements) this.elementBurst(e.x, e.y - 8, el);
    if (e.hp <= 0) this.killEnemy(e);
  }

  private elementBurst(x: number, y: number, el: Element): void {
    const colors = el === 'shock' ? shotColors('shock') : el === 'fire' ? ['#fff2a8', '#ff8a3d', '#d0394a'] : el === 'ice' ? ['#ffffff', '#7ff3ff', '#5bb8ff'] : el === 'poison' ? ['#e0ffd0', '#9bff5c', '#3f8a1f'] : ['#ffffff', '#ffd166'];
    this.effects.emit(x, y, 8, { colors, speed: 30, gravity: el === 'fire' ? -40 : 0, max: 0.6 });
  }

  /** Loot, chests and checkpoints glitter in their own color; fairy dust drifts through the light. */
  private updateGlitter(dt: number): void {
    const p = this.player;
    const near = (x: number, y: number) => Math.abs(x - p.x) < W * 0.6 && Math.abs(y - p.y) < H * 0.6;
    for (const dr of this.drops) {
      const glow = bestGlow(dr.items);
      const flying = dr.t < DROP_FLIGHT;
      dr.t += dt;
      if (!glow || !near(dr.x, dr.y)) continue;
      const pos = this.dropPos(dr);
      // legendary and mythic loot leaves a glitter trail while it flies
      if (flying) this.emitTrail(pos.x, pos.y - 6, glow.colors, trailRate(glow.rank), dt);
      else this.emitGlitter(dr.x, dr.y - 6, glow, dt, 6);
    }
    for (const pr of this.props) {
      if (!near(pr.x, pr.y)) continue;
      if (pr.kind === 'chest' && !pr.opened) this.emitGlitter(pr.x, pr.y - 6, pr.treasure ? TREASURE_GLOW : CHEST_GLOW, dt, pr.treasure ? 10 : 8);
      if (pr.kind === 'storage') this.emitGlitter(pr.x, pr.y - 8, CHECKPOINT_GLOW, dt, 9);
      if (pr.kind === 'portal') this.emitGlitter(pr.x, pr.y - 14, PORTAL_GLOW, dt, 12);
      if (pr.kind === 'smith' && Math.random() < dt * 2.5) this.effects.emit(pr.x, pr.y - 10, 5, { colors: ['#fffbe0', '#ffd166', '#ff8a3d'], speed: 40, gravity: 120, max: 0.5 });
      if (pr.kind === 'workbench' && Math.random() < dt * 1.5) this.effects.emit(pr.x + 6, pr.y - 14, 3, { colors: ['#fffbe0', '#ffd166', '#ff8a3d'], speed: 26, gravity: 90, max: 0.5 });
      if (pr.kind === 'campfire' && Math.random() < dt * 9) this.effects.emit(pr.x + (Math.random() - 0.5) * 6, pr.y - 8, 1, { colors: ['#fff3b0', '#ffa030', '#ff5a1f'], speed: 8, gravity: -40, max: 1.1 });
    }
    if (Math.random() < dt * 5) {
      const colors = FAIRY_DUST[Math.floor(Math.random() * FAIRY_DUST.length)];
      const x = p.x + (Math.random() - 0.5) * W * 0.9, y = p.y + (Math.random() - 0.5) * H * 0.9;
      if (isWalkable(this.dungeon, Math.floor(x / T), Math.floor(y / T))) this.effects.mote(x, y, colors, 0.45, false, 3, 4.5);
    }
  }

  /** Lava cracks near the player spit small sparks that rise and cool down. */
  private updateLavaSparks(dt: number): void {
    const p = this.player;
    const tx0 = Math.floor((p.x - W * 0.6) / T), ty0 = Math.floor((p.y - H * 0.6) / T);
    for (let ty = ty0; ty < ty0 + (H * 1.2) / T; ty++) for (let tx = tx0; tx < tx0 + (W * 1.2) / T; tx++) {
      if (Math.random() > dt * 0.9 || !this.isLavaCrack(tx, ty)) continue;
      this.effects.emit(tx * T + 8, ty * T + 8, 1, { colors: ['#fff0a0', '#ff7a2a', '#b02a10'], speed: 18, spread: 0.9, max: 1.1, gravity: -12 });
    }
  }

  private isLavaCrack(tx: number, ty: number): boolean {
    const d = this.dungeon;
    if (tileAt(d, tx, ty) === TILE_WALL) return false;
    const nearWall = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tileAt(d, tx + dx, ty + dy) !== 1);
    return hasLavaCrack(tx, ty, nearWall);
  }

  /** Wall faces with a fountain (never behind a wall crystal). Only the ice cave and the lava pit have them. */
  private fountainAt(tx: number, ty: number): boolean {
    return this.look.fountain !== 'none' && hasFountain(tx, ty, this.floor) && !this.wallCrystals.has(`${tx},${ty}`);
  }

  private get look(): BiomeLook {
    return BIOME_LOOKS[this.dungeon.biome];
  }

  /** Glitter trail: short-lived motes that hang in the air where something precious passed. */
  private emitTrail(x: number, y: number, colors: string[], rate: number, dt: number): void {
    let n = rate * dt;
    while (n > 0) {
      if (n < 1 && Math.random() > n) break;
      this.effects.mote(x + (Math.random() - 0.5) * 4, y + (Math.random() - 0.5) * 4, colors, 1, true, 3, 0.5 + Math.random() * 0.4);
      n -= 1;
    }
  }

  /** Where a drop is drawn: on its way from the enemy to the floor, then where it landed. */
  private dropPos(dr: Drop): { x: number; y: number; z: number } {
    if (dr.sx === undefined || dr.sy === undefined) return { x: dr.x, y: dr.y, z: 0 };
    const f = dropFlight(dr.t);
    return { x: dr.sx + (dr.x - dr.sx) * f.k, y: dr.sy + (dr.y - dr.sy) * f.k, z: f.z };
  }

  private emitGlitter(x: number, y: number, glow: Glow, dt: number, spread: number): void {
    if (Math.random() > dt * glitterRate(glow.rank)) return;
    this.effects.mote(x + (Math.random() - 0.5) * spread * 2, y + (Math.random() - 0.5) * 4, glow.colors, glitterBrightness(glow.rank), glow.rank >= 2);
  }

  private killEnemy(e: Enemy): void {
    e.alive = false;
    this.audio.play(e.def.boss ? 'boss' : 'kill');
    this.effects.emit(e.x, e.y - 8, 34, { colors: e.def.id === 'slime' ? ['#c4ffcc', '#6be07a', '#2f8a3e'] : ['#ffffff', '#a9b0c8', '#6a7190'], speed: 60, gravity: 90 });
    this.effects.addShake(e.def.boss ? 6 : 2);
    this.freeze = e.def.boss ? 0.25 : 0.05;
    const loot = rollLoot(this.rng, this.floor, e.def.boss ? 'boss' : 'enemy');
    loot.items.push(...rollMaterials(this.rng, e.def.id));
    for (let i = 0; i < Math.min(12, loot.gold); i++) this.coins.push({ x: e.x, y: e.y - 6, vx: (Math.random() - 0.5) * 80, vy: -40 - Math.random() * 50, t: 0, value: 0 });
    if (this.coins.length) this.coins[this.coins.length - 1].value = loot.gold;
    if (loot.items.length) {
      // the loot pops out of the enemy and lands a little away from it (never inside a wall)
      const a = Math.random() * Math.PI * 2, d = 10 + Math.random() * 8;
      const tx = e.x + Math.cos(a) * d, ty = e.y + Math.sin(a) * d * 0.7;
      const land = this.clearLine(e.x, e.y, tx, ty) ? { x: tx, y: ty } : { x: e.x, y: e.y };
      this.drops.push({ ...land, items: loot.items, t: 0, sx: e.x, sy: e.y });
      this.effects.glowBurst(e.x, e.y - 6, bestGlow(loot.items)!.colors, 12);
      this.announceLoot(loot.items, e.x, e.y - 6);
    }
    if (e.def.boss) {
      this.bossDefeated = true;
      this.deepest = Math.max(this.deepest, this.floor);
      this.say('Boss besiegt! Portal nach Hause oder Treppe hinab?');
      this.openPortal(e);
      if (loot.backpackUpgrade) this.spawnUpgrade(e.x, e.y, 2);
    }
  }

  /** Spawns a backpack upgrade pickup, or gives gold instead when the backpack is already full size. */
  private spawnUpgrade(x: number, y: number, steps: number): void {
    if (!this.backpack.canUpgrade()) {
      this.player.gold += 25 * steps;
      this.effects.text(this.player.x, this.player.y - 34, `+${25 * steps} Gold (Rucksack voll ausgebaut)`, '#ffd166');
      return;
    }
    const a = Math.random() * Math.PI * 2;
    this.upgrades.push({ x, y, vx: Math.cos(a) * 18, vy: Math.sin(a) * 10, z: 0, vz: 95, t: 0, steps });
    this.effects.emit(x, y - 8, 20, { colors: ['#ffffff', '#ffd166', '#f2c6a0'], speed: 50, gravity: -10 });
  }

  private updateUpgrades(dt: number): void {
    const p = this.player;
    for (const u of this.upgrades) {
      u.t += dt;
      if (u.t < 1.1) {
        // pop out in an arc, bounce once and hover
        u.vz -= 260 * dt;
        u.z = Math.max(0, u.z + u.vz * dt);
        if (u.z === 0 && u.vz < 0) u.vz = -u.vz * 0.35;
        u.x += u.vx * dt; u.y += u.vy * dt;
        u.vx *= 0.92; u.vy *= 0.92;
        continue;
      }
      const tx = p.x, ty = p.y - 4;
      const a = Math.atan2(ty - u.y, tx - u.x);
      const speed = 60 + (u.t - 1.1) * 260;
      u.x += Math.cos(a) * speed * dt;
      u.y += Math.sin(a) * speed * dt;
      u.z += (10 - u.z) * Math.min(1, dt * 6);
      if (Math.random() < 0.5) this.effects.emit(u.x, u.y - u.z - 6, 1, { colors: ['#fff7c2', '#ffd166'], speed: 6, max: 0.4 });
      if (Math.hypot(tx - u.x, ty - u.y) < 7) {
        u.t = -99;
        let grown = 0;
        for (let i = 0; i < u.steps; i++) if (this.backpack.upgrade()) grown++;
        if (grown) {
          this.audio.play('upgrade');
          this.say(`Rucksack erweitert! Jetzt ${this.backpack.width}×${this.backpack.height}`);
          this.effects.text(p.x, p.y - 34, 'Rucksack +', '#ffd166');
        }
        this.effects.emit(p.x, p.y - 10, 36, { colors: ['#ffffff', '#fff7c2', '#ffd166', '#c9962e'], speed: 70, gravity: -30 });
        this.effects.addShake(2);
        this.freeze = 0.05;
      }
    }
    this.upgrades = this.upgrades.filter((u) => u.t > -1);
  }

  private updateCoins(dt: number): void {
    const p = this.player;
    for (const c of this.coins) {
      c.t += dt;
      if (c.t < 0.4) { c.vy += 220 * dt; c.x += c.vx * dt; c.y += c.vy * dt; continue; }
      const a = Math.atan2(p.y - 10 - c.y, p.x - c.x);
      c.x += Math.cos(a) * 180 * dt;
      c.y += Math.sin(a) * 180 * dt;
      if (Math.hypot(p.x - c.x, p.y - 10 - c.y) < 6) {
        c.t = -99;
        this.audio.play('coin', 0.7);
        if (c.value) { p.gold += c.value; this.effects.text(p.x, p.y - 28, `+${c.value} Gold`, '#ffd166'); }
        this.effects.emit(p.x, p.y - 10, 2, { colors: ['#fff7c2', '#ffd166'], speed: 15, max: 0.3 });
      }
    }
    this.coins = this.coins.filter((c) => c.t > -1);
  }

  // ---------------------------------------------------------------- enemies
  /** One particle of a status effect: flames rise, poison bubbles drip, frost flakes sink, sparks jump. */
  private statusParticle(e: Enemy, look: StatusLook): void {
    const x = e.x + (Math.random() - 0.5) * 10, y = e.y - 2 - Math.random() * 12;
    if (look.kind === 'burn') this.effects.emit(x, y, 1, { colors: look.colors, speed: 8, gravity: -45, max: 0.55, size: Math.random() < 0.25 ? 2 : 1 });
    else if (look.kind === 'poison') {
      // big drops fall from the body, small bubbles rise and pop
      if (Math.random() < 0.6) this.effects.emit(x, e.y - 4 - Math.random() * 6, 1, { colors: look.colors, speed: 3, gravity: 70, max: 0.45, size: look.strength > 0.7 ? 2 : 1 });
      else this.effects.emit(x, y, 1, { colors: ['#e0ffd0', '#9bff5c'], speed: 5, gravity: -18, max: 0.7 });
    } else if (look.kind === 'chill') this.effects.emit(x, e.y - 16 - Math.random() * 4, 1, { colors: look.colors, speed: 3, gravity: 14, max: 0.9 });
    else this.effects.emit(x, y, 2, { colors: look.colors, speed: 50, max: 0.15 });
  }

  private updateEnemy(e: Enemy, dt: number, playerRoom: number): void {
    const p = this.player;
    e.flash = Math.max(0, e.flash - dt);
    e.attackCd = Math.max(0, e.attackCd - dt);
    e.dodgeCd = Math.max(0, e.dodgeCd - dt);
    for (const g of e.ghosts) g.t -= dt;
    if (e.ghosts.length && e.ghosts[0].t <= 0) e.ghosts = e.ghosts.filter((g) => g.t > 0);
    e.status.burn = Math.max(0, e.status.burn - dt);
    e.status.slow = Math.max(0, e.status.slow - dt);
    e.freezeCd = Math.max(0, (e.freezeCd ?? 0) - dt);
    e.dotT += dt;
    if (e.dotT >= 1) {
      e.dotT = 0;
      const dps = statusDps(e.status);
      if (e.status.burn > 0) this.audio.play('burn', 0.7);
      if (dps > 0) {
        e.hp -= dps;
        if (this.audio.settings.numbers) this.effects.text(e.x + 8, e.y - 20, `${dps}`, e.status.burn > 0 ? '#ff8a3d' : '#9bff5c');
        if (e.hp <= 0) { this.killEnemy(e); return; }
      }
    }
    e.zap = Math.max(0, (e.zap ?? 0) - dt);
    for (const look of statusLooks({ ...e.status, zap: e.zap })) if (Math.random() < particleRate(look) * dt) this.statusParticle(e, look);
    // frozen solid: no moving, no attacking until the ice breaks
    if ((e.frozen ?? 0) > 0) {
      e.frozen = Math.max(0, e.frozen! - dt);
      e.moving = false;
      e.vx = 0; e.vy = 0;
      if (Math.random() < 0.1) this.effects.emit(e.x + (Math.random() - 0.5) * 10, e.y - 6 - Math.random() * 8, 1, { colors: ['#ffffff', '#bff8ff'], speed: 4, max: 0.5 });
      if (e.frozen === 0) { this.effects.emit(e.x, e.y - 8, 12, { colors: ['#ffffff', '#bff8ff', '#7ff3ff'], speed: 45, gravity: 100, max: 0.5 }); this.audio.play('frost', 0.4); }
      return;
    }

    this.moveBody(e, e.vx * dt, 0);
    this.moveBody(e, 0, e.vy * dt);
    e.vx *= Math.pow(0.0005, dt); e.vy *= Math.pow(0.0005, dt);

    const dist = Math.hypot(p.x - e.x, p.y - e.y);
    const slow = e.status.slow > 0 ? 0.55 : 1;
    // spotted: in the same room, or close with a clear view through a door
    if (!e.aggro && ((e.room === playerRoom && dist < 130) || (dist < 150 && this.clearLine(e.x, e.y - 2, p.x, p.y - 2)))) this.alert(e);

    if (e.state === 'windup') {
      e.stateT -= dt * slow;
      e.moving = false;
      if (e.stateT <= 0) { e.state = 'attack'; e.stateT = 0.18; this.enemyStrike(e); }
      return;
    }
    if (e.state === 'attack') {
      e.stateT -= dt;
      if (e.def.id === 'slime' || e.def.id === 'pumpkin') {
        const a = Math.atan2(e.ty - e.y, e.tx - e.x);
        this.moveBody(e, Math.cos(a) * 120 * dt, Math.sin(a) * 120 * dt);
      }
      if (e.stateT <= 0) { e.state = 'recover'; e.stateT = 0.35; }
      return;
    }
    if (e.state === 'recover') { e.stateT -= dt; e.moving = false; if (e.stateT <= 0) e.state = 'chase'; return; }

    if (e.aggro) {
      if (dist < e.def.reach + 6 && e.attackCd === 0 && this.clearLine(e.x, e.y - 4, p.x, p.y - 4)) {
        e.state = 'windup';
        e.stateT = e.def.windup;
        if (Math.hypot(e.x - this.player.x, e.y - this.player.y) < 160) this.audio.play('warn', e.def.boss ? 1.5 : 0.8);
        e.tx = p.x; e.ty = p.y;
        e.attackCd = e.cooldown + e.def.windup;
        return;
      }
      e.tx = p.x; e.ty = p.y;
      // agile enemies keep their distance and circle while their attack recovers, then close in
      const tactics = TACTICS[e.def.id];
      if (shouldOrbit(tactics, e.attackCd, dist) && this.clearPath(e.x, e.y, p.x, p.y)) {
        const o = orbitTarget(e.x, e.y, p.x, p.y, tactics.orbit, e.orbitDir);
        e.tx = o.x; e.ty = o.y;
      }
      // no clear view: follow the flow field around walls, columns and crates
      if (this.flow && !this.clearPath(e.x, e.y, p.x, p.y)) {
        const step = nextStep(this.dungeon, this.flow, Math.floor(e.x / T), Math.floor((e.y - 2) / T));
        if (step) { e.tx = step.x * T + T / 2; e.ty = step.y * T + T / 2 + 2; }
      }
    } else if (e.wait > 0) { e.wait -= dt; e.moving = false; return; }

    const dx = e.tx - e.x, dy = e.ty - e.y;
    const d = Math.hypot(dx, dy);
    if (d < 1 || (e.aggro && dist < e.def.reach * 0.7) || (!e.aggro && d < 3)) {
      e.moving = false;
      if (!e.aggro) { e.wait = 1 + Math.random() * 2; const a = Math.random() * Math.PI * 2; e.tx = e.x + Math.cos(a) * 30; e.ty = e.y + Math.sin(a) * 30; }
      return;
    }
    const speed = e.def.speed * slow * (e.aggro ? 1 : 0.5);
    e.moving = true;
    e.flip = dx < 0;
    const before = { x: e.x, y: e.y };
    const movedX = this.moveBody(e, (dx / d) * speed * dt, 0);
    const movedY = this.moveBody(e, 0, (dy / d) * speed * dt);
    if (!e.aggro && roomAtTile(this.dungeon, Math.floor(e.x / T), Math.floor((e.y - 4) / T)) !== e.room) { e.x = before.x; e.y = before.y; e.wait = 0.5; e.tx = e.x; e.ty = e.y; }
    if (!movedX && !movedY && !e.aggro) { e.wait = 0.5; e.tx = e.x; e.ty = e.y; }
    if (!movedX && !movedY && e.aggro) e.orbitDir = e.orbitDir === 1 ? -1 : 1;
    // blocked on one axis while chasing (a corner of a wall or column): slide along it at full speed
    if (e.aggro && !movedX && Math.abs(dy) > 0.5) this.moveBody(e, 0, Math.sign(dy) * Math.min(Math.abs(dy), speed * dt));
    if (e.aggro && !movedY && Math.abs(dx) > 0.5) this.moveBody(e, Math.sign(dx) * Math.min(Math.abs(dx), speed * dt), 0);
  }

  /**
   * Agile enemies (skeletons, pumpkin heads) jump aside from a swing or a projectile. Never during
   * their own attack, so a committed attack can always be punished; deeper floors dodge more often.
   */
  private tryDodge(e: Enemy, ox: number, oy: number, angle: number): void {
    if (!e.aggro || e.dodgeCd > 0 || e.state === 'windup' || e.state === 'attack' || e.status.slow > 0) return;
    const chance = dodgeChance(e.def.id, this.floor);
    if (chance === 0) return;
    if (!this.rng.chance(chance)) { e.dodgeCd = DODGE_RETRY; return; }
    e.dodgeCd = DODGE_COOLDOWN;
    const dir = dodgeDirection(e.x, e.y, ox, oy, angle);
    e.vx = dir.x * DODGE_SPEED; e.vy = dir.y * DODGE_SPEED;
    e.orbitDir = e.orbitDir === 1 ? -1 : 1;
    e.ghosts = [0, 1, 2].map((i) => ({ x: e.x + dir.x * i * 4, y: e.y + dir.y * i * 4, t: 0.22 + i * 0.06 }));
    this.effects.emit(e.x, e.y, 8, { colors: ['#e8dcc8', '#a89a86', '#6f6457'], speed: 30, gravity: -10, max: 0.4 });
    this.effects.text(e.x, e.y - 22, 'Ausgewichen', '#c9d4ff');
    this.audio.play('dash', 0.6);
  }

  /** Enemies push each other apart, so a pack spreads around the player instead of stacking up. */
  private separateEnemies(): void {
    const awake = this.enemies.filter((e) => e.alive && e.aggro);
    for (let i = 0; i < awake.length; i++) for (let j = i + 1; j < awake.length; j++) {
      const a = awake[i], b = awake[j];
      const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || 0.01;
      const overlap = a.def.radius + b.def.radius - dist;
      if (overlap <= 0) continue;
      const push = Math.min(overlap / 2, 1.5);
      this.moveBody(a, (-dx / dist) * push, (-dy / dist) * push);
      this.moveBody(b, (dx / dist) * push, (dy / dist) * push);
    }
  }

  /** Music and ambience follow the fight and the place: drums when enemies hunt you, fire crackling near flames, wind in the ice cave, rumble in the lava pit. */
  private updateSoundscape(): void {
    if (this.scene === 'title' || !this.dungeon) { this.audio.setBattle(0); this.audio.setAmbient(0, 0, 0); return; }
    const p = this.player;
    const hunting = this.enemies.filter((e) => e.alive && e.aggro && Math.hypot(e.x - p.x, e.y - p.y) < 220).length;
    const boss = this.enemies.some((e) => e.alive && e.def.boss && e.aggro);
    this.audio.setBattle(this.scene === 'dead' ? 0 : battleLevel(hunting, boss));
    let fire = 0;
    for (const t of this.dungeon.torches) fire = Math.max(fire, fireLevel(Math.hypot(t.x * T + 8 - p.x, t.y * T + 8 - p.y)) * 0.6);
    for (const pr of this.props) if (pr.kind === 'campfire' || pr.kind === 'smith') fire = Math.max(fire, fireLevel(Math.hypot(pr.x - p.x, pr.y - p.y)));
    const biome = this.floor === HUB_FLOOR ? 'stone' : this.dungeon.biome;
    if (biome === 'lava') fire = Math.max(fire, 0.45);
    this.audio.setAmbient(fire, biome === 'ice' ? 0.8 : 0, biome === 'lava' ? 0.8 : 0);
  }

  /** An enemy spots the player and wakes its pack: a red "!" over every enemy that joins. */
  private alert(e: Enemy): void {
    const sleeping = this.enemies.filter((o) => o.alive && !o.aggro);
    const pack = new Set(packOf(e, sleeping));
    for (const o of [e, ...sleeping.filter((s) => pack.has(s.id))]) {
      o.aggro = true;
      o.wait = 0;
      this.effects.text(o.x, o.y - 22, '!', '#ff4d3d');
      this.audio.play(o.def.boss ? 'boss' : 'alert');
      if (o.def.boss) { this.bossIntro = 2; this.effects.addShake(4); }
    }
  }

  private enemyStrike(e: Enemy): void {
    const p = this.player;
    const dist = Math.hypot(p.x - e.x, p.y - e.y);
    if (e.def.boss) { this.effects.addShake(5); this.effects.emit(e.x, e.y, 30, { colors: ['#c9cfdd', '#6a7190', '#3a3350'], speed: 80, max: 0.5 }); }
    if (dist > e.def.reach + 8 || p.iframes > 0 || p.dash > 0 || !this.clearLine(e.x, e.y - 4, p.x, p.y - 4)) return;
    const angleToEnemy = Math.atan2(e.y - p.y, e.x - p.x);
    const result = damageToPlayer(e.damage, playerDefense(this.equipment, this.activeItem()), p.blocking, p.aim, angleToEnemy);
    p.hp -= result.damage;
    p.iframes = 0.6;
    const push = result.blocked ? 60 : 140;
    p.kx = -Math.cos(angleToEnemy) * push;
    p.ky = -Math.sin(angleToEnemy) * push;
    if (result.blocked) {
      this.effects.emit(p.x + Math.cos(p.aim) * 8, p.y - 10 + Math.sin(p.aim) * 8, 14, { colors: ['#ffffff', '#7ff3ff', '#5b9cff'], speed: 60, max: 0.4 });
      this.effects.text(p.x, p.y - 30, 'Geblockt', '#7ff3ff');
      this.audio.play('block');
      this.effects.addShake(1.5);
    } else {
      p.hurt = 0.3;
      this.audio.play('hurt');
      this.effects.emit(p.x, p.y - 10, 12, { colors: ['#ffdddd', '#ff4d6a', '#7a1f28'], speed: 45 });
      this.effects.text(p.x, p.y - 30, `-${result.damage}`, '#ff4d6a');
      this.effects.addShake(3);
      this.effects.flash = 0.6;
    }
    if (p.hp <= 0) { p.hp = 0; this.scene = 'dead'; this.audio.play('death'); }
  }

  // ---------------------------------------------------------------- interaction
  private nearestProp(): Prop | undefined {
    return this.props.filter((pr) => Math.hypot(pr.x - this.player.x, pr.y - this.player.y) < 20).sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y))[0];
  }

  private nearestDrop(): Drop | undefined {
    return this.drops.find((d) => Math.hypot(d.x - this.player.x, d.y - this.player.y) < 18);
  }

  private interact(): void {
    const drop = this.nearestDrop();
    if (drop) { this.activeDrop = drop; this.openInventory('loot', drop.items); return; }
    const prop = this.nearestProp();
    if (!prop) return;
    if (prop.kind === 'chest' && !prop.opened) {
      prop.opened = true;
      this.audio.play(prop.treasure ? 'treasure' : 'chest');
      const glow = prop.treasure ? TREASURE_GLOW : CHEST_GLOW;
      this.effects.emit(prop.x, prop.y - 8, prop.treasure ? 40 : 24, { colors: glow.colors, speed: prop.treasure ? 55 : 40, gravity: 60 });
      this.effects.glowBurst(prop.x, prop.y - 8, glow.colors, prop.treasure ? 26 : 16);
      if (prop.treasure) { this.effects.addShake(2); this.say('Schatzkiste!'); }
      this.giveLoot(prop.treasure ? 'treasure' : 'chest', prop);
    } else if (prop.kind === 'storage' || prop.kind === 'campfire') {
      this.player.hp = this.player.maxHp;
      this.checkpoint = { x: prop.x, y: prop.y + 10 };
      this.audio.play('rest');
      const colors = prop.kind === 'storage' ? CHECKPOINT_GLOW.colors : ['#fff3b0', '#ffa030', '#ff5a1f'];
      this.effects.emit(prop.x, prop.y - 6, 30, { colors, speed: 30, gravity: -20 });
      this.effects.glowBurst(prop.x, prop.y - 8, colors, 14);
      this.save();
      if (prop.kind === 'storage') { this.say('Gespeichert. Leben voll.'); this.openInventory('stash'); }
      else this.say('Am Lagerfeuer gerastet. Gespeichert.');
    } else if (prop.kind === 'gate') {
      this.gateIndex = unlockedFloors(this.deepest).length - 1;
      this.scene = 'gate';
    } else if (prop.kind === 'npc' && prop.npc) {
      if (prop.npc === 'smith') { this.openSmith(); return; }
      prop.line = ((prop.line ?? 0) + 1) % NPCS[prop.npc].lines.length;
    } else if (prop.kind === 'smith') {
      this.openSmith();
    } else if (prop.kind === 'workbench') {
      this.benchIndex = 0;
      this.benchOption = 0;
      this.benchFlash = 0;
      this.toast.life = 0;
      this.scene = 'workbench';
    } else if (prop.kind === 'portal') {
      this.stash = bankBackpack(this.stash, this.backpack.placements.map((pl) => pl.item));
      this.startRun();
      this.effects.glowBurst(this.player.x, this.player.y - 10, PORTAL_GLOW.colors, 24);
      this.say('Zuhause! Alle Beute liegt im Lager.');
      this.audio.play('portal');
      this.openInventory('stash');
    } else if (prop.kind === 'stairs') {
      if (!this.bossDefeated) { this.say('Besiege zuerst den Boss!'); return; }
      this.floor++;
      this.audio.play('stairs');
      this.enterFloor();
      this.save();
      this.arrive();
    }
  }

  /** Arriving on a floor: names it, and celebrates a new deepest floor or the legendary record. */
  private arrive(): void {
    const news = recordNews(this.bestFloor, this.floor);
    this.bestFloor = deepestAfter(this.bestFloor, this.floor);
    try { localStorage.setItem(BEST_KEY, String(this.bestFloor)); } catch { /* storage may be unavailable */ }
    if (news === 'none') { this.say(`Etage ${this.floor}: ${BIOME_NAMES[this.dungeon.biome]}`); return; }
    this.say(recordMessage(news, this.floor));
    this.effects.glowBurst(this.player.x, this.player.y - 10, news === 'personal' ? ['#7ff3ff', '#3fd8ff', '#ffffff'] : ['#ffd166', '#fff2a8', '#ff2d55'], news === 'personal' ? 16 : 32);
  }

  private giveLoot(source: LootSource, at: { x: number; y: number }): void {
    const loot = rollLoot(this.rng, this.floor, source);
    if (loot.backpackUpgrade) this.spawnUpgrade(at.x, at.y + 2, 1);
    this.player.gold += loot.gold;
    if (loot.gold) this.effects.text(this.player.x, this.player.y - 26, `+${loot.gold} Gold`, '#ffd166');
    if (loot.items.length) {
      this.effects.glowBurst(at.x, at.y - 10, bestGlow(loot.items)!.colors, 14);
      this.announceLoot(loot.items, at.x, at.y - 10);
      this.activeDrop = null;
      this.openInventory('loot', loot.items);
    }
  }

  /** Legendary and mythic loot: a short flash in its color, a burst of glitter and a message. */
  private announceLoot(items: Item[], x: number, y: number): void {
    const best = items.reduce((b, it) => (rarityRank(it.rarity) > rarityRank(b?.rarity) ? it : b), items[0]);
    const rank = rarityRank(best?.rarity);
    if (!best || rank < 3) return;
    const colors = RARITY_GLOW[best.rarity!];
    this.lootFlash = { t: 0.45, color: colors[1] };
    this.effects.glowBurst(x, y, colors, rank === 4 ? 40 : 26);
    this.effects.addShake(rank === 4 ? 3 : 2);
    this.say(`${RARITIES[best.rarity!].name}e Beute!`);
  }

  /** The color of an item's name and frame: its rarity, mythic walks through the rainbow. */
  private rarityColor(item: Item): string {
    const def = defOf(item);
    if (!hasTier(def)) return '#ffffff';
    const glow = itemGlow(item);
    return item.rarity === 'mythic' ? moteColor(glow.colors, this.time, 0) : RARITIES[item.rarity ?? 'common'].color;
  }

  /** After a boss the portal home opens next to where it fell, away from the stairs. */
  private openPortal(boss: Enemy): void {
    const stairs = this.props.find((pr) => pr.kind === 'stairs');
    let x = boss.x, y = boss.y;
    if (stairs && Math.hypot(stairs.x - x, stairs.y - y) < 40) { x = stairs.x + (stairs.x < boss.x ? 40 : -40); y = stairs.y; }
    if (!isWalkable(this.dungeon, Math.floor(x / T), Math.floor(y / T))) { x = boss.x; y = boss.y; }
    this.props.push({ kind: 'portal', x, y, room: boss.room, opened: false });
    this.effects.glowBurst(x, y - 14, PORTAL_GLOW.colors, 30);
  }

  /** A new run from home: floor 1 with a fresh layout, the backpack keeps its size but starts empty. */
  /** Back in the camp in front of the cave; the gate there leads to any unlocked floor. */
  private startRun(): void {
    this.backpack = new Backpack(this.backpack.width, this.backpack.height);
    this.hotbar = Array(HOTBAR).fill(null);
    this.seed = Math.floor(Math.random() * 1e9);
    this.floor = HUB_FLOOR;
    this.enterFloor();
    this.save();
  }

  /** Death costs the whole backpack and half the gold; you wake up at home with only the storage. */
  private respawn(): void {
    const p = this.player;
    const lost = p.gold - goldAfterDeath(p.gold);
    const items = this.backpack.placements.length + wornItems(this.equipment).length;
    this.equipment = emptyEquipment();
    p.gold -= lost;
    p.kx = p.ky = 0;
    p.iframes = 1.5;
    this.stash = storageAfterDeath(this.stash);
    this.startRun();
    this.say(items ? `Rucksack verloren${lost ? `, ${lost} Gold weg` : ''}` : 'Zuhause aufgewacht');
    this.openInventory('stash');
  }

  // ---------------------------------------------------------------- world rendering
  private renderWorld(): void {
    const c = this.ctx;
    const d = this.dungeon;
    const cam = this.camera();
    const x0 = Math.floor(cam.x / T) - 1, y0 = Math.floor(cam.y / T) - 1;
    for (let ty = y0; ty < y0 + H / T + 3; ty++) for (let tx = x0; tx < x0 + W / T + 3; tx++) {
      const sx = tx * T - cam.x, sy = ty * T - cam.y;
      const tile = tileAt(d, tx, ty);
      if (tile !== TILE_WALL) {
        drawSprite(c, FLOOR_TILES[floorTileIndex(this.floorStyle(tx, ty), hash(tx, ty))], sx + 8, sy + 16);
        this.drawFloorDepth(tx, ty, sx, sy);
        continue;
      }
      if (tileAt(d, tx, ty + 1) !== TILE_WALL) {
        drawSprite(c, 'wall_mid', sx + 8, sy + 16);
        const look = this.look;
        const h = hash(tx, ty) % 23;
        if (this.fountainAt(tx, ty)) drawSprite(c, `wall_fountain_mid_${look.fountain}_anim`, sx + 8, sy + 16, this.time * 6 + tx);
        else if (look.fountain === 'none' && h < 3 && tx % 3 !== 1) drawSprite(c, ['wall_banner_red', 'wall_banner_blue', 'wall_banner_green'][h], sx + 8, sy + 16);
        continue;
      }
      let near = false;
      for (let oy = -1; oy <= 2 && !near; oy++) for (let ox = -1; ox <= 1; ox++) if (tileAt(d, tx + ox, ty + oy) !== TILE_WALL) { near = true; break; }
      if (!near) continue;
      c.fillStyle = '#231e2e';
      c.fillRect(sx, sy, T, T);
      c.fillStyle = '#3d3550';
      if (tileAt(d, tx - 1, ty) !== TILE_WALL) c.fillRect(sx, sy, 2, T);
      if (tileAt(d, tx + 1, ty) !== TILE_WALL) c.fillRect(sx + T - 2, sy, 2, T);
      if (tileAt(d, tx, ty - 1) !== TILE_WALL) c.fillRect(sx, sy, T, 2);
      if (tileAt(d, tx, ty + 2) !== TILE_WALL && tileAt(d, tx, ty + 1) === TILE_WALL) c.fillRect(sx, sy + T - 2, T, 2);
    }
    this.tintBiome(cam, x0, y0);
    // darker stone, so the neon crystals and torches stand out
    c.fillStyle = 'rgba(6, 3, 16, 0.32)';
    c.fillRect(0, 0, W, H);
    this.drawBiomeDecor(cam, x0, y0, false);
    const crystals = d.crystals.filter((cr) => { const b = crystalBase(cr); return b.x - cam.x > -24 && b.x - cam.x < W + 24 && b.y - cam.y > -8 && b.y - cam.y < H + 40; });
    for (const cr of crystals) if (cr.mount === 'wall') this.drawCrystalCluster(cr, cam);
    for (const t of d.torches) this.drawTorch(t.x * T + 8 - cam.x, t.y * T + 6 - cam.y);

    for (const e of this.enemies) {
      if (!e.alive || e.state !== 'windup') continue;
      const k = 1 - e.stateT / e.def.windup;
      c.strokeStyle = `rgba(255,60,60,${0.3 + 0.5 * k})`;
      c.fillStyle = `rgba(255,40,40,${0.08 + 0.15 * k})`;
      c.beginPath(); c.ellipse(Math.round(e.x - cam.x), Math.round(e.y - cam.y), e.def.reach + 4, (e.def.reach + 4) * 0.55, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    }

    type Drawable = { y: number; draw: () => void };
    const list: Drawable[] = [];
    for (const cr of crystals) if (cr.mount === 'corner') list.push({ y: crystalBase(cr).y, draw: () => this.drawCrystalCluster(cr, cam) });
    for (const o of d.decor) {
      const ox = o.x * T + 8 - cam.x, oy = o.y * T + 15 - cam.y;
      if (ox > -24 && ox < W + 24 && oy > -8 && oy < H + 56) list.push({ y: o.y * T + (o.kind === 'skull' ? 2 : 12), draw: () => this.drawDecor(o, ox, oy) });
    }
    for (const pr of this.props) list.push({ y: pr.y - 4, draw: () => this.drawProp(pr, pr.x - cam.x, pr.y - cam.y) });
    for (const dr of this.drops) list.push({ y: dr.y - 2, draw: () => this.drawDrop(dr, dr.x - cam.x, dr.y - cam.y) });
    for (const u of this.upgrades) list.push({ y: u.y, draw: () => this.drawUpgrade(u, u.x - cam.x, u.y - cam.y) });
    for (const e of this.enemies) if (e.alive) list.push({ y: e.y, draw: () => this.drawEnemy(e, e.x - cam.x, e.y - cam.y) });
    const p = this.player;
    list.push({ y: p.y, draw: () => this.drawPlayer(p.x - cam.x, p.y - cam.y) });
    list.sort((a, b) => a.y - b.y).forEach((it) => it.draw());

    for (const s of this.shots) this.drawShot(s, s.x - cam.x, s.y - cam.y);
    for (const coin of this.coins) drawSprite(c, art('coin'), coin.x - cam.x, coin.y - cam.y + 4, this.time * 10);

    const look = this.look;
    const lights: Light[] = [{ x: p.x - cam.x, y: p.y - 10 - cam.y, radius: 120, color: look.playerLight, strength: 0.6 }];
    const held = this.activeItem();
    if (held && defOf(held).element === 'shock') lights.push({ x: p.x + Math.cos(p.aim) * 6 - cam.x, y: p.y - 26 - cam.y, radius: 26, color: '#bfe9ff', strength: 0.9, flicker: 0.35 });
    const shine = bestShine(wornLook(this.equipment));
    if (shine) lights.push({ x: p.x - cam.x, y: p.y - 10 - cam.y, radius: 22, color: TIERS[shine].color, strength: 0.5, flicker: 0.15 });
    for (const t of d.torches) lights.push({ x: t.x * T + 8 - cam.x, y: t.y * T + 4 - cam.y, radius: 92, color: torchLight(look, this.flame), strength: 1.1, flicker: 0.3, bloom: 0.8 });
    for (const cr of crystals) {
      const b = crystalBase(cr);
      const pulse = crystalPulse(this.time, cr.x * 131 + cr.y);
      const big = cr.mount === 'corner';
      lights.push({ x: b.x - cam.x, y: b.y - (big ? 8 : 5) - cam.y, radius: (big ? 34 : 24) + cr.size * 12, color: NEON[cr.color].glow, strength: 0.55 + 0.5 * pulse, bloom: 0.9 });
    }
    for (const pr of this.props) {
      if (pr.kind === 'storage') lights.push({ x: pr.x - cam.x, y: pr.y - 8 - cam.y, radius: 46, color: '#7ff3ff', strength: 1, flicker: 0.1 });
      if (pr.kind === 'gate') lights.push({ x: pr.x - cam.x, y: pr.y - 14 - cam.y, radius: 70, color: '#9a5cff', strength: 1.1 + 0.2 * Math.sin(this.time * 2), flicker: 0.05, bloom: 0.8 });
      if (pr.kind === 'smith') lights.push({ x: pr.x - cam.x, y: pr.y - 10 - cam.y, radius: 36, color: '#ff9a4a', strength: 0.9, flicker: 0.2 });
      if (pr.kind === 'workbench') lights.push({ x: pr.x + 6 - cam.x, y: pr.y - 13 - cam.y, radius: 30, color: '#ffb060', strength: 0.8 + 0.15 * Math.sin(this.time * 3), flicker: 0.15 });
      if (pr.kind === 'campfire') lights.push({ x: pr.x - cam.x, y: pr.y - 8 - cam.y, radius: 78, color: '#ffa04a', strength: 1.3, flicker: 0.35, bloom: 0.8 });
      if (pr.kind === 'portal') lights.push({ x: pr.x - cam.x, y: pr.y - 14 - cam.y, radius: 64, color: '#b06bff', strength: 1.2 + 0.2 * Math.sin(this.time * 3), flicker: 0.1, bloom: 1 });
      if (pr.kind === 'stairs' && this.bossDefeated) lights.push({ x: pr.x - cam.x, y: pr.y - 8 - cam.y, radius: 40, color: '#b78aff', strength: 1, flicker: 0.15 });
      if (pr.kind === 'chest' && !pr.opened) lights.push(pr.treasure ? { x: pr.x - cam.x, y: pr.y - 6 - cam.y, radius: 28, color: TREASURE_GLOW.colors[1], strength: 0.7, flicker: 0.15 } : { x: pr.x - cam.x, y: pr.y - 6 - cam.y, radius: 22, color: '#ffd166', strength: 0.7, flicker: 0.1 });
    }
    for (const u of this.upgrades) lights.push({ x: u.x - cam.x, y: u.y - u.z - 8 - cam.y, radius: 34, color: '#ffd166', strength: 1.2, flicker: 0.2 });
    for (const dr of this.drops) {
      const glow = bestGlow(dr.items);
      if (glow) lights.push({ x: dr.x - cam.x, y: dr.y - 6 - cam.y, radius: glowRadius(glow.rank), color: glow.colors[1], strength: 0.8 + glow.rank * 0.1, flicker: 0.2, bloom: glow.rank >= 2 ? 0.5 : 0 });
    }
    for (const s of this.shots) if (s.kind === 'arrow' && s.profile.pierce > 0) lights.push({ x: s.x - cam.x, y: s.y - cam.y, radius: 26, color: '#fff3b0', strength: 0.8, flicker: 0 });
    for (const b of this.blasts) lights.push({ x: b.x - cam.x, y: b.y - cam.y, radius: b.radius * (b.kind === 'fire' ? 2.5 : 1.6) * (1 - b.t / b.life), color: b.kind === 'fire' ? '#ff9a4a' : '#7ff3ff', strength: b.kind === 'fire' ? 1.6 : 0.9, flicker: 0 });
    for (const s of this.shots) if (s.kind !== 'arrow') lights.push({ x: s.x - cam.x, y: s.y - cam.y, radius: s.kind === 'shock' ? 44 : 34, color: s.kind === 'shock' ? '#bfe9ff' : s.kind === 'ice' ? '#7ff3ff' : s.kind === 'fire' ? '#ff8a3d' : '#b78aff', strength: 1.2, flicker: s.kind === 'shock' ? 0.5 : 0 });
    for (const a of this.arcs) {
      const end = a.points[a.points.length - 1];
      lights.push({ x: end.x - cam.x, y: end.y - cam.y, radius: 56, color: '#bfe9ff', strength: 1.2 * (1 - a.t / a.life), flicker: 0.4 });
    }
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.def.id === 'slime') lights.push({ x: e.x - cam.x, y: e.y - 6 - cam.y, radius: 20, color: '#6be07a', strength: 0.6 });
      for (const look of statusLooks({ ...e.status, zap: e.zap })) lights.push({ x: e.x - cam.x, y: e.y - 8 - cam.y, ...statusLight(look) });
    }
    this.biomeLights(lights, cam, x0, y0);
    this.lighting.render(c, lights, this.time, 0.9, look.dark);
    this.drawShafts(cam, x0, y0);
    this.drawBiomeDecor(cam, x0, y0, true);
    // the crystals glow by themselves: add their colors once more on top of the darkness
    c.globalCompositeOperation = 'lighter';
    for (const cr of crystals) {
      c.globalAlpha = 0.18 + 0.22 * crystalPulse(this.time, cr.x * 131 + cr.y);
      this.drawCrystalCluster(cr, cam);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    this.drawArcs(cam);
    this.drawBlasts(cam);
    this.effects.drawParticles(c, cam.x, cam.y);
    this.effects.drawMotes(c, this.time, cam.x, cam.y);
    this.drawDust(cam);
    this.drawAmbient(cam);
    c.drawImage(this.vignette(), 0, 0);
    this.effects.drawTexts(c, cam.x, cam.y);
    if (this.scene === 'explore') {
      const drop = this.nearestDrop();
      const pr = this.nearestProp();
      if (drop) this.text('F  Beute', drop.x - cam.x, drop.y - 18 - cam.y, '#ffffff', 'center');
      else if (pr) this.text(PROMPTS[pr.kind] ?? (pr.opened ? '' : 'F  Öffnen'), pr.x - cam.x, pr.y - 22 - cam.y, '#ffffff', 'center');
      this.drawCrosshair();
    }
    this.renderHud();
  }

  /** Floor details (cracks, pebbles, moss, bones) and the soft shadow that walls throw onto the floor. */
  private drawFloorDepth(tx: number, ty: number, sx: number, sy: number): void {
    const c = this.ctx;
    const d = this.dungeon;
    const north = tileAt(d, tx, ty - 1) === TILE_WALL, west = tileAt(d, tx - 1, ty) === TILE_WALL, east = tileAt(d, tx + 1, ty) === TILE_WALL;
    const detail = floorDetail(tx, ty, north);
    if (detail) {
      const colors = DETAIL_COLORS[detail.kind];
      for (const [px, py, k] of DETAIL_PIXELS[detail.kind]) {
        c.fillStyle = colors[k];
        c.fillRect(sx + detail.dx + (detail.flip ? 9 - px : px), sy + detail.dy + py, 1, 1);
      }
    }
    c.fillStyle = '#05030c';
    for (const b of wallShade(north, west, east)) {
      c.globalAlpha = b.alpha;
      c.fillRect(sx + b.x, sy + b.y, b.w, b.h);
    }
    c.globalAlpha = 1;
  }

  /** A soft round shadow on the floor under characters, loot and props; it shrinks when things fly. */
  private shadow(x: number, y: number, width: number, lift = 0): void {
    const c = this.ctx;
    const s = shadowSize(width, lift);
    c.fillStyle = `rgba(4,2,12,${s.alpha})`;
    c.beginPath(); c.ellipse(Math.round(x), Math.round(y), s.rx, s.ry, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = `rgba(4,2,12,${s.alpha * 0.6})`;
    c.beginPath(); c.ellipse(Math.round(x), Math.round(y), s.rx * 0.55, s.ry * 0.6, 0, 0, Math.PI * 2); c.fill();
  }

  /** Pale slanted light shafts fall through cracks in the ceiling, with dust glittering inside. */
  private drawShafts(cam: { x: number; y: number }, x0: number, y0: number): void {
    const c = this.ctx;
    const d = this.dungeon;
    c.globalCompositeOperation = 'lighter';
    for (let ty = y0; ty < y0 + H / T + 6; ty++) for (let tx = x0 - 3; tx < x0 + W / T + 3; tx++) {
      if (tileAt(d, tx, ty) === TILE_WALL || tileAt(d, tx, ty - 1) !== TILE_WALL || !hasShaft(tx, ty, this.floor)) continue;
      const k = shaftStrength(this.time, tx, ty);
      const top = ty * T - cam.y - 6, x = tx * T + 8 - cam.x, len = 64, slant = 30;
      const g = c.createLinearGradient(x, top, x + slant, top + len);
      const [sr, sg, sb] = this.look.shaft;
      g.addColorStop(0, `rgba(${sr},${sg},${sb},${0.1 * k})`);
      g.addColorStop(0.6, `rgba(${sr - 40},${sg - 30},${sb},${0.045 * k})`);
      g.addColorStop(1, `rgba(${sr - 40},${sg - 30},${sb},0)`);
      c.fillStyle = g;
      // a wide faint beam and a narrow bright core, so the edges look soft
      for (const [l, r] of [[-7, 8], [-3, 4]]) {
        c.beginPath();
        c.moveTo(x + l, top); c.lineTo(x + r, top); c.lineTo(x + r + slant + 8, top + len); c.lineTo(x + l + slant - 6, top + len);
        c.closePath(); c.fill();
      }
      // a pool of light where the shaft meets the floor
      c.fillStyle = `rgba(${sr - 20},${sg - 15},${sb},${0.06 * k})`;
      c.beginPath(); c.ellipse(Math.round(x + slant * 0.8), Math.round(top + len * 0.85), 13, 5, 0, 0, Math.PI * 2); c.fill();
      // dust specks dance in the beam
      for (let i = 0; i < 5; i++) {
        const t = (this.time * 0.08 + i / 5 + (hash(tx, i) % 100) / 100) % 1;
        const px = x + slant * t + Math.sin(this.time * 1.3 + i * 2) * 3, py = top + len * t;
        c.fillStyle = `rgba(230,240,255,${0.5 * k * Math.sin(t * Math.PI)})`;
        c.fillRect(Math.round(px), Math.round(py), 1, 1);
      }
    }
    c.globalCompositeOperation = 'source-over';
  }

  /** Three layers of dust drift at different speeds as the camera moves, so the room feels deep. */
  private drawDust(cam: { x: number; y: number }): void {
    const c = this.ctx;
    c.fillStyle = this.look.dust;
    DUST_LAYERS.forEach((layer, li) => {
      for (let i = 0; i < layer.count; i++) {
        const s = dustSpeck(li, i, this.time, cam.x, cam.y, W, H);
        c.globalAlpha = s.alpha;
        c.fillRect(Math.round(s.x), Math.round(s.y), layer.size, layer.size);
      }
    });
    c.globalAlpha = 1;
  }

  /** Washes floor and walls in the biome's color: icy blue or glowing red. Stone stays as it is. */
  private tintBiome(cam: { x: number; y: number }, x0: number, y0: number): void {
    const look = this.look;
    if (look.tint === '#ffffff') return;
    const c = this.ctx;
    const d = this.dungeon;
    // only the drawn tiles: floor, wall faces and the wall tops next to them, never the black rock
    const drawn = (tx: number, ty: number) => {
      for (let oy = -1; oy <= 2; oy++) for (let ox = -1; ox <= 1; ox++) if (tileAt(d, tx + ox, ty + oy) !== TILE_WALL) return true;
      return false;
    };
    for (const [mode, color] of [['multiply', look.tint], ['screen', look.lift]] as const) {
      c.globalCompositeOperation = mode;
      c.fillStyle = color;
      for (let ty = y0; ty < y0 + H / T + 3; ty++) for (let tx = x0; tx < x0 + W / T + 3; tx++) {
        if (drawn(tx, ty)) c.fillRect(tx * T - cam.x, ty * T - cam.y, T, T);
      }
    }
    c.globalCompositeOperation = 'source-over';
  }

  /**
   * Biome details on the visible tiles. Before the lighting: frost on the floor, icicles under ice
   * walls, dark lava cracks. After the lighting (`glow`): the hot cores of lava cracks and magma seams
   * glow additively in the dark.
   */
  private drawBiomeDecor(cam: { x: number; y: number }, x0: number, y0: number, glow: boolean): void {
    const c = this.ctx;
    const d = this.dungeon;
    if (d.biome === 'stone') return;
    if (glow) c.globalCompositeOperation = 'lighter';
    for (let ty = y0; ty < y0 + H / T + 3; ty++) for (let tx = x0; tx < x0 + W / T + 3; tx++) {
      const sx = tx * T - cam.x, sy = ty * T - cam.y;
      const tile = tileAt(d, tx, ty);
      if (glow && tile === TILE_WALL && tileAt(d, tx, ty + 1) !== TILE_WALL && this.fountainAt(tx, ty)) {
        // the water or lava stream shines through the darkness, bright drops run down it
        const colors = this.look.fountain === 'red' ? LAVA_COLORS : FROST_COLORS;
        const flow = Math.floor(this.time * 10) % 4;
        for (let y = 5; y < 12; y++) {
          c.globalAlpha = (y - 5) % 4 === flow ? 0.9 : 0.45;
          c.fillStyle = colors[(y - 5) % 4 === flow ? 2 : 1];
          c.fillRect(sx + 7, sy + y, 2, 1);
        }
        c.globalAlpha = 0.5;
        c.fillStyle = colors[1];
        c.fillRect(sx + 4, sy + 12, 8, 1);
        c.fillRect(sx + 3, sy + 13, 10, 1);
        c.globalAlpha = 1;
      }
      if (d.biome === 'ice') {
        if (glow) continue;
        if (tile === TILE_WALL && tileAt(d, tx, ty + 1) !== TILE_WALL) {
          for (const [ix, len] of icicles(tx, ty)) for (let k = 0; k < len; k++) {
            c.fillStyle = k === 0 ? '#f2fbff' : k === len - 1 ? '#4a7fae' : '#a9dcff';
            c.fillRect(sx + ix, sy + T + k, k < len - 1 ? 2 - Math.floor(k / 2) || 1 : 1, 1);
          }
        } else if (tile !== TILE_WALL) {
          const nearWall = tileAt(d, tx, ty - 1) === TILE_WALL || tileAt(d, tx - 1, ty) === TILE_WALL || tileAt(d, tx + 1, ty) === TILE_WALL;
          const frost = frostAt(tx, ty, nearWall);
          if (frost < 0) continue;
          const ox = 1 + (hash(tx, ty) % 4), oy = tileAt(d, tx, ty - 1) === TILE_WALL ? 0 : 1 + (hash(ty, tx) % 7);
          for (const [px, py, k] of FROST[frost]) { c.fillStyle = FROST_COLORS[k]; c.fillRect(sx + ox + px, sy + oy + py, 1, 1); }
        }
        continue;
      }
      // lava
      if (tile === TILE_WALL && tileAt(d, tx, ty + 1) !== TILE_WALL && hasMagmaSeam(tx, ty)) {
        const k = lavaGlow(this.time, tx, ty);
        c.globalAlpha = glow ? 0.55 * k : 1;
        const x = sx + 3 + (hash(tx, ty) % 8);
        for (let i = 0; i < 9; i++) {
          c.fillStyle = glow ? LAVA_COLORS[i % 3 === 1 ? 2 : 1] : LAVA_COLORS[0];
          c.fillRect(x + Math.round(Math.sin(i * 1.3 + tx) * 1.5), sy + 4 + i, 1, 1);
        }
        c.globalAlpha = 1;
      } else if (this.isLavaCrack(tx, ty)) {
        const k = lavaGlow(this.time, tx, ty);
        const flip = (hash(tx, ty) & 1) === 1;
        for (const [px, py, heat] of LAVA_CRACK) {
          if (glow && heat === 0) continue;
          c.globalAlpha = glow ? (heat === 2 ? 0.9 : 0.6) * k : 1;
          c.fillStyle = glow ? LAVA_COLORS[heat] : heat === 0 ? '#1a0604' : LAVA_COLORS[0];
          c.fillRect(sx + 2 + (flip ? 10 - px : px), sy + 3 + py, 1, 1);
        }
        c.globalAlpha = 1;
      }
    }
    c.globalCompositeOperation = 'source-over';
  }

  /** Lights that belong to the biome: lava cracks glow orange, fountains cast cold blue or hot red light. */
  private biomeLights(lights: Light[], cam: { x: number; y: number }, x0: number, y0: number): void {
    const d = this.dungeon;
    const look = this.look;
    if (d.biome === 'stone') return;
    for (let ty = y0; ty < y0 + H / T + 3; ty++) for (let tx = x0; tx < x0 + W / T + 3; tx++) {
      const sx = tx * T - cam.x, sy = ty * T - cam.y;
      if (tileAt(d, tx, ty) === TILE_WALL) {
        if (tileAt(d, tx, ty + 1) !== TILE_WALL && this.fountainAt(tx, ty)) {
          lights.push({ x: sx + 8, y: sy + 20, radius: 52, color: look.fountain === 'red' ? '#ff5a1f' : '#5bc8ff', strength: 0.8, flicker: 0.12 });
        }
        continue;
      }
      if (d.biome === 'lava' && this.isLavaCrack(tx, ty)) {
        lights.push({ x: sx + 8, y: sy + 8, radius: 34, color: '#ff5a1f', strength: 0.5 + 0.5 * lavaGlow(this.time, tx, ty), bloom: 0.5 });
      }
    }
  }

  /** Snow falls through the ice cave, embers rise through the lava pit. */
  private drawAmbient(cam: { x: number; y: number }): void {
    const kind = this.look.ambient;
    if (kind === 'none') return;
    const c = this.ctx;
    if (kind === 'embers') c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < AMBIENT_COUNT[kind]; i++) {
      const s = ambientSpeck(kind, i, this.time, cam.x, cam.y, W, H);
      c.globalAlpha = s.alpha;
      c.fillStyle = kind === 'snow' ? (s.size === 2 ? '#ffffff' : '#cfe8ff') : EMBER_COLORS[s.hot];
      c.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }

  /** The dark edge around the screen, drawn once and cached. */
  private vignette(): HTMLCanvasElement {
    if (this.vignetteArt) return this.vignetteArt;
    const img = document.createElement('canvas');
    img.width = W; img.height = H;
    const g = img.getContext('2d')!;
    const v = g.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.6);
    v.addColorStop(0, 'rgba(2,1,6,0)');
    v.addColorStop(0.7, 'rgba(2,1,6,0.3)');
    v.addColorStop(1, 'rgba(2,1,6,0.62)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    this.vignetteArt = img;
    return img;
  }

  private drawPlayer(x: number, y: number): void {
    const c = this.ctx;
    const p = this.player;
    this.shadow(x, y, 16);
    if (p.iframes > 0 && Math.floor(this.time * 20) % 2 === 0 && p.hurt <= 0) return;
    const behind = Math.sin(p.aim) < -0.3;
    if (behind) this.drawHands(x, y);
    const name = art(p.hurt > 0 ? 'heroHit' : p.moving ? 'heroRun' : 'heroIdle');
    const worn = wornLook(this.equipment);
    if (p.hurt > 0) drawSpriteTinted(c, name, x, y, '#ff4d6a', 0.5, this.time * 8, p.flip);
    else if (wearsAnything(worn)) {
      // every worn piece repaints its part of the knight in its material: head, body, legs and feet
      drawKnightMetal(c, name, x, y, wornRamps(this.equipment), this.time * (p.moving ? 10 : 6), p.flip);
      // a complete set lets motes in its colour rise around the knight
      const set = activeSet(this.equipment);
      if (set && Math.random() < 0.25) this.effects.emit(p.x + (Math.random() - 0.5) * 12, p.y - 2 - Math.random() * 14, 1, { colors: ['#ffffff', ARMOR_SETS[set].color, ARMOR_SETS[set].ramp[1]], speed: 6, gravity: -22, max: 0.9 });
      this.sparkleArmor(worn.helmet, p.x, p.y - 14);
      this.sparkleArmor(worn.body, p.x, p.y - 6);
      this.sparkleArmor(worn.legs, p.x, p.y - 3);
      this.sparkleArmor(worn.boots, p.x, p.y - 1);
    } else drawSprite(c, name, x, y, this.time * (p.moving ? 10 : 6), p.flip);
    if (!behind) this.drawHands(x, y);
  }

  /** Gold and diamond armor glitters on the player. */
  private sparkleArmor(tier: Tier | null, x: number, y: number): void {
    if (tier !== 'gold' && tier !== 'diamond') return;
    if (Math.random() < (tier === 'diamond' ? 0.12 : 0.07)) {
      this.effects.emit(x + (Math.random() - 0.5) * 10, y + (Math.random() - 0.5) * 6, 1, { colors: ['#ffffff', TIERS[tier].color], speed: 8, gravity: -14, max: 0.6 });
    }
  }

  /** Draws equipment: armor gets its metal repainted in the material, weapons get a colour wash. */
  private drawGear(item: Item, name: string, x: number, y: number, tint: number, scale = 1, rotation = 0): void {
    const ramp = item.set ? ARMOR_SETS[item.set].ramp : TIERS[item.tier].ramp;
    if (defOf(item).kind === 'armor' && (item.set || item.tier !== 'iron')) drawSpriteMetal(this.ctx, name, x, y, ramp, ramp, 0, 0, false, scale, rotation);
    else drawSpriteTinted(this.ctx, name, x, y, TIERS[item.tier].color, tint, 0, false, scale, rotation);
  }

  /**
   * Weapons with a unique effect glow in the hand: motes in the color of their element (mythic in the
   * rainbow) rise from the hand, and a swing leaves a glitter trail along the blade.
   */
  private uniqueAura(item: Item): void {
    const colors = uniqueGlow(item);
    if (!colors) return;
    const p = this.player;
    const hx = p.x + Math.cos(p.aim) * 8, hy = p.y - 10 + Math.sin(p.aim) * 6;
    const dt = 1 / 60;
    if (Math.random() < dt * (item.rarity === 'mythic' ? 9 : 6)) this.effects.mote(hx + (Math.random() - 0.5) * 10, hy + (Math.random() - 0.5) * 6, colors, 1, true, 10, 1.1);
    const swing = this.swings[0];
    if (!swing || swing.profile.style !== 'swing') return;
    const k = Math.min(1, swing.t / swing.dur);
    const half = (swing.profile.arc * Math.PI) / 360;
    const dir = Math.cos(swing.angle) >= 0 ? 1 : -1;
    const angle = swing.angle - half * dir + 2 * half * dir * (1 - Math.pow(1 - k, 3));
    const r = swing.profile.reach - 2;
    this.emitTrail(p.x + Math.cos(angle) * r, p.y - 8 + Math.sin(angle) * r, colors, trailRate(rarityRank(item.rarity)), dt);
  }

  /** Draws the selected hotbar item in the player's hand. */
  private drawHands(x: number, y: number): void {
    const c = this.ctx;
    const p = this.player;
    const item = this.activeItem();
    if (!item) return;
    const def = defOf(item);
    const tint = item.tier === 'iron' ? 0 : 0.4;
    const color = TIERS[item.tier].color;
    const name = art(def.sprite);
    const px = x, py = y - 8;
    this.uniqueAura(item);
    if (def.id === 'shield') {
      const d = p.blocking ? 7 : 3;
      this.drawGear(item, name, px + Math.cos(p.aim) * d, py + 6 + Math.sin(p.aim) * d * 0.6, tint);
      return;
    }
    if (def.kind === 'potion') {
      drawSprite(c, name, px + Math.cos(p.aim) * 6, py + 5 + Math.sin(p.aim) * 3, 0, false, 0.75);
      return;
    }
    c.save();
    if (def.kind === 'ranged') {
      // the bow faces the target, string towards the player, with a little recoil after a shot.
      // Once the next arrow is almost ready the string is pulled back with the arrow nocked.
      const profile = handProfile(this.backpack, item);
      const drawn = !!def.drawnSprite && this.useCd < profile.cooldown * 0.45 && arrowCount(this.backpack) > 0;
      const bow = drawn ? art(def.drawnSprite!) : name;
      const bowSize = spriteSize(bow);
      const d = 7 - this.recoil * 30;
      c.translate(Math.round(px + Math.cos(p.aim) * d), Math.round(py + Math.sin(p.aim) * d));
      c.rotate(p.aim);
      drawSpriteTinted(c, bow, 0, bowSize.h / 2, color, tint);
      if (drawn) {
        c.save();
        c.translate(Math.round(-bowSize.w / 2 + 10), 0);
        c.rotate(Math.PI / 2);
        drawSprite(c, 'weapon_arrow', 0, 10, 0);
        c.restore();
      }
      c.restore();
      if (drawn && profile.pierce > 0 && Math.random() < 0.12) this.effects.emit(p.x + Math.cos(p.aim) * 16, p.y - 8 + Math.sin(p.aim) * 16, 1, { colors: ['#ffffff', '#fff3b0'], speed: 10, max: 0.3 });
      return;
    }
    if (def.kind === 'magic') {
      // staffs are held upright, tilted a bit towards the target
      const tilt = Math.cos(p.aim) * 0.2 - this.recoil * 2 * Math.sign(Math.cos(p.aim));
      c.translate(Math.round(px + Math.cos(p.aim) * 6), Math.round(py + 6));
      c.rotate(tilt);
      drawSpriteTinted(c, name, 0, 0, color, tint);
      c.restore();
      // the lightning crystal crackles with small sparks
      if (def.element === 'shock' && Math.random() < 0.18) this.effects.emit(p.x + Math.cos(p.aim) * 6, p.y - 26, 1, { colors: shotColors('shock'), speed: 18, max: 0.25 });
      return;
    }
    // melee: handle in the hand, blade pointing outwards; swings sweep through the arc
    const swing = this.swings[0];
    let angle = p.aim - (Math.cos(p.aim) >= 0 ? 0.9 : -0.9);
    let reach = 3;
    if (swing) {
      const k = Math.min(1, swing.t / swing.dur);
      const eased = 1 - Math.pow(1 - k, 3);
      const half = (swing.profile.arc * Math.PI) / 360;
      const dir = Math.cos(swing.angle) >= 0 ? 1 : -1;
      if (swing.profile.style === 'thrust') { angle = swing.angle; reach = 3 + Math.sin(k * Math.PI) * 14; }
      else angle = swing.angle - half * dir + 2 * half * dir * eased;
    }
    c.translate(Math.round(px + Math.cos(angle) * reach), Math.round(py + Math.sin(angle) * reach));
    c.rotate(angle + Math.PI / 2);
    drawSpriteTinted(c, name, 0, 3, color, tint);
    c.restore();
    if (swing && swing.profile.style === 'swing') {
      const k = Math.min(1, swing.t / swing.dur);
      const eased = 1 - Math.pow(1 - k, 3);
      const half = (swing.profile.arc * Math.PI) / 360;
      const dir = Math.cos(swing.angle) >= 0 ? 1 : -1;
      const from = swing.angle - half * dir;
      const to = from + 2 * half * dir * eased;
      const r = swing.profile.reach;
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        c.strokeStyle = `rgba(255,255,255,${(0.55 - i * 0.15) * (1 - k)})`;
        c.lineWidth = 3 - i;
        c.beginPath();
        c.arc(px, py, r - i * 3, Math.min(from, to), Math.max(from, to));
        c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
      c.lineWidth = 1;
    }
  }

  private drawEnemy(e: Enemy, x: number, y: number): void {
    const c = this.ctx;
    const name = art(`${e.def.sprite}${e.moving ? 'Run' : 'Idle'}`);
    const frame = this.time * 7 + e.id;
    // afterimages of a dodge jump: fading pale copies of the sprite where it just stood
    for (const g of e.ghosts) {
      if (g.t <= 0) continue;
      c.globalAlpha = Math.min(0.55, g.t * 2);
      drawSpriteTinted(c, name, x + g.x - e.x, y + g.y - e.y, '#c9d4ff', 0.7, frame, e.flip);
    }
    c.globalAlpha = 1;
    this.shadow(x, y, spriteSize(name).w);
    const looks = (e.frozen ?? 0) > 0 ? [] : statusLooks({ ...e.status, zap: e.zap });
    this.statusOutline(e, name, x, y, frame, looks);
    if (e.flash > 0) drawSpriteTinted(c, name, x, y, '#ffffff', 0.85, frame, e.flip);
    else if (e.state === 'windup') drawSpriteTinted(c, name, x, y, '#ff3040', 0.3 + 0.3 * Math.sin(this.time * 40), frame, e.flip);
    else if ((e.frozen ?? 0) > 0) {
      // frozen solid: a pale blue statue inside a glassy ice block
      drawSpriteTinted(c, name, x, y, '#bff8ff', 0.7, 0, e.flip);
      const { w: sw, h: sh } = spriteSize(name);
      c.fillStyle = 'rgba(127,243,255,0.22)'; c.fillRect(Math.round(x - sw / 2) - 1, Math.round(y - sh) - 1, sw + 2, sh + 2);
      c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(Math.round(x - sw / 2), Math.round(y - sh), 1, Math.round(sh * 0.6)); c.fillRect(Math.round(x - sw / 2), Math.round(y - sh), Math.round(sw * 0.4), 1);
      c.strokeStyle = 'rgba(191,248,255,0.8)'; c.strokeRect(Math.round(x - sw / 2) - 0.5, Math.round(y - sh) - 0.5, sw + 1, sh + 1);
    } else if (e.status.burn > 0) drawSpriteTinted(c, name, x, y, '#ff8a3d', 0.2 + 0.12 * Math.sin(this.time * 19 + e.id), frame, e.flip);
    else if (e.status.slow > 0) drawSpriteTinted(c, name, x, y, '#7ff3ff', 0.35, frame, e.flip);
    else if (e.status.poison > 0) drawSpriteTinted(c, name, x, y, '#6bd13a', 0.12 + 0.25 * (looks.find((l) => l.kind === 'poison')?.strength ?? 0), frame, e.flip);
    else drawSprite(c, name, x, y, frame, e.flip);
    const { h } = spriteSize(name);
    this.statusOverlay(e, name, x, y, looks);
    if (e.state === 'windup' && !e.def.boss) this.text('!', x, y - h - 4, '#ff4d6a', 'center');
    if (e.hp < e.maxHp && !e.def.boss) {
      c.fillStyle = '#0b0910'; c.fillRect(Math.round(x - 8), Math.round(y - h - 4), 16, 3);
      c.fillStyle = '#d0394a'; c.fillRect(Math.round(x - 7), Math.round(y - h - 3), Math.round(14 * e.hp / e.maxHp), 1);
    }
  }

  /** A glowing outline in the color of the status effect: the tinted sprite drawn one pixel off in every direction. */
  private statusOutline(e: Enemy, name: string, x: number, y: number, frame: number, looks: StatusLook[]): void {
    const look = outlineLook(looks, this.time + e.id * 0.13);
    if (!look) return;
    const c = this.ctx;
    c.globalAlpha = Math.max(0, Math.min(1, outlineAlpha(look, this.time, e.id)));
    for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) drawSpriteTinted(c, name, x + ox, y + oy, look.color, 1, frame, e.flip);
    c.globalAlpha = 1;
  }

  /** Ice crystals and lightning on the body, and a row of status icons over the enemy (poison shows its stacks). */
  private statusOverlay(e: Enemy, name: string, x: number, y: number, looks: StatusLook[]): void {
    if (!looks.length) return;
    const c = this.ctx;
    const { w, h } = spriteSize(name);
    const px = (ix: number, iy: number, color: string) => { c.fillStyle = color; c.fillRect(Math.round(ix), Math.round(iy), 1, 1); };
    if (looks.some((l) => l.kind === 'chill')) {
      // three small ice crystals stuck to the body, each twinkles on its own
      for (let i = 0; i < 3; i++) {
        const cx = x - w / 2 + 2 + ((e.id * 7 + i * 5) % Math.max(1, w - 4)), cy = y - 3 - ((e.id * 3 + i * 6) % Math.max(1, h - 6));
        const bright = Math.sin(this.time * 4 + i * 2.1 + e.id) > 0.3;
        px(cx, cy, bright ? '#ffffff' : '#bff8ff'); px(cx - 1, cy, '#7ff3ff'); px(cx + 1, cy, '#7ff3ff'); px(cx, cy - 1, '#7ff3ff'); px(cx, cy + 1, '#5bb8ff');
      }
    }
    const shock = looks.find((l) => l.kind === 'shock');
    if (shock && Math.random() < 0.6) {
      // crackling arcs jump across the body
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = Math.random() < 0.5 ? '#fff27a' : '#bfe9ff';
      c.lineWidth = 1;
      const a = Math.random() * Math.PI * 2;
      const pts = jagged(x + Math.cos(a) * w * 0.45, y - h / 2 + Math.sin(a) * h * 0.45, x - Math.cos(a) * w * 0.45, y - h / 2 - Math.sin(a) * h * 0.45, 4);
      c.beginPath(); pts.forEach((pt, i) => (i ? c.lineTo(pt.x, pt.y) : c.moveTo(pt.x, pt.y))); c.stroke();
      c.globalCompositeOperation = 'source-over';
    }
    // icons: above the health bar, with a dark shadow so they read on every floor
    const top = Math.round(y - h - 12 - (e.state === 'windup' && !e.def.boss ? 8 : 0));
    iconRow(looks.length, x).forEach((left, i) => {
      const look = looks[i];
      const pulse = look.kind === 'shock' ? Math.random() < 0.8 : true;
      for (const p of iconPixels(look.kind)) px(left + p.x + 1, top + p.y + 1, '#0b0910');
      if (!pulse) return;
      for (const p of iconPixels(look.kind)) px(left + p.x, top + p.y, p.core ? look.colors[0] : look.color);
      if (look.kind === 'poison') for (let k = 0; k < poisonPips(e.status.poison); k++) px(left + k, top + 6, '#9bff5c');
    });
  }

  private drawShot(s: Shot, x: number, y: number): void {
    const c = this.ctx;
    const a = Math.atan2(s.vy, s.vx);
    if (s.kind === 'arrow') {
      if (s.profile.pierce > 0) {
        // a longbow arrow leaves a bright streak in the air
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) {
          c.strokeStyle = `rgba(255,243,176,${0.5 - i * 0.15})`;
          c.lineWidth = 3 - i;
          c.beginPath();
          c.moveTo(x - Math.cos(a) * (8 + i * 6), y - Math.sin(a) * (8 + i * 6));
          c.lineTo(x - Math.cos(a) * 26, y - Math.sin(a) * 26);
          c.stroke();
        }
        c.globalCompositeOperation = 'source-over';
        c.lineWidth = 1;
      }
      c.save();
      c.translate(Math.round(x), Math.round(y));
      c.rotate(a + Math.PI / 2);
      drawSprite(c, 'weapon_arrow', 0, 10, 0);
      c.restore();
      return;
    }
    if (s.kind === 'shock') {
      // a crackling bolt: a short jagged streak behind a white hot head, redrawn every frame
      const tail = jagged(x - Math.cos(a) * 14, y - Math.sin(a) * 14, x, y, 3);
      this.strokeBolt(tail, 1);
      c.fillStyle = '#fff27a';
      c.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
      c.fillStyle = '#ffffff';
      c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
      return;
    }
    if (s.kind === 'fire') {
      // a fireball: a flickering flame tail behind a round, white hot core
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let i = 4; i >= 0; i--) {
        const d = i * 3, size = 6 - i, wob = Math.sin(this.time * 30 + i * 2) * 1.2;
        c.fillStyle = ['#fff2a8', '#ffb347', '#ff8a3d', '#ff5a1f', '#d0394a'][i];
        c.globalAlpha = 1 - i * 0.16;
        c.fillRect(Math.round(x - Math.cos(a) * d - Math.sin(a) * wob - size / 2), Math.round(y - Math.sin(a) * d + Math.cos(a) * wob - size / 2), size, size);
      }
      c.restore();
      c.fillStyle = '#ffb347'; c.fillRect(Math.round(x) - 3, Math.round(y) - 2, 6, 4); c.fillRect(Math.round(x) - 2, Math.round(y) - 3, 4, 6);
      c.fillStyle = '#fff2a8'; c.fillRect(Math.round(x) - 2, Math.round(y) - 1, 4, 2); c.fillRect(Math.round(x) - 1, Math.round(y) - 2, 2, 4);
      c.fillStyle = '#ffffff'; c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
      return;
    }
    if (s.kind === 'ice') {
      // an ice shard: a long pointed crystal along its flight, with a pale streak behind it
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = 'rgba(127,243,255,0.35)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x - Math.cos(a) * 18, y - Math.sin(a) * 18); c.lineTo(x, y); c.stroke();
      c.restore();
      c.save();
      c.translate(Math.round(x), Math.round(y));
      c.rotate(a);
      c.fillStyle = '#2c8fbf'; c.fillRect(-7, -1, 9, 3);
      c.fillStyle = '#7ff3ff'; c.fillRect(-6, -1, 10, 2); c.fillRect(4, 0, 2, 1);
      c.fillStyle = '#ffffff'; c.fillRect(-2, -1, 5, 1);
      c.restore();
      c.lineWidth = 1;
      return;
    }
    c.fillStyle = '#e0c8ff';
    c.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
    c.fillStyle = '#ffffff';
    c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
  }

  /**
   * Spell blasts on top of the darkness: the fireball explosion is a white hot core inside a ring of
   * fire that grows and fades; the frost nova is a ring of ice crystals.
   */
  private drawBlasts(cam: { x: number; y: number }): void {
    const c = this.ctx;
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const b of this.blasts) {
      const k = b.t / b.life;
      const r = b.radius * (0.35 + 0.65 * (1 - Math.pow(1 - k, 2)));
      const x = Math.round(b.x - cam.x), y = Math.round(b.y - cam.y);
      if (b.kind === 'fire') {
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(255,255,230,${0.9 * (1 - k)})`);
        g.addColorStop(0.35, `rgba(255,180,70,${0.75 * (1 - k)})`);
        g.addColorStop(0.75, `rgba(255,90,30,${0.45 * (1 - k)})`);
        g.addColorStop(1, 'rgba(208,57,74,0)');
        c.fillStyle = g;
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
        // pixel flames on the edge of the ring
        c.fillStyle = `rgba(255,200,90,${1 - k})`;
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2 + b.x;
          c.fillRect(Math.round(x + Math.cos(a) * r) - 1, Math.round(y + Math.sin(a) * r * 0.8) - 1, 2, 2);
        }
      } else {
        c.strokeStyle = `rgba(191,248,255,${0.8 * (1 - k)})`;
        c.lineWidth = 1;
        c.beginPath(); c.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2); c.stroke();
        c.fillStyle = `rgba(255,255,255,${1 - k})`;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const px = Math.round(x + Math.cos(a) * r), py = Math.round(y + Math.sin(a) * r * 0.7);
          // tiny snowflake crosses
          c.fillRect(px - 1, py, 3, 1); c.fillRect(px, py - 1, 1, 3);
        }
      }
    }
    c.restore();
  }

  /** Lightning bolts glow on top of the darkness and flicker out. */
  private drawArcs(cam: { x: number; y: number }): void {
    for (const a of this.arcs) {
      const k = 1 - a.t / a.life;
      // re-jag the bolt now and then so it crackles
      if (Math.random() < 0.35 && a.points.length > 2) {
        const s = a.points[0], e = a.points[a.points.length - 1];
        a.points = jagged(s.x, s.y, e.x, e.y, a.points.length - 1);
      }
      this.strokeBolt(a.points.map((pt) => ({ x: pt.x - cam.x, y: pt.y - cam.y })), k);
    }
  }

  private strokeBolt(points: Array<{ x: number; y: number }>, alpha: number): void {
    const c = this.ctx;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const layers: Array<[string, number]> = [['rgba(80,150,255,0.35)', 5], ['rgba(127,243,255,0.7)', 2.5], ['rgba(255,255,255,1)', 1]];
    for (const [color, width] of layers) {
      c.globalAlpha = alpha;
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      points.forEach((pt, i) => (i ? c.lineTo(Math.round(pt.x), Math.round(pt.y)) : c.moveTo(Math.round(pt.x), Math.round(pt.y))));
      c.stroke();
    }
    c.restore();
  }

  private drawDrop(dr: Drop, x: number, y: number): void {
    const pos = this.dropPos(dr);
    x += pos.x - dr.x; y += pos.y - dr.y;
    const flying = pos.z > 0;
    const bob = flying ? 0 : Math.sin(this.time * 4 + dr.x) * 1.5;
    const best = [...dr.items].sort((a, b) => rarityRank(b.rarity) - rarityRank(a.rarity) || tierRank(b) - tierRank(a))[0];
    if (!best) return;
    if (!flying && rarityRank(best.rarity) >= 3) this.drawLootBeam(this.rarityColor(best), x, y);
    const name = art(defOf(best).sprite);
    const size = spriteSize(name);
    const scale = Math.min(1, 14 / Math.max(size.w, size.h));
    this.shadow(x, y + 1, 12, 2 + bob + pos.z);
    // a flying item spins once on its way down
    const spin = flying ? (1 - dr.t / DROP_FLIGHT) * Math.PI * 2 : 0;
    this.drawGear(best, name, x, y - 2 + bob - pos.z, best.tier === 'iron' ? 0 : 0.4, scale, spin);
  }

  /** A pillar of light above legendary and mythic loot, so it can be seen across the room. */
  private drawLootBeam(color: string, x: number, y: number): void {
    const c = this.ctx;
    const pulse = 0.75 + 0.25 * Math.sin(this.time * 5);
    c.save();
    c.globalCompositeOperation = 'lighter';
    const g = c.createLinearGradient(0, y - 70, 0, y);
    g.addColorStop(0, color + '00');
    g.addColorStop(0.6, color + '55');
    g.addColorStop(1, color + 'aa');
    c.fillStyle = g;
    const bx = Math.round(x);
    // soft outer glow, the colored beam and a white core
    c.globalAlpha = pulse * 0.35; c.fillRect(bx - 7, Math.round(y) - 70, 14, 70);
    c.globalAlpha = pulse; c.fillRect(bx - 3, Math.round(y) - 70, 6, 70);
    c.fillStyle = '#ffffff';
    c.globalAlpha = pulse * 0.6;
    c.fillRect(bx - 1, Math.round(y) - 56, 2, 56);
    // a glowing ring on the floor
    c.globalAlpha = pulse * 0.5;
    c.fillStyle = color;
    c.fillRect(bx - 6, Math.round(y), 12, 1);
    c.fillRect(bx - 4, Math.round(y) - 1, 8, 1);
    c.restore();
  }

  private drawUpgrade(u: Upgrade, x: number, y: number): void {
    const c = this.ctx;
    const hover = u.t < 1.1 && u.z < 1 ? Math.sin(this.time * 6) * 1 : 0;
    const top = y - u.z + hover;
    this.shadow(x, y, 14, u.z);
    // soft golden halo and four orbiting sparkles
    c.fillStyle = 'rgba(255,209,102,0.18)';
    c.beginPath(); c.arc(Math.round(x), Math.round(top - 7), 9 + Math.sin(this.time * 5), 0, Math.PI * 2); c.fill();
    for (let i = 0; i < 4; i++) {
      const a = this.time * 3 + (i * Math.PI) / 2;
      const sx = Math.round(x + Math.cos(a) * 10), sy = Math.round(top - 7 + Math.sin(a) * 5);
      c.fillStyle = i % 2 ? '#ffffff' : '#ffd166';
      c.fillRect(sx, sy, 1, 1);
      if (Math.sin(this.time * 8 + i) > 0.6) { c.fillRect(sx - 1, sy, 3, 1); c.fillRect(sx, sy - 1, 1, 3); }
    }
    drawSprite(c, art('backpackUpgrade'), x, top);
  }

  private drawCrosshair(): void {
    const c = this.ctx;
    const m = this.input.mouse;
    const x = Math.round(m.x), y = Math.round(m.y);
    c.fillStyle = '#000';
    c.fillRect(x - 4, y, 3, 1); c.fillRect(x + 2, y, 3, 1); c.fillRect(x, y - 4, 1, 3); c.fillRect(x, y + 2, 1, 3);
    c.fillStyle = '#ffffff';
    c.fillRect(x - 3, y - 1, 2, 1); c.fillRect(x + 2, y - 1, 2, 1); c.fillRect(x - 1, y - 3, 1, 2); c.fillRect(x - 1, y + 2, 1, 2);
  }

  private drawProp(pr: Prop, x: number, y: number): void {
    if (pr.kind === 'gate') { this.drawGate(x, y); return; }
    if (pr.kind === 'npc' && pr.npc) { this.drawNpc(pr, x, y); return; }
    if (pr.kind !== 'stairs' && pr.kind !== 'portal') this.shadow(x, y, 16);
    if (pr.kind === 'chest' && pr.treasure && !pr.opened) {
      // treasure chests shimmer purple and gold, the tint breathes so they catch the eye
      const pulse = 0.35 + 0.15 * Math.sin(this.time * 4 + pr.x);
      drawSpriteTinted(this.ctx, art('chest'), x, y, TREASURE_GLOW.colors[1], pulse, 0);
    } else if (pr.kind === 'chest') drawSprite(this.ctx, art(pr.opened ? 'chestOpen' : 'chest'), x, y, pr.opened ? 2 : 0);
    if (pr.kind === 'storage') drawSpriteTinted(this.ctx, art('chest'), x, y, '#7ff3ff', 0.45, 0);
    if (pr.kind === 'campfire') { this.pixels(CAMPFIRE_BASE, x, y); this.pixels(campfireFlame(this.time), x, y); }
    if (pr.kind === 'smith') this.pixels(anvilPixels(0.5 + 0.5 * Math.sin(this.time * 3)), x, y);
    if (pr.kind === 'workbench') this.pixels(workbenchPixels(this.time), x, y);
    if (pr.kind === 'portal') {
      const c = this.ctx;
      c.globalAlpha = 0.55 + 0.1 * Math.sin(this.time * 4);
      c.fillStyle = '#1a0838'; c.beginPath(); c.ellipse(x, y - 13, 8, 12, 0, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 0.35; c.fillStyle = '#8a3cff'; c.beginPath(); c.ellipse(x, y, 10, 3, 0, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
      this.pixels(portalPixels(this.time), x, y);
    }
    if (pr.kind === 'stairs') drawSprite(this.ctx, art('stairs'), x, y + 2, 0);
  }

  private pixels(list: Pixel[], x: number, y: number): void {
    const c = this.ctx;
    for (const p of list) { c.fillStyle = p.c; c.fillRect(Math.round(x) + p.x, Math.round(y) + p.y, 1, 1); }
  }

  /** A crystal cluster from the cache: pixel shards plus a few glowing crumbs at the base. */
  private drawCrystalCluster(cr: CrystalSpot, cam: { x: number; y: number }): void {
    let img = this.crystalArt.get(cr);
    if (!img) {
      img = document.createElement('canvas');
      img.width = 40; img.height = 40;
      const g = img.getContext('2d')!;
      const ramp = CRYSTALS[cr.color];
      const small = cr.mount === 'wall';
      for (const [dx, h, w, tilt] of clusterShards(cr.x * 7919 + cr.y * 31 + this.floor, cr.size, cr.lean, small)) drawCrystal(g, 20 + dx, 37, h, w, tilt, ramp);
      for (let i = 0; i < cr.size + 1; i++) {
        const px = 20 + ((hash(cr.x + i, cr.y) % 15) - 7) + cr.lean * 3;
        g.fillStyle = ramp[0]; g.fillRect(px - 1, 36, 3, 2);
        g.fillStyle = ramp[2]; g.fillRect(px, 36, 1, 1);
      }
      this.crystalArt.set(cr, img);
    }
    const b = crystalBase(cr);
    this.ctx.drawImage(img, Math.round(b.x - cam.x) - 20, Math.round(b.y - cam.y) - 37);
  }

  private drawTorch(x: number, y: number): void {
    const c = this.ctx;
    const f = Math.sin(this.time * 14 + x) * 0.6;
    const fl = FLAME_LOOKS[this.flame];
    c.fillStyle = '#5a3a26'; c.fillRect(Math.round(x) - 1, Math.round(y) + 2, 3, 6);
    c.fillStyle = fl.outer; c.fillRect(Math.round(x) - 2, Math.round(y - 3 + f * 0.3), 5, 5);
    c.fillStyle = fl.inner; c.fillRect(Math.round(x) - 1, Math.round(y - 4 + f * 0.5), 3, 4);
    c.fillStyle = fl.core; c.fillRect(Math.round(x), Math.round(y - 2), 1, 2);
  }

  /** Floor style of the room a tile belongs to (doors and walls between cells count as worn). */
  private floorStyle(tx: number, ty: number): FloorStyle {
    const id = roomAtTile(this.dungeon, tx, ty);
    return id >= 0 && tx % ROOM_TILES !== 0 && ty % ROOM_TILES !== 0 ? this.roomFloors[id] : 'worn';
  }

  /** Columns and crates stand on a soft shadow; skulls lie flat on the floor. x, y: bottom center. */
  private drawDecor(o: Decor, x: number, y: number): void {
    const c = this.ctx;
    if (o.kind === 'skull') { drawSprite(c, 'skull', x + ((o.x * 5 + o.y) % 7) - 3, y, 0, (o.x + o.y) % 2 === 0); return; }
    this.shadow(x, y - 1, o.kind === 'column' ? 18 : 16);
    // in the ice cave and the lava pit the stone takes on the biome color like the walls do
    if (this.dungeon.biome === 'stone') drawSprite(c, o.kind, x, y + 1);
    else drawSpriteTinted(c, o.kind, x, y + 1, this.dungeon.biome === 'ice' ? '#7fb2ff' : '#b8452a', 0.28);
    if (o.kind === 'column' && this.dungeon.biome !== 'stone') {
      // a frosty or glowing cap on columns in the ice cave and the lava pit
      c.fillStyle = this.dungeon.biome === 'ice' ? 'rgba(230,246,255,0.75)' : 'rgba(255,120,50,0.55)';
      c.fillRect(Math.round(x) - 5, Math.round(y) - 46, 10, 2);
      c.fillRect(Math.round(x) - 3, Math.round(y) - 44, 2, 1);
    }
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
    // the way to floor 100: legendary record, deepest floor and where the player is now
    c.fillStyle = 'rgba(8,6,16,0.75)'; c.fillRect(4, 27, 112, 15);
    drawDepthGauge(c, 9, 36, 96, this.bestFloor, this.floor === HUB_FLOOR ? null : this.floor, this.time);
    this.text(this.floor === HUB_FLOOR ? 'Lager' : `Etage ${this.floor}`, W - 6, 12, '#c9cfdd', 'right', 6);
    this.text(this.floor === HUB_FLOOR ? 'vor der Höhle' : BIOME_NAMES[this.dungeon.biome], W - 6, 21, this.dungeon.biome === 'ice' ? '#a9dcff' : this.dungeon.biome === 'lava' ? '#ff9a5a' : '#8a8fa8', 'right', 5);
    const boss = this.enemies.find((e) => e.alive && e.def.boss && e.aggro);
    if (boss) {
      const w = 180, x = W / 2 - w / 2;
      c.fillStyle = 'rgba(8,6,16,0.85)'; c.fillRect(x - 2, 30, w + 4, 16);
      c.fillStyle = '#3a1820'; c.fillRect(x, 40, w, 4);
      c.fillStyle = '#ff8a3d'; c.fillRect(x, 40, Math.round(w * boss.hp / boss.maxHp), 4);
      this.text(boss.def.name, W / 2, 38, '#ffd166', 'center', 6);
      if (this.bossIntro > 0) this.text(boss.def.name.toUpperCase(), W / 2, H / 2 - 30, `rgba(255,209,102,${Math.min(1, this.bossIntro)})`, 'center', 16);
    }
    if (this.scene !== 'explore') return;
    this.renderMinimap();
    const bx = W / 2 - (HOTBAR * 22) / 2;
    for (let i = 0; i < HOTBAR; i++) {
      const x = bx + i * 22, y = H - 24;
      const selected = i === this.active;
      c.fillStyle = selected ? 'rgba(60,48,20,0.95)' : 'rgba(20,16,32,0.9)'; c.fillRect(x, y, 20, 20);
      c.strokeStyle = selected ? '#ffd166' : '#6a7190'; c.strokeRect(x + 0.5, y + 0.5, 19, 19);
      if (selected) { c.strokeStyle = 'rgba(255,209,102,0.4)'; c.strokeRect(x - 0.5, y - 0.5, 21, 21); }
      const item = this.slotItem(i);
      if (item) this.drawIcon(item, x + 2, y + 2, 16, 16, 0);
      if (selected && this.useCd > 0) { c.fillStyle = 'rgba(0,0,0,0.55)'; const prof = handProfile(this.backpack, item); c.fillRect(x + 1, y + 1, 18, Math.round(18 * Math.min(1, this.useCd / Math.max(0.01, prof.cooldown)))); }
      this.text(`${i + 1}`, x + 2, y + 7, selected ? '#ffd166' : '#ffffff', 'left', 6);
    }
    const held = this.activeItem();
    if (held) this.text(itemLabel(held), W / 2, H - 28, this.rarityColor(held), 'center', 6);
    if (held && defOf(held).kind === 'ranged') { const arrows = arrowCount(this.backpack); this.text(`${arrows} Pfeile`, bx + HOTBAR * 22 + 6, H - 10, arrows ? '#c9cfdd' : '#ff4d6a', 'left', 6); }
    if (p.dashCd > 0) { c.fillStyle = '#4c4568'; c.fillRect(bx - 18, H - 8, 12, 3); c.fillStyle = '#7ff3ff'; c.fillRect(bx - 18, H - 8, Math.round(12 * (1 - p.dashCd / 0.75)), 3); }
    if (this.scene === 'explore' && this.time < 40 && this.input.touch.active) this.text('Links ziehen: laufen   Waffe: angreifen   >>: ausweichen', W / 2, 84, 'rgba(201,207,221,0.6)', 'center', 5);
    else if (this.scene === 'explore' && this.time < 40) this.text('WASD laufen  1-5 wechseln  Klick benutzen  Leertaste ausweichen  E Rucksack  F Aktion  Esc Einstellungen', W / 2, H - 38, 'rgba(201,207,221,0.6)', 'center', 5);
  }

  /** Touch controls on a phone: move stick, attack, dash, action, backpack and settings, and a back button in menus. */
  private renderTouch(): void {
    const c = this.ctx;
    if (this.input.touchBack) {
      const b = BACK_BOX;
      c.fillStyle = 'rgba(8,6,16,0.85)'; c.fillRect(b.x, b.y, b.w, b.h);
      c.strokeStyle = '#ffd166'; c.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
      this.text('X', b.x + b.w / 2, b.y + 13, '#ffd166', 'center');
    }
    if (this.scene !== 'explore') return;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 3);
    const ring = (x: number, y: number, r: number, color: string, down: boolean, glow = 0) => {
      c.fillStyle = down ? 'rgba(40,30,60,0.75)' : 'rgba(8,6,16,0.45)';
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = color; c.globalAlpha = down ? 1 : 0.55 + glow * 0.3; c.lineWidth = 1;
      c.beginPath(); c.arc(x, y, r - 0.5, 0, Math.PI * 2); c.stroke();
      c.globalAlpha = (down ? 0.5 : 0.18) + glow * 0.15;
      c.beginPath(); c.arc(x, y, r + 1.5, 0, Math.PI * 2); c.stroke();
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    };
    // move stick: rests in the corner, jumps to the finger when it lands
    const s = this.input.touch.stick;
    const held = s.id !== null;
    const ox = held ? s.ox : STICK.home.x, oy = held ? s.oy : STICK.home.y;
    ring(ox, oy, STICK.radius, '#7ff3ff', false, held ? 1 : 0);
    const kx = held ? s.kx : ox, ky = held ? s.ky : oy;
    ring(kx, ky, 10, '#bff8ff', held);
    c.fillStyle = 'rgba(191,248,255,0.5)'; c.fillRect(Math.round(kx) - 2, Math.round(ky) - 2, 4, 4);
    // attack: shows the item in the hand
    const a = TOUCH_BUTTONS.attack;
    const attacking = this.input.touch.attackId !== null;
    ring(a.x, a.y, a.r, '#ff8a3d', attacking, pulse);
    const item = this.activeItem();
    if (item) this.drawIcon(item, a.x - 12, a.y - 12, 24, 24, 0);
    else drawSprite(c, 'weapon_regular_sword', a.x, a.y + 9, 0);
    if (this.useCd > 0) { const prof = handProfile(this.backpack, item); c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.moveTo(a.x, a.y); c.arc(a.x, a.y, a.r - 1, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, this.useCd / Math.max(0.01, prof.cooldown))); c.fill(); }
    // dash: two chevrons, dark while it recharges
    const d = TOUCH_BUTTONS.dash;
    const ready = this.player.dashCd === 0;
    ring(d.x, d.y, d.r, ready ? '#7ff3ff' : '#4c4568', this.player.dash > 0);
    c.fillStyle = ready ? '#bff8ff' : '#6a7190';
    for (const off of [-3, 2]) for (let i = 0; i < 4; i++) { c.fillRect(d.x + off + i, d.y - 4 + i, 2, 1); c.fillRect(d.x + off + i, d.y + 4 - i, 2, 1); }
    if (!ready) { c.fillStyle = '#7ff3ff'; c.fillRect(d.x - 6, d.y + d.r - 3, Math.round(12 * (1 - this.player.dashCd / 0.75)), 1); }
    // action: lights up gold when something can be used
    const f = TOUCH_BUTTONS.action;
    const prop = this.nearestProp();
    const near = !!this.nearestDrop() || (!!prop && !(prop.kind === 'chest' && prop.opened));
    ring(f.x, f.y, f.r, near ? '#ffd166' : '#8a8fa8', false, near ? pulse * 2 : 0);
    this.text('F', f.x + 1, f.y + 4, near ? '#ffd166' : '#c9cfdd', 'center');
    const bag = TOUCH_BUTTONS.bag;
    ring(bag.x, bag.y, bag.r, '#b78aff', false);
    drawSprite(c, 'backpack', bag.x, bag.y + 7, 0);
    const g = TOUCH_BUTTONS.settings;
    ring(g.x, g.y, g.r, '#8a8fa8', false);
    c.fillStyle = '#c9cfdd';
    for (const [x, y] of [[0, -4], [0, 4], [-4, 0], [4, 0], [-3, -3], [3, 3], [-3, 3], [3, -3]]) c.fillRect(g.x + x - 1, g.y + y - 1, 2, 2);
    c.fillRect(g.x - 2, g.y - 2, 4, 4); c.fillStyle = '#0b0910'; c.fillRect(g.x - 1, g.y - 1, 2, 2);
  }

  private renderToast(): void {
    if (this.toast.life <= 0) return;
    const c = this.ctx;
    c.globalAlpha = Math.min(1, this.toast.life);
    c.font = '8px "Press Start 2P", monospace';
    const w = c.measureText(this.toast.text).width + 16;
    c.fillStyle = 'rgba(8,6,16,0.85)'; c.fillRect(W / 2 - w / 2, 52, w, 16);
    c.strokeStyle = '#ffd166'; c.strokeRect(W / 2 - w / 2 + 0.5, 52.5, w - 1, 15);
    this.text(this.toast.text, W / 2, 64, '#ffffff', 'center');
    c.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- inventory
  private openInventory(mode: InventoryMode, items: Item[] = []): void {
    this.invMode = mode;
    this.list = mode === 'stash' ? this.stash : items;
    this.lootBefore = mode === 'loot' ? [...items] : [];
    this.listScroll = 0;
    this.resortList();
    this.drag = null;
    this.scene = 'inventory';
  }

  private bagOrigin(): { x: number; y: number; cell: number } {
    return { x: 24, y: 44, cell: this.backpack.width > 7 ? 14 : 16 };
  }

  private slotRect(index: number): { x: number; y: number; s: number } {
    return { x: 234 + index * 27, y: 50, s: 22 };
  }

  private listSlot(i: number): { x: number; y: number; s: number } {
    const s = 22;
    return { x: 236 + (i % LIST_COLS) * (s + 4), y: 100 + (Math.floor(i / LIST_COLS) - this.listScroll) * (s + 4), s };
  }

  /** Keeps the list in the chosen order and the scroll position inside it. */
  private resortList(): void {
    if (this.sortMode !== 'none' && this.invMode !== 'bag') {
      const sorted = sortItems(this.list, this.sortMode);
      this.list.splice(0, this.list.length, ...sorted);
    }
    this.listScroll = clampScroll(this.listScroll, this.list.length, LIST_COLS, LIST_ROWS);
  }

  /** The sort button in the list header. */
  private sortButton(): { x: number; y: number; w: number; h: number } {
    return { x: W - 82, y: 86, w: 70, h: 11 };
  }

  private slotAt(x: number, y: number): number {
    for (let i = 0; i < HOTBAR; i++) { const r = this.slotRect(i); if (x >= r.x && x < r.x + r.s && y >= r.y && y < r.y + r.s) return i; }
    return -1;
  }

  private equipSlotRect(index: number): { x: number; y: number; s: number } {
    return { x: EQUIP_PANEL.x + 5, y: EQUIP_PANEL.y + 16 + index * 25, s: 20 };
  }

  private equipSlotAt(x: number, y: number): ArmorSlot | null {
    for (let i = 0; i < ARMOR_SLOTS.length; i++) { const r = this.equipSlotRect(i); if (x >= r.x && x < r.x + r.s && y >= r.y && y < r.y + r.s) return ARMOR_SLOTS[i]; }
    return null;
  }

  private overEquip(x: number, y: number): boolean {
    return inBox(EQUIP_PANEL, x, y);
  }

  /**
   * Puts an item on (it was already taken out of the backpack or the list). What was worn before goes
   * to `origin` in the backpack, else any free spot, else the list. In the plain backpack the list
   * throws items away, so there the swap is refused instead. Returns false when nothing changed.
   */
  private wear(item: Item, origin: { x: number; y: number } | null): boolean {
    const result = equip(this.equipment, item);
    if (!result) { this.say('Das kann man nicht anziehen'); return false; }
    const old = result.replaced;
    if (old) {
      old.rotation = 0;
      const stowed = (origin && this.backpack.place(old, origin.x, origin.y)) || this.backpack.autoPlace(old);
      if (!stowed) {
        if (this.invMode === 'bag') { this.say('Kein Platz für das alte Teil'); return false; }
        this.list.push(old);
        this.resortList();
      }
    }
    item.rotation = 0;
    this.equipment = result.equipment;
    this.equipFlash = { slot: slotFor(item)!, t: 0.5 };
    this.audio.play('block');
    return true;
  }

  /** Takes armor off into the backpack (or the list when the backpack is full and the list keeps it). */
  private takeOff(slot: ArmorSlot): void {
    const item = this.equipment[slot];
    if (!item) return;
    if (!this.backpack.autoPlace(item)) {
      if (this.invMode === 'bag') { this.say('Kein Platz im Rucksack'); return; }
      this.list.push(item);
      this.resortList();
    }
    this.equipment = unequip(this.equipment, slot).equipment;
    this.audio.play('menu');
  }

  private updateInventory(): void {
    const m = this.input.mouse;
    const bag = this.backpack;
    const o = this.bagOrigin();
    const fine = o.cell / SUB;
    if (m.wheel && this.overList()) this.listScroll = clampScroll(this.listScroll + m.wheel, this.list.length, LIST_COLS, LIST_ROWS);
    if (this.drag) {
      if (this.input.wasPressed('r') || m.rightClicked) this.drag.rotation = (this.drag.rotation + 1) % 4;
      this.drag.item.rotation = this.drag.rotation;
      if (m.released) this.dropDragged();
      return;
    }
    if (m.clicked) {
      if (m.x > W - 70 && m.y < 22) { this.closeInventory(); return; }
      const sb = this.sortButton();
      if (this.invMode !== 'bag' && m.x >= sb.x && m.x < sb.x + sb.w && m.y >= sb.y && m.y < sb.y + sb.h) {
        this.sortMode = nextSortMode(this.sortMode);
        this.resortList();
        this.audio.play('menu');
        return;
      }
      const slot = this.slotAt(m.x, m.y);
      if (slot >= 0) { this.hotbar[slot] = null; return; }
      const worn = this.equipSlotAt(m.x, m.y);
      if (worn) {
        const item = this.equipment[worn];
        if (item && m.shift) this.takeOff(worn);
        else if (item) { this.equipment = unequip(this.equipment, worn).equipment; this.drag = { item, from: 'equip', rotation: 0 }; }
        return;
      }
      const fx = Math.floor((m.x - o.x) / fine), fy = Math.floor((m.y - o.y) / fine);
      const placed = fx >= 0 && fy >= 0 ? bag.itemAt(fx, fy) : undefined;
      const quick = m.shift && this.invMode !== 'bag';
      if (placed && quick) {
        // Shift click: straight back into the open chest or loot list
        bag.remove(placed.item.uid);
        placed.item.rotation = 0;
        this.list.push(placed.item);
        this.resortList();
        this.validateHands();
        return;
      }
      if (placed) {
        this.dragOrigin = { x: placed.x, y: placed.y, rotation: placed.item.rotation };
        bag.remove(placed.item.uid);
        this.drag = { item: placed.item, from: 'bag', rotation: placed.item.rotation };
        return;
      }
      const index = this.listIndexAt(m.x, m.y);
      if (index >= 0 && quick) {
        // Shift click: into the first free spot of the backpack, any rotation
        const item = this.list[index];
        if (bag.autoPlace(item)) { this.list.splice(index, 1); this.resortList(); }
        else this.say('Kein Platz im Rucksack');
        return;
      }
      if (index >= 0) {
        const item = this.list.splice(index, 1)[0];
        this.drag = { item, from: 'list', rotation: item.rotation };
        return;
      }
    }
    if (m.rightClicked) {
      // right click: drink a potion, put armor on, take worn armor off
      const fx = Math.floor((m.x - o.x) / fine), fy = Math.floor((m.y - o.y) / fine);
      const placed = fx >= 0 && fy >= 0 ? bag.itemAt(fx, fy) : undefined;
      const worn = this.equipSlotAt(m.x, m.y);
      const index = this.listIndexAt(m.x, m.y);
      if (worn) this.takeOff(worn);
      else if (placed && defOf(placed.item).kind === 'potion') this.drink(placed.item);
      else if (placed && slotFor(placed.item)) {
        bag.remove(placed.item.uid);
        if (!this.wear(placed.item, { x: placed.x, y: placed.y })) bag.place(placed.item, placed.x, placed.y);
      } else if (index >= 0 && slotFor(this.list[index])) {
        const item = this.list.splice(index, 1)[0];
        if (!this.wear(item, null)) this.list.splice(index, 0, item);
        this.resortList();
      }
    }
    for (let i = 0; i < HOTBAR; i++) {
      if (!this.input.wasPressed(`${i + 1}`)) continue;
      const fx = Math.floor((m.x - o.x) / fine), fy = Math.floor((m.y - o.y) / fine);
      const hovered = bag.itemAt(fx, fy)?.item;
      if (hovered) this.assignHotbar(i, hovered);
    }
    if (this.input.wasPressed('tab', 'escape', 'i', 'e')) this.closeInventory();
    if (this.input.wasPressed('enter') && this.invMode === 'loot') {
      for (const item of [...this.list]) if (bag.autoPlace(item)) this.list.splice(this.list.indexOf(item), 1);
    }
  }

  private dropDragged(): void {
    const drag = this.drag!;
    const bag = this.backpack;
    const item = drag.item;
    const m = this.input.mouse;
    const slot = this.slotAt(m.x, m.y);
    const putBack = () => {
      if (drag.from === 'equip') this.equipment = equip(this.equipment, item)!.equipment;
      else if (drag.from === 'bag' && this.dragOrigin) { item.rotation = this.dragOrigin.rotation; bag.place(item, this.dragOrigin.x, this.dragOrigin.y); }
      else this.list.push(item);
    };
    const target = this.equipSlotAt(m.x, m.y) ?? (this.overEquip(m.x, m.y) ? slotFor(item) : null);
    if (this.overEquip(m.x, m.y)) {
      // onto a slot or anywhere on the knight: wear it in its own slot
      if (!target || !fits(item, target)) { putBack(); this.say(slotFor(item) ? 'Gehört in einen anderen Platz' : 'Das kann man nicht anziehen'); }
      else if (!this.wear(item, drag.from === 'bag' ? this.dragOrigin : null)) putBack();
    } else if (slot >= 0) {
      putBack();
      if (!this.holdable(item)) this.say('Das kann man nicht halten');
      else if (!bag.find(item.uid) && !bag.autoPlace(item)) this.say('Erst in den Rucksack packen');
      else {
        const inList = this.list.indexOf(item);
        if (inList >= 0) this.list.splice(inList, 1);
        this.assignHotbar(slot, item);
      }
    } else {
      const spot = this.dropTarget();
      if (spot && bag.placeStacked(item, spot.x, spot.y)) { /* placed or stacked onto the arrows in the backpack */ }
      else if (this.overList()) this.list.push(item);
      else putBack();
    }
    this.drag = null;
    this.resortList();
    this.validateHands();
  }

  private closeInventory(): void {
    if (this.invMode === 'loot') {
      const taken = this.lootBefore.filter((item) => !this.list.includes(item));
      const glow = bestGlow(taken);
      if (glow) { this.effects.glowBurst(this.player.x, this.player.y - 12, glow.colors, 10 + glow.rank * 4); this.audio.play('loot'); }
      if (this.activeDrop) {
        this.activeDrop.items = this.list;
        if (!this.list.length) this.drops = this.drops.filter((d) => d !== this.activeDrop);
      } else if (this.list.length) this.drops.push({ x: this.player.x, y: this.player.y + 4, items: this.list, t: 0 });
      if (this.list.length) this.say('Rest bleibt am Boden liegen');
    }
    if (this.invMode === 'stash') this.stash = this.list;
    this.list = [];
    this.activeDrop = null;
    this.validateHands();
    // after a new run the hands are empty: put the first holdable items on the hotbar
    if (this.hotbar.every((uid) => uid === null)) {
      const held = this.backpack.placements.map((pl) => pl.item).filter((it) => this.holdable(it)).slice(0, HOTBAR);
      held.forEach((it, i) => { this.hotbar[i] = it.uid; });
      this.active = 0;
    }
    this.scene = 'explore';
  }

  private overList(): boolean {
    const m = this.input.mouse;
    return m.x >= 228 && m.x <= W - 8 && m.y >= 84 && m.y <= H - 32;
  }

  private listIndexAt(x: number, y: number): number {
    const { from, to } = visibleRange(this.listScroll, this.list.length, LIST_COLS, LIST_ROWS);
    for (let i = from; i < to; i++) {
      const s = this.listSlot(i);
      if (x >= s.x && x < s.x + s.s && y >= s.y && y < s.y + s.s) return i;
    }
    return -1;
  }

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
    this.text(this.invMode === 'loot' ? 'BEUTE' : this.invMode === 'stash' ? 'TRUHE' : 'RUCKSACK', W / 2, 16, '#ffd166', 'center', 8);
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
    // rare and better items get a frame in their rarity color
    for (const p of bag.placements) {
      const rank = rarityRank(p.item.rarity);
      if (rank < 1) continue;
      const cells = Backpack.footprint(p.item, p.x, p.y);
      const inside = new Set(cells.map(([x, y]) => `${x},${y}`));
      c.fillStyle = this.rarityColor(p.item);
      // only the outer edge of the item, brighter and pulsing for legendary and mythic
      c.globalAlpha = rank >= 3 ? 0.75 + 0.25 * Math.sin(this.time * 4) : 0.85;
      for (const [x, y] of cells) {
        const px = o.x + x * fine, py = o.y + y * fine;
        if (!inside.has(`${x},${y - 1}`)) c.fillRect(px, py, fine, 1);
        if (!inside.has(`${x},${y + 1}`)) c.fillRect(px, py + fine - 1, fine, 1);
        if (!inside.has(`${x - 1},${y}`)) c.fillRect(px, py, 1, fine);
        if (!inside.has(`${x + 1},${y}`)) c.fillRect(px + fine - 1, py, 1, fine);
      }
      c.globalAlpha = 1;
    }
    for (const p of bag.placements) {
      if (!isWeapon(defOf(p.item))) continue;
      const elements = bag.elementsFor(p.item.uid);
      if (!elements.length) continue;
      c.strokeStyle = elementColor(elements[0]);
      c.globalAlpha = 0.4 + 0.3 * Math.sin(this.time * 4);
      for (const [x, y] of Backpack.footprint(p.item, p.x, p.y)) c.strokeRect(o.x + x * fine + 0.5, o.y + y * fine + 0.5, fine - 1, fine - 1);
      c.globalAlpha = 1;
    }
    for (let i = 0; i < HOTBAR; i++) {
      const pl = this.hotbar[i] === null ? undefined : bag.find(this.hotbar[i]!);
      if (!pl) continue;
      this.text(`${i + 1}`, o.x + pl.x * fine + 1, o.y + pl.y * fine + 6, '#ffd166', 'left', 5);
    }
    this.text('Schnellleiste', 234, 44, '#ffd166', 'left', 6);
    for (let i = 0; i < HOTBAR; i++) {
      const r = this.slotRect(i);
      c.fillStyle = i === this.active ? '#3c3014' : '#2a2537'; c.fillRect(r.x, r.y, r.s, r.s);
      c.strokeStyle = i === this.active ? '#ffd166' : '#6a7190'; c.strokeRect(r.x + 0.5, r.y + 0.5, r.s - 1, r.s - 1);
      const item = this.slotItem(i);
      if (item) this.drawIcon(item, r.x + 2, r.y + 2, r.s - 4, r.s - 4, 0);
      this.text(`${i + 1}`, r.x + 2, r.y + 7, '#ffffff', 'left', 5);
    }
    this.renderEquipment();
    const listName = this.invMode === 'loot' ? 'Gefunden' : this.invMode === 'stash' ? 'Lager' : 'Ablegen';
    const m0 = this.input.mouse;
    c.fillStyle = 'rgba(20,16,32,0.9)'; c.fillRect(228, 84, W - 236, H - 118);
    c.strokeStyle = '#4c4568'; c.strokeRect(228.5, 84.5, W - 237, H - 119);
    this.text(listName, 234, 93, '#c9cfdd', 'left', 6);
    if (this.invMode !== 'bag') {
      const sb = this.sortButton();
      const hover = m0.x >= sb.x && m0.x < sb.x + sb.w && m0.y >= sb.y && m0.y < sb.y + sb.h;
      c.fillStyle = hover ? 'rgba(255,209,102,0.2)' : 'rgba(255,255,255,0.06)'; c.fillRect(sb.x, sb.y, sb.w, sb.h);
      c.strokeStyle = hover ? '#ffd166' : '#4c4568'; c.strokeRect(sb.x + 0.5, sb.y + 0.5, sb.w - 1, sb.h - 1);
      // a small sort icon: three bars getting shorter
      c.fillStyle = hover ? '#ffd166' : '#a9b0c8';
      for (let k = 0; k < 3; k++) c.fillRect(sb.x + 4, sb.y + 3 + k * 2, 7 - k * 2, 1);
      this.text(SORT_LABELS[this.sortMode], sb.x + 14, sb.y + 8, hover ? '#ffffff' : '#c9cfdd', 'left', 5);
    }
    // scroll bar: shows where in the list you are; the wheel scrolls
    const pages = maxScroll(this.list.length, LIST_COLS, LIST_ROWS);
    if (pages > 0) {
      const trackY = 100, trackH = LIST_ROWS * 26 - 4;
      const thumbH = Math.max(8, Math.round(trackH * LIST_ROWS / (LIST_ROWS + pages)));
      const thumbY = trackY + Math.round((trackH - thumbH) * this.listScroll / pages);
      c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(W - 14, trackY, 3, trackH);
      c.fillStyle = '#ffd166'; c.fillRect(W - 14, thumbY, 3, thumbH);
      this.text(`${this.list.length} Items  Mausrad: blättern`, 234, H - 36, '#6a7190', 'left', 5);
    }
    const shown = visibleRange(this.listScroll, this.list.length, LIST_COLS, LIST_ROWS);
    this.list.forEach((item, i) => {
      if (i < shown.from || i >= shown.to) return;
      const s = this.listSlot(i);
      c.fillStyle = '#2a2537'; c.fillRect(s.x, s.y, s.s, s.s);
      c.strokeStyle = hasTier(defOf(item)) ? this.rarityColor(item) : TIERS[item.tier].color; c.strokeRect(s.x + 0.5, s.y + 0.5, s.s - 1, s.s - 1);
      this.drawIcon(item, s.x + 2, s.y + 2, s.s - 4, s.s - 4, 0);
      if (item.count > 1) this.text(`${item.count}`, s.x + s.s - 2, s.y + s.s - 2, '#ffffff', 'right', 6);
    });
    const held = withSetBonus(handProfile(bag, this.activeItem()), setBonus(this.equipment));
    this.text(`Leben ${Math.ceil(this.player.hp)}/${this.player.maxHp}  In der Hand ${held.damage} Schaden  Rüstung ${playerDefense(this.equipment, this.activeItem())}  Pfeile ${arrowCount(bag)}`, 8, H - 18, '#c9cfdd', 'left', 6);
    this.text(this.invMode === 'bag' ? 'Ziehen: verschieben  Maus auf Item + 1-5: Leiste  R: drehen' : 'Ziehen  Shift+Klick: schnell packen  1-5: Leiste  R: drehen', 8, H - 6, 'rgba(201,207,221,0.7)', 'left', 6);
    c.fillStyle = '#5a3a26'; c.fillRect(W - 66, 6, 60, 14);
    this.text('Fertig', W - 36, 16, '#ffffff', 'center', 6);
    const m = this.input.mouse;
    if (this.drag) {
      const target = this.dropTarget();
      if (target) {
        const ok = bag.canPlace(this.drag.item, target.x, target.y);
        c.fillStyle = ok ? 'rgba(107,224,122,0.35)' : 'rgba(255,77,106,0.35)';
        for (const [x, y] of Backpack.footprint(this.drag.item, target.x, target.y)) c.fillRect(o.x + x * fine, o.y + y * fine, fine, fine);
      }
      const slot = this.slotAt(m.x, m.y);
      if (slot >= 0) { const r = this.slotRect(slot); c.strokeStyle = '#ffffff'; c.strokeRect(r.x - 0.5, r.y - 0.5, r.s + 1, r.s + 1); }
      const def = defOf(this.drag.item);
      const matrix = def.size === 'small' ? [[1]] : rotateTimes(SHAPES[def.shape], this.drag.rotation);
      const scale = def.size === 'small' ? fine : o.cell;
      this.drawItemInBag(this.drag.item, m.x - (matrix[0].length * scale) / 2, m.y - (matrix.length * scale) / 2, fine, 0.85);
    } else {
      const fx = Math.floor((m.x - o.x) / fine), fy = Math.floor((m.y - o.y) / fine);
      const slotHover = this.slotAt(m.x, m.y);
      const wornHover = this.equipSlotAt(m.x, m.y);
      const hovered = bag.itemAt(fx, fy)?.item ?? this.list[this.listIndexAt(m.x, m.y)] ?? (slotHover >= 0 ? this.slotItem(slotHover) : undefined) ?? (wornHover ? this.equipment[wornHover] ?? undefined : undefined);
      if (hovered) this.tooltip(hovered, m.x, m.y);
    }
  }

  /**
   * The equipment window: a dark framed panel with the armor slots on the left and the knight large on
   * the right, standing in a soft light on a small glowing pedestal. Worn armor shows on him at once.
   */
  private renderEquipment(): void {
    const c = this.ctx;
    const P = EQUIP_PANEL;
    const m = this.input.mouse;
    c.fillStyle = 'rgba(14,10,26,0.92)'; c.fillRect(P.x, P.y, P.w, P.h);
    c.strokeStyle = '#4c4568'; c.strokeRect(P.x + 0.5, P.y + 0.5, P.w - 1, P.h - 1);
    // a thin gold line on the top edge, brighter in the middle
    c.fillStyle = '#ffd166'; c.globalAlpha = 0.5; c.fillRect(P.x + 8, P.y, P.w - 16, 1); c.globalAlpha = 1;
    this.text('Ausrüstung', P.x + P.w / 2, P.y + 11, '#ffd166', 'center', 6);
    // the knight: a cold light behind him, a pedestal with a glowing rim, armor in its material
    const kx = P.x + 53, ky = P.y + 116;
    const look = wornLook(this.equipment);
    const shine = bestShine(look);
    const full = activeSet(this.equipment);
    const glowColor = full ? ARMOR_SETS[full].color : shine ? TIERS[shine].color : '#7ff3ff';
    const halo = c.createRadialGradient(kx, ky - 40, 2, kx, ky - 40, 40);
    halo.addColorStop(0, glowColor + '55'); halo.addColorStop(1, glowColor + '00');
    c.fillStyle = halo; c.fillRect(kx - 26, ky - 84, 52, 84);
    c.fillStyle = '#241c36'; c.fillRect(kx - 20, ky - 1, 40, 6);
    c.fillStyle = '#3a3052'; c.fillRect(kx - 18, ky - 3, 36, 3);
    c.fillStyle = glowColor; c.globalAlpha = 0.45 + 0.25 * Math.sin(this.time * 3); c.fillRect(kx - 18, ky - 3, 36, 1); c.globalAlpha = 1;
    const name = art('heroIdle');
    const frame = this.time * 6;
    if (wearsAnything(look)) drawKnightMetal(c, name, kx, ky - 2, wornRamps(this.equipment), frame, false, 3); else drawSprite(c, name, kx, ky - 2, frame, false, 3);
    // gold and diamond armor glitters on the big knight too
    if (shine) for (let k = 0; k < 3; k++) {
      const t = (this.time * 0.7 + k * 0.37) % 1;
      const sx = kx - 14 + ((k * 37 + Math.floor(this.time * 0.7 + k * 0.37) * 13) % 28), sy = ky - 72 + ((k * 23 + Math.floor(this.time * 0.7 + k * 0.37) * 17) % 60);
      c.globalAlpha = Math.sin(t * Math.PI);
      c.fillStyle = '#ffffff'; c.fillRect(sx, sy, 1, 1);
      c.fillStyle = TIERS[shine].color; c.fillRect(sx - 1, sy, 1, 1); c.fillRect(sx + 1, sy, 1, 1); c.fillRect(sx, sy - 1, 1, 1); c.fillRect(sx, sy + 1, 1, 1);
      c.globalAlpha = 1;
    }
    // the slots: the worn item in its rarity frame, or a faint outline of what belongs there
    ARMOR_SLOTS.forEach((slot, i) => {
      const r = this.equipSlotRect(i);
      const item = this.equipment[slot];
      const hover = !this.drag && m.x >= r.x && m.x < r.x + r.s && m.y >= r.y && m.y < r.y + r.s;
      const wanted = this.drag && fits(this.drag.item, slot);
      c.fillStyle = wanted ? '#1d3524' : '#2a2537'; c.fillRect(r.x, r.y, r.s, r.s);
      c.strokeStyle = wanted ? '#6be07a' : item ? this.rarityColor(item) : hover ? '#ffd166' : '#6a7190';
      if (wanted) c.globalAlpha = 0.6 + 0.4 * Math.sin(this.time * 8);
      c.strokeRect(r.x + 0.5, r.y + 0.5, r.s - 1, r.s - 1);
      c.globalAlpha = 1;
      if (item) this.drawIcon(item, r.x + 2, r.y + 2, r.s - 4, r.s - 4, 0);
      else {
        c.globalAlpha = 0.22;
        drawSprite(c, art(SLOT_SPRITES[slot]), r.x + r.s / 2, r.y + r.s - 3);
        c.globalAlpha = 1;
      }
      if (this.equipFlash.slot === slot && this.equipFlash.t > 0) {
        c.fillStyle = '#ffffff'; c.globalAlpha = this.equipFlash.t; c.fillRect(r.x, r.y, r.s, r.s); c.globalAlpha = 1;
      }
      this.text(SLOT_NAMES[slot], r.x + r.s / 2, r.y + r.s + 5, item ? '#c9cfdd' : '#6a7190', 'center', 5);
    });
    // armor number with a small shield icon
    const def = playerDefense(this.equipment, this.activeItem());
    const ax = P.x + 6, ay = P.y + P.h - 26;
    c.fillStyle = '#a0c8ff'; c.fillRect(ax, ay, 7, 6); c.fillRect(ax + 1, ay + 6, 5, 1); c.fillRect(ax + 2, ay + 7, 3, 1);
    c.fillStyle = '#e8f4ff'; c.fillRect(ax + 1, ay + 1, 2, 2);
    this.text(`Rüstung ${def}`, ax + 11, ay + 6, '#a0c8ff', 'left', 6);
    // the set with the most worn pieces replaces the hint: its name and count, glowing once all four are on
    const sets = (Object.keys(ARMOR_SETS) as ArmorSet[]).map((set) => ({ set, n: setCount(this.equipment, set) })).sort((a, b) => b.n - a.n);
    if (sets[0].n > 0) {
      const { set, n } = sets[0], color = full ? ARMOR_SETS[set].color : '#8a8fa8';
      c.globalAlpha = full ? 0.75 + 0.25 * Math.sin(this.time * 4) : 1;
      this.text(`${ARMOR_SETS[set].name}-Set`, P.x + P.w / 2, P.y + P.h - 13, color, 'center', 5);
      this.text(full ? `${n}/4 Bonus an` : `${n}/4 Teile`, P.x + P.w / 2, P.y + P.h - 5, color, 'center', 5);
      c.globalAlpha = 1;
    } else {
      this.text('Rechtsklick:', P.x + P.w / 2, P.y + P.h - 13, '#6a7190', 'center', 5);
      this.text('an / aus', P.x + P.w / 2, P.y + P.h - 5, '#6a7190', 'center', 5);
    }
  }

  private drawIcon(item: Item, x: number, y: number, w: number, h: number, rotation: number): void {
    const name = art(defOf(item).sprite);
    const size = spriteSize(name);
    const sw = rotation % 2 ? size.h : size.w, sh = rotation % 2 ? size.w : size.h;
    const scale = Math.min(2, Math.max(1, Math.floor(Math.min(w / sw, h / sh))));
    const fits = sw * scale <= w + 1 && sh * scale <= h + 1;
    const finalScale = fits ? scale : Math.max(0.5, Math.min(w / sw, h / sh));
    const gem = defOf(item).kind === 'gem';
    const tint = gem || item.tier === 'iron' ? 0 : item.tier === 'silver' ? 0.35 : item.tier === 'gold' ? 0.45 : 0.5;
    this.drawGear(item, name, x + w / 2, y + h / 2 + (size.h * finalScale) / 2, tint, finalScale, rotation);
    // better gems show their grade as small white pips
    if (gem) for (let i = 1; i < gemLevel(item); i++) { this.ctx.fillStyle = '#ffffff'; this.ctx.fillRect(Math.round(x) + 1 + (i - 1) * 2, Math.round(y + h) - 2, 1, 1); }
  }

  private drawItemInBag(item: Item, x: number, y: number, fine: number, alpha: number): void {
    const c = this.ctx;
    const def = defOf(item);
    c.globalAlpha = alpha;
    const tierColor = TIERS[item.tier].color;
    const base = def.kind === 'gem' ? '#3a2350' : def.kind === 'potion' ? '#3b1f28' : def.kind === 'armor' ? '#1f2c44' : def.kind === 'ammo' ? '#3a3020' : def.kind === 'material' ? '#2c3324' : '#2b2f3e';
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
    if ((item.tier === 'diamond' || item.tier === 'gold') && Math.random() < 0.15) this.effects.emit(x + Math.random() * w, y + Math.random() * h, 1, { colors: [item.tier === 'diamond' ? '#ffffff' : '#fff7c2', tierColor], speed: 6, max: 0.6 });
    if (item.count > 1) this.text(`${item.count}`, x + w - 1, y + h - 1, '#ffffff', 'right', 6);
    c.globalAlpha = 1;
    if (def.kind === 'gem' || def.kind === 'material') {
      // gems glow in their element, monster materials softly in their own color
      const glowColor = def.kind === 'gem' ? elementColor(def.element!) : itemGlow(item).colors[1];
      c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, 8);
      g.addColorStop(0, glowColor + (def.kind === 'gem' ? '88' : '55'));
      g.addColorStop(1, glowColor + '00');
      c.fillStyle = g;
      c.fillRect(x - 6, y - 6, w + 12, h + 12);
      c.globalCompositeOperation = 'source-over';
    }
  }

  private tooltip(item: Item, mx: number, my: number): void {
    const c = this.ctx;
    const def = defOf(item);
    const lines: Array<[string, string]> = [[itemLabel(item), this.rarityColor(item)]];
    if (hasTier(def)) lines.push([`${RARITIES[item.rarity ?? 'common'].name}  ${TIERS[item.tier].name}`, this.rarityColor(item)]);
    for (const b of item.bonuses ?? []) lines.push([BONUS_TEXT[b.kind](b.value), '#b8f0ff']);
    if (item.unique) lines.push([`${UNIQUES[item.unique].name}: ${UNIQUES[item.unique].text}${item.rarity === 'mythic' ? ' (stark)' : ''}`, UNIQUES[item.unique].color]);
    const profile = handProfile(this.backpack, item);
    if (def.damage) lines.push([`Schaden ${profile.damage}  alle ${profile.cooldown}s`, '#ffb3a0']);
    if (profile.style === 'swing' || profile.style === 'thrust') lines.push([`Reichweite ${profile.reach}  Rückstoß ${profile.knockback}`, '#c9cfdd']);
    if (profile.pierce > 0) lines.push([`Pfeile durchschlagen ${profile.pierce} Gegner`, '#fff3b0']);
    if (def.defense) lines.push([`Rüstung +${itemDefense(item)}${def.id === 'shield' ? ' in der Hand' : ''}`, '#a0c8ff']);
    const slot = slotFor(item);
    if (slot) lines.push([this.equipment[slot] === item ? 'Angezogen' : 'Schützt nur angezogen: Rechtsklick', this.equipment[slot] === item ? '#6be07a' : '#ffd166']);
    if (def.id === 'shield') lines.push(['In der Hand: Klick halten = blocken', '#a0c8ff']);
    if (item.set) {
      const info = ARMOR_SETS[item.set], n = setCount(this.equipment, item.set);
      lines.push([`${info.name}-Set ${n}/4 angezogen`, n === 4 ? info.color : '#c9cfdd']);
      lines.push([`Alle 4: ${info.text}`, n === 4 ? info.color : '#8a8fa8']);
    }
    if (def.heal) lines.push([`Heilt ${def.heal}`, '#a0ffb0']);
    for (const sk of item.sockets ?? []) lines.push([`Eingesetzt: ${gemName(sk)}`, elementColor(ITEMS[sk.defId].element!)]);
    if (profile.combo) lines.push([`Kombo: ${profile.combo}`, '#ffd166']);
    if (def.kind === 'material') lines.push([`Material  stapelt bis ${def.stack}  für die Werkbank`, '#c8e6a0']);
    if (def.kind === 'gem') lines.push([`Stärke ${gemLevel(item)} von 3  3 gleiche = 1 besserer (Schmied)`, '#e0a6ff']);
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
  /** Everything the map can mark, with its position in world pixels. */
  private mapMarkers(): Array<MarkerSource & { x: number; y: number; color?: string }> {
    const list: Array<MarkerSource & { x: number; y: number; color?: string }> = [];
    for (const pr of this.props) if (pr.kind !== 'npc') list.push({ kind: pr.kind === 'chest' ? (pr.treasure ? 'treasure' : 'chest') : pr.kind === 'gate' ? 'stairs' : pr.kind === 'workbench' ? 'smith' : pr.kind, room: pr.room, opened: pr.kind === 'chest' && pr.opened, x: pr.x, y: pr.y - 4 });
    for (const dr of this.drops) {
      const room = roomAtTile(this.dungeon, Math.floor(dr.x / T), Math.floor((dr.y - 4) / T));
      if (room >= 0) list.push({ kind: 'loot', room, x: dr.x, y: dr.y - 4, color: bestGlow(dr.items)?.colors[1] });
    }
    for (const e of this.enemies) if (e.alive && e.def.boss) list.push({ kind: 'boss', room: e.room, x: e.x, y: e.y - 6 });
    return list;
  }

  /** Draws the tiles of seen rooms: explored rooms bright, the room you stand in brightest, fog dim and dotted. */
  private drawMapTiles(ox: number, oy: number, tp: number, x0: number, y0: number, x1: number, y1: number, vis: Visibility[]): void {
    const c = this.ctx;
    const d = this.dungeon;
    const here = roomAtTile(d, Math.floor(this.player.x / T), Math.floor((this.player.y - 4) / T));
    const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let ty = Math.max(0, y0); ty < Math.min(d.height, y1); ty++) for (let tx = Math.max(0, x0); tx < Math.min(d.width, x1); tx++) {
      const sx = ox + (tx - x0) * tp, sy = oy + (ty - y0) * tp;
      if (tileAt(d, tx, ty) === TILE_WALL) {
        // walls show as a rim around seen floor
        let best: Visibility = 'hidden';
        for (const [dx, dy] of sides) {
          if (tileAt(d, tx + dx, ty + dy) === TILE_WALL) continue;
          const r = roomAtTile(d, tx + dx, ty + dy);
          const v = r >= 0 ? vis[r] : 'hidden';
          if (v === 'explored') { best = v; break; }
          if (v === 'fog') best = v;
        }
        if (best === 'hidden') continue;
        c.fillStyle = best === 'explored' ? '#8a80b8' : '#3a3450';
        c.fillRect(sx, sy, tp, tp);
        continue;
      }
      const room = roomAtTile(d, tx, ty);
      const v = room >= 0 ? vis[room] : 'hidden';
      if (v === 'hidden') continue;
      if (v === 'fog') { if ((tx + ty) % 2 === 0) { c.fillStyle = '#2a2440'; c.fillRect(sx, sy, tp, tp); } continue; }
      c.fillStyle = tileAt(d, tx, ty) === TILE_DOOR ? '#c9a060' : d.solid.has(ty * d.width + tx) ? '#6a6190' : room === here ? '#5b4a8a' : '#342c4e';
      c.fillRect(sx, sy, tp, tp);
    }
  }

  private drawMapIcon(kind: MarkerKind, cx: number, cy: number, color?: string): void {
    const c = this.ctx;
    const icon = MAP_ICONS[kind];
    const x = Math.round(cx) - 2, y = Math.round(cy) - 2;
    c.fillStyle = 'rgba(4,2,12,0.8)'; c.fillRect(x - 1, y - 1, 7, 7);
    icon.rows.forEach((row, ry) => {
      for (let rx = 0; rx < 5; rx++) {
        if (row[rx] === '.') continue;
        c.fillStyle = row[rx] === '+' ? icon.light : (color ?? icon.color);
        c.fillRect(x + rx, y + ry, 1, 1);
      }
    });
  }

  private drawMapPlayer(x: number, y: number): void {
    const c = this.ctx;
    c.fillStyle = '#000000'; c.fillRect(Math.round(x) - 2, Math.round(y) - 2, 5, 5);
    c.fillStyle = '#ffffff'; c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
  }

  private renderMap(): void {
    const c = this.ctx;
    const d = this.dungeon;
    c.fillStyle = 'rgba(4,2,12,0.9)'; c.fillRect(0, 0, W, H);
    this.text(this.floor === HUB_FLOOR ? 'KARTE  Lager' : `KARTE  Etage ${this.floor}`, W / 2, 16, '#ffd166', 'center');
    const tp = mapScale(d, W - 24, H - 48);
    const ox = Math.round(W / 2 - (d.width * tp) / 2), oy = 24;
    const vis = roomVisibility(d, this.explored);
    this.drawMapTiles(ox, oy, tp, 0, 0, d.width, d.height, vis);
    const pulse = Math.floor(this.time * 3) % 2 === 0;
    for (const m of visibleMarkers(this.mapMarkers(), vis)) {
      // the boss in an unexplored room blinks, so you know where to go but not what waits there
      if (m.kind === 'boss' && !pulse && vis[m.room] !== 'explored') continue;
      this.drawMapIcon(m.kind, ox + (m.x / T) * tp, oy + (m.y / T) * tp, m.color);
    }
    if (pulse) this.drawMapPlayer(ox + (this.player.x / T) * tp, oy + ((this.player.y - 4) / T) * tp);
    // legend with the same icons
    const legend: Array<[MarkerKind | 'you', string]> = [['you', 'Du'], ['boss', 'Boss'], ['chest', 'Truhe'], ['treasure', 'Schatz'], ['loot', 'Beute'], ['storage', 'Lager'], ['smith', 'Schmied'], ['campfire', 'Feuer'], ['portal', 'Portal'], ['stairs', 'Treppe']];
    c.font = '5px "Press Start 2P", monospace';
    let lx = Math.round(W / 2 - legend.reduce((sum, [, label]) => sum + 14 + c.measureText(label).width, 0) / 2);
    for (const [kind, label] of legend) {
      if (kind === 'you') this.drawMapPlayer(lx + 2, H - 12); else this.drawMapIcon(kind, lx + 2, H - 12);
      this.text(label, lx + 7, H - 9, '#a9b0c8', 'left', 5);
      c.font = '5px "Press Start 2P", monospace';
      lx += 14 + c.measureText(label).width;
    }
  }

  /** Small map in the top right corner: the surroundings of the player, two pixels per tile. */
  private renderMinimap(): void {
    const c = this.ctx;
    const w = 31, h = 21, tp = 2;
    const x = W - w * tp - 6, y = 26;
    const ptx = Math.floor(this.player.x / T), pty = Math.floor((this.player.y - 4) / T);
    const x0 = ptx - Math.floor(w / 2), y0 = pty - Math.floor(h / 2);
    c.fillStyle = 'rgba(8,6,16,0.75)'; c.fillRect(x - 2, y - 2, w * tp + 4, h * tp + 4);
    c.strokeStyle = 'rgba(138,128,184,0.6)'; c.strokeRect(x - 1.5, y - 1.5, w * tp + 3, h * tp + 3);
    const vis = roomVisibility(this.dungeon, this.explored);
    c.save();
    c.beginPath(); c.rect(x, y, w * tp, h * tp); c.clip();
    this.drawMapTiles(x, y, tp, x0, y0, x0 + w, y0 + h, vis);
    for (const m of visibleMarkers(this.mapMarkers(), vis)) {
      const mx = (m.x / T - x0) * tp, my = (m.y / T - y0) * tp;
      const size = m.kind === 'boss' ? 3 : 2;
      c.fillStyle = m.color ?? MAP_ICONS[m.kind].color;
      c.fillRect(Math.round(x + mx) - 1, Math.round(y + my) - 1, size, size);
    }
    c.restore();
    // a blinking dot at the edge points to the boss when it is off the minimap
    const boss = this.enemies.find((e) => e.alive && e.def.boss);
    if (boss && Math.floor(this.time * 3) % 2 === 0) {
      const bx = (boss.x / T - x0) * tp, by = ((boss.y - 6) / T - y0) * tp;
      if (bx < 0 || by < 0 || bx > w * tp || by > h * tp) {
        const cx = (w * tp) / 2, cy = (h * tp) / 2;
        const a = Math.atan2(by - cy, bx - cx);
        const k = Math.min(cx / Math.max(1e-6, Math.abs(Math.cos(a))), cy / Math.max(1e-6, Math.abs(Math.sin(a)))) - 2;
        c.fillStyle = '#ff4d3d';
        c.fillRect(Math.round(x + cx + Math.cos(a) * k) - 1, Math.round(y + cy + Math.sin(a) * k) - 1, 3, 3);
      }
    }
    c.fillStyle = '#ffffff';
    c.fillRect(x + (ptx - x0) * tp, y + (pty - y0) * tp, tp, tp);
  }

  /** A person in the camp: animated sprite, name tag and what they say when you come close. */
  private drawNpc(pr: Prop, x: number, y: number): void {
    const npc = NPCS[pr.npc!];
    this.shadow(x, y, 14);
    drawSprite(this.ctx, art(npc.sprite), x, y, this.time * 5, this.player.x < pr.x);
    const near = Math.hypot(this.player.x - pr.x, this.player.y - pr.y) < 44;
    if (!near || this.scene !== 'explore') return;
    const c = this.ctx;
    const line = npc.lines[pr.line ?? 0];
    c.font = '5px "Press Start 2P", monospace';
    const w = Math.max(c.measureText(line).width, c.measureText(npc.name).width) + 10;
    const bx = Math.round(Math.max(4, Math.min(W - w - 4, x - w / 2))), by = Math.round(y - 52);
    c.fillStyle = 'rgba(8,6,16,0.9)'; c.fillRect(bx, by, w, 20);
    c.strokeStyle = '#a9b0c8'; c.strokeRect(bx + 0.5, by + 0.5, w - 1, 19);
    c.fillStyle = 'rgba(8,6,16,0.9)'; c.fillRect(Math.round(x) - 2, by + 20, 4, 3);
    this.text(npc.name, bx + 5, by + 8, '#ffd166', 'left', 5);
    this.text(line, bx + 5, by + 16, '#ffffff', 'left', 5);
  }

  /** The gate into the dungeon: a dark cave mouth in the wall with violet light breathing out of it. */
  private drawGate(x: number, y: number): void {
    const c = this.ctx;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 2);
    const top = Math.round(y - 30), left = Math.round(x - 20);
    c.fillStyle = '#05030c'; c.fillRect(left + 4, top + 4, 32, 26);
    c.fillStyle = `rgba(122,60,255,${0.25 + 0.2 * pulse})`; c.fillRect(left + 6, top + 14, 28, 16);
    c.fillStyle = `rgba(210,123,255,${0.2 + 0.2 * pulse})`; c.fillRect(left + 10, top + 22, 20, 8);
    drawSprite(c, art('doors_frame_left'), left + 4, top + 34, 0);
    drawSprite(c, art('doors_frame_right'), left + 36, top + 34, 0);
    drawSprite(c, art('doors_frame_top'), x, top + 6, 0);
    if (Math.random() < 0.3) this.effects.emit(x + (Math.random() - 0.5) * 24, y - 6, 1, { colors: ['#d27bff', '#8a3cff', '#7ff3ff'], speed: 10, gravity: -20, max: 1.2 });
  }

  private updateGate(): void {
    const floors = unlockedFloors(this.deepest);
    if (this.input.wasPressed('escape', 'tab', 'e', 'f')) { this.scene = 'explore'; return; }
    if (this.input.wasPressed('arrowup', 'w')) { this.gateIndex = moveSelection(this.gateIndex, -1, floors.length); this.audio.play('menu'); }
    if (this.input.wasPressed('arrowdown', 's')) { this.gateIndex = moveSelection(this.gateIndex, 1, floors.length); this.audio.play('menu'); }
    // the mouse: the wheel scrolls, pointing selects a floor, a click goes down
    const m = this.input.mouse;
    if (m.wheel) { this.gateIndex = Math.max(0, Math.min(floors.length - 1, this.gateIndex + m.wheel)); this.audio.play('menu'); }
    const first = Math.max(0, Math.min(this.gateIndex - 3, floors.length - 7));
    const row = rowAt(m.x, m.y, { left: 102, width: W - 204, top: 30 + 46 - 9, step: 14, height: 13, count: Math.min(7, floors.length - first) });
    if (row >= 0 && m.moved && first + row !== this.gateIndex) { this.gateIndex = first + row; this.audio.play('menu'); }
    const clicked = m.clicked && row >= 0;
    if (clicked) this.gateIndex = first + row;
    if (!this.input.wasPressed('enter', ' ') && !clicked) return;
    this.floor = floors[Math.min(this.gateIndex, floors.length - 1)];
    this.seed = Math.floor(Math.random() * 1e9);
    this.enterFloor();
    this.save();
    this.audio.play('stairs');
    this.arrive();
  }

  private renderGate(): void {
    const c = this.ctx;
    const floors = unlockedFloors(this.deepest);
    const x = 96, y = 30, w = W - 192, h = H - 60;
    c.fillStyle = 'rgba(8,6,16,0.94)'; c.fillRect(x, y, w, h);
    c.strokeStyle = '#b06bff'; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    c.strokeStyle = 'rgba(176,107,255,0.35)'; c.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
    this.text('DAS TOR', W / 2, y + 16, '#d27bff', 'center', 8);
    this.text(`Tiefster Boss: ${this.deepest ? `Etage ${this.deepest}` : 'noch keiner'}`, W / 2, y + 28, '#a9b0c8', 'center', 5);
    const rows = 7;
    const first = Math.max(0, Math.min(this.gateIndex - 3, floors.length - rows));
    floors.slice(first, first + rows).forEach((floor, k) => {
      const i = first + k;
      const on = i === this.gateIndex;
      const ly = y + 46 + k * 14;
      const { biome } = gateEntry(floor);
      const color = biome === 'ice' ? '#a9dcff' : biome === 'lava' ? '#ff9a5a' : '#c9cfdd';
      if (on) { c.fillStyle = 'rgba(176,107,255,0.15)'; c.fillRect(x + 6, ly - 9, w - 12, 13); this.text('>', x + 12, ly, '#ffd166', 'left', 7); }
      this.text(`Etage ${floor}`, x + 26, ly, on ? '#ffffff' : '#8a8fa8', 'left', 7);
      this.text(BIOME_NAMES[biome], x + w - 12, ly, on ? color : '#6a7190', 'right', 6);
    });
    if (first > 0) this.text('▲', W / 2, y + 38, '#6a7190', 'center', 5);
    if (first + rows < floors.length) this.text('▼', W / 2, y + h - 18, '#6a7190', 'center', 5);
    this.text('Pfeile, Rad oder Maus  Enter oder Klick hinab  Esc zurück', W / 2, y + h - 8, 'rgba(169,176,200,0.6)', 'center', 5);
  }

  /** The smith's offers right now: fuse gems, set the gems that touch the held weapon, leave. */
  private openSmith(): void {
    this.smithIndex = 0;
    this.smithWeapon = 0;
    this.smithGem = 0;
    this.sellArmed = null;
    this.toast.life = 0;
    this.scene = 'smith';
  }

  private bagItems(): Item[] {
    return this.backpack.placements.map((pl) => pl.item);
  }

  /**
   * The smith's offers right now: the chosen weapon (from the backpack or the storage), fusing gems,
   * setting one chosen gem (from the backpack or the storage) and the price if you sell the weapon.
   */
  private smithOffers(): { weapons: Owned[]; owned: Owned | undefined; fusion: ReturnType<typeof fuseGems>; gems: Owned[]; gem: Owned | undefined; price: number } {
    const bag = this.bagItems();
    const weapons = smithWeapons(bag, this.stash, this.activeItem());
    this.smithWeapon = weapons.length ? Math.min(this.smithWeapon, weapons.length - 1) : 0;
    const owned = weapons[this.smithWeapon];
    const gems = owned ? gemChoices(owned.item, bag, this.stash) : [];
    this.smithGem = gems.length ? Math.min(this.smithGem, gems.length - 1) : 0;
    return { weapons, owned, fusion: fuseGems([...bag, ...this.stash], this.player.gold), gems, gem: gems[this.smithGem], price: owned ? sellPrice(owned.item) : 0 };
  }

  /** Takes an item out of the backpack or the storage. */
  private takeOwned(o: Owned): void {
    if (o.from === 'bag') this.backpack.remove(o.item.uid);
    else this.stash = this.stash.filter((it) => it !== o.item);
  }

  private updateSmith(): void {
    const ROWS = 5;
    if (this.input.wasPressed('escape', 'tab', 'e', 'f')) { this.scene = 'explore'; return; }
    const moved = this.input.wasPressed('arrowup', 'w') ? -1 : this.input.wasPressed('arrowdown', 's') ? 1 : 0;
    if (moved) { this.smithIndex = moveSelection(this.smithIndex, moved, ROWS); this.sellArmed = null; this.audio.play('menu'); }
    const { weapons, owned, fusion, gems, gem, price } = this.smithOffers();
    // the mouse: pointing selects the weapon panel or a card, arrows and the wheel switch weapon or gem
    const m = this.input.mouse;
    const L = SMITH_LAYOUT;
    const hover = inBox(L.panel, m.x, m.y) ? 0 : [1, 2, 3, 4].find((i) => inBox(L.card(i), m.x, m.y)) ?? -1;
    if (hover >= 0 && m.moved && hover !== this.smithIndex) { this.smithIndex = hover; this.sellArmed = null; this.audio.play('menu'); }
    let side = this.input.wasPressed('arrowleft', 'a') ? -1 : this.input.wasPressed('arrowright', 'd') ? 1 : 0;
    let clickedCard = false;
    if (m.wheel && hover >= 0) side = m.wheel;
    if (m.clicked && hover === 0) side = m.x < L.panel.x + L.panel.w / 2 ? -1 : 1;
    if (m.clicked && hover === 2 && m.x < L.card(2).x + 34) side = m.x < L.card(2).x + 18 ? -1 : 1;
    else if (m.clicked && hover > 0) clickedCard = true;
    if (side) {
      if (this.smithIndex === 2 && gems.length > 1) this.smithGem = moveSelection(this.smithGem, side, gems.length);
      else if (weapons.length > 1) { this.smithWeapon = moveSelection(this.smithWeapon, side, weapons.length); this.smithGem = 0; }
      this.sellArmed = null;
      this.audio.play('menu');
    }
    if (clickedCard) this.smithIndex = hover;
    if (!this.input.wasPressed('enter', ' ') && !clickedCard) return;
    const p = this.player;
    if (this.smithIndex === 0) { if (!clickedCard && weapons.length > 1) { this.smithWeapon = moveSelection(this.smithWeapon, 1, weapons.length); this.audio.play('menu'); } return; }
    if (this.smithIndex === 1) {
      if (!fusion.made.length) { this.say(fuseGems([...this.bagItems(), ...this.stash], Infinity).made.length ? 'Zu wenig Gold' : 'Keine 3 gleichen Steine'); return; }
      for (const g of fusion.used) this.backpack.remove(g.uid);
      this.stash = this.stash.filter((it) => !fusion.used.includes(it));
      for (const g of fusion.made) if (!this.backpack.autoPlace(g)) this.stash.push(g);
      p.gold -= fusion.cost;
      this.say(`${fusion.made.length} Stein${fusion.made.length > 1 ? 'e' : ''} verschmolzen (-${fusion.cost} Gold)`);
    } else if (this.smithIndex === 2) {
      if (!owned) { this.say('Keine Waffe da'); return; }
      if ((owned.item.sockets?.length ?? 0) >= MAX_SOCKETS) { this.say('Beide Fassungen sind voll'); return; }
      if (!gem) { this.say('Kein passender Stein (Rucksack oder Lager)'); return; }
      const plan = socketPlan(owned.item, [gem.item], p.gold);
      if (!plan.gems.length) { this.say('Zu wenig Gold'); return; }
      owned.item.sockets = [...(owned.item.sockets ?? []), { defId: gem.item.defId, tier: gem.item.tier }];
      this.takeOwned(gem);
      p.gold -= plan.cost;
      this.say(`${gemName(gem.item)} eingesetzt (-${plan.cost} Gold)`);
    } else if (this.smithIndex === 3) {
      if (!owned) { this.say('Nichts zu verkaufen'); return; }
      if (needsConfirm(owned.item) && this.sellArmed !== owned.item.uid) { this.sellArmed = owned.item.uid; this.say('Nochmal Enter: wirklich verkaufen?'); return; }
      this.takeOwned(owned);
      p.gold += price;
      this.sellArmed = null;
      this.audio.play('coin');
      this.say(`${itemLabel(owned.item)} verkauft (+${price} Gold)`);
      for (let i = 0; i < Math.min(10, 3 + price / 10); i++) this.coins.push({ x: p.x, y: p.y - 14, vx: (Math.random() - 0.5) * 60, vy: -50 - Math.random() * 40, t: 0, value: 0 });
      this.validateHands();
      this.save();
      return;
    } else { this.scene = 'explore'; return; }
    this.audio.play('upgrade');
    this.effects.glowBurst(p.x, p.y - 12, ['#fffbe0', '#ffd166', '#ff8a3d'], 18);
    this.effects.emit(p.x, p.y - 14, 24, { colors: ['#fffbe0', '#ffd166', '#ff8a3d'], speed: 50, gravity: 100 });
    this.validateHands();
    this.save();
  }

  /** A small gem picture for the smith window (also for gems that sit in a socket). */
  private gemIcon(gem: { defId: string; tier: Tier }, x: number, y: number, size = 12): void {
    this.drawIcon({ uid: -1, defId: gem.defId, tier: gem.tier, rotation: 0, count: 1 }, x, y, size, size, 0);
  }

  private renderSmith(): void {
    const c = this.ctx;
    const { weapons, owned, fusion, gems, gem, price } = this.smithOffers();
    // the same fusion without the gold limit: shows what is possible but too expensive
    const fusionAll = fuseGems([...this.bagItems(), ...this.stash], Infinity);
    const weapon = owned?.item;
    const x = 24, y = 24, w = W - 48, h = H - 48;
    c.fillStyle = 'rgba(8,6,16,0.94)'; c.fillRect(x, y, w, h);
    c.strokeStyle = '#ff9a4a'; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    c.strokeStyle = 'rgba(255,154,74,0.35)'; c.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
    this.pixels(anvilPixels(0.5 + 0.5 * Math.sin(this.time * 3)), x + 16, y + 17);
    this.text('SCHMIED', x + 30, y + 13, '#ffd166', 'left', 8);
    this.text(`${this.player.gold} Gold`, x + w - 8, y + 13, '#ffd166', 'right', 7);
    const arrowGlyph = (ax: number, ay: number, dir: number, on: boolean) => {
      c.fillStyle = on ? '#ffd166' : '#4c4568';
      for (let k = 0; k < 4; k++) c.fillRect(ax + (dir > 0 ? 3 - k : k), ay - 4 + (3 - k), 1, 1 + 2 * k);
    };

    // left: the chosen weapon (backpack or storage) with its two sockets; left and right switch it
    const bx = x + 8, by = y + 22, bw = 112, bh = h - 42;
    const pick = this.smithIndex === 0;
    c.fillStyle = pick ? 'rgba(255,154,74,0.1)' : 'rgba(255,255,255,0.04)'; c.fillRect(bx, by, bw, bh);
    c.strokeStyle = pick ? '#ff9a4a' : 'rgba(169,176,200,0.3)'; c.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    if (weapon) {
      const where = owned!.item === this.activeItem() ? 'IN DER HAND' : owned!.from === 'stash' ? 'AUS DEM LAGER' : 'IM RUCKSACK';
      this.text(where, bx + bw / 2, by + 10, owned!.from === 'stash' ? '#7ff3ff' : '#8a8fa8', 'center', 5);
      if (weapons.length > 1) {
        this.text(`${this.smithWeapon + 1}/${weapons.length}`, bx + bw / 2, by + 19, '#6a7190', 'center', 5);
        arrowGlyph(bx + 8, by + 38, -1, pick || this.smithIndex === 3);
        arrowGlyph(bx + bw - 12, by + 38, 1, pick || this.smithIndex === 3);
      }
      this.drawIcon(weapon, bx + bw / 2 - 18, by + 20, 36, 36, 0);
      this.text(itemLabel(weapon), bx + bw / 2, by + 64, this.rarityColor(weapon), 'center', 6);
      const profile = handProfile(this.backpack, weapon);
      this.text(`Schaden ${profile.damage}`, bx + bw / 2, by + 74, '#ffb3a0', 'center', 5);
      this.text('Fassungen', bx + bw / 2, by + 88, '#8a8fa8', 'center', 5);
      for (let i = 0; i < MAX_SOCKETS; i++) {
        const sx = bx + bw / 2 - 20 + i * 24, sy = by + 94;
        const sock = weapon.sockets?.[i];
        c.fillStyle = sock ? 'rgba(255,209,102,0.12)' : 'rgba(0,0,0,0.4)'; c.fillRect(sx, sy, 16, 16);
        c.strokeStyle = sock ? '#ffd166' : '#4c4568'; c.strokeRect(sx + 0.5, sy + 0.5, 15, 15);
        if (sock) this.gemIcon(sock, sx + 2, sy + 2);
      }
      if (profile.combo) this.text(`Kombo: ${profile.combo}`, bx + bw / 2, by + 122, '#ffd166', 'center', 5);
    } else this.text('Keine Waffe', bx + bw / 2, by + 50, '#6a7190', 'center', 5);

    // right: one card per offer, with pictures instead of long text
    const cx = bx + bw + 8, cw = x + w - 8 - cx, ch = 28;
    const card = (i: number, title: string, draw: (top: number) => void) => {
      const top = by + (i - 1) * (ch + 3), on = i === this.smithIndex;
      c.fillStyle = on ? 'rgba(255,154,74,0.14)' : 'rgba(255,255,255,0.03)'; c.fillRect(cx, top, cw, ch);
      c.strokeStyle = on ? '#ff9a4a' : 'rgba(169,176,200,0.25)'; c.strokeRect(cx + 0.5, top + 0.5, cw - 1, ch - 1);
      this.text(title, cx + 6, top + 10, on ? '#ffffff' : '#a9b0c8', 'left', 6);
      draw(top);
    };
    const cost = (top: number, text: string, color: string) => this.text(text, cx + cw - 6, top + 10, color, 'right', 6);
    // a small pixel arrow (the font has no arrow glyph)
    const arrow = (ax: number, ay: number) => { c.fillStyle = '#ff9a4a'; c.fillRect(ax, ay - 4, 7, 2); c.fillRect(ax + 5, ay - 6, 2, 6); c.fillRect(ax + 7, ay - 5, 1, 4); };
    card(1, 'Verschmelzen', (top) => {
      const offer = fusion.made.length ? fusion : fusionAll;
      if (!offer.made.length) { this.text('3 gleiche Steine = 1 besserer', cx + 6, top + 22, '#6a7190', 'left', 5); return; }
      const result = offer.made[0];
      const source = { defId: result.defId, tier: TIER_ORDER[TIER_ORDER.indexOf(result.tier) - 1] };
      for (let k = 0; k < 3; k++) this.gemIcon(source, cx + 6 + k * 11, top + 14, 10);
      arrow(cx + 40, top + 23);
      this.gemIcon(result, cx + 52, top + 13, 12);
      this.text(gemName(result), cx + 68, top + 22, '#e0a6ff', 'left', 5);
      if (offer.made.length > 1) this.text(`+${offer.made.length - 1}`, cx + cw - 6, top + 22, '#8a8fa8', 'right', 5);
      cost(top, `${offer.cost} G`, offer === fusion ? '#ffd166' : '#ff4d6a');
    });
    card(2, 'Einsetzen', (top) => {
      const full = (weapon?.sockets?.length ?? 0) >= MAX_SOCKETS;
      if (!weapon || full || !gem) { this.text(!weapon ? 'Keine Waffe' : full ? 'Beide Fassungen sind voll' : 'Kein passender Stein', cx + 6, top + 22, '#6a7190', 'left', 5); return; }
      const on = this.smithIndex === 2;
      if (gems.length > 1) { arrowGlyph(cx + 6, top + 19, -1, on); arrowGlyph(cx + 28, top + 19, 1, on); }
      this.gemIcon(gem.item, cx + 13, top + 13, 12);
      arrow(cx + 37, top + 23);
      this.text(`${gemName(gem.item)}${gem.from === 'stash' ? ' (Lager)' : ''}`, cx + 49, top + 22, gem.from === 'stash' ? '#7ff3ff' : '#e0a6ff', 'left', 5);
      const gold = socketPlan(weapon, [gem.item], Infinity).cost;
      cost(top, `${gold} G`, gold <= this.player.gold ? '#ffd166' : '#ff4d6a');
    });
    card(3, 'Verkaufen', (top) => {
      if (!weapon) { this.text('Nichts zu verkaufen', cx + 6, top + 22, '#6a7190', 'left', 5); return; }
      const armed = this.sellArmed === weapon.uid;
      this.text(armed ? 'Nochmal Enter zum Verkaufen' : `${itemLabel(weapon)} an den Schmied`, cx + 6, top + 22, armed ? '#ff4d6a' : '#a9b0c8', 'left', 5);
      cost(top, `+${price} G`, '#9bff5c');
    });
    card(4, 'Gehen', () => undefined);
    if (this.toast.life > 0) this.text(this.toast.text, W / 2, y + h - 14, '#ffd166', 'center', 5);
    this.text('Pfeile oder Maus  Links/Rechts oder Rad: Waffe, Stein  Klick: ausführen', W / 2, y + h - 5, 'rgba(169,176,200,0.6)', 'center', 5);
  }

  /** What the workbench works on right now: the chosen item, its recipe and every material you own. */
  private benchOffer(): { list: BenchItem[]; owned: BenchItem | undefined; options: Recipe[]; recipe: Recipe | null; pool: Item[] } {
    const list = benchItems(this.bagItems(), this.stash, wornItems(this.equipment), this.activeItem());
    this.benchIndex = list.length ? Math.min(this.benchIndex, list.length - 1) : 0;
    const owned = list[this.benchIndex];
    const options = owned ? benchOptions(owned.item) : [];
    this.benchOption = options.length ? Math.min(this.benchOption, options.length - 1) : 0;
    return { list, owned, options, recipe: options[this.benchOption] ?? null, pool: [...this.bagItems(), ...this.stash] };
  }

  private updateWorkbench(): void {
    if (this.input.wasPressed('escape', 'tab', 'e', 'f')) { this.scene = 'explore'; return; }
    const { list, owned, options, recipe, pool } = this.benchOffer();
    const m = this.input.mouse, L = BENCH_LAYOUT;
    let side = this.input.wasPressed('arrowleft', 'a') ? -1 : this.input.wasPressed('arrowright', 'd') ? 1 : 0;
    if (m.wheel) side = m.wheel;
    if (m.clicked && inBox(L.panel, m.x, m.y)) side = m.x < L.panel.x + L.panel.w / 2 ? -1 : 1;
    if (side && list.length > 1) { this.benchIndex = moveSelection(this.benchIndex, side, list.length); this.benchOption = 0; this.audio.play('menu'); return; }
    // up and down or a click on a tab pick the recipe: next material or an armor set
    const step = this.input.wasPressed('arrowup', 'w') ? -1 : this.input.wasPressed('arrowdown', 's') ? 1 : 0;
    const tab = m.clicked ? options.findIndex((_, i) => inBox(L.tab(i), m.x, m.y)) : -1;
    if ((step || tab >= 0) && options.length > 1) { this.benchOption = tab >= 0 ? tab : moveSelection(this.benchOption, step, options.length); this.audio.play('menu'); return; }
    if (!this.input.wasPressed('enter', ' ') && !(m.clicked && inBox(L.button, m.x, m.y))) return;
    if (!owned) { this.say('Keine Waffe und keine Rüstung da'); return; }
    if (!recipe) { this.say('Schon Diamant: besser geht es nicht'); return; }
    if (!canCraft(recipe, pool, this.player.gold)) {
      this.say(missingFor(recipe, pool, this.player.gold).materials.length ? 'Zu wenig Material' : 'Zu wenig Gold');
      return;
    }
    for (const { item, take } of takePlan(recipe.materials, pool)) {
      item.count -= take;
      if (item.count > 0) continue;
      if (this.backpack.find(item.uid)) this.backpack.remove(item.uid);
      else this.stash = this.stash.filter((it) => it !== item);
    }
    this.player.gold -= recipe.gold;
    owned.item.tier = recipe.tier;
    if (recipe.set) owned.item.set = recipe.set;
    this.benchFlash = 1;
    this.audio.play('upgrade');
    this.effects.addShake(2);
    const p = this.player, colors = ['#fffbe0', recipe.set ? ARMOR_SETS[recipe.set].color : TIERS[recipe.tier].color, '#ffd166'];
    this.effects.glowBurst(p.x, p.y - 12, colors, 20);
    this.effects.emit(p.x, p.y - 14, 28, { colors, speed: 55, gravity: 100 });
    this.say(`${itemLabel(owned.item)} geschmiedet (-${recipe.gold} Gold)`);
    this.validateHands();
    this.save();
  }

  private renderWorkbench(): void {
    const c = this.ctx;
    const { list, owned, options, recipe, pool } = this.benchOffer();
    const x = 24, y = 24, w = W - 48, h = H - 48, L = BENCH_LAYOUT;
    c.fillStyle = 'rgba(12,8,6,0.94)'; c.fillRect(x, y, w, h);
    c.strokeStyle = '#c08a50'; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    c.strokeStyle = 'rgba(255,176,96,0.35)'; c.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
    this.pixels(workbenchPixels(this.time), x + 18, y + 18);
    this.text('WERKBANK', x + 32, y + 13, '#ffb060', 'left', 8);
    this.text(`${this.player.gold} Gold`, x + w - 8, y + 13, '#ffd166', 'right', 7);
    const P = L.panel;
    c.fillStyle = 'rgba(255,176,96,0.06)'; c.fillRect(P.x, P.y, P.w, P.h);
    c.strokeStyle = 'rgba(192,138,80,0.6)'; c.strokeRect(P.x + 0.5, P.y + 0.5, P.w - 1, P.h - 1);
    if (!owned) { this.text('Keine Waffe, keine Rüstung', P.x + P.w / 2, P.y + 50, '#6a7190', 'center', 5); return; }
    const item = owned.item, mid = P.x + P.w / 2;
    const where = { hand: 'IN DER HAND', worn: 'ANGEZOGEN', bag: 'IM RUCKSACK', stash: 'AUS DEM LAGER' }[owned.from];
    this.text(where, mid, P.y + 10, owned.from === 'stash' ? '#7ff3ff' : '#8a8fa8', 'center', 5);
    if (list.length > 1) {
      this.text(`${this.benchIndex + 1}/${list.length}`, mid, P.y + 19, '#6a7190', 'center', 5);
      c.fillStyle = '#ffb060';
      for (let k = 0; k < 4; k++) { c.fillRect(P.x + 8 + k, P.y + 43 - k, 1, 1 + 2 * k); c.fillRect(P.x + P.w - 9 - k, P.y + 43 - k, 1, 1 + 2 * k); }
    }
    // a soft glow in the color of the next material behind the item, and sparks after crafting
    const glow = recipe?.set ? ARMOR_SETS[recipe.set].color : recipe ? TIERS[recipe.tier].color : TIERS.diamond.color;
    c.globalAlpha = 0.06 + 0.03 * Math.sin(this.time * 3) + this.benchFlash * 0.2;
    c.fillStyle = glow;
    for (const r of [24, 17, 11]) { c.beginPath(); c.arc(mid, P.y + 44, r + this.benchFlash * 8, 0, Math.PI * 2); c.fill(); }
    c.globalAlpha = 1;
    this.drawIcon(item, mid - 18, P.y + 26, 36, 36, 0);
    if (this.benchFlash > 0) {
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2 + k, r = 10 + (1 - this.benchFlash) * 34;
        c.fillStyle = k % 3 ? (item.set ? ARMOR_SETS[item.set].color : TIERS[item.tier].color) : '#fffbe0';
        c.globalAlpha = this.benchFlash;
        c.fillRect(Math.round(mid + Math.cos(a) * r), Math.round(P.y + 44 + Math.sin(a) * r * 0.8), 2, 2);
      }
      c.globalAlpha = 1;
    }
    this.text(itemLabel(item), mid, P.y + 74, this.rarityColor(item), 'center', 6);
    const now = tierStat(item, item.tier);
    this.text(`${now.label} ${now.value}`, mid, P.y + 86, '#ffb3a0', 'center', 5);
    this.text(options.length > 1 ? '<> Teil  ^v Rezept' : 'Pfeile: wechseln', mid, P.y + P.h - 8, '#6a7190', 'center', 5);

    // right: from which material to which, the stat gain, every material with have/need, the gold, the button
    const rx = P.x + P.w + 8, rw = x + w - 8 - rx;
    if (!recipe) {
      this.text('Höchste Stufe erreicht', rx + rw / 2, P.y + 40, TIERS.diamond.color, 'center', 7);
      this.text('Diamant lässt sich nicht weiter schmieden.', rx + rw / 2, P.y + 56, '#8a8fa8', 'center', 5);
      return;
    }
    const cxm = rx + rw / 2;
    // tabs for the recipes of this item: the next material, then the armor sets
    if (options.length > 1) options.forEach((opt, i) => {
      const r = L.tab(i), on = i === this.benchOption;
      const color = opt.set ? ARMOR_SETS[opt.set].color : TIERS[opt.tier].color;
      c.fillStyle = on ? 'rgba(255,176,96,0.22)' : 'rgba(255,255,255,0.04)'; c.fillRect(r.x, r.y, r.w, r.h);
      c.strokeStyle = on ? color : 'rgba(192,138,80,0.4)'; c.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      this.text(opt.set ? ARMOR_SETS[opt.set].name : 'Stufe', r.x + r.w / 2, r.y + 8, on ? color : '#8a8fa8', 'center', 5);
    });
    const next = tierStat(item, recipe.tier, recipe.set ?? item.set);
    const gain = next.value > now.value;
    if (recipe.set) {
      // set recipe: the set name with the worn count, what all four pieces give and the armor of this piece
      const info = ARMOR_SETS[recipe.set], n = setCount(this.equipment, recipe.set);
      this.text(`${info.name}-Set  (${n}/4 angezogen)`, cxm, P.y + 9, info.color, 'center', 6);
      this.text(`4 Teile: ${info.text}`, cxm, P.y + 18, '#e8dcc0', 'center', 5);
      this.text(`${now.label} ${now.value} > ${next.value}${item.set ? `  (verliert ${ARMOR_SETS[item.set].name})` : ''}`, cxm, P.y + 27, gain ? '#9bff5c' : '#c9b870', 'center', 5);
    } else {
      this.text(TIERS[item.tier].name, cxm - 10, P.y + 11, TIERS[item.tier].color, 'right', 7);
      c.fillStyle = '#ffb060'; c.fillRect(cxm - 5, P.y + 7, 8, 2); c.fillRect(cxm + 1, P.y + 5, 2, 6); c.fillRect(cxm + 3, P.y + 6, 1, 4);
      this.text(TIERS[recipe.tier].name, cxm + 10, P.y + 11, TIERS[recipe.tier].color, 'left', 7);
      this.text(`${now.label} ${now.value} > ${next.value}${gain ? '' : '  (kaum Unterschied)'}`, cxm, P.y + 23, gain ? '#9bff5c' : '#c9b870', 'center', 5);
    }
    const have = materialCounts(pool);
    recipe.materials.forEach((need, i) => {
      const ly = P.y + 32 + i * 17, got = have[need.id] ?? 0, ok = got >= need.count;
      c.fillStyle = ok ? 'rgba(155,255,92,0.07)' : 'rgba(255,77,106,0.07)'; c.fillRect(rx, ly, rw, 16);
      this.drawIcon({ uid: -1, defId: need.id, tier: 'iron', rotation: 0, count: 1 }, rx + 3, ly + 2, 12, 12, 0);
      this.text(ITEMS[need.id].name, rx + 20, ly + 11, '#c9cfdd', 'left', 5);
      this.text(`${got}/${need.count}`, rx + rw - 4, ly + 11, ok ? '#9bff5c' : '#ff4d6a', 'right', 6);
    });
    const gy = P.y + 32 + recipe.materials.length * 17;
    this.text('Gold', rx + 20, gy + 11, '#c9cfdd', 'left', 5);
    this.text(`${recipe.gold} G`, rx + rw - 4, gy + 11, this.player.gold >= recipe.gold ? '#ffd166' : '#ff4d6a', 'right', 6);
    const B = L.button, ready = canCraft(recipe, pool, this.player.gold);
    const hover = inBox(B, this.input.mouse.x, this.input.mouse.y);
    const pulse = ready ? 0.18 + 0.08 * Math.sin(this.time * 5) : 0.04;
    c.fillStyle = ready ? `rgba(255,176,96,${pulse + (hover ? 0.1 : 0)})` : `rgba(255,255,255,${pulse})`; c.fillRect(B.x, B.y, B.w, B.h);
    c.strokeStyle = ready ? '#ffb060' : 'rgba(169,176,200,0.3)'; c.strokeRect(B.x + 0.5, B.y + 0.5, B.w - 1, B.h - 1);
    const action = recipe.set ? `Zum ${ARMOR_SETS[recipe.set].name}-Set machen` : `Zu ${TIERS[recipe.tier].name} schmieden`;
    this.text(ready ? `${action}  (Enter)` : 'Es fehlt noch etwas', B.x + B.w / 2, B.y + 12, ready ? '#ffffff' : '#8a8fa8', 'center', 6);
    if (this.toast.life > 0) this.text(this.toast.text, W / 2, y + h - 6, '#ffd166', 'center', 5);
  }

  private renderDead(): void {
    const c = this.ctx;
    c.fillStyle = 'rgba(30,0,6,0.8)'; c.fillRect(0, 0, W, H);
    this.text('DU BIST GEFALLEN', W / 2, H / 2 - 10, '#ff4d6a', 'center', 16);
    this.text('Dein Rucksack ist verloren.', W / 2, H / 2 + 14, '#ffb3c0', 'center');
    const hover = inBox(DEAD_BUTTON, this.input.mouse.x, this.input.mouse.y);
    c.fillStyle = hover ? 'rgba(255,77,106,0.25)' : 'rgba(255,255,255,0.06)'; c.fillRect(DEAD_BUTTON.x, DEAD_BUTTON.y, DEAD_BUTTON.w, DEAD_BUTTON.h);
    c.strokeStyle = hover ? '#ff4d6a' : 'rgba(255,179,192,0.4)'; c.strokeRect(DEAD_BUTTON.x + 0.5, DEAD_BUTTON.y + 0.5, DEAD_BUTTON.w - 1, DEAD_BUTTON.h - 1);
    this.text('Zu Hause aufwachen', W / 2, H / 2 + 32, '#ffffff', 'center');
    this.text('Enter oder Klick', W / 2, H / 2 + 50, 'rgba(255,179,192,0.6)', 'center', 5);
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

/** Pixel position of the foot of a crystal cluster. */
function crystalBase(cr: CrystalSpot): { x: number; y: number } {
  if (cr.mount === 'wall') return { x: cr.x * T + 8, y: cr.y * T + T + 1 };
  return { x: cr.x * T + 8 - cr.lean * 3, y: cr.y * T + 13 };
}

function hash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return Math.abs(h ^ (h >>> 16));
}

function shotColors(kind: Shot['kind']): string[] {
  if (kind === 'shock') return ['#ffffff', '#fff27a', '#7ff3ff', '#5b8cff'];
  if (kind === 'ice') return ['#ffffff', '#7ff3ff', '#2c8fbf'];
  if (kind === 'fire') return ['#fff2a8', '#ff8a3d', '#d0394a'];
  if (kind === 'arrow') return ['#ffffff', '#c9cfdd'];
  return ['#ffffff', '#b78aff'];
}

/** Points of a zigzag line from (x1, y1) to (x2, y2): visual only, so Math.random is fine here. */
function jagged(x1: number, y1: number, x2: number, y2: number, segments: number): Array<{ x: number; y: number }> {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
  const points = [{ x: x1, y: y1 }];
  for (let i = 1; i < segments; i++) {
    const k = i / segments, off = (Math.random() - 0.5) * Math.min(10, len * 0.3);
    points.push({ x: x1 + (x2 - x1) * k + nx * off, y: y1 + (y2 - y1) * k + ny * off });
  }
  points.push({ x: x2, y: y2 });
  return points;
}

function elementColor(element: string): string {
  return element === 'shock' ? '#fff27a' : element === 'fire' ? '#ff8a3d' : element === 'ice' ? '#7ff3ff' : element === 'poison' ? '#9bff5c' : '#ffd166';
}

/** The colour ramps of the worn materials, one per armor part of the knight. */
function tierRank(item: Item): number {
  return ['iron', 'silver', 'gold', 'diamond'].indexOf(item.tier);
}

