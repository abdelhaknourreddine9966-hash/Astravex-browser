// Offline Focus & Nature Audio Engine (real bundled recordings + Web Audio fallback + optional UI chimes)
export type FocusSoundKind = 'off' | 'rain' | 'waterfall' | 'brown' | 'ocean' | 'focus432';
export type UiSoundEffect = 'click' | 'tab' | 'success' | 'notify';

export const REAL_NATURE_AUDIO_ASSETS: Partial<Record<FocusSoundKind, string>> = {
  rain: '/assets/aistudio/20261212_171059_37882dc1.mp4',
  waterfall: '/assets/aistudio/20261212_170832_905b8928.mp4',
};

const UI_SOUNDS_STORAGE_KEY = 'astravex_ui_sounds_v1';

class FocusAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private mediaEl: HTMLVideoElement | null = null;
  private stopCurrentNodes: (() => void) | null = null;
  private currentKind: FocusSoundKind = 'off';
  private volume = 0.55;
  private listeners = new Set<() => void>();
  private uiSoundsEnabled = (() => {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem(UI_SOUNDS_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  })();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners() {
    for (const fn of this.listeners) {
      try {
        fn();
      } catch {}
    }
  }

  public getKind(): FocusSoundKind {
    return this.currentKind;
  }

  public getVolume(): number {
    return this.volume;
  }

  public isUiSoundsEnabled(): boolean {
    return this.uiSoundsEnabled;
  }

  public setUiSoundsEnabled(enabled: boolean) {
    this.uiSoundsEnabled = Boolean(enabled);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(UI_SOUNDS_STORAGE_KEY, this.uiSoundsEnabled ? '1' : '0');
      }
    } catch {}
    if (this.uiSoundsEnabled) {
      this.playUiSound('click', true);
    }
    this.notifyListeners();
  }

  public setVolume(nextVol: number) {
    this.volume = Math.max(0, Math.min(1, nextVol));
    if (this.mediaEl) {
      try {
        this.mediaEl.volume = this.volume;
      } catch {}
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
    this.notifyListeners();
  }

  public playUiSound(effect: UiSoundEffect, force = false) {
    if ((!this.uiSoundsEnabled && !force) || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';

      if (effect === 'click') {
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.055);
      } else if (effect === 'tab') {
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(780, now + 0.075);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.09);
      } else if (effect === 'success') {
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.07);
        osc.frequency.setValueAtTime(783.99, now + 0.14);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.29);
      } else {
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.19);
      }
    } catch {}
  }

  private stopActiveAudio() {
    if (this.mediaEl) {
      try {
        this.mediaEl.pause();
        this.mediaEl.removeAttribute('src');
        this.mediaEl.load();
      } catch {}
      this.mediaEl = null;
    }
    if (this.stopCurrentNodes) {
      this.stopCurrentNodes();
      this.stopCurrentNodes = null;
    }
  }

  public play(kind: FocusSoundKind) {
    this.stopActiveAudio();
    this.currentKind = kind;
    this.notifyListeners();

    if (kind === 'off' || typeof window === 'undefined') return;

    const realAssetUrl = REAL_NATURE_AUDIO_ASSETS[kind];
    if (realAssetUrl && typeof document !== 'undefined') {
      try {
        const media = document.createElement('video');
        media.src = realAssetUrl;
        media.loop = true;
        media.playsInline = true;
        media.preload = 'auto';
        media.volume = this.volume;
        media.muted = false;
        this.mediaEl = media;

        media.play().catch(() => {
          // Only fall back to WebAudio procedural rain if the browser rejected media playback
          if (this.mediaEl === media && this.currentKind === kind) {
            this.mediaEl = null;
            this.playProceduralWebAudio(kind === 'waterfall' ? 'ocean' : 'rain');
          }
        });
        return;
      } catch {
        // Fallback below
      }
    }

    this.playProceduralWebAudio(kind);
  }

  private playProceduralWebAudio(kind: Exclude<FocusSoundKind, 'off'>) {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const ctx = this.ctx;
    const master = ctx.createGain();
    master.gain.value = this.volume;
    master.connect(ctx.destination);
    this.masterGain = master;

    if (kind === 'focus432') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g = ctx.createGain();
      g.gain.value = 0.16;
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.value = 216;
      osc2.frequency.value = 432;
      osc1.connect(g);
      osc2.connect(g);
      g.connect(master);
      osc1.start();
      osc2.start();
      this.stopCurrentNodes = () => {
        try {
          osc1.stop();
          osc2.stop();
          osc1.disconnect();
          osc2.disconnect();
          g.disconnect();
          master.disconnect();
        } catch {}
      };
      return;
    }

    // Generate 3-second seamless noise buffer once per activation
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      if (kind === 'brown' || kind === 'ocean') {
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 3.2;
      } else {
        // Rain/waterfall: soft pink-ish noise
        lastOut = 0.85 * lastOut + 0.15 * white;
        data[i] = lastOut * 1.4;
      }
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = kind === 'rain' || kind === 'waterfall' ? 'bandpass' : 'lowpass';
    filter.frequency.value =
      kind === 'waterfall' ? 950 : kind === 'rain' ? 1100 : kind === 'ocean' ? 520 : 320;
    if (kind === 'rain' || kind === 'waterfall') filter.Q.value = 0.55;

    let lfo: OscillatorNode | null = null;
    let lfoGain: GainNode | null = null;
    const nodeGain = ctx.createGain();
    nodeGain.gain.value = kind === 'ocean' ? 0.5 : 0.7;

    if (kind === 'ocean') {
      lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.14;
      lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.35;
      lfo.connect(lfoGain);
      lfoGain.connect(nodeGain.gain);
      lfo.start();
    }

    source.connect(filter);
    filter.connect(nodeGain);
    nodeGain.connect(master);
    source.start();

    this.stopCurrentNodes = () => {
      try {
        source.stop();
        lfo?.stop();
        source.disconnect();
        filter.disconnect();
        nodeGain.disconnect();
        lfoGain?.disconnect();
        master.disconnect();
      } catch {}
    };
  }
}

export const focusAudioEngine = new FocusAudioEngine();
