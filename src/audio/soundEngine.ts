/**
 * Web Audio API synthesized sound engine for tactile flour pouring & scale clicks.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private pourGain: GainNode | null = null;
  private pourFilter: BiquadFilterNode | null = null;
  private isPourSoundActive = false;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public startPourSound(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.isPourSoundActive) return;

    // Create 1.5s white noise buffer for granular flour hiss
    const bufferSize = Math.floor(ctx.sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.4;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, ctx.currentTime);
    filter.Q.setValueAtTime(1.1, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.06);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();

    this.pourFilter = filter;
    this.pourGain = gain;
    this.isPourSoundActive = true;

    // Store source node on gain for clean stop
    (gain as unknown as { _source?: AudioBufferSourceNode })._source = noise;
  }

  public modulatePourSound(instantRate: number, baselineRate: number): void {
    if (!this.ctx || !this.pourFilter || !this.pourGain || !this.isPourSoundActive) return;
    if (this.muted) {
      this.stopPourSound();
      return;
    }
    const ratio = baselineRate > 0 ? instantRate / baselineRate : 1;
    const freq = 1100 + Math.min(Math.max(ratio, 0.5), 1.6) * 550;
    this.pourFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.03);
  }

  public stopPourSound(): void {
    if (!this.ctx || !this.pourGain || !this.isPourSoundActive) return;
    const gain = this.pourGain;
    const src = (gain as unknown as { _source?: AudioBufferSourceNode })._source;
    const now = this.ctx.currentTime;
    gain.gain.setTargetAtTime(0.0001, now, 0.03);
    setTimeout(() => {
      try {
        src?.stop();
        src?.disconnect();
        gain.disconnect();
      } catch {
        // Ignore already stopped audio nodes
      }
    }, 90);
    this.pourGain = null;
    this.pourFilter = null;
    this.isPourSoundActive = false;
  }

  public playScaleTick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.025);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  public playSubmitOutcome(outcome: 'perfect' | 'inBand' | 'overfill' | 'underfill'): void {
    this.stopPourSound();
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const playNote = (freq: number, startOffset: number, duration: number, type: OscillatorType = 'sine', volume = 0.09) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(volume, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (outcome === 'perfect') {
      playNote(523.25, 0, 0.28, 'triangle', 0.11); // C5
      playNote(659.25, 0.06, 0.32, 'triangle', 0.10); // E5
      playNote(783.99, 0.12, 0.42, 'sine', 0.12); // G5
    } else if (outcome === 'inBand') {
      playNote(440, 0, 0.22, 'triangle', 0.09);
      playNote(554.37, 0.07, 0.3, 'sine', 0.09);
    } else if (outcome === 'overfill') {
      playNote(246.94, 0, 0.2, 'sawtooth', 0.05);
      playNote(185.0, 0.1, 0.35, 'triangle', 0.08);
    } else {
      playNote(220, 0, 0.18, 'triangle', 0.07);
      playNote(196, 0.09, 0.24, 'triangle', 0.06);
    }
  }
}

export const soundEngine = new SoundEngine();
