import { describe, expect, it } from 'vitest';
import { MUSIC, nextVolume, pitchVariation, soundLength, SOUNDS, VOLUME_STEPS } from '../src/render/sound';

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

  it('has music for the title and every biome, lava fastest and lowest', () => {
    for (const track of ['title', 'stone', 'ice', 'lava'] as const) expect(MUSIC[track].notes.length).toBeGreaterThanOrEqual(4);
    expect(MUSIC.lava.step).toBeLessThan(MUSIC.stone.step);
    expect(Math.max(...MUSIC.lava.notes)).toBeLessThan(Math.max(...MUSIC.ice.notes));
  });
});
