import { CassetteStage, TAPE_DURATION } from './types';

const FIRST_CASSETTE_AUDIO_URL =
  '/assets/aistudio/ElevenLabs_Create_a_cinematic_psychological_horror_cassette_r__99436fad.mp3';
const REACTION_VOICE_AUDIO_URL =
  '/assets/aistudio/ElevenLabs_2026-12-28T18_32_17_Jarnathan_-_Confident_and_Versatile_pvc_s40_sim75_v4_f549137a.mp3';
const HALLWAY_WINTER_SONG_URL =
  '/assets/aistudio/vjgalaxy-holiday-christmas-music-07-436292_2be86321.mp3';

function createNoiseBuffer(ctx: AudioContext, seconds: number, pink = false): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  if (pink) {
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
    }
  } else {
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }
  return buffer;
}

/**
 * Original royalty-free nostalgic 1950s winter swing motif (F major / G minor / C7 / Dm7).
 * Uses a gentle 12/8 triplet swing groove with walking bass, soft chime chords,
 * bell melody, and brushed snare whisper — completely original composition.
 */
interface SwingStep {
  beat: number;
  bass?: number;
  chord?: number[];
  melody?: number;
  melDur?: number;
  brush?: boolean;
}

const SWING_PATTERN: SwingStep[] = [
  // Bar 1: Fmaj7
  { beat: 0, bass: 174.61, chord: [261.63, 329.63, 349.23, 440.0], melody: 523.25, melDur: 1.1, brush: true },
  { beat: 1, bass: 220.0, brush: true },
  { beat: 1.66, melody: 587.33, melDur: 0.45 },
  { beat: 2, bass: 261.63, chord: [261.63, 329.63, 349.23, 440.0], melody: 659.25, melDur: 1.15, brush: true },
  { beat: 3, bass: 293.66, brush: true },
  // Bar 2: Dm7
  { beat: 4, bass: 146.83, chord: [220.0, 261.63, 293.66, 349.23], melody: 587.33, melDur: 1.25, brush: true },
  { beat: 5, bass: 174.61, brush: true },
  { beat: 5.66, melody: 523.25, melDur: 0.5 },
  { beat: 6, bass: 220.0, chord: [220.0, 261.63, 293.66, 349.23], melody: 440.0, melDur: 1.2, brush: true },
  { beat: 7, bass: 196.0, brush: true },
  // Bar 3: Gm7
  { beat: 8, bass: 196.0, chord: [233.08, 293.66, 349.23, 392.0], melody: 466.16, melDur: 1.1, brush: true },
  { beat: 9, bass: 233.08, brush: true },
  { beat: 9.66, melody: 523.25, melDur: 0.45 },
  { beat: 10, bass: 293.66, chord: [233.08, 293.66, 349.23, 392.0], melody: 587.33, melDur: 1.2, brush: true },
  { beat: 11, bass: 220.0, brush: true },
  // Bar 4: C9 turnaround
  { beat: 12, bass: 130.81, chord: [233.08, 293.66, 329.63, 392.0], melody: 523.25, melDur: 1.35, brush: true },
  { beat: 13, bass: 164.81, brush: true },
  { beat: 13.66, melody: 466.16, melDur: 0.5 },
  { beat: 14, bass: 196.0, chord: [233.08, 293.66, 329.63, 392.0], melody: 392.0, melDur: 1.35, brush: true },
  { beat: 15, bass: 185.0, brush: true },
];

export class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private tapeGain: GainNode | null = null;
  private tapeHissGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private distantBus: GainNode | null = null;
  private distantFilter: BiquadFilterNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private musicTimers: number[] = [];
  private outsideTimer: number | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private pinkBuffer: AudioBuffer | null = null;
  private muted = false;
  private initialized = false;
  private activeTapeRunning = false;
  private outsideLoopRunning = false;
  private tapeStartTime = 0;
  private lastSpokenText = '';
  private cassetteAudio: HTMLAudioElement | null = null;
  private cassetteDuration = TAPE_DURATION;
  private cassetteEnded = false;
  private onCassetteMeta: (() => void) | null = null;
  private onCassetteEnded: (() => void) | null = null;
  private pendingSeekOffset: number | null = null;
  // Post-cassette protagonist reaction voice (exact uploaded MP3)
  private reactionAudio: HTMLAudioElement | null = null;
  private reactionEnded = false;
  private onReactionEnded: (() => void) | null = null;
  // Spatialized nostalgic winter song from parents' bedroom (exact uploaded MP3)
  private hallwaySongAudio: HTMLAudioElement | null = null;
  private hallwaySongSource: MediaElementAudioSourceNode | null = null;
  private hallwaySongFilter: BiquadFilterNode | null = null;
  private hallwaySongPanner: StereoPannerNode | null = null;
  private hallwaySongGain: GainNode | null = null;
  private hallwaySongActive = false;
  private spatialGraphConnected = false;

  public isMuted() {
    return this.muted;
  }

  public unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.88;
    this.masterGain.connect(this.ctx.destination);

    this.noiseBuffer = createNoiseBuffer(this.ctx, 3.5, false);
    this.pinkBuffer = createNoiseBuffer(this.ctx, 4.0, true);

    // Pre-warm speech synthesis voices early so first male line uses best voice available
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.getVoices();
      } catch {
        // ignore
      }
    }

    // Ambient cold winter wind outside window
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.08;
    this.ambientGain.connect(this.masterGain);

    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.pinkBuffer;
    windSrc.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 260;
    this.windFilter.Q.value = 2.8;

    const windLfo = this.ctx.createOscillator();
    const windLfoGain = this.ctx.createGain();
    windLfo.frequency.value = 0.14;
    windLfoGain.gain.value = 95;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(this.windFilter.frequency);
    windLfo.start();

    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.ambientGain);
    windSrc.start();

    // Subtle room sub-hum
    const roomHum = this.ctx.createOscillator();
    roomHum.type = 'sine';
    roomHum.frequency.value = 58;
    const roomHumGain = this.ctx.createGain();
    roomHumGain.gain.value = 0.011;
    roomHum.connect(roomHumGain);
    roomHumGain.connect(this.ambientGain);
    roomHum.start();

    // Cassette playback bus (vintage mid-range AM/tape coloration)
    this.tapeGain = this.ctx.createGain();
    this.tapeGain.gain.value = 1.0;
    this.tapeGain.connect(this.masterGain);

    this.musicFilter = this.ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 2400;
    this.musicFilter.connect(this.tapeGain);

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.0;
    this.musicBus.connect(this.musicFilter);

    // Distant outside muffled music bus (Stage 5 aftermath!)
    this.distantFilter = this.ctx.createBiquadFilter();
    this.distantFilter.type = 'lowpass';
    this.distantFilter.frequency.value = 460;
    this.distantFilter.Q.value = 1.4;
    this.distantBus = this.ctx.createGain();
    this.distantBus.gain.value = 0.0;
    this.distantBus.connect(this.distantFilter);
    this.distantFilter.connect(this.masterGain);

    this.tapeHissGain = this.ctx.createGain();
    this.tapeHissGain.gain.value = 0;
    const hissSrc = this.ctx.createBufferSource();
    hissSrc.buffer = this.noiseBuffer;
    hissSrc.loop = true;
    const hissHp = this.ctx.createBiquadFilter();
    hissHp.type = 'bandpass';
    hissHp.frequency.value = 2900;
    hissHp.Q.value = 0.85;
    hissSrc.connect(hissHp);
    hissHp.connect(this.tapeHissGain);
    this.tapeHissGain.connect(this.tapeGain);
    hissSrc.start();

    // Subtle warm-to-uneasy sub drone
    this.droneOsc = this.ctx.createOscillator();
    this.droneOsc.type = 'sawtooth';
    this.droneOsc.frequency.value = 73.42;
    const droneLp = this.ctx.createBiquadFilter();
    droneLp.type = 'lowpass';
    droneLp.frequency.value = 175;
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0;
    this.droneOsc.connect(droneLp);
    droneLp.connect(this.droneGain);
    this.droneGain.connect(this.tapeGain);
    this.droneOsc.start();

    this.initialized = true;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.88, this.ctx.currentTime, 0.06);
    }
    if (this.cassetteAudio) {
      this.cassetteAudio.muted = m;
      this.cassetteAudio.volume = m ? 0 : 1;
    }
    if (this.reactionAudio) {
      this.reactionAudio.muted = m;
      this.reactionAudio.volume = m ? 0 : 1;
    }
    if (this.hallwaySongAudio) {
      this.hallwaySongAudio.muted = m;
      if (!this.spatialGraphConnected) {
        this.hallwaySongAudio.volume = m ? 0 : 0.14;
      }
    }
    if (m && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  private ensureCassetteAudio(): HTMLAudioElement {
    if (this.cassetteAudio) return this.cassetteAudio;
    const audio = new Audio(FIRST_CASSETTE_AUDIO_URL);
    audio.preload = 'auto';
    audio.loop = false;
    audio.muted = this.muted;
    audio.volume = this.muted ? 0 : 1;

    this.onCassetteMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        this.cassetteDuration = audio.duration;
      }
      if (this.pendingSeekOffset !== null) {
        const target = Math.max(0, Math.min(this.pendingSeekOffset, Math.max(0, this.cassetteDuration - 0.05)));
        this.pendingSeekOffset = null;
        try {
          audio.currentTime = target;
        } catch {
          // ignore
        }
      }
    };

    this.onCassetteEnded = () => {
      this.cassetteEnded = true;
      this.activeTapeRunning = false;
    };

    audio.addEventListener('loadedmetadata', this.onCassetteMeta);
    audio.addEventListener('ended', this.onCassetteEnded);
    this.cassetteAudio = audio;
    return audio;
  }

  public getCassetteCurrentTime(): number {
    if (!this.cassetteAudio) return 0;
    return Number.isFinite(this.cassetteAudio.currentTime) ? this.cassetteAudio.currentTime : 0;
  }

  public getCassetteDuration(): number {
    if (this.cassetteAudio && Number.isFinite(this.cassetteAudio.duration) && this.cassetteAudio.duration > 0) {
      this.cassetteDuration = this.cassetteAudio.duration;
    }
    return this.cassetteDuration;
  }

  public isCassetteEnded(): boolean {
    return this.cassetteEnded || Boolean(this.cassetteAudio && this.cassetteAudio.ended);
  }

  public isCassettePlaying(): boolean {
    return Boolean(this.cassetteAudio && !this.cassetteAudio.paused && !this.cassetteAudio.ended);
  }

  public setColdAtmosphere(coldLevel: number) {
    if (!this.ctx || !this.ambientGain || !this.windFilter) return;
    const targetGain = 0.072 + coldLevel * 0.068;
    this.ambientGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.8);
    this.windFilter.Q.setTargetAtTime(2.6 + coldLevel * 2.2, this.ctx.currentTime, 0.8);
  }

  public playFootstep() {
    if (!this.ctx || !this.masterGain || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(92 + Math.random() * 18, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.07);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playGlassClink(echo = false) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = echo ? [1960, 2680, 4120] : [2150, 3290];
    freqs.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f + Math.random() * 40, now);
      const g = this.ctx!.createGain();
      const peak = echo ? 0.09 / (i + 1) : 0.065 / (i + 1);
      g.gain.setValueAtTime(peak, now);
      g.gain.exponentialRampToValueAtTime(0.0005, now + (echo ? 0.95 : 0.34));
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + (echo ? 1.0 : 0.36));
    });
  }

  public playDrinkWater() {
    if (!this.ctx || !this.masterGain || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.42;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, t);
      bp.frequency.exponentialRampToValueAtTime(980, t + 0.18);
      bp.Q.value = 3.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(t);
      src.stop(t + 0.3);
    }
  }

  public playLampSwitch() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(840, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.03);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playCassetteClick(heavy = false) {
    if (!this.ctx || !this.masterGain || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 185 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.065);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(heavy ? 0.26 : 0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);

    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1400;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.11, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(this.masterGain);
    n.start(now);
    n.stop(now + 0.04);
  }

  public playEjectClunk(opening: boolean) {
    if (!this.ctx || !this.masterGain || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    // Heavy spring latch click
    this.playCassetteClick(opening);
    // Soft hollow plastic door swing/snap
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 260 : 190, now + 0.035);
    osc.frequency.exponentialRampToValueAtTime(opening ? 115 : 68, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(opening ? 0.14 : 0.2, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now + 0.035);
    osc.stop(now + 0.17);
  }

  public playHandlingTick() {
    if (!this.ctx || !this.masterGain || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 680;
    bp.Q.value = 2.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.07, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.075);
  }

  public playFloorboardCreak() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.linearRampToValueAtTime(98, now + 0.35);
    osc.frequency.linearRampToValueAtTime(118, now + 0.65);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 340;
    bp.Q.value = 5.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.9);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.95);
  }

  public playLockedDoor() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.playCassetteClick(true);
    window.setTimeout(() => this.playCassetteClick(false), 110);
  }

  public playDoorOpenCreak() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Unbolt brass latch click
    this.playCassetteClick(true);
    // Soft slow wooden door hinge creak
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(118, now + 0.58);
    osc.frequency.linearRampToValueAtTime(132, now + 0.95);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now + 0.12);
    bp.frequency.linearRampToValueAtTime(290, now + 0.95);
    bp.Q.value = 6.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now + 0.12);
    g.gain.linearRampToValueAtTime(0.055, now + 0.28);
    g.gain.exponentialRampToValueAtTime(0.0006, now + 1.08);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    osc.start(now + 0.12);
    osc.stop(now + 1.15);
  }

  public playCurtainRustle() {
    if (!this.ctx || !this.masterGain || this.muted || !this.pinkBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    bp.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.68);
  }

  private playSwingStep(step: SwingStep, targetBus: GainNode, scaleGain: number, detuneCents = 0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    // Warm upright walking bass pluck
    if (step.bass) {
      const bOsc = this.ctx.createOscillator();
      bOsc.type = 'triangle';
      bOsc.frequency.setValueAtTime(step.bass * 0.5, now);
      bOsc.detune.value = detuneCents;
      const bG = this.ctx.createGain();
      bG.gain.setValueAtTime(0.001, now);
      bG.gain.linearRampToValueAtTime(0.28 * scaleGain, now + 0.025);
      bG.gain.exponentialRampToValueAtTime(0.0005, now + 0.52);
      bOsc.connect(bG);
      bG.connect(targetBus);
      bOsc.start(now);
      bOsc.stop(now + 0.56);
    }

    // Soft electric-piano / vintage doo-wop chime chord
    if (step.chord) {
      step.chord.forEach((f, idx) => {
        const cOsc = this.ctx!.createOscillator();
        cOsc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        cOsc.frequency.setValueAtTime(f, now);
        cOsc.detune.value = detuneCents + (idx - 1.5) * 4;
        const cG = this.ctx!.createGain();
        cG.gain.setValueAtTime(0.0005, now);
        cG.gain.linearRampToValueAtTime(0.068 * scaleGain, now + 0.04);
        cG.gain.exponentialRampToValueAtTime(0.0004, now + 1.15);
        cOsc.connect(cG);
        cG.connect(targetBus);
        cOsc.start(now);
        cOsc.stop(now + 1.2);
      });
    }

    // Nostalgic bell / vibraphone swing melody line
    if (step.melody) {
      const mOsc = this.ctx.createOscillator();
      mOsc.type = 'sine';
      mOsc.frequency.setValueAtTime(step.melody, now);
      mOsc.detune.value = detuneCents;
      const overtone = this.ctx.createOscillator();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(step.melody * 2, now);
      overtone.detune.value = detuneCents + 3;

      const dur = step.melDur ?? 0.8;
      const mG = this.ctx.createGain();
      mG.gain.setValueAtTime(0.0005, now);
      mG.gain.linearRampToValueAtTime(0.145 * scaleGain, now + 0.03);
      mG.gain.exponentialRampToValueAtTime(0.0004, now + dur);

      const oG = this.ctx.createGain();
      oG.gain.setValueAtTime(0.0005, now);
      oG.gain.linearRampToValueAtTime(0.025 * scaleGain, now + 0.02);
      oG.gain.exponentialRampToValueAtTime(0.0003, now + dur * 0.5);

      mOsc.connect(mG);
      mG.connect(targetBus);
      overtone.connect(oG);
      oG.connect(targetBus);
      mOsc.start(now);
      overtone.start(now);
      mOsc.stop(now + dur + 0.05);
      overtone.stop(now + dur * 0.55 + 0.05);
    }

    // Brushed winter snare / ride whisper
    if (step.brush && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 3400;
      hp.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.032 * scaleGain, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.19);
      src.connect(hp);
      hp.connect(g);
      g.connect(targetBus);
      src.start(now);
      src.stop(now + 0.22);
    }
  }

  // --- Start / Resume the First Cassette Recording (uploaded MP3, preserved verbatim) ---
  public startCassettePlayback(startOffsetSec = 0) {
    this.unlock();
    this.stopCassettePlayback();
    this.stopOutsideMusic();

    const audio = this.ensureCassetteAudio();
    const duration = this.getCassetteDuration();
    const offset = Math.max(0, Math.min(startOffsetSec, Math.max(0, duration - 0.1)));

    this.activeTapeRunning = true;
    this.cassetteEnded = false;
    this.lastSpokenText = '';
    if (this.ctx) {
      this.tapeStartTime = this.ctx.currentTime - offset;
    }

    audio.muted = this.muted;
    audio.volume = this.muted ? 0 : 1;

    if (audio.readyState >= 1) {
      this.pendingSeekOffset = null;
      try {
        audio.currentTime = offset;
      } catch {
        // ignore seek error before buffer ready
      }
    } else {
      this.pendingSeekOffset = offset;
    }

    // Play the uploaded audio file directly without altering pitch, EQ, layers, or dialogue
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Ignore autoplay rejection; next user gesture will start playback
      });
    }
  }

  public playReactionDialogue() {
    this.unlock();
    this.stopReactionDialogue();
    if (!this.reactionAudio) {
      const audio = new Audio(REACTION_VOICE_AUDIO_URL);
      audio.preload = 'auto';
      audio.loop = false;
      this.onReactionEnded = () => {
        this.reactionEnded = true;
      };
      audio.addEventListener('ended', this.onReactionEnded);
      this.reactionAudio = audio;
    }
    this.reactionEnded = false;
    this.reactionAudio.muted = this.muted;
    this.reactionAudio.volume = this.muted ? 0 : 1;
    try {
      this.reactionAudio.currentTime = 0;
    } catch {
      // ignore seek error before buffer ready
    }
    const p = this.reactionAudio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {});
    }
  }

  public getReactionCurrentTime(): number {
    if (!this.reactionAudio) return 0;
    return Number.isFinite(this.reactionAudio.currentTime) ? this.reactionAudio.currentTime : 0;
  }

  public isReactionPlaying(): boolean {
    return Boolean(this.reactionAudio && !this.reactionAudio.paused && !this.reactionAudio.ended);
  }

  public isReactionEnded(): boolean {
    return this.reactionEnded || Boolean(this.reactionAudio && this.reactionAudio.ended);
  }

  public stopReactionDialogue() {
    this.reactionEnded = false;
    if (this.reactionAudio && !this.reactionAudio.paused) {
      try {
        this.reactionAudio.pause();
      } catch {
        // ignore
      }
    }
  }

  private ensureHallwaySong() {
    if (!this.hallwaySongAudio) {
      const audio = new Audio(HALLWAY_WINTER_SONG_URL);
      audio.preload = 'auto';
      audio.loop = true;
      audio.muted = this.muted;
      this.hallwaySongAudio = audio;
    }
    if (!this.spatialGraphConnected && this.ctx && this.masterGain && this.hallwaySongAudio) {
      try {
        const src = this.ctx.createMediaElementSource(this.hallwaySongAudio);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        filter.Q.value = 0.85;

        const gain = this.ctx.createGain();
        gain.gain.value = 0.001;

        src.connect(filter);
        if (typeof this.ctx.createStereoPanner === 'function') {
          const panner = this.ctx.createStereoPanner();
          panner.pan.value = 0;
          filter.connect(panner);
          panner.connect(gain);
          this.hallwaySongPanner = panner;
        } else {
          filter.connect(gain);
        }
        gain.connect(this.masterGain);

        this.hallwaySongSource = src;
        this.hallwaySongFilter = filter;
        this.hallwaySongGain = gain;
        this.hallwaySongAudio.volume = 1;
        this.spatialGraphConnected = true;
      } catch {
        // Fallback cleanly to HTMLAudioElement volume if Web Audio routing is blocked
        this.hallwaySongAudio.volume = this.muted ? 0 : 0.14;
      }
    }
  }

  public startOutsideMusic() {
    this.unlock();
    if (this.hallwaySongActive) return;
    this.outsideLoopRunning = true;
    this.hallwaySongActive = true;
    this.ensureHallwaySong();
    const audio = this.hallwaySongAudio;
    if (!audio) return;
    audio.muted = this.muted;
    if (this.spatialGraphConnected && this.ctx && this.hallwaySongGain && this.hallwaySongFilter) {
      const now = this.ctx.currentTime;
      this.hallwaySongFilter.frequency.cancelScheduledValues(now);
      this.hallwaySongFilter.frequency.setValueAtTime(320, now);
      this.hallwaySongGain.gain.cancelScheduledValues(now);
      this.hallwaySongGain.gain.setValueAtTime(0.001, now);
      this.hallwaySongGain.gain.linearRampToValueAtTime(0.085, now + 2.4);
    } else {
      audio.volume = this.muted ? 0 : 0.12;
    }
    try {
      if (audio.paused) {
        const p = audio.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch {
      // ignore
    }
  }

  /**
   * Modulate the uploaded winter song so it sounds muffled from another room
   * and grows clearer and louder as the player opens the door and nears their parents' bedroom.
   */
  public updateSpatialMusic(distanceToParentsDoor: number, doorOpenAmount: number, stereoPan: number) {
    if (!this.hallwaySongActive) return;
    // Clamp distance from 1.0m (outside parents' door) to 13.5m (far bedroom corner)
    const proximity = Math.max(0, Math.min(1, 1 - (distanceToParentsDoor - 1.0) / 12.2));
    // Smooth curve so it really blooms once you step into the hallway and approach their door
    const curved = proximity * proximity;
    const doorFactor = 0.42 + Math.max(0, Math.min(1, doorOpenAmount)) * 0.58;

    const targetGain = Math.min(0.86, (0.065 + curved * 0.78) * doorFactor);
    // Still slightly warm/behind-wood at max (~1850 Hz) so it feels genuinely inside their bedroom
    const targetCutoff = 310 + doorOpenAmount * 220 + curved * 1350;

    if (this.spatialGraphConnected && this.ctx && this.hallwaySongGain && this.hallwaySongFilter) {
      const now = this.ctx.currentTime;
      this.hallwaySongGain.gain.setTargetAtTime(targetGain, now, 0.25);
      this.hallwaySongFilter.frequency.setTargetAtTime(targetCutoff, now, 0.25);
      if (this.hallwaySongPanner) {
        const clampedPan = Math.max(-0.55, Math.min(0.55, stereoPan));
        this.hallwaySongPanner.pan.setTargetAtTime(clampedPan, now, 0.18);
      }
    } else if (this.hallwaySongAudio) {
      this.hallwaySongAudio.volume = this.muted ? 0 : Math.min(0.82, targetGain);
    }
  }

  public stopOutsideMusic() {
    this.outsideLoopRunning = false;
    this.hallwaySongActive = false;
    if (this.outsideTimer !== null) {
      window.clearTimeout(this.outsideTimer);
      this.outsideTimer = null;
    }
    if (this.ctx && this.hallwaySongGain) {
      this.hallwaySongGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
    }
    if (this.hallwaySongAudio && !this.hallwaySongAudio.paused) {
      try {
        this.hallwaySongAudio.pause();
        this.hallwaySongAudio.currentTime = 0;
      } catch {
        // ignore
      }
    }
    if (this.ctx && this.distantBus) {
      this.distantBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
    }
  }

  public triggerVoiceLine(text: string, stage: CassetteStage) {
    if (text === this.lastSpokenText) return;
    this.lastSpokenText = text;
    if (this.muted) return;

    // Slight atmospheric ducking in Stage 2 (still keeping music thick enough to mask words slightly!)
    if (this.ctx && this.musicBus && stage === 2) {
      const now = this.ctx.currentTime;
      this.musicBus.gain.setTargetAtTime(0.62, now, 0.15);
    }

    // Subtle analog breath/mic texture beneath spoken voice
    if (this.ctx && this.tapeGain && this.pinkBuffer) {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.pinkBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(stage === 4 ? 720 : 510, now);
      bp.frequency.linearRampToValueAtTime(stage === 4 ? 1280 : 880, now + 0.9);
      bp.frequency.linearRampToValueAtTime(520, now + 2.0);
      bp.Q.value = 3.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(stage === 4 ? 0.04 : 0.032, now + 0.2);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 2.1);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.tapeGain);
      src.start(now);
      src.stop(now + 2.2);
    }

    // Realistic male voice playback via browser SpeechSynthesis
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices();
        const malePreferred =
          voices.find(
            (v) =>
              /en/i.test(v.lang) &&
              /(google uk english male|daniel|alex|fred|david|mark|aaron|oliver|thomas|george)/i.test(v.name)
          ) || voices.find((v) => /en/i.test(v.lang));
        if (malePreferred) utt.voice = malePreferred;

        if (stage === 2) {
          // Distant, nervous, hesitant, quieter underneath the music
          utt.rate = 0.88;
          utt.pitch = 0.82;
          utt.volume = 0.44;
        } else {
          // Stage 4: Clear, close, urgent warning after the music cuts!
          utt.rate = 0.82;
          utt.pitch = 0.72;
          utt.volume = 0.96;
        }
        window.speechSynthesis.speak(utt);
      } catch {
        // Ignore restricted speech synthesis errors
      }
    }
  }

  public getTapeElapsedFallback(): number {
    if (!this.activeTapeRunning || !this.ctx) return 0;
    return Math.max(0, this.ctx.currentTime - this.tapeStartTime);
  }

  public stopCassettePlayback() {
    this.activeTapeRunning = false;
    this.pendingSeekOffset = null;
    this.lastSpokenText = '';
    this.musicTimers.forEach((id) => window.clearTimeout(id));
    this.musicTimers = [];
    if (this.cassetteAudio && !this.cassetteAudio.paused) {
      try {
        this.cassetteAudio.pause();
      } catch {
        // ignore
      }
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (this.ctx && this.musicBus && this.tapeHissGain && this.droneGain) {
      const now = this.ctx.currentTime;
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setTargetAtTime(0, now, 0.08);
      this.tapeHissGain.gain.cancelScheduledValues(now);
      this.tapeHissGain.gain.setTargetAtTime(0, now, 0.08);
      this.droneGain.gain.cancelScheduledValues(now);
      this.droneGain.gain.setTargetAtTime(0, now, 0.08);
    }
  }

  public dispose() {
    this.stopCassettePlayback();
    this.stopReactionDialogue();
    this.stopOutsideMusic();
    if (this.cassetteAudio) {
      if (this.onCassetteMeta) {
        this.cassetteAudio.removeEventListener('loadedmetadata', this.onCassetteMeta);
      }
      if (this.onCassetteEnded) {
        this.cassetteAudio.removeEventListener('ended', this.onCassetteEnded);
      }
      try {
        this.cassetteAudio.pause();
        this.cassetteAudio.src = '';
      } catch {
        // ignore
      }
      this.cassetteAudio = null;
      this.onCassetteMeta = null;
      this.onCassetteEnded = null;
    }
    if (this.reactionAudio) {
      if (this.onReactionEnded) {
        this.reactionAudio.removeEventListener('ended', this.onReactionEnded);
      }
      try {
        this.reactionAudio.pause();
        this.reactionAudio.src = '';
      } catch {
        // ignore
      }
      this.reactionAudio = null;
      this.onReactionEnded = null;
    }
    if (this.hallwaySongAudio) {
      try {
        this.hallwaySongAudio.pause();
        this.hallwaySongAudio.src = '';
      } catch {
        // ignore
      }
      this.hallwaySongAudio = null;
      this.hallwaySongSource = null;
      this.hallwaySongFilter = null;
      this.hallwaySongPanner = null;
      this.hallwaySongGain = null;
      this.spatialGraphConnected = false;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
