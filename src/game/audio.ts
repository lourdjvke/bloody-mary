import { VehicleType, WeaponCategory } from './types';

const REAL_AUDIO_PATHS: Record<string, string[]> = {
  male_hit: [
    '/audio/grunts/male_hit_1.mp3',
    '/audio/grunts/male_hit_2.mp3',
    '/audio/grunts/male_hit_3.mp3',
    '/audio/grunts/male_hit_4.mp3',
    '/audio/grunts/male_hit_5.mp3',
    '/audio/grunts/male_hit_6.mp3',
  ],
  male_death: [
    '/audio/grunts/male_death_1.mp3',
    '/audio/grunts/male_death_2.mp3',
    '/audio/grunts/male_death_3.mp3',
  ],
  male_jump: ['/audio/grunts/male_jump_1.mp3', '/audio/grunts/male_jump_2.mp3'],
  male_melee: ['/audio/grunts/male_melee_1.mp3', '/audio/grunts/male_melee_2.mp3'],
  female_hit: [
    '/audio/grunts/female_hit_1.mp3',
    '/audio/grunts/female_hit_2.mp3',
    '/audio/grunts/female_hit_3.mp3',
  ],
  female_death: ['/audio/grunts/female_death_1.mp3', '/audio/grunts/female_death_2.mp3'],
  female_jump: ['/audio/grunts/female_jump_1.mp3'],
  female_melee: ['/audio/grunts/female_melee_1.mp3'],
  ak: ['/audio/weapons/rifle_ak.mp3', '/audio/weapons/rifle_ak_2.mp3'],
  shotgun: ['/audio/weapons/shotgun.mp3'],
  magnum: ['/audio/weapons/magnum.mp3'],
  pistol: ['/audio/weapons/pistol.mp3'],
  smg: ['/audio/weapons/smg_cz.mp3'],
  sniper: ['/audio/weapons/sniper_mosin.mp3'],
  sniper_heavy: ['/audio/weapons/sniper_heavy.mp3'],
  marksman: ['/audio/weapons/marksman_sks.mp3'],
  reload_ar: ['/audio/weapons/reload_ar.mp3'],
  reload_pistol: ['/audio/weapons/reload_pistol.mp3'],
  shotgun_cock: ['/audio/weapons/shotgun_cock.mp3'],
  explosion: [
    '/audio/fx/explosion_1.mp3',
    '/audio/fx/explosion_2.mp3',
    '/audio/fx/explosion_3.mp3',
  ],
};

/**
 * Real-sample tactical audio engine powered by bundled CC0 recorded human grunts,
 * firearms, reloads, and explosions in /public/audio/, enhanced with Web Audio
 * distance filtering, suppression damping, and continuous vehicle/flight loops.
 */
class TacticalAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicRunning = false;
  private volumeMaster = 0.85;
  private volumeSfx = 0.95;
  private volumeMusic = 0.25;
  private muted = false;

  // Real decoded AudioBuffer banks
  private buffers = new Map<string, AudioBuffer[]>();
  private loadingStarted = false;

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
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain.connect(this.masterGain);
        this.musicGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.noiseBuffer = this.createNoiseBuffer(this.ctx);
        this.applyGains();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.loadingStarted) {
        this.loadingStarted = true;
        void this.preloadAllSamples();
      }
    } catch {
      // ignore audio init restrictions
    }
  }

  private async preloadAllSamples(): Promise<void> {
    if (!this.ctx) return;
    const entries = Object.entries(REAL_AUDIO_PATHS);
    await Promise.all(
      entries.map(async ([key, urls]) => {
        const decoded: AudioBuffer[] = [];
        for (const url of urls) {
          try {
            const res = await fetch(url);
            if (!res.ok) continue;
            const arr = await res.arrayBuffer();
            const buf = await this.ctx!.decodeAudioData(arr);
            decoded.push(buf);
          } catch {
            // keep remaining valid samples
          }
        }
        if (decoded.length > 0) {
          this.buffers.set(key, decoded);
        }
      })
    );
  }

  private pickBuffer(key: string): AudioBuffer | null {
    const list = this.buffers.get(key);
    if (!list || list.length === 0) return null;
    return list[Math.floor(Math.random() * list.length)];
  }

  private playBuffer(
    buf: AudioBuffer,
    volume: number,
    playbackRate = 1,
    lowpassHz?: number
  ): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.max(0.45, Math.min(2.0, playbackRate));
    const gain = this.ctx.createGain();
    gain.gain.value = Math.max(0.01, Math.min(1.6, volume));

    if (lowpassHz) {
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = lowpassHz;
      src.connect(filt);
      filt.connect(gain);
    } else {
      src.connect(gain);
    }
    gain.connect(this.sfxGain);
    src.start();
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
    this.musicGain.gain.setTargetAtTime(this.volumeMusic * 0.22, t, 0.05);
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
      filter.frequency.setValueAtTime(145, t);
      filter.frequency.exponentialRampToValueAtTime(82, t + 2.8);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.3, t + 0.45);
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
    osc.frequency.setValueAtTime(920, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.038);
    gain.gain.setValueAtTime(0.075, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.042);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.046);
  }

  public playGunshot(
    category: WeaponCategory,
    suppressed: boolean,
    distanceFactor = 1,
    weaponId?: string
  ): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const vol = Math.max(0.04, Math.min(1, distanceFactor));
    const t = this.ctx.currentTime;

    if (category === 'MELEE') {
      if (!this.noiseBuffer) return;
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

    // Select real recorded firearm sample
    let bank = 'ak';
    let baseRate = 0.96 + Math.random() * 0.08;
    let baseGain = 0.85;

    if (weaponId === 'm134_hellfire') {
      bank = 'ak';
      baseRate = 1.15 + Math.random() * 0.1;
      baseGain = 0.72;
      if (t - this.lastMinigunWhir > 0.085 && vol > 0.3) {
        this.lastMinigunWhir = t;
        const whir = this.ctx.createOscillator();
        const wGain = this.ctx.createGain();
        whir.type = 'sawtooth';
        whir.frequency.setValueAtTime(118 + Math.random() * 14, t);
        wGain.gain.setValueAtTime(0.05 * vol, t);
        wGain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
        const wFilt = this.ctx.createBiquadFilter();
        wFilt.type = 'bandpass';
        wFilt.frequency.setValueAtTime(420, t);
        whir.connect(wFilt);
        wFilt.connect(wGain);
        wGain.connect(this.sfxGain);
        whir.start(t);
        whir.stop(t + 0.095);
      }
    } else if (weaponId === 'widowmaker_db') {
      bank = 'shotgun';
      baseRate = 0.86 + Math.random() * 0.06;
      baseGain = 1.1;
    } else if (weaponId === 'bloodhound_44') {
      bank = 'magnum';
      baseRate = 0.84 + Math.random() * 0.08;
      baseGain = 1.05;
    } else if (weaponId === 'pkp_butcher') {
      bank = 'ak';
      baseRate = 0.82 + Math.random() * 0.06;
      baseGain = 0.95;
    } else if (category === 'SHOTGUN') {
      bank = 'shotgun';
      baseRate = 0.94 + Math.random() * 0.08;
      baseGain = 0.98;
    } else if (category === 'SNIPER') {
      bank = Math.random() < 0.5 ? 'sniper' : 'sniper_heavy';
      baseRate = 0.94 + Math.random() * 0.08;
      baseGain = 1.05;
    } else if (category === 'MARKSMAN') {
      bank = 'marksman';
      baseRate = 0.96 + Math.random() * 0.08;
      baseGain = 0.9;
    } else if (category === 'SMG') {
      bank = 'smg';
      baseRate = 1.04 + Math.random() * 0.1;
      baseGain = 0.72;
    } else if (category === 'PISTOL') {
      bank = 'pistol';
      baseRate = 0.96 + Math.random() * 0.08;
      baseGain = 0.72;
    } else if (category === 'LMG') {
      bank = 'ak';
      baseRate = 0.86 + Math.random() * 0.06;
      baseGain = 0.92;
    }

    const buf = this.pickBuffer(bank) || this.pickBuffer('ak');
    if (buf) {
      const lp = suppressed ? 1450 : vol < 0.55 ? 2400 + vol * 5000 : undefined;
      this.playBuffer(buf, baseGain * vol * (suppressed ? 0.52 : 1), baseRate, lp);
    } else if (this.noiseBuffer) {
      // Minimal transient fallback only during first ~100ms while samples decode
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32 * vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      src.connect(g);
      g.connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.12);
    }
  }

  public playCannonBlast(distanceFactor = 1): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const vol = Math.max(0.08, Math.min(1, distanceFactor));
    const buf = this.pickBuffer('explosion') || this.pickBuffer('sniper_heavy');
    if (buf) {
      this.playBuffer(buf, 1.15 * vol, 0.78 + Math.random() * 0.08, vol < 0.6 ? 2200 : undefined);
    }
    const t = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, t);
    sub.frequency.exponentialRampToValueAtTime(24, t + 0.45);
    sGain.gain.setValueAtTime(0.65 * vol, t);
    sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    sub.connect(sGain);
    sGain.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 0.52);
  }

  /**
   * Real recorded human vocal grunts (male & female banks downloaded into /public/audio/grunts/).
   */
  public playGrunt(
    kind: 'hit' | 'death' | 'jump' | 'melee',
    pitchScale = 1,
    distanceFactor = 1
  ): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const vol = Math.max(0.08, Math.min(1, distanceFactor));
    const isFemale = pitchScale > 1.09;
    const key = `${isFemale ? 'female' : 'male'}_${kind}`;
    const buf = this.pickBuffer(key) || this.pickBuffer(isFemale ? 'female_hit' : 'male_hit');
    if (!buf) return;
    const microVar = 0.94 + Math.random() * 0.12;
    const rate = Math.max(0.82, Math.min(1.18, microVar));
    const gainScale = kind === 'death' ? 0.92 : kind === 'jump' ? 0.42 : 0.74;
    const lp = vol < 0.55 ? 2800 + vol * 3600 : undefined;
    this.playBuffer(buf, gainScale * vol, rate, lp);
  }

  public playBloodImpact(headshot: boolean, distanceFactor = 1): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1, distanceFactor));
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(headshot ? 1650 : 620, t);
    f.frequency.exponentialRampToValueAtTime(220, t + 0.09);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime((headshot ? 0.42 : 0.25) * vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.12);
  }

  public startVehicleEngine(type: VehicleType): void {
    this.stopVehicleEngine();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    this.vehicleType = type;

    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;
    const nGain = this.ctx.createGain();

    if (type === 'bike') {
      osc.type = 'sawtooth';
      sub.type = 'square';
      osc.frequency.setValueAtTime(74, t);
      sub.frequency.setValueAtTime(37, t);
      filt.frequency.setValueAtTime(420, t);
      nGain.gain.value = 0.06;
    } else if (type === 'tank') {
      osc.type = 'sawtooth';
      sub.type = 'triangle';
      osc.frequency.setValueAtTime(42, t);
      sub.frequency.setValueAtTime(24, t);
      filt.frequency.setValueAtTime(190, t);
      nGain.gain.value = 0.14;
    } else {
      osc.type = 'sawtooth';
      sub.type = 'triangle';
      osc.frequency.setValueAtTime(56, t);
      sub.frequency.setValueAtTime(28, t);
      filt.frequency.setValueAtTime(280, t);
      nGain.gain.value = 0.09;
    }

    filt.type = 'lowpass';
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.16, t + 0.25);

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
    if (!this.ctx || !this.vehicleOsc || !this.vehicleSubOsc || !this.vehicleFilter || !this.vehicleGain) {
      return;
    }
    const r = Math.max(0, Math.min(1.2, speedRatio));
    const t = this.ctx.currentTime;
    if (this.vehicleType === 'bike') {
      this.vehicleOsc.frequency.setTargetAtTime(72 + r * 185, t, 0.08);
      this.vehicleSubOsc.frequency.setTargetAtTime(36 + r * 92, t, 0.08);
      this.vehicleFilter.frequency.setTargetAtTime(420 + r * 1200, t, 0.08);
    } else if (this.vehicleType === 'tank') {
      this.vehicleOsc.frequency.setTargetAtTime(40 + r * 38, t, 0.12);
      this.vehicleSubOsc.frequency.setTargetAtTime(22 + r * 18, t, 0.12);
      this.vehicleFilter.frequency.setTargetAtTime(180 + r * 240, t, 0.12);
    } else {
      this.vehicleOsc.frequency.setTargetAtTime(54 + r * 72, t, 0.1);
      this.vehicleSubOsc.frequency.setTargetAtTime(27 + r * 36, t, 0.1);
      this.vehicleFilter.frequency.setTargetAtTime(260 + r * 520, t, 0.1);
    }
    this.vehicleGain.gain.setTargetAtTime(0.11 + r * 0.12, t, 0.1);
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
    this.vehicleFilter = null;
    this.vehicleGain = null;
    this.vehicleNoise = null;
    this.vehicleType = null;
  }

  public startPlaneRoar(): void {
    this.stopPlaneRoar();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(340, t);
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, t);
    const oGain = this.ctx.createGain();
    oGain.gain.value = 0.25;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.24, t + 0.5);
    noise.connect(filt);
    osc.connect(oGain);
    oGain.connect(filt);
    filt.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(t);
    osc.start(t);
    this.planeNoise = noise;
    this.planeOsc = osc;
    this.planeGain = gain;
  }

  public stopPlaneRoar(): void {
    try {
      this.planeNoise?.stop();
      this.planeOsc?.stop();
    } catch {
      // already stopped
    }
    this.planeNoise = null;
    this.planeOsc = null;
    this.planeGain = null;
  }

  public startWindRush(): void {
    this.stopWindRush();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(620, t);
    filt.Q.value = 0.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(0.26, t + 0.35);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    this.windNoise = src;
    this.windFilter = filt;
    this.windGain = gain;
  }

  public updateWindRush(intensity: number): void {
    if (!this.ctx || !this.windFilter || !this.windGain) return;
    const v = Math.max(0.1, Math.min(1, intensity));
    const t = this.ctx.currentTime;
    this.windFilter.frequency.setTargetAtTime(280 + v * 920, t, 0.12);
    this.windGain.gain.setTargetAtTime(0.08 + v * 0.24, t, 0.12);
  }

  public stopWindRush(): void {
    try {
      this.windNoise?.stop();
    } catch {
      // already stopped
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
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(980, t);
    f.frequency.exponentialRampToValueAtTime(160, t + 0.45);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.55);
  }

  public playDryFire(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1250, t);
    osc.frequency.exponentialRampToValueAtTime(380, t + 0.025);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.035);
  }

  public playReload(duration: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const bank = duration < 1.1 ? 'shotgun_cock' : Math.random() < 0.5 ? 'reload_ar' : 'reload_pistol';
    const buf = this.pickBuffer(bank) || this.pickBuffer('reload_ar');
    if (buf) {
      this.playBuffer(buf, 0.72, 0.96 + Math.random() * 0.08);
    }
  }

  public playHitMarker(headshot: boolean, killed: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(headshot ? 2100 : killed ? 1680 : 1320, t);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 1150 : 620, t + (killed ? 0.11 : 0.055));
    g.gain.setValueAtTime(killed ? 0.24 : 0.17, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (killed ? 0.12 : 0.06));
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + (killed ? 0.13 : 0.065));
  }

  public playExplosion(distanceFactor = 1): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const vol = Math.max(0.08, Math.min(1, distanceFactor));
    const buf = this.pickBuffer('explosion');
    if (buf) {
      this.playBuffer(buf, 1.1 * vol, 0.92 + Math.random() * 0.14, vol < 0.5 ? 2000 : undefined);
    }
    const t = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, t);
    sub.frequency.exponentialRampToValueAtTime(22, t + 0.65);
    g.gain.setValueAtTime(0.55 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    sub.connect(g);
    g.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 0.72);
  }

  public playFlashRing(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(3400, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 2.25);
  }

  public playSmokeHiss(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.setValueAtTime(2100, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 2.25);
  }

  public playGrenadeBounce(speedRatio = 0.6): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 + Math.random() * 140, t);
    osc.frequency.exponentialRampToValueAtTime(190, t + 0.05);
    g.gain.setValueAtTime(0.16 * Math.max(0.2, speedRatio), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  public playFootstep(surface: 'concrete' | 'metal' | 'dirt' | 'wood'): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    const freq =
      surface === 'metal' ? 1400 : surface === 'wood' ? 520 : surface === 'dirt' ? 420 : 780;
    f.frequency.setValueAtTime(freq + (Math.random() - 0.5) * 140, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.085, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.075);
  }

  public playDoor(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.16);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  public playPickup(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, t);
    osc.frequency.exponentialRampToValueAtTime(1280, t + 0.09);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  public playVictory(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    [440, 554.37, 659.25].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.11);
      g.gain.setValueAtTime(0.14, t + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.5);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t + i * 0.11);
      osc.stop(t + i * 0.11 + 0.55);
    });
  }

  public playDefeat(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    [293.66, 261.63, 220].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t + i * 0.14);
      const filt = this.ctx!.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(520, t + i * 0.14);
      g.gain.setValueAtTime(0.11, t + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.14 + 0.55);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t + i * 0.14);
      osc.stop(t + i * 0.14 + 0.6);
    });
  }

  public stopAllLoops(): void {
    this.stopVehicleEngine();
    this.stopPlaneRoar();
    this.stopWindRush();
  }
}

export const tacticalAudio = new TacticalAudioEngine();
