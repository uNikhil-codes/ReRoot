/**
 * ReRoot Spatial Cinematic Web Audio Engine
 * Zero external MP3s, zero clipping, frame-synced to the 5-act 22s intro timeline.
 * Honest autoplay handling: never reports enabled until AudioContext is running.
 */
export class CinematicAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private cityGain: GainNode | null = null;
  private trafficFilter: BiquadFilterNode | null = null;
  private tensionGain: GainNode | null = null;
  private tensionFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private forestGain: GainNode | null = null;
  private padGain: GainNode | null = null;
  private lastBirdTime = -1;
  private lastHornTime = -1;
  private lastPassByTime = -1;
  private windBoomFired = false;
  private chimeFired = false;
  public enabled = false;

  private createNoiseBuffer(ctx: AudioContext, type: 'white' | 'brown', seconds = 4): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * seconds;
    const buffer = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        if (type === 'brown') {
          data[i] = (lastOut + 0.025 * white) / 1.025;
          lastOut = data[i];
          data[i] *= 2.8;
        } else {
          data[i] = white * 0.6;
        }
      }
    }
    return buffer;
  }

  public async enable(): Promise<boolean> {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.setupGraph(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    this.enabled = this.ctx.state === 'running';
    if (this.enabled && this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.linearRampToValueAtTime(0.72, this.ctx.currentTime + 0.35);
    }
    return this.enabled;
  }

  public disable() {
    this.enabled = false;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.linearRampToValueAtTime(0.0, this.ctx.currentTime + 0.25);
    }
  }

  public async toggle(): Promise<boolean> {
    if (this.enabled) {
      this.disable();
      return false;
    }
    return this.enable();
  }

  public resetTriggers() {
    this.windBoomFired = false;
    this.chimeFired = false;
    this.lastBirdTime = -1;
    this.lastHornTime = -1;
    this.lastPassByTime = -1;
  }

  private setupGraph(ctx: AudioContext) {
    const master = ctx.createGain();
    master.gain.value = 0;

    // Gentle limiter/compressor prevents any harsh clipping
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.01;
    compressor.release.value = 0.22;

    master.connect(compressor);
    compressor.connect(ctx.destination);
    this.masterGain = master;

    const brownBuf = this.createNoiseBuffer(ctx, 'brown', 5);
    const whiteBuf = this.createNoiseBuffer(ctx, 'white', 4);

    // 1. Polluted City Industrial Rumble + Traffic Bed
    const cityGain = ctx.createGain();
    cityGain.gain.value = 0;
    const citySource = ctx.createBufferSource();
    citySource.buffer = brownBuf;
    citySource.loop = true;
    const trafficFilter = ctx.createBiquadFilter();
    trafficFilter.type = 'lowpass';
    trafficFilter.frequency.value = 340;
    trafficFilter.Q.value = 1.2;

    const humOsc = ctx.createOscillator();
    humOsc.type = 'sawtooth';
    humOsc.frequency.value = 44;
    const humFilter = ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 95;
    const humGain = ctx.createGain();
    humGain.gain.value = 0.14;

    citySource.connect(trafficFilter);
    trafficFilter.connect(cityGain);
    humOsc.connect(humFilter);
    humFilter.connect(humGain);
    humGain.connect(cityGain);
    cityGain.connect(master);
    citySource.start();
    humOsc.start();
    this.cityGain = cityGain;
    this.trafficFilter = trafficFilter;

    // 2. CO2 Rising Sub-Bass Tension Chord
    const tensionGain = ctx.createGain();
    tensionGain.gain.value = 0;
    const tensionFilter = ctx.createBiquadFilter();
    tensionFilter.type = 'lowpass';
    tensionFilter.frequency.value = 120;
    [55, 82.41, 110.2].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      const og = ctx.createGain();
      og.gain.value = i === 0 ? 0.35 : 0.14;
      osc.connect(og);
      og.connect(tensionFilter);
      osc.start();
    });
    tensionFilter.connect(tensionGain);
    tensionGain.connect(master);
    this.tensionGain = tensionGain;
    this.tensionFilter = tensionFilter;

    // 3. Mighty Wind Gust Channel
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    const windSource = ctx.createBufferSource();
    windSource.buffer = whiteBuf;
    windSource.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 320;
    windFilter.Q.value = 0.7;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSource.start();
    this.windGain = windGain;
    this.windFilter = windFilter;

    // 4. Forest Canopy Breeze
    const forestGain = ctx.createGain();
    forestGain.gain.value = 0;
    const forestSrc = ctx.createBufferSource();
    forestSrc.buffer = brownBuf;
    forestSrc.loop = true;
    const forestHP = ctx.createBiquadFilter();
    forestHP.type = 'bandpass';
    forestHP.frequency.value = 980;
    forestHP.Q.value = 0.5;
    forestSrc.connect(forestHP);
    forestHP.connect(forestGain);
    forestGain.connect(master);
    forestSrc.start();
    this.forestGain = forestGain;

    // 5. Uplifting Cinematic Forest Pad (Fmaj9 airy breathing swell)
    const padGain = ctx.createGain();
    padGain.gain.value = 0;
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 920;
    [174.61, 220.0, 261.63, 329.63, 392.0].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (i - 2) * 3.5;
      const g = ctx.createGain();
      g.gain.value = 0.085;
      osc.connect(g);
      g.connect(padFilter);
      osc.start();
    });
    padFilter.connect(padGain);
    padGain.connect(master);
    this.padGain = padGain;
  }

  private triggerSubBoom(ctx: AudioContext) {
    if (!this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 1.4);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.65, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 2.0);
  }

  private triggerTrafficPassBy(ctx: AudioContext) {
    if (!this.masterGain) return;
    const now = ctx.currentTime;
    const dur = 1.6;
    const buf = this.createNoiseBuffer(ctx, 'brown', 2);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(220, now);
    filt.frequency.exponentialRampToValueAtTime(520, now + dur * 0.48);
    filt.frequency.exponentialRampToValueAtTime(150, now + dur);
    filt.Q.value = 1.4;
    const panner = ctx.createStereoPanner();
    const dir = Math.random() > 0.5 ? 1 : -1;
    panner.pan.setValueAtTime(-dir * 0.85, now);
    panner.pan.linearRampToValueAtTime(dir * 0.85, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + dur * 0.45);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filt);
    filt.connect(panner);
    panner.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.1);
  }

  private triggerDistantHorn(ctx: AudioContext) {
    if (!this.masterGain) return;
    const now = ctx.currentTime;
    const panner = ctx.createStereoPanner();
    panner.pan.value = (Math.random() - 0.5) * 1.4;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 620;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.04);
    g.gain.setValueAtTime(0.048, now + 0.34);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);

    [388, 466].forEach((f) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.connect(filt);
      o.start(now);
      o.stop(now + 0.55);
    });
    filt.connect(panner);
    panner.connect(g);
    g.connect(this.masterGain);
  }

  private triggerBirdChirp(ctx: AudioContext) {
    if (!this.masterGain) return;
    const now = ctx.currentTime;
    const panner = ctx.createStereoPanner();
    panner.pan.value = (Math.random() - 0.5) * 1.6;
    const base = 2400 + Math.random() * 1400;
    const notes = 2 + Math.floor(Math.random() * 2);

    for (let n = 0; n < notes; n++) {
      const t0 = now + n * (0.14 + Math.random() * 0.06);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, t0);
      osc.frequency.exponentialRampToValueAtTime(base * (1.28 + Math.random() * 0.25), t0 + 0.06);
      osc.frequency.exponentialRampToValueAtTime(base * 0.92, t0 + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.032, t0 + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);
      osc.connect(g);
      g.connect(panner);
      osc.start(t0);
      osc.stop(t0 + 0.14);
    }
    panner.connect(this.masterGain);
  }

  private triggerGlassChime(ctx: AudioContext) {
    if (!this.masterGain) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const t0 = now + i * 0.11;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.075, t0 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.4);
      o.connect(g);
      g.connect(this.masterGain!);
      o.start(t0);
      o.stop(t0 + 2.6);
    });
  }

  /** Synchronize every audio layer to timeline seconds (0..22.5s) */
  public sync(sec: number) {
    if (!this.enabled || !this.ctx || !this.cityGain || !this.tensionGain || !this.windGain || !this.forestGain || !this.padGain) {
      return;
    }
    const now = this.ctx.currentTime;

    // Act 1: Polluted City (0..6.5s) -> fades smoothly down in Act 2 -> gone in Act 3
    const cityLevel =
      sec < 1.2 ? sec / 1.2 * 0.42 :
      sec < 6.0 ? 0.42 :
      sec < 10.6 ? 0.42 * (1 - (sec - 6.0) / 4.6 * 0.72) :
      sec < 12.6 ? 0.12 * (1 - (sec - 10.6) / 2.0) : 0;
    this.cityGain.gain.setTargetAtTime(Math.max(0, cityLevel), now, 0.12);
    this.trafficFilter?.frequency.setTargetAtTime(sec < 4.5 ? 420 : 190, now, 0.2);

    if (sec > 0.6 && sec < 5.2 && sec - this.lastPassByTime > 1.75) {
      this.lastPassByTime = sec;
      this.triggerTrafficPassBy(this.ctx);
    }
    if (sec > 1.4 && sec < 5.0 && sec - this.lastHornTime > 2.3) {
      this.lastHornTime = sec;
      this.triggerDistantHorn(this.ctx);
    }

    // Act 2: CO2 Rising Bass Tension (5.6..11.2s)
    const tensionLevel =
      sec < 5.6 ? 0 :
      sec < 10.4 ? ((sec - 5.6) / 4.8) * 0.48 :
      sec < 12.2 ? 0.48 * (1 - (sec - 10.4) / 1.8) : 0;
    this.tensionGain.gain.setTargetAtTime(Math.max(0, tensionLevel), now, 0.15);
    this.tensionFilter?.frequency.setTargetAtTime(110 + (tensionLevel / 0.48) * 280, now, 0.15);

    // Act 3: Massive Wind Gust (10.2..14.5s)
    if (sec >= 10.5 && !this.windBoomFired) {
      this.windBoomFired = true;
      this.triggerSubBoom(this.ctx);
    }
    const windEnv =
      sec < 9.5 ? 0 :
      sec < 10.6 ? ((sec - 9.5) / 1.1) * 0.18 :
      sec < 11.4 ? 0.18 + ((sec - 10.6) / 0.8) * 0.56 :
      sec < 14.5 ? 0.74 * (1 - (sec - 11.4) / 3.1) : 0;
    this.windGain.gain.setTargetAtTime(Math.max(0, windEnv), now, 0.08);
    this.windFilter?.frequency.setTargetAtTime(
      sec < 11.5 ? 240 + (sec - 9.5) * 320 : Math.max(260, 880 - (sec - 11.5) * 180),
      now,
      0.1,
    );

    // Act 4: Lush Forest Ambience + Uplifting Pad + Birdsong (12.8..22s)
    const forestEnv =
      sec < 12.6 ? 0 :
      sec < 15.0 ? ((sec - 12.6) / 2.4) * 0.32 :
      sec < 20.4 ? 0.32 :
      Math.max(0.08, 0.32 * (1 - (sec - 20.4) / 2.2));
    this.forestGain.gain.setTargetAtTime(Math.max(0, forestEnv), now, 0.2);

    const padEnv =
      sec < 13.0 ? 0 :
      sec < 16.0 ? ((sec - 13.0) / 3.0) * 0.42 :
      sec < 20.2 ? 0.42 :
      Math.max(0.06, 0.42 * (1 - (sec - 20.2) / 2.4));
    this.padGain.gain.setTargetAtTime(Math.max(0, padEnv), now, 0.25);

    if (sec > 13.8 && sec < 19.6 && sec - this.lastBirdTime > 1.45) {
      this.lastBirdTime = sec;
      this.triggerBirdChirp(this.ctx);
    }

    // Act 5: Macro leaf blur soft harmonic chime
    if (sec >= 19.1 && !this.chimeFired) {
      this.chimeFired = true;
      this.triggerGlassChime(this.ctx);
    }
  }

  public dispose() {
    this.disable();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
