// Pure Web Audio API Christmas Music Box & Micro-Interaction Sound Engine
// Works 100% offline with zero external asset failure, plus beat-pulse callback for 3D lights!

const NOTE_FREQ: Record<string, number> = {
  G3: 196.0,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  'F#4': 369.99,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
};

interface MelodyStep {
  notes: string[];
  beats: number;
}

// Gentle Music-Box Arrangement: Silent Night (平安夜) -> We Wish You a Merry Christmas
const MUSIC_BOX_SCORE: MelodyStep[] = [
  // Silent Night (Key of C, warm music box voicing)
  { notes: ['G4', 'C4', 'E4'], beats: 1.5 },
  { notes: ['A4'], beats: 0.5 },
  { notes: ['G4', 'E4'], beats: 1.0 },
  { notes: ['E4', 'C4'], beats: 3.0 },

  { notes: ['G4', 'C4', 'E4'], beats: 1.5 },
  { notes: ['A4'], beats: 0.5 },
  { notes: ['G4', 'E4'], beats: 1.0 },
  { notes: ['E4', 'C4'], beats: 3.0 },

  { notes: ['D5', 'G4', 'B3'], beats: 2.0 },
  { notes: ['D5'], beats: 1.0 },
  { notes: ['B4', 'G4'], beats: 3.0 },

  { notes: ['C5', 'E4', 'C4'], beats: 2.0 },
  { notes: ['C5'], beats: 1.0 },
  { notes: ['G4', 'E4'], beats: 3.0 },

  { notes: ['A4', 'F4', 'C4'], beats: 2.0 },
  { notes: ['A4'], beats: 1.0 },
  { notes: ['C5', 'F4'], beats: 1.5 },
  { notes: ['B4'], beats: 0.5 },
  { notes: ['A4'], beats: 1.0 },

  { notes: ['G4', 'E4', 'C4'], beats: 1.5 },
  { notes: ['A4'], beats: 0.5 },
  { notes: ['G4'], beats: 1.0 },
  { notes: ['E4', 'C4'], beats: 3.0 },

  { notes: ['A4', 'F4', 'C4'], beats: 2.0 },
  { notes: ['A4'], beats: 1.0 },
  { notes: ['C5', 'F4'], beats: 1.5 },
  { notes: ['B4'], beats: 0.5 },
  { notes: ['A4'], beats: 1.0 },

  { notes: ['G4', 'E4', 'C4'], beats: 1.5 },
  { notes: ['A4'], beats: 0.5 },
  { notes: ['G4'], beats: 1.0 },
  { notes: ['E4', 'C4'], beats: 3.0 },

  { notes: ['D5', 'G4', 'B3'], beats: 2.0 },
  { notes: ['D5'], beats: 1.0 },
  { notes: ['F5', 'B4'], beats: 1.5 },
  { notes: ['D5'], beats: 0.5 },
  { notes: ['B4', 'G4'], beats: 1.0 },

  { notes: ['C5', 'E4', 'C4'], beats: 3.0 },
  { notes: ['E5', 'G4'], beats: 3.0 },

  { notes: ['C5', 'G4'], beats: 1.5 },
  { notes: ['G4'], beats: 0.5 },
  { notes: ['E4', 'C4'], beats: 1.0 },
  { notes: ['G4', 'B3'], beats: 1.5 },
  { notes: ['F4'], beats: 0.5 },
  { notes: ['D4'], beats: 1.0 },

  { notes: ['C4', 'E4', 'C5'], beats: 4.5 },
];

class ChristmasSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private isPlayingBgm = false;
  private isMuted = false;
  private stepIndex = 0;
  private timerId: number | null = null;
  private beatListeners: Set<(pulse: number) => void> = new Set();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.42;

      // Subtle warm music-box echo
      const delay = this.ctx.createDelay();
      delay.delayTime.value = 0.28;
      const feedback = this.ctx.createGain();
      feedback.gain.value = 0.24;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2200;

      this.masterGain.connect(this.ctx.destination);
      this.masterGain.connect(delay);
      delay.connect(filter);
      filter.connect(feedback);
      feedback.connect(delay);
      filter.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public subscribeBeat(cb: (pulse: number) => void): () => void {
    this.beatListeners.add(cb);
    return () => {
      this.beatListeners.delete(cb);
    };
  }

  private emitBeat(pulse: number) {
    this.beatListeners.forEach((cb) => cb(pulse));
  }

  private playMusicBoxTine(freq: number, volume = 0.16, duration = 2.1) {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;

    // Main warm bell tone
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    // Crystalline music-box tine overtone (3x harmonic, decays quickly)
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 3, now);

    const env1 = ctx.createGain();
    env1.gain.setValueAtTime(0.0001, now);
    env1.gain.exponentialRampToValueAtTime(volume, now + 0.014);
    env1.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    const env2 = ctx.createGain();
    env2.gain.setValueAtTime(0.0001, now);
    env2.gain.exponentialRampToValueAtTime(volume * 0.22, now + 0.006);
    env2.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc1.connect(env1);
    osc2.connect(env2);
    env1.connect(this.masterGain);
    env2.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + 0.25);
  }

  private scheduleNextStep = () => {
    if (!this.isPlayingBgm) return;

    const step = MUSIC_BOX_SCORE[this.stepIndex % MUSIC_BOX_SCORE.length];
    this.stepIndex = (this.stepIndex + 1) % MUSIC_BOX_SCORE.length;

    if (!this.isMuted) {
      step.notes.forEach((n, idx) => {
        const freq = NOTE_FREQ[n];
        if (freq) {
          // Slight humanization arpeggio roll (18ms apart)
          setTimeout(() => {
            this.playMusicBoxTine(freq, idx === 0 ? 0.17 : 0.09, 2.2);
          }, idx * 22);
        }
      });

      this.emitBeat(1);
      setTimeout(() => this.emitBeat(0.35), 220);
      setTimeout(() => this.emitBeat(0), 520);
    }

    const beatMs = 560; // Gentle ~107 BPM waltz
    this.timerId = window.setTimeout(this.scheduleNextStep, step.beats * beatMs);
  };

  public startBgm() {
    this.ensureContext();
    this.isMuted = false;
    if (this.isPlayingBgm) return;
    this.isPlayingBgm = true;
    this.scheduleNextStep();
  }

  public stopBgm() {
    this.isPlayingBgm = false;
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.emitBeat(0);
  }

  public toggleBgm(): boolean {
    if (!this.isPlayingBgm) {
      this.startBgm();
      return true;
    } else {
      this.stopBgm();
      return false;
    }
  }

  public getIsPlaying(): boolean {
    return this.isPlayingBgm && !this.isMuted;
  }

  public playFawnBell() {
    if (!this.getIsPlaying()) return;
    this.playMusicBoxTine(1318.51, .065, .88);
    this.playMusicBoxTine(1975.53, .033, .59);
  }

  // Sparkling golden wind-chime sound (mode toggle, opening curtain, hanging wish star)
  public playChime() {
    if (this.isMuted && !this.ctx) return;
    this.ensureContext(); // Unlock iOS audio synchronously within the first tap.
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playMusicBoxTine(freq, 0.11, 1.3);
      }, idx * 55);
    });
  }

  // Soft tactile sound when flipping a Polaroid card or opening an envelope
  public playPaperFlip() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isMuted) return;

    const now = ctx.currentTime;
    const bufferSize = ctx.sampleRate * 0.09;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 1400;
    bandpass.Q.value = 1.2;

    const gain = ctx.createGain();
    gain.gain.value = 0.14;

    noise.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  }
}

export const soundEngine = new ChristmasSoundEngine();
