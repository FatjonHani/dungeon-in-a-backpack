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
  | 'swing' | 'thrust' | 'shoot' | 'cast' | 'zap' | 'zapJump' | 'fireball' | 'frost' | 'burn' | 'hit' | 'crit' | 'kill' | 'warn' | 'hurt' | 'block' | 'dash'
  | 'chest' | 'treasure' | 'coin' | 'loot' | 'drink' | 'rest' | 'portal' | 'stairs' | 'death' | 'boss' | 'upgrade' | 'alert' | 'menu';

export const SOUNDS: Record<SoundId, Layer[]> = {
  swing: [{ wave: 'noise', from: 900, to: 2600, duration: 0.12, volume: 0.25 }],
  thrust: [{ wave: 'noise', from: 2400, to: 1200, duration: 0.09, volume: 0.25 }],
  shoot: [{ wave: 'triangle', from: 620, to: 180, duration: 0.12, volume: 0.25 }, { wave: 'noise', from: 3000, to: 3000, duration: 0.05, volume: 0.12 }],
  cast: [{ wave: 'sine', from: 300, to: 900, duration: 0.25, volume: 0.2 }, { wave: 'triangle', from: 450, to: 1350, duration: 0.25, volume: 0.1, delay: 0.03 }],
  // lightning: a bright electric crack, a buzzing sweep and a second crack right after
  zap: [
    { wave: 'noise', from: 7000, to: 2500, duration: 0.06, volume: 0.3 },
    { wave: 'sawtooth', from: 2600, to: 180, duration: 0.22, volume: 0.22 },
    { wave: 'square', from: 1900, to: 420, duration: 0.18, volume: 0.12, delay: 0.01 },
    { wave: 'noise', from: 5200, to: 900, duration: 0.16, volume: 0.25, delay: 0.05 },
    { wave: 'sawtooth', from: 120, to: 50, duration: 0.25, volume: 0.15, delay: 0.03 },
  ],
  zapJump: [{ wave: 'noise', from: 6500, to: 2000, duration: 0.05, volume: 0.22 }, { wave: 'sawtooth', from: 2200, to: 400, duration: 0.09, volume: 0.14 }],
  // fire: a roaring whoosh with crackles on top
  fireball: [
    { wave: 'noise', from: 400, to: 1400, duration: 0.3, volume: 0.28 },
    { wave: 'sawtooth', from: 90, to: 60, duration: 0.3, volume: 0.12 },
    ...[0.04, 0.09, 0.15, 0.22].map((delay) => ({ wave: 'noise' as const, from: 4000, to: 3000, duration: 0.015, volume: 0.25, delay })),
  ],
  // ice: a cold glassy shimmer over a hiss of wind
  frost: [
    { wave: 'noise', from: 3000, to: 6500, duration: 0.35, volume: 0.18 },
    { wave: 'sine', from: 1760, to: 2640, duration: 0.3, volume: 0.1 },
    { wave: 'triangle', from: 2350, to: 1980, duration: 0.25, volume: 0.08, delay: 0.06 },
  ],
  burn: [0, 0.03, 0.08].map((delay) => ({ wave: 'noise' as const, from: 3500, to: 2500, duration: 0.012, volume: 0.12, delay })),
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
export const MIN_GAP: Partial<Record<SoundId, number>> = { hit: 0.04, coin: 0.06, alert: 0.15, warn: 0.12, swing: 0.05, zapJump: 0.04, burn: 0.25 };

/** Pitch is varied a little every time, so repeated hits do not sound like a machine (±6%). */
export function pitchVariation(random: number): number {
  return 0.94 + random * 0.12;
}

/**
 * Music in two layers. The dread layer always plays: a dark drone, a slow heartbeat and eerie
 * bells. The battle layer comes in when enemies hunt the player (and at full power for the boss):
 * fast drums, a driving bass line in a minor key with a tritone, and hard chord stabs.
 * Every pattern has 16 steps (sixteenth notes).
 */
export type Track = 'title' | 'stone' | 'ice' | 'lava';

/** Root note (Hz), tempo and colour per place. */
export const TRACKS: Record<Track, { root: number; bpm: number; lead: Wave }> = {
  title: { root: 82.41, bpm: 132, lead: 'sawtooth' }, // E
  stone: { root: 82.41, bpm: 140, lead: 'square' }, // E
  ice: { root: 92.5, bpm: 132, lead: 'triangle' }, // F#
  lava: { root: 73.42, bpm: 150, lead: 'sawtooth' }, // D
};

/** 1 = hit on that sixteenth. */
export const DRUMS = {
  kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
  snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
  hat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
};

/** Bass line in semitones above the root: minor scale with the tritone (6) for tension. */
export const BASS = [0, 0, 12, 0, 0, 0, 3, 0, 0, 0, 12, 0, 6, 0, 5, 3];

/** Chord stabs (semitones of the power chord) on the steps where they hit. */
export const STABS: Record<number, number[]> = { 0: [0, 7, 12], 6: [3, 10, 15], 10: [5, 12, 17], 12: [6, 13, 18] };

/** Eerie bell notes of the dread layer (semitones over two octaves up), one every 8 steps. */
export const BELLS = [24, 27, 31, 30, 24, 22, 27, 18];

/** Semitones of a minor scale with the tritone: every note the music may use. */
export const SCALE = new Set([0, 2, 3, 5, 6, 7, 8, 10]);

/** Frequency of a note `semitones` above `root`. */
export function noteHz(root: number, semitones: number): number {
  return root * Math.pow(2, semitones / 12);
}

/** Seconds per sixteenth note. */
export function stepSeconds(bpm: number): number {
  return 60 / bpm / 4;
}

/** How loud the battle layer is: nothing when calm, more with every hunting enemy, full for the boss. */
export function battleLevel(hunting: number, boss: boolean): number {
  if (boss) return 1;
  return Math.min(1, hunting / 3);
}

/** Loudness of a crackling fire or torch at a distance in pixels (0 beyond 140 pixels). */
export function fireLevel(distance: number): number {
  return Math.max(0, 1 - distance / 140);
}

/** Volume levels the player can step through with N: full, half, off. */
export const VOLUME_STEPS = [1, 0.5, 0];

export function nextVolume(current: number): number {
  const i = VOLUME_STEPS.findIndex((v) => Math.abs(v - current) < 0.01);
  return VOLUME_STEPS[(i + 1) % VOLUME_STEPS.length];
}
