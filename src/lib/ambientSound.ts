export type AmbientSoundMode = 'off' | 'wind' | 'workshop';

const SOUND_KEY = 'yash_focus_sound';

export function readStoredAmbientSound(): AmbientSoundMode {
  try {
    const v = localStorage.getItem(SOUND_KEY);
    return v === 'wind' || v === 'workshop' ? v : 'off';
  } catch {
    return 'off';
  }
}

export function saveStoredAmbientSound(mode: AmbientSoundMode): void {
  try {
    localStorage.setItem(SOUND_KEY, mode);
  } catch {
    /* ignore */
  }
}

/**
 * Procedural Web Audio API ambient sound generator (zero external audio files).
 * Supports gentle bandpass-filtered wind and a calm low-frequency workshop hum.
 */
export class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private source: AudioBufferSourceNode | null = null;
  private osc: OscillatorNode | null = null;

  public start(mode: AmbientSoundMode): void {
    this.stop();
    if (mode === 'off' || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = 0.06;
    master.connect(ctx.destination);

    // 2-second brown/pink noise buffer
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 3.2;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = mode === 'wind' ? 'bandpass' : 'lowpass';
    filter.frequency.value = mode === 'wind' ? 420 : 180;
    filter.Q.value = mode === 'wind' ? 0.9 : 0.7;

    noise.connect(filter);
    filter.connect(master);
    noise.start();

    if (mode === 'workshop') {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 60;
      oscGain.gain.value = 0.12;
      osc.connect(oscGain);
      oscGain.connect(master);
      osc.start();
      this.osc = osc;
    }

    this.ctx = ctx;
    this.gain = master;
    this.source = noise;
  }

  public stop(): void {
    try {
      this.source?.stop();
      this.source?.disconnect();
      this.osc?.stop();
      this.osc?.disconnect();
      this.gain?.disconnect();
      void this.ctx?.close();
    } catch {
      /* ignore */
    }
    this.ctx = null;
    this.gain = null;
    this.source = null;
    this.osc = null;
  }
}
