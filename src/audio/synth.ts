const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

class CozySynth {
  private ctx: AudioContext | null = null;
  private muted = false;
  private scrapeGain: GainNode | null = null;
  private scrapeFilter: BiquadFilterNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private lastPlowNoteTime = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureContinuousNodes(ctx: AudioContext) {
    if (this.scrapeGain && this.engineGain) return;

    // Filtered noise for snow scraping
    const bufferSize = ctx.sampleRate * 1.5;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink/brownish snow texture
      lastOut = (lastOut + 0.08 * white) / 1.08;
      data[i] = lastOut * 2.5;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 650;
    filter.Q.value = 1.1;

    const sGain = ctx.createGain();
    sGain.gain.value = 0;

    noiseSrc.connect(filter);
    filter.connect(sGain);
    sGain.connect(ctx.destination);
    noiseSrc.start();

    this.scrapeFilter = filter;
    this.scrapeGain = sGain;

    // Gentle cozy tractor purr
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 58;

    const eFilter = ctx.createBiquadFilter();
    eFilter.type = 'lowpass';
    eFilter.frequency.value = 160;

    const eGain = ctx.createGain();
    eGain.gain.value = 0;

    osc.connect(eFilter);
    eFilter.connect(eGain);
    eGain.connect(ctx.destination);
    osc.start();

    this.engineOsc = osc;
    this.engineGain = eGain;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute) {
      this.silenceLoops();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public silenceLoops(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.scrapeGain) {
      this.scrapeGain.gain.setTargetAtTime(0, now, 0.04);
    }
    if (this.engineGain) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.04);
    }
  }

  public updateMovement(speedRatio: number, plowingSnow: boolean, boostActive: boolean): void {
    if (this.muted) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    this.ensureContinuousNodes(ctx);

    const now = ctx.currentTime;
    const clampedSpeed = Math.max(0, Math.min(1.4, speedRatio));

    if (this.engineOsc && this.engineGain) {
      const targetFreq = 52 + clampedSpeed * 38 + (boostActive ? 22 : 0);
      const targetGain = clampedSpeed > 0.05 ? 0.028 + clampedSpeed * 0.022 : 0.008;
      this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
      this.engineGain.gain.setTargetAtTime(targetGain, now, 0.08);
    }

    if (this.scrapeGain && this.scrapeFilter) {
      const targetScrape = plowingSnow && clampedSpeed > 0.1 ? Math.min(0.08, 0.03 + clampedSpeed * 0.04) : 0;
      const targetFreq = plowingSnow ? 520 + clampedSpeed * 520 : 400;
      this.scrapeGain.gain.setTargetAtTime(targetScrape, now, 0.05);
      this.scrapeFilter.frequency.setTargetAtTime(targetFreq, now, 0.05);
    }
  }

  public playPlowChime(comboMultiplier: number, heavyBreak: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastPlowNoteTime < 0.065) return;
    this.lastPlowNoteTime = now;

    const noteIdx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, comboMultiplier - 1));
    const jitter = 0.96 + Math.random() * 0.08;
    const freq = PENTATONIC_HZ[noteIdx] * jitter;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.02, now + 0.12);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);

    if (heavyBreak) {
      const thud = ctx.createOscillator();
      const tGain = ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(140, now);
      thud.frequency.exponentialRampToValueAtTime(48, now + 0.14);
      tGain.gain.setValueAtTime(0.12, now);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      thud.connect(tGain);
      tGain.connect(ctx.destination);
      thud.start(now);
      thud.stop(now + 0.17);
    }
  }

  public playSaltBurst(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Warm resonant sweep + sparkle chord
    const notes = [261.63, 392.0, 523.25, 659.25];
    notes.forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz * 0.9, now + i * 0.02);
      osc.frequency.exponentialRampToValueAtTime(hz * 1.15, now + 0.25 + i * 0.02);

      gain.gain.setValueAtTime(0.001, now + i * 0.02);
      gain.gain.linearRampToValueAtTime(0.07, now + 0.04 + i * 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.36 + i * 0.03);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.02);
      osc.stop(now + 0.42 + i * 0.03);
    });
  }

  public playCrystalPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1174.66, 1567.98].forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, now + idx * 0.045);
      gain.gain.setValueAtTime(0.001, now + idx * 0.045);
      gain.gain.linearRampToValueAtTime(0.07, now + idx * 0.045 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.045 + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.28);
    });
  }

  public playCocoaPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392.0, 493.88, 587.33, 783.99].forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, now + idx * 0.05);
      gain.gain.setValueAtTime(0.001, now + idx * 0.05);
      gain.gain.linearRampToValueAtTime(0.075, now + idx * 0.05 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.05 + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.32);
    });
  }

  public playUpgrade(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz, now + idx * 0.055);
      gain.gain.setValueAtTime(0.001, now + idx * 0.055);
      gain.gain.linearRampToValueAtTime(0.085, now + idx * 0.055 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.055 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.3);
    });
  }

  public playQuestComplete(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, now + idx * 0.07);
      gain.gain.setValueAtTime(0.001, now + idx * 0.07);
      gain.gain.linearRampToValueAtTime(0.09, now + idx * 0.07 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.07 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.37);
    });
  }

  public playShiftOutcome(victory: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const seq = victory
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
      : [440, 392, 349.23, 293.66];
    seq.forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, now + idx * 0.09);
      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.linearRampToValueAtTime(0.095, now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.09 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.48);
    });
  }
}

export const synth = new CozySynth();
