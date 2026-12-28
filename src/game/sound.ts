import { PowerUpType, SkyZoneId } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineNoiseGain: GainNode | null = null;
  private engineMainGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private musicTimer: number | null = null;
  private musicStep = 0;
  private currentZone: SkyZoneId = 'blue_sky';
  private soundMuted = false;
  private musicMuted = false;
  private isPlayingEngine = false;
  private coinCombo = 0;
  private lastCoinTime = 0;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.soundMuted ? 0 : 0.7;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicMuted ? 0 : 0.22;
      this.musicGain.connect(this.masterGain);

      this.initEngineNodes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.musicTimer) {
      this.startMusicLoop();
    }
  }

  public setMuted(soundMuted: boolean, musicMuted: boolean): void {
    this.soundMuted = soundMuted;
    this.musicMuted = musicMuted;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(soundMuted ? 0 : 0.7, this.ctx.currentTime, 0.04);
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(musicMuted ? 0 : 0.22, this.ctx.currentTime, 0.06);
    }
  }

  public setZone(zoneId: SkyZoneId): void {
    this.currentZone = zoneId;
  }

  private initEngineNodes(): void {
    if (!this.ctx || !this.sfxGain) return;

    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'bandpass';
    this.engineFilter.frequency.value = 380;
    this.engineFilter.Q.value = 0.7;

    this.engineNoiseGain = this.ctx.createGain();
    this.engineNoiseGain.gain.value = 0;

    noiseSrc.connect(this.engineFilter);
    this.engineFilter.connect(this.engineNoiseGain);
    this.engineNoiseGain.connect(this.sfxGain);
    noiseSrc.start();

    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 72;

    this.engineSubOsc = this.ctx.createOscillator();
    this.engineSubOsc.type = 'triangle';
    this.engineSubOsc.frequency.value = 38;

    const humFilter = this.ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 240;

    this.engineMainGain = this.ctx.createGain();
    this.engineMainGain.gain.value = 0;

    this.engineOsc.connect(humFilter);
    this.engineSubOsc.connect(humFilter);
    humFilter.connect(this.engineMainGain);
    this.engineMainGain.connect(this.sfxGain);

    this.engineOsc.start();
    this.engineSubOsc.start();
  }

  public updateEngine(active: boolean, boosting: boolean, powerRatio: number): void {
    if (!this.ctx || !this.engineNoiseGain || !this.engineMainGain || !this.engineFilter || !this.engineOsc || !this.engineSubOsc) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.soundMuted) {
      if (this.isPlayingEngine) {
        this.engineNoiseGain.gain.setTargetAtTime(0, now, 0.08);
        this.engineMainGain.gain.setTargetAtTime(0, now, 0.08);
        this.isPlayingEngine = false;
      }
      return;
    }
    this.isPlayingEngine = true;
    const boostAmt = boosting ? 1 : 0;
    const targetNoise = 0.09 + boostAmt * 0.14;
    const targetHum = 0.07 + boostAmt * 0.09;
    const baseFreq = 64 + Math.min(powerRatio, 4) * 16 + boostAmt * 42;
    const filterFreq = 340 + Math.min(powerRatio, 4) * 90 + boostAmt * 620;

    this.engineNoiseGain.gain.setTargetAtTime(targetNoise, now, 0.06);
    this.engineMainGain.gain.setTargetAtTime(targetHum, now, 0.06);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.07);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.07);
    this.engineFilter.frequency.setTargetAtTime(filterFreq, now, 0.08);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.16,
    delay = 0,
    slideTo?: number,
    dest?: GainNode | null
  ): void {
    if (!this.ctx) return;
    const target = dest ?? this.sfxGain;
    if (!target) return;
    if (target === this.sfxGain && this.soundMuted) return;
    if (target === this.musicGain && this.musicMuted) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.02, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(target);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    this.unlock();
    this.playTone(540, 0.06, 'triangle', 0.12, 0, 720);
  }

  public playLaunch(): void {
    this.unlock();
    this.playTone(110, 0.35, 'sawtooth', 0.18, 0, 320);
    this.playTone(220, 0.45, 'triangle', 0.16, 0.05, 580);
  }

  public playPurchase(): void {
    this.unlock();
    this.playTone(523.25, 0.12, 'triangle', 0.18, 0);
    this.playTone(659.25, 0.14, 'triangle', 0.18, 0.07);
    this.playTone(1046.5, 0.28, 'sine', 0.2, 0.14);
  }

  public playPickup(type: PowerUpType): void {
    if (!this.ctx || this.soundMuted) return;
    const now = this.ctx.currentTime;
    if (type === 'coin') {
      if (now - this.lastCoinTime < 0.7) {
        this.coinCombo = Math.min(this.coinCombo + 1, 10);
      } else {
        this.coinCombo = 0;
      }
      this.lastCoinTime = now;
      const pitch = 740 * Math.pow(1.06, this.coinCombo);
      this.playTone(pitch, 0.11, 'sine', 0.14, 0, pitch * 1.28);
      return;
    }
    if (type === 'fuel') {
      this.playTone(320, 0.12, 'triangle', 0.16, 0, 480);
      this.playTone(480, 0.18, 'triangle', 0.16, 0.09, 640);
      return;
    }
    if (type === 'money_bag') {
      this.playTone(587.33, 0.1, 'triangle', 0.18, 0);
      this.playTone(783.99, 0.1, 'triangle', 0.18, 0.06);
      this.playTone(1046.5, 0.24, 'sine', 0.2, 0.12);
      return;
    }
    if (type === 'speed') {
      this.playTone(440, 0.22, 'sawtooth', 0.12, 0, 1200);
      this.playTone(660, 0.26, 'sine', 0.14, 0.05, 1320);
      return;
    }
    if (type === 'shield') {
      this.playTone(392, 0.18, 'sine', 0.16, 0, 587.33);
      this.playTone(783.99, 0.26, 'triangle', 0.13, 0.08);
      return;
    }
    if (type === 'magnet') {
      this.playTone(260, 0.15, 'triangle', 0.15, 0, 520);
      this.playTone(520, 0.15, 'triangle', 0.15, 0.12, 260);
      this.playTone(520, 0.22, 'sine', 0.14, 0.24, 780);
    }
  }

  public playShieldBreak(): void {
    this.playTone(620, 0.22, 'sawtooth', 0.16, 0, 180);
    this.playTone(280, 0.18, 'triangle', 0.14, 0.06, 90);
  }

  public playBump(): void {
    this.playTone(140, 0.18, 'sawtooth', 0.18, 0, 48);
  }

  public playMilestone(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.38, 'triangle', 0.18, idx * 0.075);
      this.playTone(n * 1.5, 0.25, 'sine', 0.08, idx * 0.075 + 0.02);
    });
  }

  public playRebirth(): void {
    this.unlock();
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.7, 'sine', 0.15, idx * 0.08);
      this.playTone(n * 0.5, 0.75, 'triangle', 0.1, idx * 0.08);
    });
  }

  public playLand(): void {
    this.playTone(150, 0.26, 'sine', 0.18, 0, 55);
  }

  private startMusicLoop(): void {
    const chordsByZone: Record<SkyZoneId, number[][]> = {
      blue_sky: [
        [261.63, 329.63, 392.0, 523.25],
        [220.0, 261.63, 329.63, 392.0],
        [174.61, 220.0, 261.63, 329.63],
        [196.0, 246.94, 293.66, 392.0],
      ],
      cloud_kingdom: [
        [293.66, 369.99, 440.0, 587.33],
        [246.94, 329.63, 392.0, 493.88],
        [220.0, 293.66, 369.99, 440.0],
        [196.0, 246.94, 329.63, 392.0],
      ],
      sunset_zone: [
        [220.0, 261.63, 329.63, 440.0],
        [174.61, 220.0, 261.63, 349.23],
        [196.0, 246.94, 293.66, 392.0],
        [164.81, 207.65, 246.94, 329.63],
      ],
      space: [
        [196.0, 293.66, 349.23, 440.0],
        [164.81, 246.94, 329.63, 392.0],
        [146.83, 220.0, 261.63, 349.23],
        [130.81, 196.0, 246.94, 329.63],
      ],
      galaxy: [
        [220.0, 329.63, 415.3, 523.25],
        [196.0, 293.66, 369.99, 493.88],
        [174.61, 261.63, 329.63, 440.0],
        [207.65, 311.13, 392.0, 493.88],
      ],
    };

    const tick = () => {
      if (this.ctx && this.ctx.state === 'running' && !this.musicMuted && this.musicGain) {
        const chords = chordsByZone[this.currentZone];
        const chordIdx = Math.floor(this.musicStep / 4) % chords.length;
        const noteIdx = this.musicStep % 4;
        const chord = chords[chordIdx];

        if (noteIdx === 0) {
          this.playTone(chord[0] * 0.5, 1.45, 'sine', 0.14, 0, undefined, this.musicGain);
        }
        const wave: OscillatorType =
          this.currentZone === 'space' || this.currentZone === 'galaxy' ? 'sine' : 'triangle';
        const arpNote = chord[(noteIdx + (chordIdx % 2)) % chord.length];
        this.playTone(
          arpNote,
          this.currentZone === 'space' ? 0.85 : 0.42,
          wave,
          this.currentZone === 'blue_sky' ? 0.08 : 0.1,
          0,
          undefined,
          this.musicGain
        );

        this.musicStep++;
      }
      this.musicTimer = window.setTimeout(tick, this.currentZone === 'galaxy' ? 320 : 380);
    };
    tick();
  }

  public dispose(): void {
    if (this.musicTimer) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    this.updateEngine(false, false, 1);
  }
}

export const soundEngine = new SoundEngine();
