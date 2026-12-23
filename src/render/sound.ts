/**
 * Sound recipes: every sound effect is a few short synthesizer layers, played with the Web Audio
 * API, so the game needs no audio files. Pure data and helpers, testable without a browser.
 */

export type Wave = 'sine' | 'square' | 'sawtooth' | 'triangle' | 'noise';

/** One layer of a sound: a tone (or noise) that slides from one pitch to another and fades out. */
export type Layer = {
  wave: Wave;
  /** start and end pitch in Hz (for noise: the filter frequency) */
  from: number;
  to: number;
  /** seconds */
  duration: number;
  volume: number;
  /** seconds before the layer starts */
  delay?: number;
};

export type SoundId =
  | 'swing' | 'thrust' | 'shoot' | 'cast' | 'zap' | 'hit' | 'crit' | 'kill' | 'warn' | 'hurt' | 'block' | 'dash'
  | 'chest' | 'treasure' | 'coin' | 'loot' | 'drink' | 'rest' | 'portal' | 'stairs' | 'death' | 'boss' | 'upgrade' | 'alert' | 'menu';

export const SOUNDS: Record<SoundId, Layer[]> = {
  swing: [{ wave: 'noise', from: 900, to: 2600, duration: 0.12, volume: 0.25 }],
  thrust: [{ wave: 'noise', from: 2400, to: 1200, duration: 0.09, volume: 0.25 }],
  shoot: [{ wave: 'triangle', from: 620, to: 180, duration: 0.12, volume: 0.25 }, { wave: 'noise', from: 3000, to: 3000, duration: 0.05, volume: 0.12 }],
  cast: [{ wave: 'sine', from: 300, to: 900, duration: 0.25, volume: 0.2 }, { wave: 'triangle', from: 450, to: 1350, duration: 0.25, volume: 0.1, delay: 0.03 }],
  zap: [{ wave: 'sawtooth', from: 1800, to: 300, duration: 0.15, volume: 0.15 }, { wave: 'noise', from: 5000, to: 2000, duration: 0.12, volume: 0.15 }],
  hit: [{ wave: 'square', from: 220, to: 90, duration: 0.08, volume: 0.25 }, { wave: 'noise', from: 1500, to: 400, duration: 0.07, volume: 0.25 }],
  crit: [{ wave: 'square', from: 330, to: 110, duration: 0.12, volume: 0.3 }, { wave: 'noise', from: 2500, to: 500, duration: 0.1, volume: 0.3 }, { wave: 'sine', from: 1320, to: 1320, duration: 0.15, volume: 0.12, delay: 0.02 }],
  kill: [{ wave: 'square', from: 400, to: 60, duration: 0.25, volume: 0.25 }, { wave: 'noise', from: 1200, to: 200, duration: 0.25, volume: 0.25 }],
  warn: [{ wave: 'square', from: 880, to: 880, duration: 0.06, volume: 0.12 }, { wave: 'square', from: 660, to: 660, duration: 0.08, volume: 0.12, delay: 0.08 }],
  hurt: [{ wave: 'sawtooth', from: 300, to: 80, duration: 0.2, volume: 0.3 }, { wave: 'noise', from: 900, to: 200, duration: 0.15, volume: 0.2 }],
  block: [{ wave: 'square', from: 1400, to: 900, duration: 0.08, volume: 0.2 }, { wave: 'triangle', from: 2800, to: 2800, duration: 0.18, volume: 0.1 }],
  dash: [{ wave: 'noise', from: 600, to: 1800, duration: 0.18, volume: 0.18 }],
  chest: [{ wave: 'square', from: 140, to: 120, duration: 0.08, volume: 0.15 }, { wave: 'triangle', from: 523, to: 523, duration: 0.1, volume: 0.15, delay: 0.08 }, { wave: 'triangle', from: 784, to: 784, duration: 0.15, volume: 0.15, delay: 0.16 }],
  treasure: [523, 659, 784, 1047].map((f, i) => ({ wave: 'triangle' as const, from: f, to: f, duration: 0.18, volume: 0.17, delay: i * 0.08 })),
  coin: [{ wave: 'square', from: 988, to: 988, duration: 0.05, volume: 0.1 }, { wave: 'square', from: 1319, to: 1319, duration: 0.12, volume: 0.1, delay: 0.05 }],
  loot: [{ wave: 'triangle', from: 660, to: 990, duration: 0.12, volume: 0.15 }],
  drink: [0, 1, 2].map((i) => ({ wave: 'sine' as const, from: 300 + i * 80, to: 600 + i * 80, duration: 0.07, volume: 0.15, delay: i * 0.08 })),
  rest: [{ wave: 'triangle', from: 392, to: 392, duration: 0.3, volume: 0.15 }, { wave: 'triangle', from: 523, to: 523, duration: 0.4, volume: 0.15, delay: 0.15 }, { wave: 'noise', from: 700, to: 300, duration: 0.5, volume: 0.06 }],
  portal: [{ wave: 'sine', from: 200, to: 1200, duration: 0.8, volume: 0.2 }, { wave: 'triangle', from: 300, to: 1800, duration: 0.8, volume: 0.1, delay: 0.1 }],
  stairs: [784, 659, 523, 392].map((f, i) => ({ wave: 'triangle' as const, from: f, to: f, duration: 0.15, volume: 0.15, delay: i * 0.1 })),
  death: [{ wave: 'sawtooth', from: 440, to: 55, duration: 1.2, volume: 0.25 }, { wave: 'square', from: 220, to: 40, duration: 1.2, volume: 0.12, delay: 0.1 }],
  boss: [{ wave: 'sawtooth', from: 70, to: 55, duration: 1, volume: 0.3 }, { wave: 'square', from: 110, to: 82, duration: 1, volume: 0.12 }, { wave: 'noise', from: 400, to: 100, duration: 0.8, volume: 0.15 }],
  upgrade: [523, 659, 784, 1047, 1319].map((f, i) => ({ wave: 'square' as const, from: f, to: f, duration: 0.12, volume: 0.1, delay: i * 0.06 })),
  alert: [{ wave: 'square', from: 520, to: 780, duration: 0.08, volume: 0.1 }],
  menu: [{ wave: 'square', from: 660, to: 660, duration: 0.04, volume: 0.08 }],
};

/** Total length of a sound in seconds. */
export function soundLength(id: SoundId): number {
  return Math.max(...SOUNDS[id].map((l) => (l.delay ?? 0) + l.duration));
}

/** The same sound fired many times in a short moment would get loud: only once per this many seconds. */
export const MIN_GAP: Partial<Record<SoundId, number>> = { hit: 0.04, coin: 0.06, alert: 0.15, warn: 0.12, swing: 0.05 };

/** Pitch is varied a little every time, so repeated hits do not sound like a machine (±6%). */
export function pitchVariation(random: number): number {
  return 0.94 + random * 0.12;
}

/** Quiet music: a slow arpeggio per biome on a pentatonic scale, notes as frequencies in Hz. */
export const MUSIC: Record<'stone' | 'ice' | 'lava' | 'title', { notes: number[]; step: number; wave: Wave }> = {
  title: { notes: [220, 262, 330, 392, 330, 262, 196, 262], step: 0.42, wave: 'triangle' },
  stone: { notes: [110, 131, 165, 196, 165, 131, 98, 131], step: 0.5, wave: 'triangle' },
  ice: { notes: [247, 294, 370, 440, 370, 294, 220, 294], step: 0.6, wave: 'sine' },
  lava: { notes: [82, 98, 110, 123, 110, 98, 73, 98], step: 0.38, wave: 'sawtooth' },
};

/** Volume levels the player can step through with N: full, half, off. */
export const VOLUME_STEPS = [1, 0.5, 0];

export function nextVolume(current: number): number {
  const i = VOLUME_STEPS.findIndex((v) => Math.abs(v - current) < 0.01);
  return VOLUME_STEPS[(i + 1) % VOLUME_STEPS.length];
}
