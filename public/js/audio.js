// AudioManager for Power Hungry Pets
// Combines the 5 user-provided MP3 sound files (BGM loop + card/game-over SFX)
// with crisp zero-latency WebAudio procedural sound effects for all 11 card powers.

const STORAGE_AUDIO = 'php_audio_prefs_v1';

const MP3_PATHS = {
  bgm: './assets/sfx/bgm-loop.mp3',
  draw: './assets/sfx/draw.mp3',
  place: './assets/sfx/place.mp3',
  shuffle: './assets/sfx/shuffle.mp3',
  gameOver: './assets/sfx/game-over.mp3'
};

class AudioManager {
  constructor() {
    this.prefs = this._loadPrefs();
    this.bgmAudio = null;
    this.sfxPool = new Map();
    this.ctx = null;
    this.unlocked = false;
    this.listeners = new Set();

    if (typeof window !== 'undefined') {
      this._preload();
      const unlockHandler = () => this.unlock();
      window.addEventListener('pointerdown', unlockHandler, { passive: true });
      window.addEventListener('keydown', unlockHandler, { passive: true });
    }
  }

  _loadPrefs() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_AUDIO) || 'null');
      if (raw && typeof raw === 'object') {
        return {
          bgmVolume: clamp01(raw.bgmVolume ?? 0.25),
          sfxVolume: clamp01(raw.sfxVolume ?? 0.78),
          muted: Boolean(raw.muted)
        };
      }
    } catch {}
    return { bgmVolume: 0.25, sfxVolume: 0.78, muted: false };
  }

  _savePrefs() {
    try {
      localStorage.setItem(STORAGE_AUDIO, JSON.stringify(this.prefs));
    } catch {}
    this._applyBgmVolume();
    this.listeners.forEach(fn => fn(this.prefs));
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _preload() {
    try {
      const bgm = new Audio(MP3_PATHS.bgm);
      bgm.loop = true;
      bgm.preload = 'auto';
      bgm.volume = this.prefs.muted ? 0 : this.prefs.bgmVolume;
      this.bgmAudio = bgm;

      for (const key of ['draw', 'place', 'shuffle', 'gameOver']) {
        const a = new Audio(MP3_PATHS[key]);
        a.preload = 'auto';
        this.sfxPool.set(key, a);
      }
    } catch {}
  }

  _ensureCtx() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    this._ensureCtx();
    if (!this.unlocked) {
      this.unlocked = true;
      this.startBgm();
    } else if (this.bgmAudio && this.bgmAudio.paused && !this.prefs.muted && this.prefs.bgmVolume > 0) {
      this.startBgm();
    }
  }

  startBgm() {
    if (!this.bgmAudio || this.prefs.muted || this.prefs.bgmVolume <= 0) return;
    this._applyBgmVolume();
    if (this.bgmAudio.paused) {
      this.bgmAudio.play().catch(() => {});
    }
  }

  _applyBgmVolume() {
    if (!this.bgmAudio) return;
    if (this.prefs.muted || this.prefs.bgmVolume <= 0) {
      this.bgmAudio.volume = 0;
      if (!this.bgmAudio.paused) this.bgmAudio.pause();
    } else {
      this.bgmAudio.volume = this.prefs.bgmVolume;
      if (this.unlocked && this.bgmAudio.paused) {
        this.bgmAudio.play().catch(() => {});
      }
    }
  }

  setBgmVolume(v) {
    this.prefs.bgmVolume = clamp01(v);
    if (this.prefs.bgmVolume > 0 && this.prefs.muted) this.prefs.muted = false;
    this._savePrefs();
  }

  setSfxVolume(v) {
    this.prefs.sfxVolume = clamp01(v);
    this._savePrefs();
  }

  toggleMute() {
    this.prefs.muted = !this.prefs.muted;
    this._savePrefs();
    return this.prefs.muted;
  }

  _playFile(key, volumeScale = 1, maxDurationMs = null) {
    if (this.prefs.muted || this.prefs.sfxVolume <= 0) return;
    const base = this.sfxPool.get(key);
    if (!base) return;
    try {
      const clone = base.cloneNode(true);
      clone.volume = clamp01(this.prefs.sfxVolume * volumeScale);
      clone.play().catch(() => {});
      if (maxDurationMs) {
        setTimeout(() => {
          try {
            clone.pause();
            clone.currentTime = 0;
          } catch {}
        }, maxDurationMs);
      }
    } catch {}
  }

  play(name) {
    if (this.prefs.muted || this.prefs.sfxVolume <= 0) return;
    switch (name) {
      case 'draw':     return this._playFile('draw', 0.95);
      case 'place':    return this._playFile('place', 1.0);
      case 'shuffle':  return this._playFile('shuffle', 0.72, 1650);
      case 'gameOver': return this._playFile('gameOver', 0.85, 2200);
      case 'click':    return this._synthTone(660, 880, 0.055, 'triangle', 0.22);
      case 'error':    return this._synthError();
      case 'whoosh':   return this._synthNoiseSweep(240, 1200, 0.22, 0.28);
      case 'king':     return this._synthFanfare([523.25, 659.25, 783.99, 1046.5], 0.11, 'sawtooth', 0.24);
      case 'alarm':    return this._synthAlarm();
      case 'swap':     return this._synthSwap();
      case 'juggle':   return this._synthJuggle();
      case 'dig':      return this._synthDig();
      case 'magic':    return this._synthMagic();
      case 'shield':   return this._synthShield();
      case 'impact':   return this._synthImpact();
      case 'peek':     return this._synthPeek();
      case 'crystal':  return this._synthCrystal();
      case 'electric': return this._synthElectric();
      case 'win':      return this._synthFanfare([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.1, 'triangle', 0.34);
      case 'matchWin': return this._synthMatchFanfare();
      default: break;
    }
  }

  playCardPower(value, isElim = false) {
    this.play('place');
    const map = {
      10: 'king',
      9:  'alarm',
      8:  'swap',
      7:  'juggle',
      6:  'dig',
      5:  'magic',
      4:  'shield',
      3:  'impact',
      2:  'peek',
      1:  'crystal',
      0:  'electric'
    };
    const key = map[value];
    if (key) setTimeout(() => this.play(key), 70);
    if (isElim) setTimeout(() => this.play('gameOver'), 360);
  }

  // ---- Crisp Procedural WebAudio Synthesizers ----
  _gain(level = 0.3) {
    const ctx = this._ensureCtx();
    if (!ctx) return null;
    const g = ctx.createGain();
    g.gain.value = clamp01(level * this.prefs.sfxVolume);
    g.connect(ctx.destination);
    return { ctx, g };
  }

  _synthTone(f0, f1, dur, type = 'sine', vol = 0.25) {
    const node = this._gain(vol);
    if (!node) return;
    const { ctx, g } = node;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), now + dur);
    g.gain.setValueAtTime(vol * this.prefs.sfxVolume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  _synthNoiseSweep(f0, f1, dur, vol = 0.28) {
    const node = this._gain(vol);
    if (!node) return;
    const { ctx, g } = node;
    const now = ctx.currentTime;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.value = 1.6;
    filt.frequency.setValueAtTime(f0, now);
    filt.frequency.exponentialRampToValueAtTime(Math.max(60, f1), now + dur);
    g.gain.setValueAtTime(vol * this.prefs.sfxVolume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filt);
    filt.connect(g);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  _synthError() {
    this._synthTone(220, 150, 0.12, 'sawtooth', 0.22);
    setTimeout(() => this._synthTone(165, 110, 0.16, 'sawtooth', 0.22), 100);
  }

  _synthFanfare(notes, stepSec, type = 'triangle', vol = 0.28) {
    notes.forEach((freq, i) => {
      setTimeout(() => this._synthTone(freq, freq * 1.01, stepSec * 2.1, type, vol), i * stepSec * 1000);
    });
  }

  _synthMatchFanfare() {
    this._synthFanfare([523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5, 1567.98], 0.095, 'triangle', 0.34);
    setTimeout(() => this._synthNoiseSweep(900, 3200, 0.35, 0.18), 320);
  }

  _synthAlarm() {
    [0, 140, 280].forEach(delay => {
      setTimeout(() => {
        this._synthTone(780, 1180, 0.11, 'square', 0.18);
      }, delay);
    });
  }

  _synthSwap() {
    this._synthTone(320, 880, 0.18, 'sine', 0.28);
    setTimeout(() => this._synthTone(880, 340, 0.22, 'sine', 0.28), 140);
    this._synthNoiseSweep(300, 1400, 0.28, 0.2);
  }

  _synthJuggle() {
    [420, 560, 720, 620, 860, 1020].forEach((f, i) => {
      setTimeout(() => this._synthTone(f, f * 1.15, 0.09, 'triangle', 0.22), i * 65);
    });
  }

  _synthDig() {
    [0, 110, 220].forEach(d => {
      setTimeout(() => {
        this._synthNoiseSweep(450, 140, 0.11, 0.32);
        this._synthTone(160, 85, 0.1, 'triangle', 0.24);
      }, d);
    });
  }

  _synthMagic() {
    [660, 880, 1175, 1568, 2093].forEach((f, i) => {
      setTimeout(() => this._synthTone(f, f * 1.08, 0.18, 'sine', 0.2), i * 55);
    });
    this._synthNoiseSweep(1200, 3600, 0.36, 0.14);
  }

  _synthShield() {
    this._synthTone(280, 620, 0.26, 'sine', 0.32);
    setTimeout(() => this._synthTone(880, 1320, 0.32, 'triangle', 0.22), 70);
  }

  _synthImpact() {
    this._synthTone(180, 42, 0.24, 'sawtooth', 0.42);
    this._synthNoiseSweep(900, 110, 0.22, 0.42);
    setTimeout(() => this._synthTone(130, 38, 0.18, 'square', 0.3), 120);
  }

  _synthPeek() {
    this._synthTone(520, 680, 0.14, 'sine', 0.2);
    setTimeout(() => this._synthTone(740, 980, 0.18, 'sine', 0.2), 140);
  }

  _synthCrystal() {
    [1046.5, 1318.5, 1567.98, 2093.0].forEach((f, i) => {
      setTimeout(() => this._synthTone(f, f * 1.01, 0.35, 'sine', 0.18), i * 75);
    });
  }

  _synthElectric() {
    [0, 75, 150, 230].forEach((d, i) => {
      setTimeout(() => {
        this._synthTone(220 + i * 190, 920 + i * 240, 0.08, 'sawtooth', 0.22);
        this._synthNoiseSweep(1400, 4200, 0.07, 0.2);
      }, d);
    });
  }
}

function clamp01(n) {
  return Math.max(0, Math.min(1, Number(n) || 0));
}

export const audio = new AudioManager();
