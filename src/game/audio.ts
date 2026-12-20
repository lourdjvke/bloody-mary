import { VehicleType, WeaponCategory } from './types';

/**
 * Procedural Web Audio tactical sound engine (zero external audio files).
 * Models real ballistic acoustics: supersonic N-wave crack, saturated muzzle blast,
 * outdoor spectral-darkening echo tail, delayed brass clinks, and formant-filtered
 * glottal vocal grunts.
 */
class TacticalAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private saturationCurve: Float32Array<ArrayBuffer> | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicRunning = false;
  private volumeMaster = 0.8;
  private volumeSfx = 0.9;
  private volumeMusic = 0.35;
  private muted = false;

  // Continuous loop nodes
  private vehicleOsc: OscillatorNode | null = null;
  private vehicleSubOsc: OscillatorNode | null = null;
  private vehicleFilter: BiquadFilterNode | null = null;
  private vehicleGain: GainNode | null = null;
  private vehicleNoise: AudioBufferSourceNode | null = null;
  private vehicleType: VehicleType | null = null;

  private planeNoise: AudioBufferSourceNode | null = null;
  private planeOsc: OscillatorNode | null = null;
  private planeGain: GainNode | null = null;

  private windNoise: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;

  private lastMinigunWhir = 0;

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain.connect(this.masterGain);
        this.musicGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.noiseBuffer = this.createNoiseBuffer(this.ctx);
        this.saturationCurve = this.createSaturationCurve(2.4);
        this.applyGains();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // ignore audio init restrictions
    }
  }

  public setVolumes(master: number, sfx: number, music: number, muted: boolean): void {
    this.volumeMaster = master;
    this.volumeSfx = sfx;
    this.volumeMusic = music;
    this.muted = muted;
    this.applyGains();
  }

  private applyGains(): void {
    if (!this.masterGain || !this.sfxGain || !this.musicGain || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volumeMaster, t, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.volumeSfx, t, 0.03);
    this.musicGain.gain.setTargetAtTime(this.volumeMusic * 0.25, t, 0.05);
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2.5;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createSaturationCurve(drive: number): Float32Array<ArrayBuffer> {
    const samples = 256;
    const buffer = new ArrayBuffer(samples * 4);
    const curve = new Float32Array(buffer);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * drive);
    }
    return curve;
  }

  public startLobbyMusic(): void {
    if (this.musicRunning) return;
    this.musicRunning = true;
    const playPulse = () => {
      if (!this.musicRunning || !this.ctx || !this.musicGain || this.muted) return;
      if (this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const notes = [41.2, 41.2, 49.0, 38.89];
      const idx = Math.floor(Date.now() / 3200) % notes.length;
      osc.frequency.setValueAtTime(notes[idx], t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(160, t);
      filter.frequency.exponentialRampToValueAtTime(95, t + 2.8);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.35, t + 0.45);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 3.0);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 3.1);
    };
    playPulse();
    this.musicTimer = window.setInterval(playPulse, 3100);
  }

  public stopLobbyMusic(): void {
    this.musicRunning = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public playUiClick(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.045);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  /**
   * 3-layer realistic firearm synthesis:
   * 1) Supersonic ballistic crack (high-passed N-wave transient)
   * 2) Muzzle blast (waveshaper-saturated noise + sub-bass gas expansion pitch sweep)
   * 3) Outdoor environment tail (spectral darkening echo) + brass shell casing clink
   */
  public playGunshot(
    category: WeaponCategory,
    suppressed: boolean,
    distanceFactor = 1,
    weaponId?: string
  ): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const vol = Math.max(0.04, Math.min(1, distanceFactor));

    if (category === 'MELEE') {
      const isAxe = weaponId === 'crimson_hatchet';
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(isAxe ? 780 : 1600, t);
      filter.frequency.exponentialRampToValueAtTime(isAxe ? 190 : 420, t + (isAxe ? 0.19 : 0.13));
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime((isAxe ? 0.42 : 0.28) * vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (isAxe ? 0.21 : 0.15));
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.23);
      return;
    }

    let blastDur = 0.18;
    let crackFreq = 2900;
    let crackDur = 0.032;
    let bodyStartFreq = 165;
    let bodyEndFreq = 38;
    let tailDur = 0.65;
    let tailAmp = 0.16;
    let amp = 0.5;
    let casingPing = true;

    const jitter = 0.94 + Math.random() * 0.12;

    if (weaponId === 'm134_hellfire') {
      blastDur = 0.095;
      crackFreq = 3100;
      crackDur = 0.022;
      bodyStartFreq = 152;
      bodyEndFreq = 42;
      tailDur = 0.45;
      tailAmp = 0.14;
      amp = 0.48;
      // Mechanical chain-gun motor buzz
      if (t - this.lastMinigunWhir > 0.09 && vol > 0.35) {
        this.lastMinigunWhir = t;
        const whir = this.ctx.createOscillator();
        const wGain = this.ctx.createGain();
        whir.type = 'sawtooth';
        whir.frequency.setValueAtTime(118 + Math.random() * 14, t);
        wGain.gain.setValueAtTime(0.075 * vol, t);
        wGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        const wFilt = this.ctx.createBiquadFilter();
        wFilt.type = 'bandpass';
        wFilt.frequency.setValueAtTime(420, t);
        whir.connect(wFilt);
        wFilt.connect(wGain);
        wGain.connect(this.sfxGain);
        whir.start(t);
        whir.stop(t + 0.1);
      }
    } else if (weaponId === 'widowmaker_db') {
      blastDur = 0.38;
      crackFreq = 1950;
      crackDur = 0.055;
      bodyStartFreq = 135;
      bodyEndFreq = 26;
      tailDur = 1.15;
      tailAmp = 0.28;
      amp = 0.88;
      casingPing = false;
    } else if (weaponId === 'bloodhound_44') {
      blastDur = 0.25;
      crackFreq = 2400;
      crackDur = 0.04;
      bodyStartFreq = 210;
      bodyEndFreq = 40;
      tailDur = 0.92;
      tailAmp = 0.22;
      amp = 0.72;
      casingPing = false;
    } else if (weaponId === 'pkp_butcher') {
      blastDur = 0.22;
      crackFreq = 2350;
      crackDur = 0.036;
      bodyStartFreq = 148;
      bodyEndFreq = 34;
      tailDur = 0.85;
      tailAmp = 0.2;
      amp = 0.62;
    } else if (category === 'SMG') {
      blastDur = 0.11;
      crackFreq = 3400;
      crackDur = 0.022;
      bodyStartFreq = 210;
      bodyEndFreq = 52;
      tailDur = 0.36;
      tailAmp = 0.09;
      amp = 0.38;
    } else if (category === 'SNIPER') {
      blastDur = 0.44;
      crackFreq = 1850;
      crackDur = 0.062;
      bodyStartFreq = 132;
      bodyEndFreq = 24;
      tailDur = 1.45;
      tailAmp = 0.34;
      amp = 0.92;
    } else if (category === 'SHOTGUN') {
      blastDur = 0.32;
      crackFreq = 2000;
      crackDur = 0.048;
      bodyStartFreq = 140;
      bodyEndFreq = 28;
      tailDur = 1.0;
      tailAmp = 0.24;
      amp = 0.82;
      casingPing = false;
    } else if (category === 'LMG') {
      blastDur = 0.19;
      crackFreq = 2500;
      crackDur = 0.032;
      bodyStartFreq = 158;
      bodyEndFreq = 38;
      tailDur = 0.78;
      tailAmp = 0.18;
      amp = 0.56;
    } else if (category === 'PISTOL') {
      blastDur = 0.12;
      crackFreq = 3100;
      crackDur = 0.024;
      bodyStartFreq = 225;
      bodyEndFreq = 54;
      tailDur = 0.42;
      tailAmp = 0.1;
      amp = 0.42;
    } else if (category === 'MARKSMAN') {
      blastDur = 0.28;
      crackFreq = 2200;
      crackDur = 0.044;
      bodyStartFreq = 152;
      bodyEndFreq = 32;
      tailDur = 1.05;
      tailAmp = 0.24;
      amp = 0.68;
    }

    if (suppressed) {
      amp *= 0.46;
      blastDur *= 0.55;
      tailAmp *= 0.25;
      tailDur *= 0.35;
    }

    // Layer 1: Supersonic crack (high-passed N-wave transient) — omitted when suppressed
    if (!suppressed) {
      const crack = this.ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;
      const cFilter = this.ctx.createBiquadFilter();
      cFilter.type = 'highpass';
      cFilter.frequency.setValueAtTime(crackFreq * jitter, t);
      cFilter.frequency.linearRampToValueAtTime(crackFreq * 0.42, t + crackDur);
      const cGain = this.ctx.createGain();
      cGain.gain.setValueAtTime(amp * 0.95 * vol, t);
      cGain.gain.linearRampToValueAtTime(0.001, t + crackDur);
      crack.connect(cFilter);
      cFilter.connect(cGain);
      cGain.connect(this.sfxGain);
      crack.start(t, Math.random() * 0.5);
      crack.stop(t + crackDur + 0.01);
    }

    // Layer 2A: Muzzle blast saturated broadband expansion
    const blast = this.ctx.createBufferSource();
    blast.buffer = this.noiseBuffer;
    const bFilter = this.ctx.createBiquadFilter();
    bFilter.type = suppressed ? 'bandpass' : 'lowpass';
    bFilter.frequency.setValueAtTime((suppressed ? 1400 : 4800) * jitter, t);
    bFilter.frequency.exponentialRampToValueAtTime(suppressed ? 420 : 280, t + blastDur);
    bFilter.Q.setValueAtTime(suppressed ? 1.8 : 0.7, t);

    const shaper = this.ctx.createWaveShaper();
    if (this.saturationCurve) {
      shaper.curve = this.saturationCurve;
    }
    const bGain = this.ctx.createGain();
    bGain.gain.setValueAtTime(amp * 0.85 * vol, t);
    bGain.gain.exponentialRampToValueAtTime(0.001, t + blastDur);

    blast.connect(bFilter);
    bFilter.connect(shaper);
    shaper.connect(bGain);
    bGain.connect(this.sfxGain);
    blast.start(t, Math.random() * 0.8);
    blast.stop(t + blastDur + 0.02);

    // Layer 2B: Sub-bass pressure punch
    const punch = this.ctx.createOscillator();
    const pGain = this.ctx.createGain();
    punch.type = suppressed ? 'sine' : 'triangle';
    punch.frequency.setValueAtTime(bodyStartFreq * jitter * (suppressed ? 0.85 : 1.0), t);
    punch.frequency.exponentialRampToValueAtTime(bodyEndFreq, t + Math.min(0.16, blastDur * 0.72));
    pGain.gain.setValueAtTime(amp * (suppressed ? 0.35 : 0.85) * vol, t);
    pGain.gain.exponentialRampToValueAtTime(0.001, t + Math.min(0.2, blastDur * 0.85));
    punch.connect(pGain);
    pGain.connect(this.sfxGain);
    punch.start(t);
    punch.stop(t + 0.22);

    // Layer 3: Outdoor spectral-darkening echo tail (reflection + rolling decay)
    if (vol > 0.15 && !suppressed) {
      const tail = this.ctx.createBufferSource();
      tail.buffer = this.noiseBuffer;
      const tFilter = this.ctx.createBiquadFilter();
      tFilter.type = 'lowpass';
      tFilter.frequency.setValueAtTime(2800 * jitter, t + 0.02);
      tFilter.frequency.exponentialRampToValueAtTime(340, t + tailDur);
      const tGain = this.ctx.createGain();
      tGain.gain.setValueAtTime(0.001, t);
      tGain.gain.linearRampToValueAtTime(tailAmp * vol, t + 0.055);
      tGain.gain.exponentialRampToValueAtTime(0.001, t + tailDur);
      tail.connect(tFilter);
      tFilter.connect(tGain);
      tGain.connect(this.sfxGain);
      tail.start(t + 0.015, Math.random() * 0.7);
      tail.stop(t + tailDur + 0.03);

      // Single crisp slapback reflection off distant structures
      if (tailDur > 0.55) {
        const echoDelay = 0.14 + Math.random() * 0.09;
        const echo = this.ctx.createBufferSource();
        echo.buffer = this.noiseBuffer;
        const eFilter = this.ctx.createBiquadFilter();
        eFilter.type = 'bandpass';
        eFilter.frequency.setValueAtTime(920, t + echoDelay);
        const eGain = this.ctx.createGain();
        eGain.gain.setValueAtTime(tailAmp * 0.42 * vol, t + echoDelay);
        eGain.gain.exponentialRampToValueAtTime(0.001, t + echoDelay + 0.28);
        echo.connect(eFilter);
        eFilter.connect(eGain);
        eGain.connect(this.sfxGain);
        echo.start(t + echoDelay, Math.random() * 0.4);
        echo.stop(t + echoDelay + 0.3);
      }
    }

    // Layer 4: Delayed metallic brass shell casing clink (player shots only)
    if (casingPing && distanceFactor >= 0.92 && Math.random() < 0.72) {
      const clinkDelay = 0.34 + Math.random() * 0.22;
      const clinkOsc = this.ctx.createOscillator();
      const clinkGain = this.ctx.createGain();
      clinkOsc.type = 'sine';
      const baseClink = 4100 + Math.random() * 1400;
      clinkOsc.frequency.setValueAtTime(baseClink, t + clinkDelay);
      clinkOsc.frequency.exponentialRampToValueAtTime(baseClink * 0.86, t + clinkDelay + 0.04);
      clinkGain.gain.setValueAtTime(0.022, t + clinkDelay);
      clinkGain.gain.exponentialRampToValueAtTime(0.001, t + clinkDelay + 0.05);
      clinkOsc.connect(clinkGain);
      clinkGain.connect(this.sfxGain);
      clinkOsc.start(t + clinkDelay);
      clinkOsc.stop(t + clinkDelay + 0.06);
    }
  }

  /** Heavy 120mm tank main cannon blast with deep pressure wave + rolling rumble */
  public playCannonBlast(distanceFactor = 1): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const vol = Math.max(0.1, Math.min(1, distanceFactor));

    // Metallic breech crack
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, t);
    filter.frequency.exponentialRampToValueAtTime(95, t + 1.55);
    const shaper = this.ctx.createWaveShaper();
    if (this.saturationCurve) shaper.curve = this.saturationCurve;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(1.0 * vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.65);
    noise.connect(filter);
    filter.connect(shaper);
    shaper.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(t);
    noise.stop(t + 1.7);

    // Massive sub-bass boom
    const sub = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, t);
    sub.frequency.exponentialRampToValueAtTime(20, t + 0.85);
    sGain.gain.setValueAtTime(0.95 * vol, t);
    sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    sub.connect(sGain);
    sGain.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 0.95);
  }

  /**
   * Formant-filtered glottal source synthesis for human combat vocalizations:
   * - 'hit': sharp pain grunt with upward F0 spike + elevated F2/F3 tension
   * - 'death': longer descending groan/gasp with turbulent aspiration noise
   * - 'jump' / 'melee': clipped effort grunt
   */
  public playGrunt(
    kind: 'hit' | 'death' | 'jump' | 'melee',
    pitchScale = 1.0,
    distanceFactor = 1.0
  ): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1, distanceFactor));
    if (vol < 0.1) return;

    const jitter = 0.92 + Math.random() * 0.16;
    const f0Base = (kind === 'death' ? 112 : kind === 'hit' ? 132 : 118) * pitchScale * jitter;
    const dur = kind === 'death' ? 0.56 : kind === 'hit' ? 0.24 : 0.16;
    const peakGain = (kind === 'death' ? 0.34 : kind === 'hit' ? 0.28 : 0.18) * vol;

    // Glottal pulse train (sawtooth rich in harmonics)
    const glottal = this.ctx.createOscillator();
    glottal.type = 'sawtooth';
    if (kind === 'hit') {
      glottal.frequency.setValueAtTime(f0Base, t);
      glottal.frequency.exponentialRampToValueAtTime(f0Base * 1.78, t + 0.045);
      glottal.frequency.exponentialRampToValueAtTime(f0Base * 0.85, t + dur);
    } else if (kind === 'death') {
      glottal.frequency.setValueAtTime(f0Base * 1.45, t);
      glottal.frequency.exponentialRampToValueAtTime(f0Base * 0.58, t + dur);
    } else {
      glottal.frequency.setValueAtTime(f0Base * 0.95, t);
      glottal.frequency.exponentialRampToValueAtTime(f0Base * 1.32, t + 0.04);
      glottal.frequency.exponentialRampToValueAtTime(f0Base * 0.8, t + dur);
    }

    // Turbulent breath/aspiration noise
    const breath = this.ctx.createBufferSource();
    breath.buffer = this.noiseBuffer;
    const breathGain = this.ctx.createGain();
    breathGain.gain.setValueAtTime(kind === 'death' ? 0.42 : 0.28, t);
    breathGain.gain.linearRampToValueAtTime(kind === 'death' ? 0.72 : 0.15, t + dur);

    // Master source bus into parallel elevated stress formants
    const sourceBus = this.ctx.createGain();
    sourceBus.gain.setValueAtTime(0.001, t);
    sourceBus.gain.linearRampToValueAtTime(peakGain, t + 0.025);
    sourceBus.gain.exponentialRampToValueAtTime(0.001, t + dur);

    glottal.connect(sourceBus);
    breath.connect(breathGain);
    breathGain.connect(sourceBus);

    // Elevated stress formant frequencies (shifted higher for pressed pain tension)
    const formants: Array<{ freq: number; q: number; gain: number }> = [
      { freq: (kind === 'death' ? 540 : 680) * Math.min(1.22, Math.sqrt(pitchScale)), q: 6.5, gain: 0.95 },
      { freq: (kind === 'death' ? 1420 : 1860) * Math.min(1.2, Math.sqrt(pitchScale)), q: 11.0, gain: 0.68 },
      { freq: 2820 * Math.min(1.15, Math.sqrt(pitchScale)), q: 14.0, gain: 0.36 },
      { freq: 3820, q: 14.0, gain: 0.18 },
    ];

    for (const f of formants) {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(f.freq * jitter, t);
      if (kind === 'death') {
        bp.frequency.exponentialRampToValueAtTime(f.freq * 0.78, t + dur);
      }
      bp.Q.setValueAtTime(f.q, t);
      const fg = this.ctx.createGain();
      fg.gain.setValueAtTime(f.gain, t);
      sourceBus.connect(bp);
      bp.connect(fg);
      fg.connect(this.sfxGain);
    }

    glottal.start(t);
    glottal.stop(t + dur + 0.04);
    breath.start(t, Math.random() * 0.8);
    breath.stop(t + dur + 0.04);
  }

  /** Wet crimson ballistic flesh impact / headshot crunch */
  public playBloodImpact(headshot: boolean, distanceFactor = 1): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const vol = Math.max(0.1, Math.min(1, distanceFactor));

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(headshot ? 2100 : 880, t);
    bp.frequency.exponentialRampToValueAtTime(headshot ? 480 : 240, t + (headshot ? 0.11 : 0.08));
    bp.Q.setValueAtTime(2.2, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime((headshot ? 0.36 : 0.22) * vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (headshot ? 0.12 : 0.09));
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t, Math.random() * 0.6);
    src.stop(t + 0.14);
  }

  public startVehicleEngine(type: VehicleType): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    if (this.vehicleType === type && this.vehicleOsc) return;
    this.stopVehicleEngine();
    this.vehicleType = type;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    if (type === 'bike') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(76, t);
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(38, t);
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(380, t);
      filt.Q.setValueAtTime(2.0, t);
      gain.gain.setValueAtTime(0.11, t);
    } else if (type === 'tank') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(34, t);
      sub.type = 'square';
      sub.frequency.setValueAtTime(17, t);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(150, t);
      gain.gain.setValueAtTime(0.22, t);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(52, t);
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(26, t);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(240, t);
      gain.gain.setValueAtTime(0.14, t);
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(type === 'tank' ? 0.35 : 0.14, t);

    osc.connect(filt);
    sub.connect(filt);
    noise.connect(nGain);
    nGain.connect(filt);
    filt.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    sub.start(t);
    noise.start(t);

    this.vehicleOsc = osc;
    this.vehicleSubOsc = sub;
    this.vehicleFilter = filt;
    this.vehicleGain = gain;
    this.vehicleNoise = noise;
  }

  public updateVehicleEngine(speedRatio: number): void {
    if (!this.ctx || !this.vehicleOsc || !this.vehicleSubOsc || !this.vehicleFilter || !this.vehicleType) return;
    const s = Math.max(0, Math.min(1, speedRatio));
    const t = this.ctx.currentTime;
    if (this.vehicleType === 'bike') {
      this.vehicleOsc.frequency.setTargetAtTime(76 + s * 168, t, 0.06);
      this.vehicleSubOsc.frequency.setTargetAtTime(38 + s * 84, t, 0.06);
      this.vehicleFilter.frequency.setTargetAtTime(340 + s * 900, t, 0.06);
    } else if (this.vehicleType === 'tank') {
      this.vehicleOsc.frequency.setTargetAtTime(34 + s * 28, t, 0.1);
      this.vehicleSubOsc.frequency.setTargetAtTime(17 + s * 14, t, 0.1);
      this.vehicleFilter.frequency.setTargetAtTime(140 + s * 180, t, 0.1);
    } else {
      this.vehicleOsc.frequency.setTargetAtTime(52 + s * 78, t, 0.08);
      this.vehicleSubOsc.frequency.setTargetAtTime(26 + s * 39, t, 0.08);
      this.vehicleFilter.frequency.setTargetAtTime(220 + s * 420, t, 0.08);
    }
  }

  public stopVehicleEngine(): void {
    try {
      this.vehicleOsc?.stop();
      this.vehicleSubOsc?.stop();
      this.vehicleNoise?.stop();
    } catch {
      // already stopped
    }
    this.vehicleOsc = null;
    this.vehicleSubOsc = null;
    this.vehicleNoise = null;
    this.vehicleFilter = null;
    this.vehicleGain = null;
    this.vehicleType = null;
  }

  public startPlaneRoar(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.planeNoise) return;
    const t = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(320, t);

    const prop = this.ctx.createOscillator();
    prop.type = 'sawtooth';
    prop.frequency.setValueAtTime(64, t);
    const pGain = this.ctx.createGain();
    pGain.gain.setValueAtTime(0.28, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.5);

    noise.connect(filt);
    prop.connect(pGain);
    pGain.connect(filt);
    filt.connect(gain);
    gain.connect(this.sfxGain);

    noise.start(t);
    prop.start(t);
    this.planeNoise = noise;
    this.planeOsc = prop;
    this.planeGain = gain;
  }

  public stopPlaneRoar(): void {
    try {
      this.planeNoise?.stop();
      this.planeOsc?.stop();
    } catch {
      // ignore
    }
    this.planeNoise = null;
    this.planeOsc = null;
    this.planeGain = null;
  }

  public startWindRush(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.windNoise) return;
    const t = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(420, t);
    filt.Q.setValueAtTime(0.85, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    noise.connect(filt);
    filt.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(t);
    this.windNoise = noise;
    this.windFilter = filt;
    this.windGain = gain;
  }

  public updateWindRush(intensity: number): void {
    if (!this.ctx || !this.windFilter || !this.windGain) return;
    const k = Math.max(0.1, Math.min(1, intensity));
    const t = this.ctx.currentTime;
    this.windFilter.frequency.setTargetAtTime(280 + k * 780, t, 0.08);
    this.windGain.gain.setTargetAtTime(0.06 + k * 0.24, t, 0.08);
  }

  public stopWindRush(): void {
    try {
      this.windNoise?.stop();
    } catch {
      // ignore
    }
    this.windNoise = null;
    this.windFilter = null;
    this.windGain = null;
  }

  public playParachuteOpen(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(340, t);
    filt.frequency.exponentialRampToValueAtTime(1100, t + 0.14);
    filt.frequency.exponentialRampToValueAtTime(220, t + 0.55);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.04, t);
    gain.gain.linearRampToValueAtTime(0.55, t + 0.11);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.65);
  }

  public playDryFire(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1600, t);
    osc.frequency.exponentialRampToValueAtTime(600, t + 0.025);
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.035);
  }

  public playReload(duration: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const clicks = [0.08, duration * 0.42, duration * 0.78];
    const freqs = [520, 680, 920];
    clicks.forEach((delay, idx) => {
      const t = this.ctx!.currentTime + delay;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freqs[idx], t);
      osc.frequency.exponentialRampToValueAtTime(freqs[idx] * 0.48, t + 0.06);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.08);
    });
  }

  public playHitMarker(headshot: boolean, killed: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = headshot ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(headshot ? 1950 : 1120, t);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 1200 : 480, t + (headshot ? 0.09 : 0.05));
    gain.gain.setValueAtTime(headshot ? 0.25 : 0.17, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (headshot ? 0.1 : 0.055));
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.12);

    if (killed) {
      const kOsc = this.ctx.createOscillator();
      const kGain = this.ctx.createGain();
      kOsc.type = 'sine';
      kOsc.frequency.setValueAtTime(640, t + 0.03);
      kOsc.frequency.exponentialRampToValueAtTime(980, t + 0.16);
      kGain.gain.setValueAtTime(0.22, t + 0.03);
      kGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      kOsc.connect(kGain);
      kGain.connect(this.sfxGain);
      kOsc.start(t + 0.03);
      kOsc.stop(t + 0.24);
    }
  }

  public playExplosion(distanceFactor = 1): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1, distanceFactor));
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, t);
    filter.frequency.exponentialRampToValueAtTime(55, t + 1.15);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.95 * vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(t);
    noise.stop(t + 1.3);

    const sub = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, t);
    sub.frequency.exponentialRampToValueAtTime(22, t + 0.55);
    sGain.gain.setValueAtTime(0.7 * vol, t);
    sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    sub.connect(sGain);
    sGain.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 0.65);
  }

  public playFlashRing(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(3400, t);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 2.3);
  }

  public playSmokeHiss(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1800, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.02, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 1.45);
  }

  public playGrenadeBounce(speedRatio = 0.6): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980 + Math.random() * 240, t);
    osc.frequency.exponentialRampToValueAtTime(380, t + 0.045);
    gain.gain.setValueAtTime(0.14 * Math.min(1, speedRatio), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  public playFootstep(surface: 'concrete' | 'metal' | 'dirt' | 'wood'): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(
      surface === 'metal' ? 1400 : surface === 'wood' ? 520 : surface === 'dirt' ? 360 : 620,
      t
    );
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.065, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.085);
  }

  public playDoor(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.linearRampToValueAtTime(95, t + 0.22);
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.28);
  }

  public playPickup(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.setValueAtTime(780, t + 0.06);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  public playVictory(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => {
      const t = this.ctx!.currentTime + i * 0.12;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  public playDefeat(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const notes = [330, 293.66, 220];
    notes.forEach((n, i) => {
      const t = this.ctx!.currentTime + i * 0.18;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(600, t);
      osc.frequency.setValueAtTime(n, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  }

  public stopAllLoops(): void {
    this.stopVehicleEngine();
    this.stopPlaneRoar();
    this.stopWindRush();
  }
}

export const tacticalAudio = new TacticalAudioEngine();
