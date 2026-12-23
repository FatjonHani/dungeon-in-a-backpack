import { describe, expect, it } from 'vitest';
import { BASS, battleLevel, DRUMS, fireLevel, nextVolume, noteHz, pitchVariation, SCALE, soundLength, SOUNDS, stepSeconds, TRACKS, VOLUME_STEPS } from '../src/render/sound';

describe('sound recipes', () => {
  it('keeps every sound short, quiet and audible', () => {
    for (const [id, layers] of Object.entries(SOUNDS)) {
      expect(layers.length, id).toBeGreaterThan(0);
      for (const l of layers) {
        expect(l.volume, id).toBeGreaterThan(0);
        expect(l.volume, id).toBeLessThanOrEqual(0.3);
        expect(l.from, id).toBeGreaterThanOrEqual(20);
        expect(l.to, id).toBeGreaterThanOrEqual(20);
        expect(l.from, id).toBeLessThanOrEqual(8000);
        expect(l.duration, id).toBeGreaterThan(0);
      }
    }
  });

  it('plays combat sounds faster than they can be repeated and lets only death and the portal ring long', () => {
    for (const id of ['swing', 'hit', 'shoot', 'coin', 'warn', 'block'] as const) expect(soundLength(id)).toBeLessThan(0.3);
    for (const id of Object.keys(SOUNDS) as Array<keyof typeof SOUNDS>) expect(soundLength(id)).toBeLessThanOrEqual(1.3);
    expect(soundLength('death')).toBeGreaterThan(1);
  });

  it('varies the pitch by at most 6 percent', () => {
    expect(pitchVariation(0)).toBeCloseTo(0.94);
    expect(pitchVariation(1)).toBeCloseTo(1.06);
    expect(pitchVariation(0.5)).toBeCloseTo(1);
  });

  it('steps the volume from full to half to off and back to full', () => {
    expect(nextVolume(1)).toBe(0.5);
    expect(nextVolume(0.5)).toBe(0);
    expect(nextVolume(0)).toBe(1);
    expect(nextVolume(0.3)).toBe(VOLUME_STEPS[0]);
  });

  it('plays the battle music faster in the lava pit and in a different key per place', () => {
    expect(TRACKS.lava.bpm).toBeGreaterThan(TRACKS.stone.bpm);
    expect(new Set(Object.values(TRACKS).map((t) => t.root)).size).toBeGreaterThanOrEqual(3);
  });

  it('keeps every pattern 16 steps long, the kick on the first beat and the bass in the minor key', () => {
    for (const pattern of Object.values(DRUMS)) expect(pattern).toHaveLength(16);
    expect(BASS).toHaveLength(16);
    expect(DRUMS.kick[0]).toBe(1);
    expect(DRUMS.snare[4]).toBe(1);
    for (const n of BASS) expect(SCALE.has(((n % 12) + 12) % 12)).toBe(true);
    expect(BASS).toContain(6);
  });

  it('computes notes and steps correctly', () => {
    expect(noteHz(110, 12)).toBeCloseTo(220);
    expect(noteHz(110, 0)).toBeCloseTo(110);
    expect(stepSeconds(120)).toBeCloseTo(0.125);
  });

  it('brings in the battle drums with hunting enemies and at full power for the boss', () => {
    expect(battleLevel(0, false)).toBe(0);
    expect(battleLevel(1, false)).toBeCloseTo(1 / 3);
    expect(battleLevel(5, false)).toBe(1);
    expect(battleLevel(0, true)).toBe(1);
  });

  it('lets fire crackle louder the closer it is', () => {
    expect(fireLevel(0)).toBe(1);
    expect(fireLevel(70)).toBeCloseTo(0.5);
    expect(fireLevel(500)).toBe(0);
  });

  it('gives lightning, fire and ice their own sounds', () => {
    expect(SOUNDS.zap.length).toBeGreaterThanOrEqual(4);
    expect(SOUNDS.zap.some((l) => l.wave === 'noise' && l.from >= 5000)).toBe(true);
    expect(SOUNDS.fireball.filter((l) => l.wave === 'noise' && l.duration < 0.03).length).toBeGreaterThanOrEqual(3);
    expect(SOUNDS.frost.some((l) => l.wave === 'noise' && l.to > l.from)).toBe(true);
  });
});
