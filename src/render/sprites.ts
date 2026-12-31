/**
 * Sprite atlas for the 16×16 DungeonTileset II by 0x72 (CC0).
 * The tile list file describes every sprite as "name x y width height [frames]".
 * When the atlas is missing, simple built-in pixel sprites are drawn instead.
 */
import type { Ramp } from '../logic/items';
import { knightBands } from '../logic/equipment';
import { lowestRow, recolorBands, recolorMetal } from './recolor';

export type SpriteFrame = { x: number; y: number; w: number; h: number };
type Entry = { frames: SpriteFrame[] };

const entries = new Map<string, Entry>();
let atlas: HTMLImageElement | null = null;
const metalCache = new Map<string, HTMLCanvasElement>();

export async function loadAtlas(imageUrl: string, listUrl: string): Promise<boolean> {
  try {
    const [image, list] = await Promise.all([
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = imageUrl;
      }),
      fetch(listUrl).then((r) => (r.ok ? r.text() : Promise.reject(new Error('missing tile list')))),
    ]);
    parseTileList(list);
    atlas = image;
    metalCache.clear();
    return true;
  } catch {
    atlas = null;
    return false;
  }
}

export function parseTileList(text: string): void {
  for (const line of text.split(/\r?\n/)) {
    const parts = line.trim().split(/\s+/);
    if (parts.length < 5) continue;
    const [name, x, y, w, h, frames] = parts;
    const frame = { x: +x, y: +y, w: +w, h: +h };
    if ([frame.x, frame.y, frame.w, frame.h].some(Number.isNaN)) continue;
    const count = frames ? +frames : 1;
    const match = /^(.*)_f(\d+)$/.exec(name);
    if (match && count === 1) {
      const base = match[1];
      const entry = entries.get(base) ?? { frames: [] };
      entry.frames[+match[2]] = frame;
      entries.set(base, entry);
    } else {
      entries.set(name, { frames: Array.from({ length: count }, (_, i) => ({ ...frame, x: frame.x + i * frame.w })) });
    }
  }
  // some animations skip frame numbers (e.g. "zombie_anim_f10"), so remove the gaps
  for (const entry of entries.values()) entry.frames = entry.frames.filter(Boolean);
}

const tintCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;

/** Draws a sprite with a colour wash (used for silver, gold and diamond equipment). */
export function drawSpriteTinted(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, color: string, amount: number, frame = 0, flip = false, scale = 1, rotation = 0): void {
  const { w, h } = spriteSize(name);
  const size = Math.max(w, h) * scale + 4;
  if (!tintCanvas) return;
  tintCanvas.width = size;
  tintCanvas.height = size;
  const t = tintCanvas.getContext('2d')!;
  t.imageSmoothingEnabled = false;
  drawSprite(t, name, size / 2, size / 2 + (h * scale) / 2, frame, flip, scale);
  if (amount > 0) {
    t.globalCompositeOperation = 'source-atop';
    t.globalAlpha = amount;
    t.fillStyle = color;
    t.fillRect(0, 0, size, size);
  }
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y - (h * scale) / 2));
  ctx.rotate((rotation * Math.PI) / 2);
  ctx.drawImage(tintCanvas, -size / 2, -size / 2);
  ctx.restore();
}

/**
 * Draws a sprite with its metal repainted in material colours (helmets, armor, shields and the armored knight).
 * Rows above `split` get `top`, the rest `bottom`. Results are cached per frame and ramp.
 */
export function drawSpriteMetal(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, top: Ramp | null, bottom: Ramp | null, split: number, frame = 0, flip = false, scale = 1, rotation = 0): void {
  if (typeof document === 'undefined') return;
  const { w, h } = spriteSize(name);
  const count = (atlas && entries.get(name)?.frames.length) || 1;
  const index = Math.floor(frame) % count;
  const key = `${name}|${index}|${top}|${bottom}|${split}`;
  let canvas = metalCache.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const t = canvas.getContext('2d')!;
    drawSprite(t, name, w / 2, h, index);
    const image = t.getImageData(0, 0, w, h);
    recolorMetal(image.data, w, top, bottom, split);
    t.putImageData(image, 0, 0);
    metalCache.set(key, canvas);
  }
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y - (h * scale) / 2));
  ctx.rotate((rotation * Math.PI) / 2);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(canvas, (-w * scale) / 2, (-h * scale) / 2, w * scale, h * scale);
  ctx.restore();
}

/** Materials of the four armor parts as colour ramps (null keeps the knight's own metal there). */
export type KnightRamps = { helmet: Ramp | null; body: Ramp | null; legs: Ramp | null; boots: Ramp | null };

/**
 * Draws the knight with every worn armor part repainted in its material: head, body, legs and feet.
 * The bands are measured from the feet of each frame, so they stay in place while he runs.
 */
export function drawKnightMetal(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, ramps: KnightRamps, frame = 0, flip = false, scale = 1): void {
  if (typeof document === 'undefined') return;
  const { w, h } = spriteSize(name);
  const count = (atlas && entries.get(name)?.frames.length) || 1;
  const index = Math.floor(frame) % count;
  const key = `knight|${name}|${index}|${ramps.helmet}|${ramps.body}|${ramps.legs}|${ramps.boots}`;
  let canvas = metalCache.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const t = canvas.getContext('2d')!;
    drawSprite(t, name, w / 2, h, index);
    const image = t.getImageData(0, 0, w, h);
    const rows = knightBands(lowestRow(image.data, w));
    recolorBands(image.data, w, [
      { from: 0, ramp: ramps.helmet },
      { from: rows.body, ramp: ramps.body },
      { from: rows.legs, ramp: ramps.legs },
      { from: rows.boots, ramp: ramps.boots },
    ]);
    t.putImageData(image, 0, 0);
    metalCache.set(key, canvas);
  }
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(canvas, Math.round((-w * scale) / 2), -h * scale, w * scale, h * scale);
  ctx.restore();
}

export function hasSprite(name: string): boolean {
  return !!atlas && entries.has(name);
}

export function spriteSize(name: string): { w: number; h: number } {
  const entry = entries.get(name);
  if (atlas && entry) return { w: entry.frames[0].w, h: entry.frames[0].h };
  const fallback = FALLBACK[name] ?? FALLBACK[fallbackKey(name)];
  return fallback ? { w: fallback[0].length, h: fallback.length } : { w: 16, h: 16 };
}

/** Draws a sprite with its bottom-centre at (x, y). frame cycles through the animation. */
export function drawSprite(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, frame = 0, flip = false, scale = 1): void {
  const entry = entries.get(name);
  if (atlas && entry) {
    const f = entry.frames[Math.floor(frame) % entry.frames.length] ?? entry.frames[0];
    const w = f.w * scale, h = f.h * scale;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(atlas, f.x, f.y, f.w, f.h, Math.round(-w / 2), Math.round(-h), w, h);
    ctx.restore();
    return;
  }
  drawFallback(ctx, name, x, y, flip, scale);
}

/** Draws a sprite into a box (used for item icons). */
export function drawSpriteInBox(ctx: CanvasRenderingContext2D, name: string, bx: number, by: number, bw: number, bh: number, frame = 0): void {
  const { w, h } = spriteSize(name);
  const scale = Math.max(1, Math.floor(Math.min(bw / w, bh / h)));
  drawSprite(ctx, name, bx + bw / 2, by + (bh + h * scale) / 2, frame, false, scale);
}

// ---------- built-in fallback sprites (used until the real atlas is loaded) ----------
const PAL: Record<string, string> = {
  k: '#16121f', w: '#f4f1ff', s: '#a9b0c8', S: '#6a7190', b: '#4f86e8', B: '#2c4f9e', p: '#f2c6a0', n: '#8b5a3c', N: '#5a3a26',
  g: '#6be07a', G: '#2f8a3e', h: '#c4ffcc', r: '#d0394a', R: '#7a1f28', y: '#ffd166', Y: '#c9962e', o: '#7c9a52', O: '#4a6630', c: '#7ff3ff', v: '#b78aff',
};
const FALLBACK: Record<string, string[]> = {
  hero: ['....kkkk....', '...kssssk...', '..kswwwwsk..', '..ksSkkSsk..', '..kssssssk..', '...kkkkkk...', '..kbbBBbbk..', '.kpkbBBbkpk.', '.kpkbbbbkpk.', '..kkBkkBkk..', '...kNk.kNk..', '...kk...kk..'],
  slime: ['....kkkkk...', '..kkgggggkk.', '.kghhgggggk.', 'kggwkggwkggk', 'kggkkggkkggk', 'kggggggggggk', 'kGgggggggGgk', '.kkkkkkkkkk.'],
  skelet: ['...kkkkk..', '..kwwwwwk.', '..kwkwkwk.', '..kwwwwwk.', '...kwkwk..', '..kkwwwkk.', '.kw.kwk.wk', '...kwwwk..', '...kw.wk..', '..kw...wk.'],
  zombie: ['...kkkk...', '..koooOk..', '..kokoko..', '..koooOk..', '...kkkk...', '.kOOooOOk.', 'koOkooOkok', '..kOooOk..', '..kok.kok.', '..kk...kk.'],
  orc_warrior: ['....kkkkkk....', '...kooooook...', '..koowoowook..', '..kookookook..', '..kooowwooook.', '...kkookkkk...', '.kkNNNNNNNNkk.', 'koNNNnnnnNNNok', 'koNkNnnnNkNNok', 'kok.kNNNNk.kok', '....kNk.kNk...', '....kk...kk...'],
  chest: ['.kkkkkkkkkk.', 'knnnnnnnnnnk', 'kNNNNyyNNNNk', 'kkkkkyykkkkk', 'knnnnnnnnnnk', 'knnnnnnnnnnk', 'kNNNNNNNNNNk', 'kkkkkkkkkkkk'],
  chest_open: ['kkkkkkkkkkkk', 'kNNNNNNNNNNk', 'kkkkkkkkkkkk', 'kyyyyyyyyyyk', 'knnnnnnnnnnk', 'knnnnnnnnnnk', 'kNNNNNNNNNNk', 'kkkkkkkkkkkk'],
  checkpoint: ['.kkkkkkkkkk.', 'kccccccccccck', 'kbbbbccbbbbk', 'kkkkkcckkkkk', 'kbbbbbbbbbbk', 'kbbbbbbbbbbk', 'kBBBBBBBBBBk', 'kkkkkkkkkkkk'],
  stairs: ['kkkkkkkkkkkkkkkk', 'kSSSSSSSSSSSSSSk', 'kkkkkkkkkkkkkkkk', 'k.kSSSSSSSSSSSSk', 'k.kkkkkkkkkkkkkk', 'k...kSSSSSSSSSSk', 'k...kkkkkkkkkkkk', 'k.....kSSSSSSSSk', 'kkkkkkkkkkkkkkkk'],
  sword: ['....w', '...ws', '..ws.', 'kws..', '.nk..'],
  staff: ['..r', '.n.', 'n..'],
  // handmade: a forked silver head holding a crackling yellow crystal on a wooden shaft with golden bands
  weapon_lightning_staff: ['.kk.....kk.', 'ksk..k..ksk', 'ksk.kwk.ksk', 'kSkkwyykkSk', 'kSkwyyyYkSk', 'kSkcyyyYkSk', '.kSkyyYkSk.', '.kSSkYkSSk.', '..kSSkSSk..', '...kYyyYk..', '....kNnk...', '....kNnk...', '....kNnk...', '....kNnk...', '....kNnk...', '....kNnk...', '....kNnk...', '....kNnk...', '....kNnk...', '...kYyyYk..', '....kNnk...', '....kNnk...', '....kNnk...', '....kNnk...', '....kNnk...', '....kNnk...', '....kNnk...', '....kNnk...', '...kYyyYk..', '....kkkk...'],
  // handmade: a tall yew longbow with golden tips and a green grip wrap, relaxed and with the string pulled back
  weapon_longbow: ['..kk.........', '.kyYk........', '.pkyYk.......', '.p.knNk......', '.p..knNk.....', '.p..knNk.....', '.p..knNk.....', '.p...knNk....', '.p...knNk....', '.p...knNk....', '.p....knNk...', '.p....knNk...', '.p....kyNk...', '.p....kgGk...', '.p....kgGk...', '.p....kgGk...', '.p....kgGk...', '.p....kgGk...', '.p....kyNk...', '.p....knNk...', '.p....knNk...', '.p....knNk...', '.p...knNk....', '.p...knNk....', '.p...knNk....', '.p..knNk.....', '.p..knNk.....', '.p..knNk.....', '.p.knNk......', '.pkyYk.......', '.pyYk........', '..kk.........'],
  weapon_longbow_drawn: ['....kk.......', '...pyYkk.....', '...pkkyYk....', '...p..knNk...', '..p...knNk...', '..p....knNk..', '..p....knNk..', '..p.....knNk.', '..p.....knNk.', '.p......knNk.', '.p......knNk.', '.p.......knNk', '.p.......kyNk', '.p.......kgGk', 'p........kgGk', 'p........kgGk', 'p........kgGk', 'p........kgGk', '.p.......kyNk', '.p.......knNk', '.p.......knNk', '.p......knNk.', '.p......knNk.', '..p.....knNk.', '..p.....knNk.', '..p....knNk..', '..p....knNk..', '..p...knNk...', '...p..knNk...', '...pkkyYk....', '...pyYkk.....', '....kk.......'],
  bow: ['.nn.', 'n..w', 'n..w', '.nn.'],
  shield: ['..kkkkkkkk..', '.kssssssssk.', 'ksbbbbbbbbsk', 'ksbbbyybbbsk', 'ksbbyyyybbsk', 'ksbbbyybbbsk', 'ksbbbyybbbsk', 'ksbbbbbbbbsk', '.ksbbbbbbsk.', '.ksbbbbbbsk.', '..ksbbbbsk..', '...ksbbsk...', '....kssk....', '.....kk.....'],
  helmet: ['...kkkkkk...', '..kssssssk..', '.ksswwsssSk.', '.ksssssssSSk', 'kssssssssSSk', 'kskkkkkkkkSk', 'kSkSkSSkSkSk', 'kSkSkSSkSkSk', 'kSSkkkkkkSSk', '.kk......kk.'],
  // handmade: greaves with a hip plate, shining shins and golden knee rivets
  legs: ['.kkkkkkkkkk.', 'kSsswwsssSSk', 'kSsssyysssSk', '.kkkkkkkkkk.', '.kswSk.kswSk', '.kswSk.kswSk', '.kyYSk.kyYSk', '.kswSk.kswSk', '.kswSk.kswSk', '.kssSk.kssSk', '.kSSSk.kSSSk', '.kkkkk.kkkkk'],
  // handmade: a pair of metal boots with a golden strap and a pointed toe
  boots: ['kkkk....kkkk...', 'kwsk....kwsk...', 'kwsk....kwsk...', 'kyYk....kyYk...', 'kwsk....kwsk...', 'kwsskk..kwsskk.', 'kwsssSk.kwsssSk', 'kSSSSSk.kSSSSSk', 'kkkkkkk.kkkkkkk'],
  armor: ['.kkk....kkk.', 'kSssk..ksssk', 'kSsssskssssk', '.kSssssssSk.', '.kSsyyyysSk.', '.kSssyyssSk.', '.kSsssssssk.', '.kSsssssssk.', '.kSSssssSSk.', '..kkkkkkkk..'],
  potion: ['.kk.', '.ww.', 'krrk', 'krrk', '.kk.'],
  gem: ['..kkkk..', '.kwwgGk.', 'kwwggGGk', 'kwgggGGk', 'kggggGGk', '.kgGGGk.', '..kGGk..', '...kk...'],
  // handmade monster materials (#29), 8×8 like the gems
  mat_slime_gel: ['...kk...', '..khgk..', '.khwggk.', 'khhgggGk', 'kggggGGk', 'kgGgggGk', '.kkGGkk.', '...kk...'],
  mat_bone: ['.kk.....', 'kwwk....', 'kwwsk...', '.kswsk..', '..kswsk.', '...kswwk', '....kwwk', '.....kk.'],
  mat_rotten_flesh: ['..kkkk..', '.krrRRk.', 'krroRRRk', 'krrrrOok', 'kRoRrrrk', 'kRRrrwwk', '.kRRkwsk', '..kk.kk.'],
  mat_pumpkin_seeds: ['.kk.....', 'kpwk.kk.', 'kppkkpwk', '.kk.kppk', '.kk..kk.', 'kpwk....', 'kppk....', '.kk.....'],
  mat_orc_tooth: ['.kkkkk..', 'kwwwssk.', 'kwwwsSk.', '.kwwsSk.', '.kwwsk..', '..kwSk..', '..kwk...', '...k....'],
  mat_orc_horn: ['......kk', '.....kwk', '....kwpk', '...kppnk', '..kpnnk.', '.kpnNk..', 'knnNNk..', 'kkkkk...'],
  arrow: ['...w', '..n.', '.n..', 'y...'],
  backpack: ['....kkkk....', '...kN..Nk...', '..kkkkkkkk..', '.knnwnnnnnk.', 'knnwnnnnnnnk', 'knNnnnnnnNnk', 'kNNkkyykkNNk', 'kNkNnYYnNkNk', 'kNkNnnnnNkNk', 'kNkNNNNNNkNk', 'kNkkkkkkkkNk', 'kNNNNNNNNNNk', '.kkkkkkkkkk.'],
};

function fallbackKey(name: string): string {
  if (name.startsWith('chest_open')) return 'chest_open';
  if (name.includes('staff')) return 'staff';
  if (name.includes('bow')) return 'bow';
  if (name.includes('arrow')) return 'arrow';
  if (name.startsWith('weapon')) return 'sword';
  if (name.startsWith('flask')) return 'potion';
  if (name.startsWith('gem')) return 'gem';
  if (name.includes('knight') || name.includes('hero')) return 'hero';
  return name;
}

function drawFallback(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, flip: boolean, scale: number): void {
  const rows = FALLBACK[name] ?? FALLBACK[fallbackKey(name)] ?? FALLBACK.gem;
  const w = rows[0].length, h = rows.length;
  const gem = name.includes('ruby') ? ['#ff4d6a', '#a01a3a'] : name.includes('sapphire') ? ['#5bb8ff', '#1f4fa0'] : name.includes('emerald') ? ['#4dff8a', '#14864a'] : name.includes('topaz') ? ['#ffd166', '#b07a12'] : null;
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    const color = gem && ch === 'g' ? gem[0] : gem && ch === 'G' ? gem[1] : PAL[ch];
    if (!color) return;
    ctx.fillStyle = color;
    const px = flip ? w - 1 - i : i;
    ctx.fillRect(Math.round(x - (w * scale) / 2 + px * scale), Math.round(y - h * scale + j * scale), scale, scale);
  }));
}
