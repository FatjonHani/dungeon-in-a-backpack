import { MIN_GAP, MUSIC, nextVolume, pitchVariation, SOUNDS, type Layer, type SoundId } from '../render/sound';

const VOLUME_KEY = 'dungeon-in-a-backpack-volume';

/**
 * Plays the sound recipes with the Web Audio API. The browser only allows audio after the first
 * key press or click, so the context is created lazily by `unlock`. Every failure is silent:
 * a game without sound is better than a game that crashes.
 */
export class SoundBoard {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private last = new Map<SoundId, number>();
  private track: keyof typeof MUSIC = 'title';
  private nextNote = 0;
  private noteIndex = 0;
  volume = 1;

  constructor() {
    try { const v = Number(localStorage.getItem(VOLUME_KEY)); if (localStorage.getItem(VOLUME_KEY) !== null && !Number.isNaN(v)) this.volume = v; } catch { /* storage may be unavailable */ }
  }

  /** Call on the first user input. */
  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume * 0.6;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.18;
      this.musicGain.connect(this.master);
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.nextNote = this.ctx.currentTime + 0.1;
    } catch { this.ctx = null; }
  }

  /** N steps through full, half and no volume. Returns the new volume. */
  toggleVolume(): number {
    this.volume = nextVolume(this.volume);
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.volume * 0.6, this.ctx.currentTime, 0.02);
    try { localStorage.setItem(VOLUME_KEY, String(this.volume)); } catch { /* storage may be unavailable */ }
    return this.volume;
  }

  play(id: SoundId, volume = 1): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.volume === 0) return;
    const now = ctx.currentTime;
    const gap = MIN_GAP[id] ?? 0.02;
    if (now - (this.last.get(id) ?? -1) < gap) return;
    this.last.set(id, now);
    const pitch = pitchVariation(Math.random());
    try { for (const layer of SOUNDS[id]) this.layer(layer, now, pitch, volume, this.master); } catch { /* ignore */ }
  }

  private layer(l: Layer, now: number, pitch: number, volume: number, out: AudioNode): void {
    const ctx = this.ctx!;
    const t0 = now + (l.delay ?? 0), t1 = t0 + l.duration;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, l.volume * volume), t0 + Math.min(0.01, l.duration / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, t1);
    gain.connect(out);
    let src: AudioScheduledSourceNode;
    if (l.wave === 'noise') {
      const n = ctx.createBufferSource();
      n.buffer = this.noise;
      n.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.2;
      filter.frequency.setValueAtTime(l.from * pitch, t0);
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, l.to * pitch), t1);
      n.connect(filter); filter.connect(gain);
      src = n;
    } else {
      const o = ctx.createOscillator();
      o.type = l.wave;
      o.frequency.setValueAtTime(l.from * pitch, t0);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, l.to * pitch), t1);
      o.connect(gain);
      src = o;
    }
    src.start(t0);
    src.stop(t1 + 0.02);
  }

  /** Chooses the music for the title screen or a biome. */
  music(track: keyof typeof MUSIC): void {
    if (track !== this.track) { this.track = track; this.noteIndex = 0; }
  }

  /** Schedules the next notes of the music a little ahead; call every frame. */
  update(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || this.volume === 0) return;
    const m = MUSIC[this.track];
    if (this.nextNote < ctx.currentTime) this.nextNote = ctx.currentTime + 0.05;
    while (this.nextNote < ctx.currentTime + 0.3) {
      const f = m.notes[this.noteIndex % m.notes.length];
      try {
        this.layer({ wave: m.wave, from: f, to: f, duration: m.step * 1.6, volume: m.wave === 'sawtooth' ? 0.25 : 0.5 }, this.nextNote, 1, 1, this.musicGain);
        if (this.noteIndex % 4 === 0) this.layer({ wave: 'sine', from: f / 2, to: f / 2, duration: m.step * 3.5, volume: 0.5 }, this.nextNote, 1, 1, this.musicGain);
      } catch { /* ignore */ }
      this.noteIndex++;
      this.nextNote += m.step;
    }
  }
}
