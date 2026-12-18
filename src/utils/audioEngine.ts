/**
 * [INPUT]: depends on AudioAnalysis and Track types from ../types; uses Web Audio API (AudioContext, AnalyserNode, ChannelSplitterNode) and HTMLAudioElement
 * [OUTPUT]: exports AudioEngine class and singleton globalAudioEngine
 * [POS]: sole local audio playback and stereo FFT acoustic-pressure engine; enforces strict externalAudioLocked mutual exclusion so local tracks never leak during Spotify sync
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { AudioAnalysis, Track } from '../types';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private inputBus: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private splitter: ChannelSplitterNode | null = null;
  private leftAnalyser: AnalyserNode | null = null;
  private rightAnalyser: AnalyserNode | null = null;
  private gainNode: GainNode | null = null;
  private audioElement: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;

  // Reusable zero-GC DSP buffers
  private mainFreqBuf = new Uint8Array(1024);
  private compatFreqBuf = new Uint8Array(128);
  private leftFreqBuf = new Uint8Array(512);
  private rightFreqBuf = new Uint8Array(512);
  private leftTimeBuf = new Float32Array(1024);
  private rightTimeBuf = new Float32Array(1024);

  // Adaptive rolling floor & dynamic range trackers for crisp musical transient detection
  private bassFloor = 0.14;
  private leftFloor = 0.14;
  private rightFloor = 0.14;
  private recentPeak = 0.42;
  private smoothTransient = 0;
  private smoothLeftPressure = 0;
  private smoothRightPressure = 0;
  private lastAnalysisMs = 0;

  // Synthesizer nodes for zero-404 procedural playback
  private synthInterval: number | null = null;
  private isSynthesizing = false;
  private synthStep = 0;
  private synthBpm = 96;

  private isPlaying = false;
  private currentTime = 0;
  private duration = 180;
  private volume = 0.5;
  private animationFrameId: number | null = null;
  private lastUpdateTime = 0;
  private playRequestId = 0;
  private externalAudioLocked = false;
  private externalPlaybackActive = false;
  private externalBpm = 120;

  private onTimeUpdateCallback: ((time: number, duration: number) => void) | null = null;
  private onStateChangeCallback: ((isPlaying: boolean) => void) | null = null;
  private onEndedCallback: (() => void) | null = null;

  private initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      // Shared input bus fans out to main high-res FFT + parallel stereo L/R analysers (zero coloration!)
      this.inputBus = this.ctx.createGain();
      this.inputBus.gain.setValueAtTime(1.0, this.ctx.currentTime);

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.38;

      this.splitter = this.ctx.createChannelSplitter(2);
      this.leftAnalyser = this.ctx.createAnalyser();
      this.leftAnalyser.fftSize = 1024;
      this.leftAnalyser.smoothingTimeConstant = 0.28;

      this.rightAnalyser = this.ctx.createAnalyser();
      this.rightAnalyser.fftSize = 1024;
      this.rightAnalyser.smoothingTimeConstant = 0.28;

      this.mainFreqBuf = new Uint8Array(this.analyser.frequencyBinCount);
      this.leftFreqBuf = new Uint8Array(this.leftAnalyser.frequencyBinCount);
      this.rightFreqBuf = new Uint8Array(this.rightAnalyser.frequencyBinCount);
      this.leftTimeBuf = new Float32Array(this.leftAnalyser.fftSize);
      this.rightTimeBuf = new Float32Array(this.rightAnalyser.fftSize);

      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.setValueAtTime(this.volume, this.ctx.currentTime);

      this.inputBus.connect(this.analyser);
      this.analyser.connect(this.gainNode);
      this.gainNode.connect(this.ctx.destination);

      this.inputBus.connect(this.splitter);
      this.splitter.connect(this.leftAnalyser, 0);
      this.splitter.connect(this.rightAnalyser, 1);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
    if (this.audioElement) {
      this.audioElement.volume = this.volume;
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public unlockContext() {
    this.initContext();
  }

  public playBassPulse() {
    if (this.externalAudioLocked || this.externalPlaybackActive) return;
    this.initContext();
    if (!this.ctx || !this.inputBus) return;
    const now = this.ctx.currentTime;
    const oscillator = this.ctx.createOscillator();
    const envelope = this.ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(140, now);
    oscillator.frequency.exponentialRampToValueAtTime(28, now + 0.45);
    envelope.gain.setValueAtTime(0.3, now);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    oscillator.connect(envelope);
    envelope.connect(this.inputBus);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(now);
    oscillator.stop(now + 0.52);
  }

  public setCallbacks(
    onTimeUpdate: (time: number, duration: number) => void,
    onStateChange: (isPlaying: boolean) => void,
    onEnded?: () => void
  ) {
    this.onTimeUpdateCallback = onTimeUpdate;
    this.onStateChangeCallback = onStateChange;
    this.onEndedCallback = onEnded ?? null;
  }

  public loadTrack(track: Track, autoPlay = true) {
    this.stop();
    this.duration = track.duration || 180;
    this.currentTime = 0;

    if (track.audioUrl) {
      this.isSynthesizing = false;
      this.loadUrlAudio(track.audioUrl, autoPlay);
    } else {
      this.isSynthesizing = true;
      if (track.synthPreset === 'unstoppable') this.synthBpm = 92;
      else if (track.synthPreset === 'sunny_day') this.synthBpm = 86;
      else if (track.synthPreset === 'synthwave') this.synthBpm = 118;
      else if (track.synthPreset === 'bossa_jazz') this.synthBpm = 104;
      else this.synthBpm = 80;

      if (autoPlay && !this.externalAudioLocked) {
        this.play();
      }
    }
  }

  private loadUrlAudio(url: string, autoPlay: boolean) {
    // Preload media without creating/resuming Web Audio before a user gesture.
    if (!this.audioElement) {
      this.audioElement = new Audio();
      this.audioElement.preload = 'auto';

      this.audioElement.addEventListener('loadedmetadata', () => {
        if (this.audioElement && this.audioElement.duration && !isNaN(this.audioElement.duration)) {
          this.duration = this.audioElement.duration;
          this.onTimeUpdateCallback?.(this.currentTime, this.duration);
        }
      });

      this.audioElement.addEventListener('timeupdate', () => {
        if (this.audioElement && !this.isSynthesizing) {
          this.currentTime = this.audioElement.currentTime;
          if (this.audioElement.duration && !isNaN(this.audioElement.duration)) {
            this.duration = this.audioElement.duration;
          }
          this.onTimeUpdateCallback?.(this.currentTime, this.duration);
        }
      });

      this.audioElement.addEventListener('play', () => {
        if (this.externalAudioLocked || !this.isPlaying) {
          this.audioElement?.pause();
        }
      });

      this.audioElement.addEventListener('ended', () => {
        this.pause();
        this.currentTime = 0;
        this.onTimeUpdateCallback?.(0, this.duration);
        if (!this.externalAudioLocked) {
          this.onEndedCallback?.();
        }
      });
    }

    // File previews load the bundled media directly from disk.
    const isLocalPreviewMedia = window.location.protocol === 'file:' && !/^https?:/i.test(url);
    this.audioElement.crossOrigin = isLocalPreviewMedia ? null : 'anonymous';
    this.audioElement.src = url;
    this.audioElement.volume = this.volume;
    this.audioElement.muted = this.externalAudioLocked;

    if (autoPlay && !this.externalAudioLocked) {
      this.play();
    }
  }

  public play() {
    if (this.externalAudioLocked) {
      this.pause();
      return;
    }

    this.initContext();
    if (this.audioElement && this.ctx && this.inputBus && !this.mediaSource) {
      this.mediaSource = this.ctx.createMediaElementSource(this.audioElement);
      this.mediaSource.connect(this.inputBus);
    }
    const requestId = ++this.playRequestId;
    this.isPlaying = true;
    this.onStateChangeCallback?.(true);
    this.lastUpdateTime = performance.now();

    if (this.isSynthesizing) {
      this.startSynthesizer();
      this.startTimerLoop();
    } else if (this.audioElement) {
      const playPromise = this.audioElement.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (requestId !== this.playRequestId || !this.isPlaying || this.externalAudioLocked) {
              this.audioElement?.pause();
            }
          })
          .catch((err) => {
            if (requestId !== this.playRequestId || !this.isPlaying || this.externalAudioLocked) {
              return;
            }
            const errName = (err as { name?: string } | null)?.name;
            if (errName === 'AbortError' || errName === 'NotAllowedError') {
              this.pause();
              return;
            }
            this.isSynthesizing = true;
            this.startSynthesizer();
            this.startTimerLoop();
          });
      }
      this.startTimerLoop();
    }
  }

  public pause() {
    this.playRequestId += 1;
    this.isPlaying = false;
    this.onStateChangeCallback?.(false);

    if (this.audioElement) {
      this.audioElement.pause();
    }
    if (this.synthInterval) {
      window.clearInterval(this.synthInterval);
      this.synthInterval = null;
    }
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  public stop() {
    this.pause();
    this.currentTime = 0;
    this.onTimeUpdateCallback?.(0, this.duration);
  }

  public seek(seconds: number) {
    this.currentTime = Math.max(0, Math.min(this.duration, seconds));
    if (this.audioElement && !this.isSynthesizing) {
      this.audioElement.currentTime = this.currentTime;
    }
    this.onTimeUpdateCallback?.(this.currentTime, this.duration);
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public getCurrentTime(): number {
    return this.currentTime;
  }

  public getDuration(): number {
    return this.duration;
  }

  private startTimerLoop() {
    const loop = () => {
      if (!this.isPlaying) return;
      const now = performance.now();
      const delta = (now - this.lastUpdateTime) / 1000;
      this.lastUpdateTime = now;

      if (this.isSynthesizing) {
        this.currentTime += delta;
        if (this.currentTime >= this.duration) {
          this.pause();
          this.currentTime = 0;
          this.onTimeUpdateCallback?.(0, this.duration);
          if (!this.externalAudioLocked) {
            this.onEndedCallback?.();
          }
          return;
        }
        this.onTimeUpdateCallback?.(this.currentTime, this.duration);
      }
      this.animationFrameId = requestAnimationFrame(loop);
    };
    this.animationFrameId = requestAnimationFrame(loop);
  }

  private startSynthesizer() {
    if (this.synthInterval) {
      window.clearInterval(this.synthInterval);
    }

    const stepDurationMs = (60 / this.synthBpm / 4) * 1000;
    this.synthStep = Math.floor(this.currentTime / (60 / this.synthBpm / 4)) % 64;

    this.synthInterval = window.setInterval(() => {
      if (!this.isPlaying || !this.ctx || !this.analyser) return;

      const t = this.ctx.currentTime;
      const barStep = this.synthStep % 16;
      const chordIndex = Math.floor((this.synthStep % 64) / 16);

      if (barStep === 0 || barStep === 8 || barStep === 10) {
        this.triggerKick(t);
      }

      if (barStep === 4 || barStep === 12) {
        this.triggerSnare(t);
      }

      if (barStep % 2 === 0) {
        this.triggerHiHat(t, barStep % 4 === 2 ? 0.35 : 0.2);
      }

      if (barStep === 0 || barStep === 6 || barStep === 10) {
        const rootNotes = [55, 48.99, 65.41, 43.65];
        const root = rootNotes[chordIndex % rootNotes.length];
        this.triggerBass(t, root);
        this.triggerMelody(t, root * 4, barStep);
      }

      this.synthStep = (this.synthStep + 1) % 64;
    }, stepDurationMs);
  }

  private triggerKick(time: number) {
    if (!this.ctx || !this.analyser) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, time);
    osc.frequency.exponentialRampToValueAtTime(36, time + 0.12);

    gain.gain.setValueAtTime(0.85, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);

    osc.connect(gain);
    gain.connect(this.inputBus ?? this.analyser);

    osc.start(time);
    osc.stop(time + 0.3);
  }

  private triggerSnare(time: number) {
    if (!this.ctx || !this.analyser) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.15);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(900, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    whiteNoise.connect(filter);
    filter.connect(gain);
    gain.connect(this.inputBus ?? this.analyser);

    whiteNoise.start(time);
    whiteNoise.stop(time + 0.18);
  }

  private triggerHiHat(time: number, vol: number) {
    if (!this.ctx || !this.analyser) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(9500, time);

    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7000, time);

    gain.gain.setValueAtTime(vol * 0.4, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.inputBus ?? this.analyser);

    osc.start(time);
    osc.stop(time + 0.06);
  }

  private triggerBass(time: number, freq: number) {
    if (!this.ctx || !this.analyser) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, time);
    filter.frequency.exponentialRampToValueAtTime(80, time + 0.35);

    gain.gain.setValueAtTime(0.55, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.45);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.inputBus ?? this.analyser);

    osc.start(time);
    osc.stop(time + 0.46);
  }

  private triggerMelody(time: number, freq: number, step: number) {
    if (!this.ctx || !this.analyser) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    const noteScale = [1, 1.2, 1.33, 1.5, 1.66, 1.88];
    const targetFreq = freq * (noteScale[step % noteScale.length] || 1);
    osc.frequency.setValueAtTime(targetFreq, time);

    gain.gain.setValueAtTime(0.2, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.38);

    osc.connect(gain);
    gain.connect(this.inputBus ?? this.analyser);

    osc.start(time);
    osc.stop(time + 0.4);
  }

  public setExternalAudioLock(locked: boolean) {
    this.externalAudioLocked = locked;
    if (this.audioElement) {
      this.audioElement.muted = locked;
    }
    if (locked) {
      this.pause();
    }
  }

  public isExternalAudioLocked(): boolean {
    return this.externalAudioLocked;
  }

  public setExternalPlayback(active: boolean, bpm = 120) {
    this.externalPlaybackActive = active;
    this.externalBpm = bpm;
    if (active) {
      this.pause();
    }
  }

  private bandAverage(buf: Uint8Array, minHz: number, maxHz: number, binHz: number): number {
    const start = Math.max(1, Math.floor(minHz / binHz));
    const end = Math.min(buf.length - 1, Math.ceil(maxHz / binHz));
    if (end < start) return 0;
    let sum = 0;
    for (let i = start; i <= end; i++) sum += buf[i];
    return sum / ((end - start + 1) * 255);
  }

  /** Extracts low-passed instantaneous acoustic pressure (-1..1) from time-domain samples. */
  private computeAcousticPressure(timeBuf: Float32Array): number {
    // Average the most recent ~160 samples (~3.6ms window) to capture low-frequency push/pull polarity
    const len = timeBuf.length;
    const windowSize = Math.min(160, len);
    let lowSum = 0;
    let peakAbs = 0;
    for (let i = len - windowSize; i < len; i++) {
      const s = timeBuf[i];
      lowSum += s;
      const a = Math.abs(s);
      if (a > peakAbs) peakAbs = a;
    }
    const avg = lowSum / windowSize;
    // Soft tanh compression preserves natural polarity & sub-bass swing without hard clipping
    const scaled = avg * 3.4 + Math.sign(avg) * Math.min(0.35, peakAbs * 0.25);
    return Math.tanh(scaled);
  }

  public getAnalysis(): AudioAnalysis {
    const nowMs = performance.now();
    const dt = this.lastAnalysisMs > 0 ? Math.min(0.05, (nowMs - this.lastAnalysisMs) / 1000) : 1 / 60;
    this.lastAnalysisMs = nowMs;

    if (this.externalPlaybackActive) {
      // Organic multi-phrase groove model for DRM-restricted external Spotify sync (avoids rigid 120 BPM metronome)
      const now = nowMs / 1000;
      const beatFreq = this.externalBpm / 60;
      const beatTotal = now * beatFreq;
      const beatInBar = beatTotal % 4;
      const beatFrac = beatTotal % 1;
      const phraseSwell = 0.72 + 0.28 * Math.sin(beatTotal * (Math.PI / 8)); // 16-beat musical swell

      // Accent beat 1 & 3 strongly, lighter ghost kick on 2.75, snare backbeat on 2 & 4
      const downbeatWeight = beatInBar < 1 ? 1.0 : beatInBar >= 2 && beatInBar < 3 ? 0.86 : 0.42;
      const kick = Math.pow(Math.max(0, 1 - beatFrac * 4.4), 2.4) * downbeatWeight;
      const ghostPhase = (beatTotal + 0.25) % 4;
      const ghostKick = ghostPhase < 0.25 ? Math.pow(1 - ghostPhase * 4, 2.2) * 0.34 : 0;
      const snarePhase = (beatTotal + 1) % 2;
      const snare = snarePhase < 0.35 ? Math.pow(1 - snarePhase / 0.35, 2.2) * 0.62 : 0;

      const subBass = Math.min(1, (kick * 0.85 + ghostKick * 0.55 + Math.max(0, Math.sin(beatTotal * Math.PI)) * 0.18) * phraseSwell);
      const transient = Math.min(1, (Math.pow(kick, 1.35) + ghostKick * 0.7 + snare * 0.35) * phraseSwell);
      const stereoPan = Math.sin(now * 0.75) * 0.16;
      const leftBass = Math.min(1, Math.max(0, subBass * (1 + stereoPan) + transient * 0.42));
      const rightBass = Math.min(1, Math.max(0, subBass * (1 - stereoPan) + transient * 0.42));
      const bass = Math.min(1, subBass * 0.65 + transient * 0.55);
      const mid = Math.min(1, (0.14 + snare * 0.58 + Math.abs(Math.sin(now * 3.4)) * 0.18) * phraseSwell);
      const treble = Math.min(1, (0.12 + snare * 0.36 + Math.pow(Math.abs(Math.sin(beatTotal * Math.PI * 2)), 3) * 0.34) * phraseSwell);
      const energy = bass * 0.5 + mid * 0.35 + treble * 0.15;

      const leftPressure = Math.sin(now * 46) * subBass * 0.55 + transient * 0.75;
      const rightPressure = Math.sin(now * 46 + 0.45) * subBass * 0.55 + transient * 0.72;
      const flutter = Math.min(1, subBass * 0.65 + mid * 0.4);

      for (let i = 0; i < 128; i++) {
        if (i < 12) this.compatFreqBuf[i] = Math.min(255, Math.floor(bass * 255 * (1 - i / 14)));
        else if (i < 42) this.compatFreqBuf[i] = Math.min(255, Math.floor(mid * 225 * (1 - (i - 12) / 34)));
        else this.compatFreqBuf[i] = Math.min(255, Math.floor(treble * 195 * (1 - (i - 42) / 90)));
      }

      return {
        bass,
        mid,
        treble,
        energy,
        frequencyData: this.compatFreqBuf,
        subBass,
        transient,
        leftBass,
        rightBass,
        leftPressure,
        rightPressure,
        flutter,
      };
    }

    if (!this.analyser || !this.ctx || !this.isPlaying) {
      this.bassFloor *= Math.exp(-dt * 4);
      this.leftFloor *= Math.exp(-dt * 4);
      this.rightFloor *= Math.exp(-dt * 4);
      this.smoothTransient *= Math.exp(-dt * 14);
      this.smoothLeftPressure *= Math.exp(-dt * 18);
      this.smoothRightPressure *= Math.exp(-dt * 18);
      this.compatFreqBuf.fill(0);
      return {
        bass: 0,
        mid: 0,
        treble: 0,
        energy: 0,
        frequencyData: this.compatFreqBuf,
        subBass: 0,
        transient: 0,
        leftBass: 0,
        rightBass: 0,
        leftPressure: 0,
        rightPressure: 0,
        flutter: 0,
      };
    }

    const sr = this.ctx.sampleRate || 44100;
    const mainBinHz = sr / this.analyser.fftSize;
    this.analyser.getByteFrequencyData(this.mainFreqBuf);

    // Resample 1024 bins -> 128 log-weighted bins so existing visualizers stay crisp and compatible
    for (let i = 0; i < 128; i++) {
      const start = Math.floor((i * 512) / 128);
      const end = Math.max(start + 1, Math.floor(((i + 1) * 512) / 128));
      let peak = 0;
      for (let j = start; j < end && j < this.mainFreqBuf.length; j++) {
        if (this.mainFreqBuf[j] > peak) peak = this.mainFreqBuf[j];
      }
      this.compatFreqBuf[i] = peak;
    }

    // True acoustic frequency bands: sub-bass (28-95Hz), kick punch (55-165Hz), mid (220-2400Hz), treble (2400-12000Hz)
    const rawSub = this.bandAverage(this.mainFreqBuf, 28, 95, mainBinHz);
    const rawPunch = this.bandAverage(this.mainFreqBuf, 50, 165, mainBinHz);
    const rawMid = this.bandAverage(this.mainFreqBuf, 220, 2400, mainBinHz);
    const rawTreble = this.bandAverage(this.mainFreqBuf, 2400, 12000, mainBinHz);

    // Adaptive peak normalizer so both quiet acoustic tracks and loud pop masters preserve crisp dynamics
    const combinedLow = rawSub * 0.56 + rawPunch * 0.44;
    if (combinedLow > this.recentPeak) {
      this.recentPeak += (combinedLow - this.recentPeak) * Math.min(1, dt * 10);
    } else {
      this.recentPeak = Math.max(0.34, this.recentPeak - dt * 0.055);
    }
    const normLow = Math.min(1, combinedLow / Math.max(0.32, this.recentPeak));
    const subBass = Math.min(1, rawSub / Math.max(0.32, this.recentPeak));

    // Asymmetric rolling floor subtraction -> detects sharp kick/drum transients instead of flat DC mush!
    const floorAlpha = combinedLow > this.bassFloor ? Math.min(1, dt * 1.9) : Math.min(1, dt * 6.5);
    this.bassFloor += (combinedLow - this.bassFloor) * floorAlpha;
    const rawOnset = Math.max(0, (combinedLow - this.bassFloor * 0.94) / Math.max(0.16, this.recentPeak * 0.52));
    const clampedOnset = Math.min(1, Math.pow(rawOnset, 1.15) * 1.45);
    this.smoothTransient =
      clampedOnset > this.smoothTransient
        ? clampedOnset
        : this.smoothTransient + (clampedOnset - this.smoothTransient) * Math.min(1, dt * 16);

    // Stereo L/R split analysis for authentic dual-speaker stereo separation & bidirectional waveform pressure
    let leftBass = Math.min(1, normLow * 0.52 + this.smoothTransient * 0.68);
    let rightBass = leftBass;
    let leftPressure = 0;
    let rightPressure = 0;

    if (this.leftAnalyser && this.rightAnalyser) {
      const lrBinHz = sr / this.leftAnalyser.fftSize;
      this.leftAnalyser.getByteFrequencyData(this.leftFreqBuf);
      this.rightAnalyser.getByteFrequencyData(this.rightFreqBuf);
      this.leftAnalyser.getFloatTimeDomainData(this.leftTimeBuf);
      this.rightAnalyser.getFloatTimeDomainData(this.rightTimeBuf);

      const rawL = this.bandAverage(this.leftFreqBuf, 35, 175, lrBinHz);
      const rawR = this.bandAverage(this.rightFreqBuf, 35, 175, lrBinHz);

      this.leftFloor += (rawL - this.leftFloor) * (rawL > this.leftFloor ? Math.min(1, dt * 2.0) : Math.min(1, dt * 6.5));
      this.rightFloor += (rawR - this.rightFloor) * (rawR > this.rightFloor ? Math.min(1, dt * 2.0) : Math.min(1, dt * 6.5));

      const onsetL = Math.min(1, Math.max(0, (rawL - this.leftFloor * 0.94) / Math.max(0.15, this.recentPeak * 0.50)) * 1.5);
      const onsetR = Math.min(1, Math.max(0, (rawR - this.rightFloor * 0.94) / Math.max(0.15, this.recentPeak * 0.50)) * 1.5);
      const normL = Math.min(1, rawL / Math.max(0.32, this.recentPeak));
      const normR = Math.min(1, rawR / Math.max(0.32, this.recentPeak));

      // Emphasize musical contrast: quiet passages stay calm, beats & bass drops snap cleanly
      leftBass = Math.min(1, Math.pow(normL, 1.45) * 0.50 + onsetL * 0.72);
      rightBass = Math.min(1, Math.pow(normR, 1.45) * 0.50 + onsetR * 0.72);

      const instL = this.computeAcousticPressure(this.leftTimeBuf);
      const instR = this.computeAcousticPressure(this.rightTimeBuf);
      this.smoothLeftPressure += (instL - this.smoothLeftPressure) * Math.min(1, dt * 36);
      this.smoothRightPressure += (instR - this.smoothRightPressure) * Math.min(1, dt * 36);
      leftPressure = this.smoothLeftPressure;
      rightPressure = this.smoothRightPressure;
    }

    // Dynamic sculpted bass for all downstream consumers (quiet passages breathe softly, beats pop!)
    const bass = Math.min(1, Math.pow(normLow, 1.4) * 0.52 + this.smoothTransient * 0.68);
    const mid = Math.min(1, rawMid * 1.15);
    const treble = Math.min(1, rawTreble * 1.35);
    const energy = Math.min(1, bass * 0.48 + mid * 0.34 + treble * 0.18);
    const flutter = Math.min(1, subBass * 0.58 + mid * 0.46 + treble * 0.24);

    return {
      bass,
      mid,
      treble,
      energy,
      frequencyData: this.compatFreqBuf,
      subBass,
      transient: this.smoothTransient,
      leftBass,
      rightBass,
      leftPressure,
      rightPressure,
      flutter,
    };
  }

  public destroy() {
    this.stop();
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close();
    }
    this.ctx = null;
    this.inputBus = null;
    this.analyser = null;
    this.splitter = null;
    this.leftAnalyser = null;
    this.rightAnalyser = null;
    this.gainNode = null;
    this.audioElement = null;
  }
}

export const globalAudioEngine = new AudioEngine();
