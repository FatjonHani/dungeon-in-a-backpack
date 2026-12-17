/** Particles, floating numbers, screen shake and lights. */
export type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; colors: string[]; gravity: number; size: number };
export type FloatText = { x: number; y: number; text: string; color: string; life: number };
export type Light = { x: number; y: number; radius: number; color: string; strength: number; flicker?: number; bloom?: number };

export class Effects {
  particles: Particle[] = [];
  texts: FloatText[] = [];
  shake = 0;
  flash = 0;

  emit(x: number, y: number, count: number, opts: Partial<Particle> & { spread?: number; speed?: number } = {}): void {
    const spread = opts.spread ?? Math.PI * 2;
    const speed = opts.speed ?? 30;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * spread;
      const v = speed * (0.4 + Math.random() * 0.8);
      const max = (opts.max ?? 0.8) * (0.6 + Math.random() * 0.6);
      this.particles.push({
        x: x + (Math.random() - 0.5) * 4,
        y: y + (Math.random() - 0.5) * 4,
        vx: Math.cos(angle) * v + (opts.vx ?? 0),
        vy: Math.sin(angle) * v + (opts.vy ?? 0),
        life: max,
        max,
        colors: opts.colors ?? ['#fff2a8', '#ffb347', '#ff5a2a'],
        gravity: opts.gravity ?? 0,
        size: opts.size ?? 1,
      });
    }
  }

  text(x: number, y: number, text: string, color: string): void {
    this.texts.push({ x, y, text, color, life: 1 });
  }

  addShake(amount: number): void {
    this.shake = Math.min(6, this.shake + amount);
  }

  update(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const t of this.texts) { t.life -= dt; t.y -= 18 * dt; }
    this.texts = this.texts.filter((t) => t.life > 0);
    this.shake = Math.max(0, this.shake - dt * 18);
    this.flash = Math.max(0, this.flash - dt * 3);
  }

  shakeOffset(): { x: number; y: number } {
    if (this.shake <= 0) return { x: 0, y: 0 };
    return { x: Math.round((Math.random() - 0.5) * this.shake * 2), y: Math.round((Math.random() - 0.5) * this.shake * 2) };
  }

  drawParticles(ctx: CanvasRenderingContext2D, ox = 0, oy = 0): void {
    for (const p of this.particles) {
      const k = p.life / p.max;
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.fillStyle = p.colors[Math.min(p.colors.length - 1, Math.floor((1 - k) * p.colors.length))];
      ctx.fillRect(Math.round(p.x - ox), Math.round(p.y - oy), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  drawTexts(ctx: CanvasRenderingContext2D, ox = 0, oy = 0): void {
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      ctx.globalAlpha = Math.min(1, t.life * 2);
      ctx.fillStyle = '#000';
      ctx.fillText(t.text, Math.round(t.x - ox) + 1, Math.round(t.y - oy) + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, Math.round(t.x - ox), Math.round(t.y - oy));
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
}

/** Darkness with holes for every light, then coloured glow added on top. */
export class Lighting {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(width: number, height: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d')!;
  }

  render(target: CanvasRenderingContext2D, lights: Light[], time: number, darkness = 0.93): void {
    const c = this.ctx;
    const { width, height } = this.canvas;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, width, height);
    c.fillStyle = `rgba(4, 2, 12, ${darkness})`;
    c.fillRect(0, 0, width, height);
    c.globalCompositeOperation = 'destination-out';
    for (const light of lights) {
      const r = light.radius * this.flicker(light, time);
      const g = c.createRadialGradient(light.x, light.y, 0, light.x, light.y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.75)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(light.x - r, light.y - r, r * 2, r * 2);
    }
    target.drawImage(this.canvas, 0, 0);
    target.globalCompositeOperation = 'lighter';
    for (const light of lights) {
      const k = this.flicker(light, time);
      const r = light.radius * 0.8 * k;
      const g = target.createRadialGradient(light.x, light.y, 0, light.x, light.y, r);
      g.addColorStop(0, hexToRgba(light.color, 0.32 * light.strength * k));
      g.addColorStop(1, hexToRgba(light.color, 0));
      target.fillStyle = g;
      target.fillRect(light.x - r, light.y - r, r * 2, r * 2);
    }
    // bloom: a small bright halo right around strong light sources
    for (const light of lights) {
      if (!light.bloom) continue;
      const k = this.flicker(light, time);
      const r = Math.max(6, light.radius * 0.24) * k;
      const a = light.bloom * light.strength * k;
      const g = target.createRadialGradient(light.x, light.y, 0, light.x, light.y, r);
      g.addColorStop(0, hexToRgba(light.color, 0.5 * a));
      g.addColorStop(0.35, hexToRgba(light.color, 0.18 * a));
      g.addColorStop(1, hexToRgba(light.color, 0));
      target.fillStyle = g;
      target.fillRect(light.x - r, light.y - r, r * 2, r * 2);
    }
    target.globalCompositeOperation = 'source-over';
  }

  private flicker(light: Light, time: number): number {
    if (!light.flicker) return 1;
    const seed = light.x * 0.37 + light.y * 0.11;
    return 1 - light.flicker + light.flicker * (0.75 + 0.15 * Math.sin(time * 9 + seed) + 0.1 * Math.sin(time * 23 + seed * 2));
  }
}

export function hexToRgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, alpha)})`;
}
