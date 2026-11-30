// Enhanced Sound & Music Service for TV Game Show Experience
// Combines authentic audio playback with fallback Web Audio API synthesis
// 100% offline, cross-browser reliable, preserves user audio settings

class SoundService {
  private ctx: AudioContext | null = null;
  public masterEnabled = true;
  public musicEnabled = true;
  public sfxEnabled = true;
  public tickingEnabled = true;
  public volume = 0.8;

  // Audio elements
  private thinkingAudio: HTMLAudioElement | null = null;
  private correctAudio: HTMLAudioElement | null = null;
  private wrongAudio: HTMLAudioElement | null = null;
  private isThinkingPlaying = false;
  private shouldPlayThinking = false;
  private isPausedByTeacher = false;

  constructor() {
    if (typeof window !== 'undefined') {
      this.initAudioElements();
    }
  }

  private getAudioPath(fileName: string) {
    const meta = import.meta as unknown as { env?: { BASE_URL?: string } };
    const base = meta?.env?.BASE_URL || './';
    const cleanBase = base.endsWith('/') ? base : base + '/';
    return `${cleanBase}audio/${fileName}`;
  }

  private initAudioElements() {
    try {
      if (!this.thinkingAudio) {
        this.thinkingAudio = new Audio(this.getAudioPath('thinking.mp3'));
        this.thinkingAudio.loop = true;
        this.thinkingAudio.preload = 'auto';
      }
      if (!this.correctAudio) {
        this.correctAudio = new Audio(this.getAudioPath('correct.wav'));
        this.correctAudio.preload = 'auto';
      }
      if (!this.wrongAudio) {
        this.wrongAudio = new Audio(this.getAudioPath('wrong.wav'));
        this.wrongAudio.preload = 'auto';
      }
    } catch (e) {
      console.warn('Audio elements init warning', e);
    }
  }

  private initContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public updateSettings(master: boolean, music: boolean, sfx: boolean, ticking: boolean, vol: number) {
    this.masterEnabled = master;
    this.musicEnabled = music;
    this.sfxEnabled = sfx;
    this.tickingEnabled = ticking;
    this.volume = Math.max(0, Math.min(1, vol));

    if (this.masterEnabled) {
      this.initContext();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    if (this.thinkingAudio) {
      this.thinkingAudio.volume = 0.5 * this.volume;
    }
    if (this.correctAudio) {
      this.correctAudio.volume = 0.9 * this.volume;
    }
    if (this.wrongAudio) {
      this.wrongAudio.volume = 0.85 * this.volume;
    }

    if (!this.masterEnabled || !this.musicEnabled) {
      if (this.thinkingAudio) {
        try {
          this.thinkingAudio.pause();
        } catch (e) {}
      }
      this.isThinkingPlaying = false;
    } else {
      // Re-enabled: if thinking music was active and not paused by teacher, resume!
      if (this.shouldPlayThinking && !this.isPausedByTeacher) {
        this.playThinkingMusic(false);
      }
    }
  }

  // ================= 1. Thinking / Suspense Background Music =================
  public playThinkingMusic(fromStart = false) {
    this.stopCorrect();
    this.shouldPlayThinking = true;
    this.isPausedByTeacher = false;

    if (!this.masterEnabled || !this.musicEnabled) {
      this.isThinkingPlaying = false;
      return;
    }

    this.initAudioElements();
    this.initContext();
    if (!this.thinkingAudio) return;

    try {
      this.thinkingAudio.volume = 0.5 * this.volume;
      if (fromStart || this.thinkingAudio.currentTime === 0) {
        this.thinkingAudio.currentTime = 0;
      }
      const playPromise = this.thinkingAudio.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            this.isThinkingPlaying = true;
          })
          .catch((err) => {
            console.warn('Autoplay prevented for thinking music until user interaction', err);
          });
      }
    } catch (e) {
      console.warn('Error starting thinking music', e);
    }
  }

  public pauseThinkingMusic() {
    this.isPausedByTeacher = true;
    this.isThinkingPlaying = false;
    if (this.thinkingAudio) {
      try {
        this.thinkingAudio.pause();
      } catch (e) {}
    }
  }

  public resumeThinkingMusic() {
    this.isPausedByTeacher = false;
    if (!this.masterEnabled || !this.musicEnabled) return;
    if (this.shouldPlayThinking) {
      this.playThinkingMusic(false);
    }
  }

  public stopThinkingMusic() {
    this.shouldPlayThinking = false;
    this.isPausedByTeacher = false;
    this.isThinkingPlaying = false;
    if (this.thinkingAudio) {
      try {
        this.thinkingAudio.pause();
        this.thinkingAudio.currentTime = 0;
      } catch (e) {}
    }
  }

  // ================= 2. Exciting Correct Answer Sound =================
  public playCorrect() {
    this.stopThinkingMusic();
    if (!this.masterEnabled || !this.sfxEnabled) return;

    this.initAudioElements();
    this.initContext();

    // 1) Play user's authentic applause & winning audio file
    if (this.correctAudio) {
      try {
        this.correctAudio.pause();
        this.correctAudio.currentTime = 0;
        this.correctAudio.volume = 0.95 * this.volume;
        this.correctAudio.play().catch((err) => {
          console.warn('Playback error, using fallback synth', err);
          this.playCorrectSynthFallback();
        });
      } catch (e) {
        this.playCorrectSynthFallback();
      }
    } else {
      this.playCorrectSynthFallback();
    }
  }

  public stopCorrect() {
    if (this.correctAudio) {
      try {
        this.correctAudio.pause();
        this.correctAudio.currentTime = 0;
      } catch (e) {}
    }
  }

  private playCorrectSynthFallback() {
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.50];
      notes.forEach((freq, index) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + index * 0.09);

        const startTime = now + index * 0.09;
        const duration = index === notes.length - 1 ? 0.9 : 0.25;

        gain.gain.setValueAtTime(0.001, startTime);
        gain.gain.linearRampToValueAtTime(0.35 * this.volume, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration);
      });
    } catch (e) {
      console.warn('Correct synth error', e);
    }
  }

  // ================= 3. Dramatic Defeat / Loss Music =================
  public playIncorrect() {
    this.stopThinkingMusic();
    if (!this.masterEnabled || !this.sfxEnabled) return;

    this.initAudioElements();
    this.initContext();

    // 1) Play audio file (dramatic loss impact & descending slide)
    if (this.wrongAudio) {
      try {
        this.wrongAudio.currentTime = 0;
        this.wrongAudio.volume = 0.85 * this.volume;
        this.wrongAudio.play().catch(() => {});
      } catch (e) {}
    }

    // 2) Layered deep dramatic minor tension chords in Web Audio
    if (this.ctx) {
      try {
        const now = this.ctx.currentTime;
        // Deep low impact tone + descending slide
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(380, now);
        filter.frequency.exponentialRampToValueAtTime(120, now + 1.2);

        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(65, now + 1.2);

        gain.gain.setValueAtTime(0.4 * this.volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 1.4);
      } catch (e) {
        console.warn('Incorrect synth error', e);
      }
    }
  }

  // ================= 4. Clock Ticking & Additional SFX =================
  public playTick(isUrgent = false) {
    if (!this.masterEnabled || !this.tickingEnabled) return;
    this.initContext();
    if (!this.ctx) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = isUrgent ? 'triangle' : 'sine';
      const freq = isUrgent ? 880 : 520;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.7, this.ctx.currentTime + (isUrgent ? 0.08 : 0.05));

      const vol = (isUrgent ? 0.35 : 0.18) * this.volume;
      gain.gain.setValueAtTime(vol, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + (isUrgent ? 0.08 : 0.05));

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + (isUrgent ? 0.08 : 0.05));
    } catch (e) {
      console.warn('Tick sound error', e);
    }
  }

  public playTimeout() {
    this.stopThinkingMusic();
    if (!this.masterEnabled || !this.sfxEnabled) return;
    this.initContext();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.7);

      gain.gain.setValueAtTime(0.4 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.75);
    } catch (e) {
      console.warn('Timeout sound error', e);
    }
  }

  public playClick() {
    if (!this.masterEnabled || !this.sfxEnabled) return;
    this.initContext();
    if (!this.ctx) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(400, this.ctx.currentTime + 0.04);

      gain.gain.setValueAtTime(0.15 * this.volume, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.04);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.04);
    } catch (e) {}
  }

  public playLifeline() {
    if (!this.masterEnabled || !this.sfxEnabled) return;
    this.initContext();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(1200, now + 0.25);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.25 * this.volume, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    } catch (e) {}
  }

  public playWinner() {
    this.stopThinkingMusic();
    if (!this.masterEnabled || !this.sfxEnabled) return;

    this.initAudioElements();
    if (this.correctAudio) {
      try {
        this.correctAudio.currentTime = 0;
        this.correctAudio.volume = 0.95 * this.volume;
        this.correctAudio.play().catch(() => {});
      } catch (e) {}
    }

    this.initContext();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      const fanfare = [
        { f: 293.66, t: 0.0, d: 0.18 },
        { f: 369.99, t: 0.18, d: 0.18 },
        { f: 440.00, t: 0.36, d: 0.22 },
        { f: 587.33, t: 0.58, d: 0.35 },
        { f: 440.00, t: 0.95, d: 0.18 },
        { f: 587.33, t: 1.15, d: 0.25 },
        { f: 739.99, t: 1.42, d: 0.9 },
      ];

      fanfare.forEach(item => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(item.f, now + item.t);

        gain.gain.setValueAtTime(0.001, now + item.t);
        gain.gain.linearRampToValueAtTime(0.35 * this.volume, now + item.t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + item.t + item.d);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + item.t);
        osc.stop(now + item.t + item.d);
      });
    } catch (e) {}
  }

  public testSound() {
    this.playCorrect();
  }
}

export const soundService = new SoundService();
