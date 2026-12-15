// ============================================================================
// Dark Medieval Fantasy Audio Engine (src/audio/soundEngine.ts)
// - Automatically loads external .mp3 (preferred) or .ogg from public/assets/audio/
// - Supports hot cache invalidation when local MP3 files are uploaded/deleted
// - Gracefully synthesizes dark medieval BGM & tactile combat SFX via Web Audio API
//   when external files are not yet added!
// ============================================================================

import { AUDIO_ASSETS } from '../data/assets';

export type BgmTrack = 'title' | 'campaign' | 'tactical' | 'battle' | 'boss';

export type SfxId =
  | 'slash'
  | 'heavy_impact'
  | 'arrow'
  | 'spell'
  | 'guard'
  | 'heal'
  | 'death'
  | 'move'
  | 'click'
  | 'victory'
  | 'promote';

function withOggFallback(mp3Path: string): string[] {
  if (mp3Path.endsWith('.mp3')) {
    return [mp3Path, mp3Path.replace(/\.mp3$/i, '.ogg')];
  }
  return [mp3Path];
}

const BGM_CANDIDATES_MAP: Record<BgmTrack, string[]> = {
  title: withOggFallback(AUDIO_ASSETS.bgmTitle),
  campaign: withOggFallback(AUDIO_ASSETS.bgmCampaign),
  tactical: withOggFallback(AUDIO_ASSETS.bgmTactical),
  battle: withOggFallback(AUDIO_ASSETS.bgmBattle),
  boss: withOggFallback(AUDIO_ASSETS.bgmBoss),
};

const SFX_CANDIDATES_MAP: Partial<Record<SfxId, string[]>> = {
  slash: withOggFallback(AUDIO_ASSETS.sfxSlash),
  heavy_impact: withOggFallback(AUDIO_ASSETS.sfxHeavyImpact),
  arrow: withOggFallback(AUDIO_ASSETS.sfxArrow),
  spell: withOggFallback(AUDIO_ASSETS.sfxSpell),
  guard: withOggFallback(AUDIO_ASSETS.sfxGuard),
  heal: withOggFallback(AUDIO_ASSETS.sfxHeal),
};

// Dark medieval Dorian/Phrygian scale frequencies (Hz)
const BGM_PATTERNS: Record<
  BgmTrack,
  { tempoMs: number; bass: number[]; melody: number[]; drums: boolean }
> = {
  title: {
    tempoMs: 680,
    bass: [110, 110, 98, 98, 87.31, 87.31, 82.41, 98],
    melody: [220, 261.63, 293.66, 261.63, 246.94, 220, 196, 220],
    drums: false,
  },
  campaign: {
    tempoMs: 560,
    bass: [110, 110, 130.81, 130.81, 98, 98, 82.41, 110],
    melody: [329.63, 293.66, 261.63, 293.66, 220, 246.94, 261.63, 220],
    drums: false,
  },
  tactical: {
    tempoMs: 420,
    bass: [98, 98, 110, 98, 87.31, 87.31, 82.41, 98],
    melody: [293.66, 329.63, 349.23, 329.63, 293.66, 261.63, 246.94, 293.66],
    drums: true,
  },
  battle: {
    tempoMs: 280,
    bass: [110, 110, 130.81, 123.47, 98, 98, 110, 82.41],
    melody: [440, 392, 440, 523.25, 493.88, 440, 392, 329.63],
    drums: true,
  },
  boss: {
    tempoMs: 260,
    bass: [82.41, 82.41, 87.31, 82.41, 73.42, 73.42, 82.41, 98],
    melody: [329.63, 349.23, 392, 349.23, 329.63, 293.66, 261.63, 329.63],
    drums: true,
  },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private muted = false;
  private bgmVolume = 0.35;
  private sfxVolume = 0.65;

  private currentTrack: BgmTrack | null = null;
  private synthTimer: number | null = null;
  private synthStep = 0;

  private externalAudioEl: HTMLAudioElement | null = null;
  private previewAudioEl: HTMLAudioElement | null = null;
  private resolvedUrlCache = new Map<string, string | null>();
  private cacheVersion = 1;
  private unlocked = false;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.unlocked = true;
        this.ensureContext();
        if (this.ctx && this.ctx.state === 'suspended') {
          void this.ctx.resume();
        }
        if (this.currentTrack && !this.synthTimer && !this.externalAudioEl) {
          void this.startTrackInternal(this.currentTrack);
        }
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.bgmGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    return this.ctx;
  }

  private applyVolumes(): void {
    const effBgm = this.muted ? 0 : this.bgmVolume;
    const effSfx = this.muted ? 0 : this.sfxVolume;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(effBgm * 0.45, this.ctx.currentTime, 0.05);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(effSfx * 0.75, this.ctx.currentTime, 0.02);
    }
    if (this.externalAudioEl) {
      this.externalAudioEl.volume = effBgm;
    }
  }

  public configure(opts: { bgmVolume?: number; sfxVolume?: number; muted?: boolean }): void {
    if (typeof opts.bgmVolume === 'number') this.bgmVolume = Math.max(0, Math.min(1, opts.bgmVolume));
    if (typeof opts.sfxVolume === 'number') this.sfxVolume = Math.max(0, Math.min(1, opts.sfxVolume));
    if (typeof opts.muted === 'boolean') this.muted = opts.muted;
    this.applyVolumes();
  }

  private async probeSingleUrl(url: string): Promise<boolean> {
    try {
      const bustUrl = `${url}?v=${this.cacheVersion}`;
      const res = await fetch(bustUrl, { method: 'HEAD', cache: 'no-store' });
      const contentType = res.headers.get('content-type') ?? '';
      return res.ok && !contentType.includes('text/html');
    } catch {
      return false;
    }
  }

  private async resolveAudioCandidates(cacheKey: string, candidates: string[]): Promise<string | null> {
    if (this.resolvedUrlCache.has(cacheKey)) {
      return this.resolvedUrlCache.get(cacheKey) ?? null;
    }
    for (const url of candidates) {
      if (await this.probeSingleUrl(url)) {
        const versioned = `${url}?v=${this.cacheVersion}`;
        this.resolvedUrlCache.set(cacheKey, versioned);
        return versioned;
      }
    }
    this.resolvedUrlCache.set(cacheKey, null);
    return null;
  }

  /** Called after local disk MP3 upload/delete to hot-reload audio immediately without page refresh */
  public invalidateAudioCache(): void {
    this.cacheVersion = Date.now();
    this.resolvedUrlCache.clear();
    if (this.currentTrack && this.unlocked) {
      const track = this.currentTrack;
      void this.startTrackInternal(track);
    }
  }

  public stopPreview(): void {
    if (this.previewAudioEl) {
      this.previewAudioEl.pause();
      this.previewAudioEl.src = '';
      this.previewAudioEl = null;
    }
  }

  public async previewSlot(kind: 'bgm' | 'sfx', engineKey: string): Promise<void> {
    this.stopPreview();
    if (kind === 'sfx') {
      const id = engineKey as SfxId;
      const candidates = SFX_CANDIDATES_MAP[id];
      if (candidates) {
        const resolved = await this.resolveAudioCandidates(`sfx:${id}`, candidates);
        if (resolved) {
          const a = new Audio(resolved);
          a.volume = this.sfxVolume;
          this.previewAudioEl = a;
          void a.play().catch(() => {});
          return;
        }
      }
      this.playSfx(id);
      return;
    }
    const track = engineKey as BgmTrack;
    const candidates = BGM_CANDIDATES_MAP[track];
    if (candidates) {
      const resolved = await this.resolveAudioCandidates(`bgm:${track}`, candidates);
      if (resolved) {
        const a = new Audio(resolved);
        a.volume = this.bgmVolume;
        this.previewAudioEl = a;
        void a.play().catch(() => {});
        return;
      }
    }
    // Fallback: switch live BGM briefly to hear synth track
    this.unlocked = true;
    this.currentTrack = track;
    void this.startTrackInternal(track);
  }

  public stopBgm(): void {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    if (this.externalAudioEl) {
      this.externalAudioEl.pause();
      this.externalAudioEl.src = '';
      this.externalAudioEl = null;
    }
  }

  public playBgm(track: BgmTrack): void {
    if (this.currentTrack === track && (this.synthTimer !== null || this.externalAudioEl)) {
      return;
    }
    this.currentTrack = track;
    if (!this.unlocked) return;
    void this.startTrackInternal(track);
  }

  private async startTrackInternal(track: BgmTrack): Promise<void> {
    this.stopBgm();
    if (this.currentTrack !== track) return;

    const candidates = BGM_CANDIDATES_MAP[track];
    const resolvedUrl = await this.resolveAudioCandidates(`bgm:${track}`, candidates);
    if (this.currentTrack !== track) return;

    if (resolvedUrl) {
      const audio = new Audio(resolvedUrl);
      audio.loop = true;
      audio.volume = this.muted ? 0 : this.bgmVolume;
      this.externalAudioEl = audio;
      void audio.play().catch(() => {});
      return;
    }

    // Procedural dark medieval modal BGM synthesizer
    const ctx = this.ensureContext();
    if (!ctx || !this.bgmGain) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const pattern = BGM_PATTERNS[track];
    this.synthStep = 0;

    const playStep = () => {
      if (!this.ctx || !this.bgmGain || this.muted || this.bgmVolume <= 0.01) return;
      if (this.ctx.state === 'suspended') return;

      const now = this.ctx.currentTime;
      const idx = this.synthStep % pattern.bass.length;
      const bassFreq = pattern.bass[idx];
      const melFreq = pattern.melody[idx];

      // Warm dark medieval bowed cello / organ bass pad
      const bassOsc = this.ctx.createOscillator();
      const bassFilter = this.ctx.createBiquadFilter();
      const bassEnv = this.ctx.createGain();
      bassOsc.type = 'sawtooth';
      bassOsc.frequency.setValueAtTime(bassFreq, now);
      bassFilter.type = 'lowpass';
      bassFilter.frequency.setValueAtTime(320, now);

      const dur = (pattern.tempoMs / 1000) * 0.95;
      bassEnv.gain.setValueAtTime(0.001, now);
      bassEnv.gain.linearRampToValueAtTime(0.24, now + 0.04);
      bassEnv.gain.exponentialRampToValueAtTime(0.001, now + dur);

      bassOsc.connect(bassFilter);
      bassFilter.connect(bassEnv);
      bassEnv.connect(this.bgmGain);
      bassOsc.start(now);
      bassOsc.stop(now + dur + 0.04);

      // Medieval plucked lute / harp melody (rests occasionally for atmosphere)
      if (this.synthStep % 2 === 0 || pattern.drums) {
        const melOsc = this.ctx.createOscillator();
        const melEnv = this.ctx.createGain();
        melOsc.type = 'triangle';
        melOsc.frequency.setValueAtTime(melFreq, now);
        melEnv.gain.setValueAtTime(0.001, now);
        melEnv.gain.linearRampToValueAtTime(0.16, now + 0.015);
        melEnv.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.85);
        melOsc.connect(melEnv);
        melEnv.connect(this.bgmGain);
        melOsc.start(now);
        melOsc.stop(now + dur);
      }

      // Low war drum pulse on tactical/battle/boss tracks
      if (pattern.drums && this.synthStep % 2 === 0) {
        const drumOsc = this.ctx.createOscillator();
        const drumEnv = this.ctx.createGain();
        drumOsc.type = 'sine';
        drumOsc.frequency.setValueAtTime(105, now);
        drumOsc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
        drumEnv.gain.setValueAtTime(0.32, now);
        drumEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        drumOsc.connect(drumEnv);
        drumEnv.connect(this.bgmGain);
        drumOsc.start(now);
        drumOsc.stop(now + 0.2);
      }

      this.synthStep++;
    };

    playStep();
    this.synthTimer = window.setInterval(playStep, pattern.tempoMs);
  }

  public playSfx(id: SfxId): void {
    if (this.muted || this.sfxVolume <= 0.01) return;

    const candidates = SFX_CANDIDATES_MAP[id];
    const cacheKey = `sfx:${id}`;
    if (candidates) {
      const cachedUrl = this.resolvedUrlCache.get(cacheKey);
      if (cachedUrl) {
        const a = new Audio(cachedUrl);
        a.volume = this.sfxVolume;
        void a.play().catch(() => {});
        return;
      }
      if (!this.resolvedUrlCache.has(cacheKey)) {
        void this.resolveAudioCandidates(cacheKey, candidates);
      }
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const dest = this.sfxGain;

    switch (id) {
      case 'slash': {
        // Steel blade slice: filtered noise whoosh + metallic shimmer
        this.playNoiseBurst(ctx, dest, now, 0.13, 1800, 'bandpass', 0.45);
        this.playTone(ctx, dest, now, 'sawtooth', 620, 180, 0.11, 0.2);
        break;
      }
      case 'heavy_impact': {
        // Heavy crit / hammer smash: punchy sub-bass + noise crunch
        this.playTone(ctx, dest, now, 'sine', 150, 38, 0.22, 0.72);
        this.playNoiseBurst(ctx, dest, now, 0.18, 700, 'lowpass', 0.55);
        break;
      }
      case 'arrow': {
        // Bow twang + high air whistle
        this.playTone(ctx, dest, now, 'triangle', 340, 140, 0.08, 0.3);
        this.playNoiseBurst(ctx, dest, now + 0.02, 0.12, 3200, 'highpass', 0.28);
        break;
      }
      case 'spell': {
        // Arcane / fire resonant sweep
        this.playTone(ctx, dest, now, 'sine', 260, 720, 0.22, 0.28);
        this.playTone(ctx, dest, now + 0.03, 'triangle', 520, 240, 0.24, 0.22);
        this.playNoiseBurst(ctx, dest, now + 0.05, 0.2, 1200, 'bandpass', 0.25);
        break;
      }
      case 'guard': {
        // Forged iron shield clang
        this.playTone(ctx, dest, now, 'square', 420, 290, 0.16, 0.26);
        this.playTone(ctx, dest, now, 'triangle', 980, 680, 0.2, 0.22);
        break;
      }
      case 'heal': {
        // Sacred major fifth chime
        this.playTone(ctx, dest, now, 'sine', 523.25, 523.25, 0.22, 0.24);
        this.playTone(ctx, dest, now + 0.07, 'sine', 659.25, 659.25, 0.24, 0.22);
        this.playTone(ctx, dest, now + 0.14, 'sine', 783.99, 783.99, 0.3, 0.22);
        break;
      }
      case 'death': {
        this.playTone(ctx, dest, now, 'sawtooth', 180, 48, 0.32, 0.35);
        this.playNoiseBurst(ctx, dest, now, 0.26, 450, 'lowpass', 0.35);
        break;
      }
      case 'move': {
        this.playTone(ctx, dest, now, 'sine', 160, 95, 0.08, 0.22);
        break;
      }
      case 'click': {
        this.playTone(ctx, dest, now, 'triangle', 520, 380, 0.045, 0.16);
        break;
      }
      case 'promote':
      case 'victory': {
        const notes = id === 'promote' ? [392, 493.88, 587.33, 783.99] : [293.66, 369.99, 440, 587.33];
        notes.forEach((f, idx) => {
          this.playTone(ctx, dest, now + idx * 0.09, 'triangle', f, f, 0.32, 0.26);
        });
        break;
      }
    }
  }

  private playTone(
    ctx: AudioContext,
    dest: AudioNode,
    startTime: number,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    peakGain: number
  ): void {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }
    env.gain.setValueAtTime(0.001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(env);
    env.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    dest: AudioNode,
    startTime: number,
    duration: number,
    filterFreq: number,
    filterType: BiquadFilterType,
    peakGain: number
  ): void {
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, startTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(peakGain, startTime);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(dest);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }
}

export const soundEngine = new SoundEngine();
