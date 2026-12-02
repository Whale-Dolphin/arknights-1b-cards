/**
 * Synthesized Web Audio API tactical & cinematic sound engine (zero external files).
 * Features:
 *  - Delay-line spatial echo bus for rich brass/bell resonance on SSR/UR
 *  - Metallic zipper ratchet ticks & rising harmonic shimmer synced to drag
 *  - Dedicated cinematic fanfares for SSR (Flame Gold), UR (Prismatic Supernova), and secret EX
 *  - Distinct escalating card flip chimes, level-up & reward claim flourishes
 */

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.echoBus = null;
    this.muted = false;
    this.lastTickAt = 0;
  }

  _ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      // Simple feedback delay echo bus for cinematic shimmer on high-rarity pulls
      const delay = this.ctx.createDelay(0.5);
      delay.delayTime.value = 0.16;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.28;
      const wet = this.ctx.createGain();
      wet.gain.value = 0.35;
      delay.connect(fb);
      fb.connect(delay);
      delay.connect(wet);
      wet.connect(this.ctx.destination);
      this.echoBus = delay;
    }
    // iOS reports 'interrupted' after the page was backgrounded or a call came in
    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Mobile browsers only start audio inside a user gesture. Unlock on the first touch/click/key:
   * create + resume the context there and start a one-sample silent buffer, which is what iOS
   * needs to open the output. Listeners stay until the context is actually running (e.g. if the
   * game was muted at the first gesture).
   */
  installUnlock() {
    // Safari 16.4+: treat game sound as playback so the ringer/silent switch doesn't mute it
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    const events = ['pointerdown', 'touchend', 'keydown'];
    const unlock = () => {
      const ctx = this._ensure();
      if (!ctx) return;
      const src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, 22050);
      src.connect(ctx.destination);
      src.start(0);
      if (ctx.state === 'running') events.forEach((ev) => document.removeEventListener(ev, unlock, true));
    };
    events.forEach((ev) => document.addEventListener(ev, unlock, true));
  }

  _connectOut(node, useEcho = false) {
    node.connect(this.ctx.destination);
    if (useEcho && this.echoBus) {
      node.connect(this.echoBus);
    }
  }

  setMuted(m) {
    this.muted = !!m;
  }

  playClick() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.042);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    this._connectOut(gain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playRewardClaim() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      this._connectOut(g, true);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  playLevelUp() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554.37, 659.25, 880, 1108.73].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g);
      this._connectOut(g, true);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  /** Metallic zipper tooth click synced to drag progress (0..1) */
  playZipperTick(progress, maxRarity = 'N') {
    const ctx = this._ensure();
    if (!ctx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastTickAt < 26) return;
    this.lastTickAt = nowMs;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const baseFreq = 680 + progress * 980;
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, now + 0.025);
    gain.gain.setValueAtTime(0.042, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain);
    this._connectOut(gain);
    osc.start(now);
    osc.stop(now + 0.032);

    // Rising tension harmonic shimmer when pulling open SR / SSR / UR / EX packs
    if (progress > 0.28 && ['SR', 'SSR', 'UR', 'EX'].includes(maxRarity)) {
      const shimmer = ctx.createOscillator();
      const sGain = ctx.createGain();
      const pitch = maxRarity === 'EX' ? 120 : maxRarity === 'UR' ? 880 : maxRarity === 'SSR' ? 620 : 480;
      shimmer.type = maxRarity === 'EX' ? 'sawtooth' : 'triangle';
      shimmer.frequency.setValueAtTime(pitch * (1 + progress * 0.8), now);
      sGain.gain.setValueAtTime(0.035 * progress, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      shimmer.connect(sGain);
      this._connectOut(sGain, true);
      shimmer.start(now);
      shimmer.stop(now + 0.12);
    }
  }

  /** Blazing Arknights Flame-Gold SSR Fanfare */
  playSsrFanfare(compact = false) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Deep timpani boom
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(150, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.42);
    subG.gain.setValueAtTime(compact ? 0.2 : 0.3, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    sub.connect(subG);
    this._connectOut(subG);
    sub.start(now);
    sub.stop(now + 0.48);

    // 2. Warm brassy D-major-9th swell (filtered detuned sawtooth)
    const brassNotes = [293.66, 369.99, 440.0, 587.33]; // D4 F#4 A4 D5
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, now);
    filter.frequency.exponentialRampToValueAtTime(3400, now + 0.24);
    filter.frequency.exponentialRampToValueAtTime(1100, now + 1.15);
    this._connectOut(filter, true);

    brassNotes.forEach((f) => {
      [-4, 4].forEach((detune) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now + 0.03);
        osc.detune.value = detune;
        g.gain.setValueAtTime(0.001, now + 0.03);
        g.gain.linearRampToValueAtTime(compact ? 0.026 : 0.038, now + 0.14);
        g.gain.exponentialRampToValueAtTime(0.001, now + (compact ? 0.72 : 1.2));
        osc.connect(g).connect(filter);
        osc.start(now + 0.03);
        osc.stop(now + 1.25);
      });
    });

    // 3. Cascading flame-gold crystalline bells
    const bells = compact ? [880, 1174.66, 1479.98] : [739.99, 880, 1174.66, 1479.98, 1760, 2349.32];
    bells.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + 0.06 + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.07, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(g);
      this._connectOut(g, true);
      osc.start(t);
      osc.stop(t + 0.7);
    });
  }

  /** Prismatic Celestial UR Supernova Fanfare */
  playUrFanfare(compact = false) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Rising celestial harp sweep
    const sweep = compact
      ? [523.25, 783.99, 1046.5, 1567.98, 2093.0]
      : [261.63, 329.63, 392.0, 493.88, 587.33, 783.99, 1046.5, 1318.5, 1567.98, 2093.0];
    sweep.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.042;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.075, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
      osc.connect(g);
      this._connectOut(g, true);
      osc.start(t);
      osc.stop(t + 1.0);
    });

    // 2. Supernova sub-drop impact at climax
    const dropAt = now + (compact ? 0.14 : 0.34);
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(180, dropAt);
    sub.frequency.exponentialRampToValueAtTime(34, dropAt + 0.65);
    subG.gain.setValueAtTime(0.32, dropAt);
    subG.gain.exponentialRampToValueAtTime(0.001, dropAt + 0.7);
    sub.connect(subG);
    this._connectOut(subG);
    sub.start(dropAt);
    sub.stop(dropAt + 0.72);

    // 3. Radiant C-maj9 chord shimmer
    const chord = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    chord.forEach((f) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, dropAt);
      g.gain.setValueAtTime(0.001, dropAt);
      g.gain.linearRampToValueAtTime(0.052, dropAt + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, dropAt + (compact ? 1.0 : 1.65));
      osc.connect(g);
      this._connectOut(g, true);
      osc.start(dropAt);
      osc.stop(dropAt + 1.7);
    });
  }

  /** Secret Level-8 PRTS Override Fanfare */
  playAnomalyFanfare() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [110, 220, 329.63, 659.25, 987.77, 1975.53].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i < 2 ? 'sawtooth' : 'sine';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.07, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.35);
      osc.connect(g);
      this._connectOut(g, true);
      osc.start(t);
      osc.stop(t + 1.4);
    });
  }

  /** Tear burst + rarity fanfare chord */
  playPackOpen(maxRarity = 'N') {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. White noise fabric tear burst
    const bufSize = Math.floor(ctx.sampleRate * 0.2);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1750, now);
    filter.frequency.exponentialRampToValueAtTime(380, now + 0.2);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.18, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    noise.connect(filter).connect(nGain);
    this._connectOut(nGain);
    noise.start(now);

    // 2. Dispatch high-rarity orchestral fanfares!
    if (maxRarity === 'EX') {
      this.playAnomalyFanfare();
      return;
    }
    if (maxRarity === 'UR') {
      this.playUrFanfare(false);
      return;
    }
    if (maxRarity === 'SSR') {
      this.playSsrFanfare(false);
      return;
    }

    // Standard N / R / SR chords
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(135, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.28);
    subGain.gain.setValueAtTime(0.14, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    sub.connect(subGain);
    this._connectOut(subGain);
    sub.start(now);
    sub.stop(now + 0.32);

    const chords = {
      N: [392, 493.88],
      R: [440, 554.37, 659.25],
      SR: [523.25, 659.25, 783.99, 1046.5],
    };
    const notes = chords[maxRarity] || chords.N;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = maxRarity === 'SR' ? 'triangle' : 'sine';
      const start = now + 0.04 + idx * 0.055;
      const dur = maxRarity === 'SR' ? 0.56 : 0.36;
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.07, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(g);
      this._connectOut(g, maxRarity === 'SR');
      osc.start(start);
      osc.stop(start + dur + 0.04);
    });
  }

  playCardFlip(rarity = 'N', isCascade = false) {
    if (rarity === 'EX') {
      if (!isCascade) this.playAnomalyFanfare();
      return;
    }
    if (rarity === 'UR') {
      this.playUrFanfare(true);
      return;
    }
    if (rarity === 'SSR') {
      this.playSsrFanfare(true);
      return;
    }

    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const map = { N: 420, R: 560, SR: 740 };
    osc.type = rarity === 'SR' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(map[rarity] || 420, now);
    osc.frequency.exponentialRampToValueAtTime((map[rarity] || 420) * 1.38, now + 0.14);
    g.gain.setValueAtTime(0.068, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    this._connectOut(g, rarity === 'SR');
    osc.start(now);
    osc.stop(now + 0.22);
  }
}

export const sound = new SoundEngine();
