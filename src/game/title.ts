import { MENU_LABELS, titleRows, type MenuEntry } from '../logic/menu';
/**
 * The title screen: neon ruin letters with glow, flicker, cracks and a light sweep, glowing
 * crystals, torches, fairy dust and embers.
 */
import { drawSprite } from '../render/sprites';
import { GOAL_FLOOR, LEGEND_RECORD, gaugeX } from '../logic/quest';
import { drawDepthGauge } from './depth-gauge';
import { hexToRgba, type Lighting, type Light } from '../render/effects';
import { CRYSTALS, NEON, letterFlicker, stylizeMask, type CrystalRamp, type NeonPalette } from '../render/neon';
import { art, FLOOR_TILES } from './art';

const FONT = '"Press Start 2P", monospace';
const PAD = 5;
const GLOW = 12;

type Letter = { face: HTMLCanvasElement; glow: HTMLCanvasElement; x: number };
type Word = {
  text: string; size: number; x: number; y: number; palette: NeonPalette; broken: number;
  face: HTMLCanvasElement; letters: Letter[]; lit: Array<[number, number]>;
};
type Mote = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; ember: boolean; phase: number };
type Glint = { word: Word; x: number; y: number; life: number };

const DUST = ['#7ff3ff', '#e8ffff', '#ff4d6a', '#ffd0dc', '#9bff5c', '#ffd166', '#ffffff'];
const EMBER = ['#fff2a8', '#ffb347', '#ff5a2a', '#b0183f'];

function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

/** A pixel art crystal shard growing up from (x, y): dark outline, shadow face, lit face, bright core. */
export function drawCrystal(c: CanvasRenderingContext2D, x: number, y: number, height: number, width: number, tilt: number, ramp: CrystalRamp, shine = 0): void {
  const half = Math.floor(width / 2);
  for (let row = 0; row < height; row++) {
    const fromTop = row;
    const hw = Math.min(half, Math.floor(fromTop / 1.5));
    const cx = Math.round(x + tilt * (height - row));
    const py = Math.round(y - height + row);
    c.fillStyle = ramp[0]; c.fillRect(cx - hw - 1, py, hw * 2 + 3, 1);
    c.fillStyle = ramp[2]; c.fillRect(cx - hw, py, hw + 1, 1);
    c.fillStyle = ramp[1]; c.fillRect(cx + 1, py, hw, 1);
    if (row > 1 && row < height * 0.7) { c.fillStyle = ramp[3]; c.fillRect(cx - Math.max(0, hw - 1), py, 1, 1); }
  }
  const tipX = Math.round(x + tilt * height);
  c.fillStyle = ramp[0]; c.fillRect(tipX, Math.round(y - height - 1), 1, 1);
  if (shine > 0.6) {
    c.globalAlpha = (shine - 0.6) / 0.4;
    c.fillStyle = '#ffffff'; c.fillRect(tipX, Math.round(y - height), 1, 2);
    c.globalAlpha = 1;
  }
}

type Cluster = { x: number; y: number; ramp: CrystalRamp; glow: string; shards: Array<[number, number, number, number]> };

export class TitleScreen {
  private words: Word[] | null = null;
  private motes: Mote[] = [];
  private glints: Glint[] = [];
  private sweep = canvas(1, 1);
  private clusters: Cluster[] = [
    { x: 34, y: 218, ramp: CRYSTALS.crystal, glow: '#3fd8ff', shards: [[-14, 24, 7, -0.35], [13, 26, 7, 0.28], [0, 40, 9, -0.08], [-26, 13, 5, -0.55], [24, 14, 5, 0.5]] },
    { x: 350, y: 218, ramp: CRYSTALS.ruby, glow: '#ff2d55', shards: [[13, 25, 7, 0.35], [-13, 27, 7, -0.28], [0, 38, 9, 0.08], [26, 12, 5, 0.55], [-24, 15, 5, -0.5]] },
    { x: 116, y: 66, ramp: CRYSTALS.toxic, glow: '#7dff3a', shards: [[0, 12, 5, -0.1], [-6, 7, 3, -0.4], [5, 8, 3, 0.35]] },
    { x: 268, y: 66, ramp: CRYSTALS.toxic, glow: '#7dff3a', shards: [[0, 11, 5, 0.1], [6, 7, 3, 0.4], [-5, 8, 3, -0.35]] },
  ];

  constructor(private width: number, private height: number) {}

  private build(): Word[] {
    const W = this.width;
    const make = (text: string, size: number, y: number, palette: NeonPalette, broken: number, seed: number): Word => {
      const tw = text.length * size, th = size + 4;
      const w = tw + PAD * 2, h = th + PAD * 2;
      const mask = canvas(w, h);
      const mc = mask.getContext('2d')!;
      mc.font = `${size}px ${FONT}`;
      mc.textBaseline = 'top';
      mc.fillStyle = '#fff';
      mc.fillText(text, PAD, PAD);
      const data = mc.getImageData(0, 0, w, h).data;
      const bits = new Uint8Array(w * h);
      let top = h, bottom = 0;
      for (let i = 0; i < w * h; i++) if (data[i * 4 + 3] > 127) { bits[i] = 1; const yy = Math.floor(i / w); top = Math.min(top, yy); bottom = Math.max(bottom, yy); }
      const styled = stylizeMask(bits, w, h, palette, seed, top, bottom - top + 1, size >= 16);
      const face = canvas(w, h);
      const fc = face.getContext('2d')!;
      const img = fc.createImageData(w, h);
      img.data.set(styled.pixels);
      fc.putImageData(img, 0, 0);
      const letters: Letter[] = [];
      for (let i = 0; i < text.length; i++) {
        if (text[i] === ' ') continue;
        const lx = PAD + i * size - 1, lw = size;
        const lf = canvas(lw, h);
        lf.getContext('2d')!.drawImage(face, lx, 0, lw, h, 0, 0, lw, h);
        // glow: the letter shape in the glow color, softly blurred
        const shape = canvas(lw, h);
        const sc = shape.getContext('2d')!;
        sc.drawImage(mask, lx, 0, lw, h, 0, 0, lw, h);
        sc.globalCompositeOperation = 'source-in';
        sc.fillStyle = palette.glow; sc.fillRect(0, 0, lw, h);
        const glow = canvas(lw + GLOW * 2, h + GLOW * 2);
        const gc = glow.getContext('2d')!;
        if (typeof (gc as { filter?: unknown }).filter === 'string') {
          gc.filter = 'blur(6px)';
          gc.drawImage(shape, GLOW, GLOW);
          gc.filter = 'blur(2px)';
          gc.drawImage(shape, GLOW, GLOW);
          gc.drawImage(shape, GLOW, GLOW);
          gc.filter = 'none';
        } else {
          gc.globalAlpha = 0.12;
          for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (dx * dx + dy * dy <= 10) gc.drawImage(shape, GLOW + dx, GLOW + dy);
        }
        letters.push({ face: lf, glow, x: lx });
      }
      return { text, size, x: Math.round(W / 2 - w / 2), y, palette, broken, face, letters, lit: styled.lit };
    };
    return [
      make('DUNGEON', 24, 26, NEON.crystal, 4, 11),
      make('in a', 8, 64, NEON.toxic, -1, 23),
      make('BACKPACK', 24, 78, NEON.ruby, 1, 37),
    ];
  }

  update(dt: number): void {
    const W = this.width, H = this.height;
    // fairy dust drifting through the light, embers rising from the crystals and torches
    if (this.motes.filter((m) => !m.ember).length < 70 && Math.random() < 0.6) {
      const max = 4 + Math.random() * 5;
      this.motes.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 8, vy: -2 - Math.random() * 5, life: max, max, color: DUST[Math.floor(Math.random() * DUST.length)], ember: false, phase: Math.random() * 7 });
    }
    if (Math.random() < 0.35) {
      const src = [[34, 196], [350, 196], [48, 52], [W - 48, 52]][Math.floor(Math.random() * 4)];
      const max = 1.6 + Math.random() * 1.6;
      this.motes.push({ x: src[0] + (Math.random() - 0.5) * 24, y: src[1], vx: (Math.random() - 0.5) * 6, vy: -14 - Math.random() * 14, life: max, max, color: '', ember: true, phase: Math.random() * 7 });
    }
    for (const m of this.motes) {
      m.life -= dt;
      m.phase += dt;
      m.x += (m.vx + Math.sin(m.phase * (m.ember ? 4 : 1.3)) * (m.ember ? 8 : 4)) * dt;
      m.y += m.vy * dt;
    }
    this.motes = this.motes.filter((m) => m.life > 0 && m.y > -4);
    // glints sparkle on the lit letters
    if (this.words && Math.random() < 0.07) {
      const word = Math.random() < 0.5 ? this.words[0] : this.words[2];
      const [x, y] = word.lit[Math.floor(Math.random() * word.lit.length)];
      this.glints.push({ word, x, y, life: 0.5 });
    }
    for (const g of this.glints) g.life -= dt;
    this.glints = this.glints.filter((g) => g.life > 0);
  }

  render(c: CanvasRenderingContext2D, lighting: Lighting, time: number, menu: MenuEntry[], selected: number, drawTorch: (x: number, y: number) => void, bestFloor = 0): void {
    const W = this.width, H = this.height;
    if (!this.words) this.words = this.build();
    // ruin wall and floor
    for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16) drawSprite(c, y < 64 ? 'wall_mid' : FLOOR_TILES[(x * 7 + y * 3) % 10 < 7 ? 0 : 1], x + 8, y + 16);
    drawSprite(c, 'wall_banner_blue', 88, 48);
    drawSprite(c, 'wall_banner_red', W - 88, 48);
    const torches = [{ x: 48, y: 54 }, { x: W - 48, y: 54 }];
    for (const t of torches) drawTorch(t.x, t.y);
    // characters with soft shadows
    for (const sx of [W / 2 - 30, W / 2 + 30]) { c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.ellipse(sx, 172, 11, 3, 0, 0, Math.PI * 2); c.fill(); }
    drawSprite(c, art('heroIdle'), W / 2 - 30, 172, time * 6, false, 2);
    drawSprite(c, art('slimeIdle'), W / 2 + 30, 172, time * 6, true, 2);

    const pulse = 0.5 + 0.5 * Math.sin(time * 1.6);
    const lights: Light[] = [
      ...torches.map((t) => ({ x: t.x, y: t.y, radius: 90, color: '#ff8a3d', strength: 1, flicker: 0.35 })),
      ...this.clusters.map((cl) => ({ x: cl.x, y: cl.y - 14, radius: cl.y > 100 ? 100 + pulse * 14 : 46 + pulse * 6, color: cl.glow, strength: 1.3 + pulse * 0.4 })),
      { x: W / 2, y: 48, radius: 120, color: '#3fd8ff', strength: 0.5 + pulse * 0.3 },
      { x: W / 2, y: 98, radius: 120, color: '#ff2d55', strength: 0.45 + pulse * 0.3 },
      { x: W / 2, y: 160, radius: 60, color: '#ffe3b0', strength: 0.4 },
    ];
    lighting.render(c, lights, time, 0.94);
    // vignette, then everything that shines by itself
    const v = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(2,1,6,0.75)');
    c.fillStyle = v; c.fillRect(0, 0, W, H);
    // crystals glow by themselves, so they are drawn on top of the darkness
    for (const cl of this.clusters) {
      const big = cl.y > 100;
      const g = c.createRadialGradient(cl.x, cl.y - 10, 0, cl.x, cl.y - 10, big ? 40 : 18);
      g.addColorStop(0, hexToRgba(cl.glow, 0.35 + pulse * 0.2));
      g.addColorStop(1, hexToRgba(cl.glow, 0));
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = g; c.fillRect(cl.x - 40, cl.y - 50, 80, 80);
      c.globalCompositeOperation = 'source-over';
      for (const [dx, h, w, tilt] of cl.shards) drawCrystal(c, cl.x + dx, cl.y, h, w, tilt, cl.ramp, 0.5 + 0.5 * Math.sin(time * 2 + dx));
    }
    this.drawMotes(c, time);
    for (const word of this.words) this.drawWord(c, word, time, pulse);
    this.drawGlints(c);
    // the main quest: goal floor 100, the legendary record 55 and the player's deepest floor
    const gx = W / 2 - 108, gw = 210;
    drawDepthGauge(c, gx, 18, gw, bestFloor, null, time);
    text(c, bestFloor ? `Du: Etage ${bestFloor}` : 'Du: noch nie unten', gx - 2, 10, '#7ff3ff', 5, 'left');
    text(c, `Rekord: ${LEGEND_RECORD}`, gaugeX(LEGEND_RECORD, gx, gw), 10, '#ffd166', 5);
    text(c, `Ziel: ${GOAL_FLOOR}`, gx + gw + 10, 10, '#ff6b88', 5, 'right');
    // menu
    // menu: arrow keys or W/S move the blinking arrows, Enter starts the selected entry
    const blink = 0.5 + 0.5 * Math.sin(time * 4);
    const arrow = Math.round(blink * 3);
    const { top, step } = titleRows(menu.length);
    menu.forEach((entry, i) => {
      const y = top + i * step;
      const on = i === selected;
      text(c, MENU_LABELS[entry], W / 2, y, on ? (blink > 0.5 ? '#ffffff' : '#ffd166') : '#6a7190', 8);
      if (on) { text(c, '>', W / 2 - 70 - arrow, y, '#ffd166', 8); text(c, '<', W / 2 + 70 + arrow, y, '#ffd166', 8); }
    });
    if (menu.length > 1) text(c, 'Pfeile oder Maus wählen  Enter oder Klick', W / 2, 211, 'rgba(169,176,200,0.6)', 5);
  }

  private drawWord(c: CanvasRenderingContext2D, word: Word, time: number, pulse: number): void {
    const y = word.y + Math.round(Math.sin(time * 1.2) * 1.5);
    word.letters.forEach((letter, i) => {
      const b = letterFlicker(i, time, i === word.broken);
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.imageSmoothingEnabled = true;
      c.globalAlpha = (0.55 + 0.45 * pulse) * (b < 1 ? 0.15 : 1);
      c.drawImage(letter.glow, word.x + letter.x - GLOW, y - GLOW);
      c.drawImage(letter.glow, word.x + letter.x - GLOW, y - GLOW);
      c.restore();
      c.globalAlpha = b < 1 ? 0.55 : 1;
      c.drawImage(letter.face, word.x + letter.x, y);
      c.globalAlpha = 1;
    });
    // a light sweep runs over the big words every few seconds
    if (word.size < 16) return;
    const period = 5.5, t = ((time + (word.palette === NEON.ruby ? 0.35 : 0)) % period) / 0.9;
    if (t > 1) return;
    const fw = word.face.width, fh = word.face.height;
    if (this.sweep.width !== fw || this.sweep.height !== fh) { this.sweep.width = fw; this.sweep.height = fh; }
    const sc = this.sweep.getContext('2d')!;
    sc.globalCompositeOperation = 'source-over';
    sc.clearRect(0, 0, fw, fh);
    sc.drawImage(word.face, 0, 0);
    sc.globalCompositeOperation = 'source-in';
    const bx = -30 + t * (fw + 60);
    const g = sc.createLinearGradient(bx - 14, 0, bx + 14, fh);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    sc.fillStyle = g; sc.fillRect(0, 0, fw, fh);
    c.globalCompositeOperation = 'lighter';
    c.drawImage(this.sweep, word.x, y);
    c.globalCompositeOperation = 'source-over';
  }

  private drawGlints(c: CanvasRenderingContext2D): void {
    for (const g of this.glints) {
      const k = Math.sin((g.life / 0.5) * Math.PI);
      const x = g.word.x + g.x, y = g.word.y + g.y;
      const arm = Math.round(1 + k * 3);
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = hexToRgba(g.word.palette.glow, 0.5 * k);
      c.fillRect(x - arm, y, arm * 2 + 1, 1);
      c.fillRect(x, y - arm, 1, arm * 2 + 1);
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = `rgba(255,255,255,${k})`;
      c.fillRect(x - 1, y, 3, 1);
      c.fillRect(x, y - 1, 1, 3);
    }
  }

  private drawMotes(c: CanvasRenderingContext2D, time: number): void {
    c.globalCompositeOperation = 'lighter';
    for (const m of this.motes) {
      const k = Math.max(0, Math.min(1, m.life / m.max));
      const x = Math.round(m.x), y = Math.round(m.y);
      if (m.ember) {
        const color = EMBER[Math.min(EMBER.length - 1, Math.floor((1 - k) * EMBER.length))];
        c.fillStyle = hexToRgba(color, Math.min(1, k * 2));
        c.fillRect(x, y, 1, 1);
        c.fillStyle = hexToRgba(color, Math.min(0.3, k));
        c.fillRect(x - 1, y - 1, 3, 3);
        continue;
      }
      const twinkle = 0.5 + 0.5 * Math.sin(time * 5 + m.phase * 3);
      const a = Math.sin(k * Math.PI) * (0.35 + 0.65 * twinkle);
      c.fillStyle = hexToRgba(m.color, a * 0.25);
      c.fillRect(x - 1, y - 1, 3, 3);
      c.fillStyle = hexToRgba(m.color, a);
      c.fillRect(x, y, 1, 1);
      if (twinkle > 0.92) { c.fillStyle = hexToRgba('#ffffff', a); c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); }
    }
    c.globalCompositeOperation = 'source-over';
  }
}

function text(c: CanvasRenderingContext2D, value: string, x: number, y: number, color: string, size: number, align: CanvasTextAlign = 'center'): void {
  c.font = `${size}px ${FONT}`;
  c.textAlign = align;
  c.fillStyle = 'rgba(0,0,0,0.85)';
  c.fillText(value, Math.round(x) + 1, Math.round(y) + 1);
  c.fillStyle = color;
  c.fillText(value, Math.round(x), Math.round(y));
  c.textAlign = 'left';
}
