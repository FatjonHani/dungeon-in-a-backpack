import { DEFAULT_SETTINGS, parseSettings, type Settings } from '../logic/settings';
import { BASS, BELLS, DRUMS, MIN_GAP, nextVolume, noteHz, pitchVariation, SOUNDS, STABS, stepSeconds, TRACKS, type Layer, type SoundId, type Track } from '../render/sound';

const VOLUME_KEY = 'dungeon-in-a-backpack-volume';
const SETTINGS_KEY = 'dungeon-in-a-backpack-settings';

/**
 * Plays the sound recipes with the Web Audio API. The browser only allows audio after the first
 * key press or click, so the context is created lazily by `unlock`. Every failure is silent:
 * a game without sound is better than a game that crashes.
 */
export class SoundBoard {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  /** Sound effects and ambience (fire, wind, lava) go through this gain. */
  private sfxGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private last = new Map<SoundId, number>();
  private track: Track = 'title';
  private nextNote = 0;
  private noteIndex = 0;
  /** Layers of the music and the ambience, each with its own volume. */
  private dread: GainNode | null = null;
  private battle: GainNode | null = null;
  private drone: OscillatorNode[] = [];
  private wind: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  private rumble: GainNode | null = null;
  private fire = 0;
  private nextCrackle = 0;
  settings: Settings = { ...DEFAULT_SETTINGS };

  constructor() {
    try {
      const old = localStorage.getItem(VOLUME_KEY);
      const saved = localStorage.getItem(SETTINGS_KEY);
      this.settings = parseSettings(saved ? JSON.parse(saved) : null, old !== null ? Number(old) : undefined);
    } catch { /* storage may be unavailable or broken */ }
  }

  /** The main volume (all sound). */
  get volume(): number {
    return this.settings.master;
  }

  /** Applies and saves new settings; the volumes glide over so nothing clicks. */
  apply(settings: Settings): void {
    this.settings = { ...settings };
    if (this.ctx && this.master && this.musicGain && this.sfxGain) {
      const t = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(this.settings.master * 0.6, t, 0.02);
      this.musicGain.gain.setTargetAtTime(this.settings.music * 0.18, t, 0.02);
      this.sfxGain.gain.setTargetAtTime(this.settings.effects, t, 0.02);
    }
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch { /* storage may be unavailable */ }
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
      this.musicGain.gain.value = 0.18 * this.settings.music;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.settings.effects;
      this.sfxGain.connect(this.master);
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.nextNote = this.ctx.currentTime + 0.1;
      this.buildLayers();
    } catch { this.ctx = null; }
  }

  /** N steps through full, half and no volume. Returns the new volume. */
  toggleVolume(): number {
    this.apply({ ...this.settings, master: nextVolume(this.settings.master) });
    return this.volume;
  }

  play(id: SoundId, volume = 1): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain || this.volume === 0 || this.settings.effects === 0) return;
    const now = ctx.currentTime;
    const gap = MIN_GAP[id] ?? 0.02;
    if (now - (this.last.get(id) ?? -1) < gap) return;
    this.last.set(id, now);
    const pitch = pitchVariation(Math.random());
    try { for (const layer of SOUNDS[id]) this.layer(layer, now, pitch, volume, this.sfxGain); } catch { /* ignore */ }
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

  /** The always-running parts: the dark drone, the icy wind and the lava rumble. */
  private buildLayers(): void {
    const ctx = this.ctx!;
    this.dread = ctx.createGain(); this.dread.gain.value = 1; this.dread.connect(this.musicGain!);
    this.battle = ctx.createGain(); this.battle.gain.value = 0; this.battle.connect(this.musicGain!);
    // drone: two slightly detuned saws through a dark filter that slowly opens and closes
    const droneGain = ctx.createGain(); droneGain.gain.value = 0.22;
    const droneFilter = ctx.createBiquadFilter(); droneFilter.type = 'lowpass'; droneFilter.frequency.value = 260; droneFilter.Q.value = 6;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoDepth = ctx.createGain(); lfoDepth.gain.value = 140;
    lfo.connect(lfoDepth); lfoDepth.connect(droneFilter.frequency); lfo.start();
    droneFilter.connect(droneGain); droneGain.connect(this.dread);
    this.drone = [0, 7.1, -12].map((detune) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = noteHz(TRACKS[this.track].root, detune);
      o.connect(droneFilter); o.start();
      return o;
    });
    // icy wind: noise through a narrow band that howls up and down
    const windSrc = ctx.createBufferSource(); windSrc.buffer = this.noise; windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 700; windFilter.Q.value = 9;
    const windGain = ctx.createGain(); windGain.gain.value = 0;
    windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(this.sfxGain!); windSrc.start();
    this.wind = { gain: windGain, filter: windFilter };
    // lava: a deep rumble
    const rumbleSrc = ctx.createBufferSource(); rumbleSrc.buffer = this.noise; rumbleSrc.loop = true; rumbleSrc.playbackRate.value = 0.5;
    const rumbleFilter = ctx.createBiquadFilter(); rumbleFilter.type = 'lowpass'; rumbleFilter.frequency.value = 110;
    this.rumble = ctx.createGain(); this.rumble.gain.value = 0;
    rumbleSrc.connect(rumbleFilter); rumbleFilter.connect(this.rumble); this.rumble.connect(this.sfxGain!); rumbleSrc.start();
  }

  /** Chooses the music for the title screen or a biome. */
  music(track: Track): void {
    if (track === this.track) return;
    this.track = track;
    if (this.ctx) this.drone.forEach((o, i) => o.frequency.setTargetAtTime(noteHz(TRACKS[track].root, [0, 7.1, -12][i]), this.ctx!.currentTime, 0.5));
  }

  /** How loud the battle drums are (0 calm .. 1 boss fight); fades smoothly. */
  setBattle(level: number): void {
    if (this.ctx && this.battle) this.battle.gain.setTargetAtTime(level, this.ctx.currentTime, level > this.battle.gain.value ? 0.3 : 1.5);
  }

  /** Ambience: crackling fire nearby (0..1), howling ice wind (0..1) and lava rumble (0..1). */
  setAmbient(fire: number, wind: number, rumble: number): void {
    this.fire = fire;
    const ctx = this.ctx;
    if (!ctx || !this.wind || !this.rumble) return;
    const t = ctx.currentTime;
    this.wind.gain.gain.setTargetAtTime(wind * 0.35, t, 0.8);
    this.wind.filter.frequency.setTargetAtTime(500 + 500 * (0.5 + 0.5 * Math.sin(t * 0.6)) + 300 * Math.sin(t * 1.7), t, 0.3);
    this.rumble.gain.setTargetAtTime(rumble * 0.5, t, 0.8);
  }

  /** Schedules the next sixteenth notes a little ahead and the fire crackles; call every frame. */
  update(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || !this.dread || !this.battle || this.volume === 0) return;
    const now = ctx.currentTime;
    // fire: short random pops, more and louder the closer the flames
    if (this.fire > 0.02 && now >= this.nextCrackle) {
      try { this.layer({ wave: 'noise', from: 2500 + Math.random() * 3000, to: 1800, duration: 0.008 + Math.random() * 0.02, volume: 0.05 + 0.2 * this.fire * Math.random() }, now, 1, 1, this.sfxGain!); } catch { /* ignore */ }
      this.nextCrackle = now + 0.02 + Math.random() * (0.25 / (0.3 + this.fire));
    }
    const tr = TRACKS[this.track];
    const step = stepSeconds(tr.bpm);
    if (this.nextNote < now) this.nextNote = now + 0.05;
    while (this.nextNote < now + 0.25) {
      const i = this.noteIndex % 16, t = this.nextNote;
      try {
        // dread: heartbeat and eerie bells
        if (i === 0 || i === 3) this.layer({ wave: 'sine', from: 70, to: 38, duration: 0.18, volume: i === 0 ? 0.5 : 0.32 }, t, 1, 1, this.dread);
        if (i % 8 === 0) {
          const bell = noteHz(tr.root, BELLS[(this.noteIndex / 8) % BELLS.length | 0]);
          this.layer({ wave: 'sine', from: bell, to: bell, duration: step * 7, volume: 0.09 }, t, 1, 1, this.dread);
          this.layer({ wave: 'triangle', from: bell * 2.01, to: bell * 2.01, duration: step * 4, volume: 0.03 }, t, 1, 1, this.dread);
        }
        // battle: drums, driving bass and chord stabs
        if (DRUMS.kick[i]) this.layer({ wave: 'sine', from: 160, to: 42, duration: 0.14, volume: 0.6 }, t, 1, 1, this.battle);
        if (DRUMS.snare[i]) { this.layer({ wave: 'noise', from: 2200, to: 1400, duration: 0.12, volume: 0.45 }, t, 1, 1, this.battle); this.layer({ wave: 'triangle', from: 220, to: 140, duration: 0.07, volume: 0.25 }, t, 1, 1, this.battle); }
        if (DRUMS.hat[i]) this.layer({ wave: 'noise', from: 9000, to: 8000, duration: 0.025, volume: i % 2 ? 0.07 : 0.13 }, t, 1, 1, this.battle);
        const bass = noteHz(tr.root, BASS[i]);
        this.layer({ wave: 'sawtooth', from: bass, to: bass, duration: step * 0.9, volume: 0.22 }, t, 1, 1, this.battle);
        const stab = STABS[i];
        if (stab) for (const st of stab) { const f = noteHz(tr.root * 2, st); this.layer({ wave: tr.lead, from: f, to: f * 0.99, duration: step * 1.8, volume: 0.07 }, t, 1, 1, this.battle); }
      } catch { /* ignore */ }
      this.noteIndex++;
      this.nextNote += step;
    }
  }
}
