/**
 * Pure helpers for status effects on enemies: which effects show, how strong they look,
 * outline flicker, particles, light and the small pixel icons above the enemy.
 */

export type StatusKind = 'shock' | 'burn' | 'poison' | 'chill';

export type StatusLook = {
  kind: StatusKind;
  /** main color of outline, icon and light */
  color: string;
  /** particle colors: core, main, edge */
  colors: string[];
  /** 0..1, how strong the effect looks (poison grows with its stacks) */
  strength: number;
};

/** What an enemy carries: the status of the rules plus the short lightning crackle after a shock hit. */
export type StatusInput = { burn: number; poison: number; slow: number; zap?: number };

/** Seconds an enemy keeps crackling after a lightning hit. */
export const ZAP_TIME = 0.8;

const LOOKS: Record<StatusKind, { color: string; colors: string[] }> = {
  shock: { color: '#fff27a', colors: ['#ffffff', '#fff27a', '#7ff3ff'] },
  burn: { color: '#ff8a3d', colors: ['#fff2a8', '#ff8a3d', '#d0394a'] },
  poison: { color: '#9bff5c', colors: ['#e0ffd0', '#9bff5c', '#3f8a1f'] },
  chill: { color: '#7ff3ff', colors: ['#ffffff', '#bff8ff', '#5bb8ff'] },
};

/** Poison looks stronger with every stack: one stack 0.4, five stacks 1. */
export function poisonStrength(stacks: number): number {
  if (stacks <= 0) return 0;
  return Math.min(1, 0.4 + 0.15 * (Math.min(5, stacks) - 1));
}

/** All visible effects, the most eye-catching first (shock, burn, poison, chill). */
export function statusLooks(s: StatusInput): StatusLook[] {
  const out: StatusLook[] = [];
  if ((s.zap ?? 0) > 0) out.push({ kind: 'shock', ...LOOKS.shock, strength: Math.min(1, (s.zap ?? 0) / ZAP_TIME + 0.3) });
  if (s.burn > 0) out.push({ kind: 'burn', ...LOOKS.burn, strength: 1 });
  if (s.poison > 0) out.push({ kind: 'poison', ...LOOKS.poison, strength: poisonStrength(s.poison) });
  if (s.slow > 0) out.push({ kind: 'chill', ...LOOKS.chill, strength: 1 });
  return out;
}

/**
 * Which effect paints the glowing outline: with several effects the outline takes turns,
 * half a second each, so every color shows.
 */
export function outlineLook(looks: StatusLook[], time: number): StatusLook | null {
  if (!looks.length) return null;
  return looks[Math.floor(time * 2) % looks.length];
}

/** Opacity of the outline: fire flickers, lightning blinks on and off, poison pulses, frost stays calm. */
export function outlineAlpha(look: StatusLook, time: number, seed = 0): number {
  const t = time + seed * 0.37;
  if (look.kind === 'burn') return 0.55 + 0.25 * Math.sin(t * 23) * Math.sin(t * 7.3);
  if (look.kind === 'shock') return Math.sin(t * 61) * Math.sin(t * 17) > -0.2 ? 0.9 * look.strength : 0.15;
  if (look.kind === 'poison') return (0.3 + 0.25 * Math.sin(t * 5)) * (0.5 + look.strength * 0.5) + 0.1;
  return 0.45 + 0.1 * Math.sin(t * 3);
}

/** Particles per second around the enemy; poison drips more with every stack. */
export function particleRate(look: StatusLook): number {
  if (look.kind === 'burn') return 14;
  if (look.kind === 'shock') return 10 * look.strength;
  if (look.kind === 'poison') return 2 + 8 * look.strength;
  return 4;
}

/** The light an effect gives off: orange fire, green poison glow, cold blue frost, flickering blue-white lightning. */
export function statusLight(look: StatusLook): { radius: number; color: string; strength: number; flicker: number } {
  if (look.kind === 'burn') return { radius: 28, color: '#ff8a3d', strength: 0.95, flicker: 0.3 };
  if (look.kind === 'shock') return { radius: 30, color: '#bfe9ff', strength: 0.8 * look.strength, flicker: 0.6 };
  if (look.kind === 'poison') return { radius: Math.round(14 + 12 * look.strength), color: '#9bff5c', strength: 0.4 + 0.4 * look.strength, flicker: 0 };
  return { radius: 22, color: '#7ff3ff', strength: 0.6, flicker: 0 };
}

/**
 * 5×5 pixel icons: '#' main color, 'o' light core, '.' empty.
 * Flame, drop, snowflake and lightning bolt.
 */
export const STATUS_ICONS: Record<StatusKind, string[]> = {
  burn: ['.#..#', '.##.#', '##o##', '#ooo#', '.###.'],
  poison: ['..#..', '..#..', '.###.', '#oo##', '.###.'],
  chill: ['#.#.#', '.#o#.', '#ooo#', '.#o#.', '#.#.#'],
  shock: ['...##', '..##.', '.####', '.##..', '##...'],
};

/** Filled pixels of an icon as offsets, with their role. */
export function iconPixels(kind: StatusKind): { x: number; y: number; core: boolean }[] {
  const out: { x: number; y: number; core: boolean }[] = [];
  STATUS_ICONS[kind].forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') out.push({ x, y, core: ch === 'o' }); }));
  return out;
}

/** Left edges of the icons in a row centered on `cx` (5 pixels wide, 1 pixel gap). */
export function iconRow(count: number, cx: number): number[] {
  const width = count * 6 - 1;
  const left = Math.round(cx - width / 2);
  return Array.from({ length: count }, (_, i) => left + i * 6);
}

/** Small dots under the poison icon, one per stack. */
export function poisonPips(stacks: number): number {
  return Math.max(0, Math.min(5, Math.floor(stacks)));
}
