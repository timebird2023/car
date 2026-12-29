import { EngineType } from './types';

export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private engineSrc: AudioBufferSourceNode | null = null;
  private engineGain: GainNode | null = null;
  private skidSrc: AudioBufferSourceNode | null = null;
  private skidGain: GainNode | null = null;
  private rainSrc: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private beltSrc: AudioBufferSourceNode | null = null;
  private beltGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private hornSrc: AudioBufferSourceNode | null = null;
  private muted = false;
  private initialized = false;
  private loadingPromise: Promise<void> | null = null;
  private currentEngineType: EngineType = 'petrol';
  private tickToggle = false;
  private sirenPhase = 0;

  public async unlock(): Promise<void> {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }
    if (!this.loadingPromise) {
      this.loadingPromise = this.preloadAll();
    }
    await this.loadingPromise;
    if (!this.initialized && this.ctx && this.masterGain) {
      this.setupLoops();
      this.initialized = true;
    }
  }

  private async preloadAll(): Promise<void> {
    const files: Record<string, string> = {
      eng_petrol: '/audio/eng_petrol.flac',
      eng_diesel: '/audio/eng_diesel.flac',
      horn_a: '/audio/horn_a.flac',
      horn_b: '/audio/horn_b.flac',
      crash_metal: '/audio/crash_metal.flac',
      crash_glass: '/audio/crash_glass.flac',
      crash_bar: '/audio/crash_bar.flac',
      crash_hood: '/audio/crash_hood.flac',
      skid: '/audio/skid.flac',
      lever: '/audio/lever.flac',
      tick: '/audio/tick.flac',
      tock: '/audio/tock.flac',
      belt: '/audio/belt.flac',
      rain: '/audio/rain.flac',
    };

    await Promise.all(
      Object.entries(files).map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          if (this.ctx) {
            const buf = await this.ctx.decodeAudioData(arr);
            this.buffers.set(key, buf);
          }
        } catch {
          // Graceful fallback if audio decode fails
        }
      })
    );
  }

  private setupLoops(): void {
    if (!this.ctx || !this.masterGain) return;
    this.startEngineLoop(this.currentEngineType);

    const skidBuf = this.buffers.get('skid');
    if (skidBuf) {
      this.skidGain = this.ctx.createGain();
      this.skidGain.gain.value = 0;
      this.skidGain.connect(this.masterGain);
      this.skidSrc = this.ctx.createBufferSource();
      this.skidSrc.buffer = skidBuf;
      this.skidSrc.loop = true;
      this.skidSrc.connect(this.skidGain);
      this.skidSrc.start();
    }

    const rainBuf = this.buffers.get('rain');
    if (rainBuf) {
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      this.rainGain.connect(this.masterGain);
      this.rainSrc = this.ctx.createBufferSource();
      this.rainSrc.buffer = rainBuf;
      this.rainSrc.loop = true;
      this.rainSrc.connect(this.rainGain);
      this.rainSrc.start();
    }

    const beltBuf = this.buffers.get('belt');
    if (beltBuf) {
      this.beltGain = this.ctx.createGain();
      this.beltGain.gain.value = 0;
      this.beltGain.connect(this.masterGain);
      this.beltSrc = this.ctx.createBufferSource();
      this.beltSrc.buffer = beltBuf;
      this.beltSrc.loop = true;
      this.beltSrc.connect(this.beltGain);
      this.beltSrc.start();
    }

    // Dual-tone Algerian police siren oscillator
    this.sirenGain = this.ctx.createGain();
    this.sirenGain.gain.value = 0;
    this.sirenGain.connect(this.masterGain);
    this.sirenOsc = this.ctx.createOscillator();
    this.sirenOsc.type = 'sawtooth';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 950;
    filter.Q.value = 2.0;
    this.sirenOsc.connect(filter);
    filter.connect(this.sirenGain);
    this.sirenOsc.start();
  }

  public setEngineType(type: EngineType): void {
    if (this.currentEngineType === type) return;
    this.currentEngineType = type;
    if (this.initialized) this.startEngineLoop(type);
  }

  private startEngineLoop(type: EngineType): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.engineSrc) {
      try { this.engineSrc.stop(); } catch {}
      this.engineSrc.disconnect();
      this.engineSrc = null;
    }
    const buf = this.buffers.get(type === 'diesel' ? 'eng_diesel' : 'eng_petrol') ?? this.buffers.get('eng_petrol');
    if (!buf) return;
    if (!this.engineGain) {
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineGain.connect(this.masterGain);
    }
    this.engineSrc = this.ctx.createBufferSource();
    this.engineSrc.buffer = buf;
    this.engineSrc.loop = true;
    this.engineSrc.connect(this.engineGain);
    this.engineSrc.start();
  }

  public update(params: {
    active: boolean;
    engineRunning: boolean;
    rpm: number;
    maxRpm: number;
    throttle: number;
    pitchMul: number;
    skid: number;
    raining: boolean;
    beltWarn: boolean;
    policeChasing: boolean;
    policeDistM: number;
    dt: number;
  }): void {
    if (!this.ctx || !this.initialized) return;
    const now = this.ctx.currentTime;

    if (this.engineSrc && this.engineGain) {
      if (!params.active || !params.engineRunning) {
        this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      } else {
        const rpmNorm = Math.max(0.08, Math.min(1.15, params.rpm / params.maxRpm));
        const rate = (0.58 + rpmNorm * 1.48) * params.pitchMul;
        const vol = 0.14 + rpmNorm * 0.24 + params.throttle * 0.14;
        this.engineSrc.playbackRate.setTargetAtTime(rate, now, 0.05);
        this.engineGain.gain.setTargetAtTime(vol, now, 0.06);
      }
    }

    if (this.skidGain) {
      this.skidGain.gain.setTargetAtTime(params.active ? params.skid * 0.34 : 0, now, 0.05);
    }
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(params.active && params.raining ? 0.18 : 0, now, 0.25);
    }
    if (this.beltGain) {
      this.beltGain.gain.setTargetAtTime(params.active && params.beltWarn ? 0.22 : 0, now, 0.12);
    }
    if (this.sirenOsc && this.sirenGain) {
      if (params.active && params.policeChasing) {
        this.sirenPhase += params.dt * 2.1;
        const freq = Math.floor(this.sirenPhase) % 2 === 0 ? 640 : 880;
        const distFade = Math.max(0.03, Math.min(1, 1 - params.policeDistM / 140));
        this.sirenOsc.frequency.setTargetAtTime(freq, now, 0.03);
        this.sirenGain.gain.setTargetAtTime(0.14 * distFade, now, 0.06);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, now, 0.1);
      }
    }
  }

  public playOneShot(key: string, vol = 0.65, rate = 1.0): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const buf = this.buffers.get(key);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g);
    g.connect(this.masterGain);
    src.start();
  }

  public playShift(): void {
    this.playOneShot('lever', 0.48, 0.95 + Math.random() * 0.12);
  }

  public playBlinker(): void {
    this.tickToggle = !this.tickToggle;
    this.playOneShot(this.tickToggle ? 'tick' : 'tock', 0.35, 1);
  }

  public playBump(hard: boolean, intensity = 0.8): void {
    this.playOneShot(hard ? 'crash_bar' : 'crash_hood', (hard ? 0.62 : 0.25) * intensity, hard ? 0.88 : 1.1);
  }

  public playCrash(intensity = 0.8): void {
    this.playOneShot('crash_metal', 0.65 * intensity, 0.9 + Math.random() * 0.2);
    if (intensity > 0.65) {
      this.playOneShot('crash_glass', 0.35 * intensity, 1.0);
    }
  }

  public playGearGrind(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.linearRampToValueAtTime(68, now + 0.26);
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 34;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 48;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.29);
    lfo.stop(now + 0.29);
  }

  public playStarter(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.linearRampToValueAtTime(155, now + 0.32);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playRadarShutter(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1250, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.08);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public setHorn(on: boolean, useAlt = false): void {
    if (!this.ctx || !this.masterGain || this.muted) {
      if (this.hornSrc) {
        try { this.hornSrc.stop(); } catch {}
        this.hornSrc = null;
      }
      return;
    }
    if (on && !this.hornSrc) {
      const buf = this.buffers.get(useAlt ? 'horn_b' : 'horn_a');
      if (!buf) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = 0.55;
      src.connect(g);
      g.connect(this.masterGain);
      src.start();
      this.hornSrc = src;
    } else if (!on && this.hornSrc) {
      try { this.hornSrc.stop(); } catch {}
      this.hornSrc = null;
    }
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public dispose(): void {
    try { this.engineSrc?.stop(); } catch {}
    try { this.skidSrc?.stop(); } catch {}
    try { this.rainSrc?.stop(); } catch {}
    try { this.beltSrc?.stop(); } catch {}
    try { this.sirenOsc?.stop(); } catch {}
    try { this.hornSrc?.stop(); } catch {}
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
