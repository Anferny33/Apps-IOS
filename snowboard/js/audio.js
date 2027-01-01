// Spielt Musik und Geräusche aus samples.js. Münzen, Tricks und Knöpfe entstehen als Töne per Web Audio, ebenso alles, dessen Datei fehlt.
import { SFX, LOOPS, LOOP, CHASE, MUSIC, sampleFor } from './samples.js';

const FX = 0.8, TUNE = 0.42; // Grundlautstärken
const url = n => new URL(`../sounds/${n}.mp3`, import.meta.url).href;

export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.music = true; this.tune = null; this.want = null; this.buffers = {}; this.coinStreak = 0; this.coinAt = 0; }

  /** Muss aus einer Berührung heraus aufgerufen werden, sonst bleibt iOS stumm. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); this.build(); } catch { this.ctx = null; return; }
    }
    if (this.ctx.state !== 'running') this.ctx.resume?.().catch(() => {});
  }

  build() {
    const a = this.ctx;
    this.master = a.createGain(); this.master.gain.value = this.muted ? 0 : FX;
    this.band = a.createGain(); this.band.gain.value = this.music ? TUNE : 0;
    const comp = a.createDynamicsCompressor(); this.master.connect(comp); this.band.connect(comp); comp.connect(a.destination);
    const len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    const loop = (type, freq, q) => {
      const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      s.buffer = buf; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(this.master); s.start(); return { f, g };
    };
    this.wind = loop('bandpass', 500, 0.6); this.carve = loop('highpass', 2600, 0.4);
    this.rumble = loop('lowpass', 95, 0.8); this.rail = loop('bandpass', 3300, 9);
    this.loops = {};
    this.load();
  }

  async fetch(name) {
    const res = await fetch(url(name));
    if (!res.ok) throw new Error(name);
    const data = await res.arrayBuffer();
    return new Promise((yes, no) => this.ctx.decodeAudioData(data, yes, no)); // ältere iPhones kennen nur die Form mit Rückruf
  }

  /** Geräusche nach und nach holen; bis dahin klingen die künstlichen Töne. */
  async load() {
    this.playTune(); // Musik zuerst anstoßen
    for (const n of [...LOOPS, ...Object.keys(SFX)]) {
      try {
        const b = await this.fetch(n);
        if (LOOPS.includes(n)) this.loops[n] = this.repeat(b, this.master, LOOP.len); else this.buffers[n] = b;
      } catch { /* bleibt beim künstlichen Ton */ }
    }
  }

  /** Endlos wiederholen; die Ränder der Datei bleiben außen vor, weil MP3 dort Stille anfügt. */
  repeat(buffer, out, length) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = buffer; s.loop = true; s.loopStart = LOOP.pad; s.loopEnd = LOOP.pad + length;
    g.gain.value = 0; s.connect(g); g.connect(out); s.start(0, LOOP.pad);
    return { s, g };
  }

  /** Musik wählen: `menu` oder die Kennung einer Map. `soft` spielt sie leiser, etwa in der Pause. */
  setTune(name, soft = false) {
    this.want = name; this.soft = soft;
    if (this.ctx) this.playTune();
  }

  async playTune() {
    const name = this.want === 'park' ? 'berg' : this.want, now = this.ctx.currentTime;
    if (this.tune) this.tune.g.gain.setTargetAtTime(this.tune.name === name ? (this.soft ? 0.4 : 1) : 0, now, 0.35);
    if (!name || !this.music || this.tune?.name === name || this.loading === name) return;
    this.loading = name;
    let b = null;
    try { b = await this.fetch(`musik-${name}`); } catch { /* dann ohne Musik */ }
    if (this.loading === name) this.loading = null;
    if (!b || this.want !== name || !this.music || this.tune?.name === name) return;
    this.stopTune();
    this.tune = { name, ...this.repeat(b, this.band, MUSIC[name]) };
    this.tune.g.gain.setTargetAtTime(this.soft ? 0.4 : 1, this.ctx.currentTime, 0.35);
  }

  stopTune() {
    if (!this.tune) return;
    const { s, g } = this.tune, t = this.ctx.currentTime;
    g.gain.setTargetAtTime(0, t, 0.25); s.stop(t + 1.5); this.tune = null; // nur ein Stück im Speicher halten
  }

  setMusic(on) {
    this.music = on;
    if (!this.ctx) return;
    this.band.gain.setTargetAtTime(on ? TUNE : 0, this.ctx.currentTime, 0.05);
    if (on) this.playTune(); else this.stopTune();
  }

  sample(name, volume = 1) {
    const b = this.buffers[name];
    if (!b) return false;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = b; s.playbackRate.value = 0.96 + Math.random() * 0.08; // klingt nie zweimal ganz gleich
    g.gain.value = SFX[name] * volume; s.connect(g); g.connect(this.master); s.start();
    return true;
  }

  setMuted(b) { this.muted = b; if (this.ctx) this.master.gain.setTargetAtTime(b ? 0 : FX, this.ctx.currentTime, 0.03); }

  suspend() { this.ctx?.suspend?.().catch(() => {}); }

  quiet() { if (this.ctx) for (const l of [this.wind, this.carve, this.rumble, this.rail, ...Object.values(this.loops)]) l.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15); }

  /** Dauergeräusche an Tempo, Zustand und Lawine anpassen. */
  update(game, map) {
    this.map = map; if (!this.ctx) return;
    const r = game.rider, now = this.ctx.currentTime, v = Math.min(1, r.speed / 900), lead = r.x - game.avalanche.x;
    const set = (l, val) => l.g.gain.setTargetAtTime(val, now, 0.07);
    // Aufnahme, wenn sie da ist, sonst der künstliche Ton
    const either = (name, vol, synth, val) => { const l = this.loops[name]; if (l) set(l, vol); set(synth, l ? 0 : val); };
    const ground = r.state === 'ground' ? 1 : 0, grind = r.state === 'grind' ? 1 : 0, near = game.surfer?.here ? 0.75 : Math.max(0, 1 - lead / 800);
    either('wind', 0.12 + v * 0.45, this.wind, 0.05 + v * 0.13); this.wind.f.frequency.setTargetAtTime(350 + v * 900, now, 0.1);
    this.loops.wind?.s.playbackRate.setTargetAtTime(0.85 + v * 0.4, now, 0.1);
    either('schnee', ground * (0.12 + v * 0.35), this.carve, ground * (0.02 + v * 0.05)); either('gleiten', grind * 0.5, this.rail, grind * 0.35);
    either(CHASE[map] ?? 'lawine', near * 1.1, this.rumble, near * 1.5);
  }

  tone(type, f0, f1, dur, vol, delay = 0) {
    const a = this.ctx, t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }

  burst(type, freq, dur, vol) {
    const a = this.ctx, t = a.currentTime, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur);
  }

  /** Rauschen, dessen Tonhöhe aufzieht: Fahrtwind beim Schub. */
  sweep(f0, f1, dur, vol) {
    const a = this.ctx, t = a.currentTime, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur);
  }

  play(e) {
    if (!this.ctx || this.muted) return;
    const name = sampleFor(e, this.map);
    if (name && this.sample(name, e.type === 'land' ? 0.35 + Math.min(0.65, e.impact / 700) : 1)) return;
    const scale = [0, 2, 4, 7, 9, 12, 14, 16], note = i => 660 * 2 ** (scale[Math.min(i, 7)] / 12);
    switch (e.type) {
      case 'jump': this.tone('sine', 260, 620, 0.16, 0.22); this.burst('highpass', 1800, 0.12, 0.12); break;
      case 'land': this.burst('lowpass', 520, 0.2, 0.25 + Math.min(0.5, e.impact / 1200)); break;
      case 'pizzaNow': for (const d of [0, 0.13]) this.tone('triangle', 1175, 1175, 0.1, 0.2, d); break; // Türklingel: jetzt werfen
      case 'pizzaFed': case 'gem': [0, 7, 12, 19].forEach((n, i) => { const f = 784 * 2 ** ((n + (e.gem ?? 0) * 2) / 12); this.tone('triangle', f, f, 0.22, 0.17, i * 0.055); this.tone('sine', f * 2, f * 2, 0.3, 0.06, i * 0.055 + 0.03); }); break;
      case 'coin': {
        const now = this.ctx.currentTime; this.coinStreak = now - this.coinAt < 0.45 ? this.coinStreak + 1 : 0; this.coinAt = now;
        const f = note(this.coinStreak % 8) * 1.5; this.tone('triangle', f, f, 0.12, 0.16); this.tone('sine', f * 2, f * 2, 0.16, 0.07, 0.04); break;
      }
      case 'trick': [0, 4, 7].forEach((n, i) => { const f = 440 * 2 ** (n / 12); this.tone('triangle', f, f, 0.2, 0.18, i * 0.06); }); break;
      case 'herd': [0, 0.16, 0.3].forEach((d, i) => { this.tone('sawtooth', 620 - i * 40, 330, 0.12, 0.13, d); this.tone('square', 930 - i * 60, 500, 0.1, 0.05, d); }); break;
      case 'secret': [0, 5, 7, 12, 17, 19, 24].forEach((n, i) => { const f = 523 * 2 ** (n / 12); this.tone('sine', f, f, 0.7, 0.16, i * 0.09); }); this.sweep(400, 3000, 1, 0.35); break;
      case 'secretEnd': this.sweep(2600, 500, 0.7, 0.4); break;
      case 'showStart': [0, 4, 7, 12, 16].forEach((n, i) => { const f = 659 * 2 ** (n / 12); this.tone('triangle', f, f, 0.24, 0.17, i * 0.06); }); break;
      case 'showDone': [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => { const f = 523 * 2 ** (n / 12); this.tone('triangle', f, f, 0.26, 0.2, i * 0.08); }); break;
      case 'surge': this.burst('lowpass', 300, 1.1, 1); this.tone('sawtooth', 70, 50, 0.9, 0.2); break;
      case 'stuntStart': if (e.big) { this.sweep(260, 2600, 0.6, 0.6); this.tone('triangle', 440, 1320, 0.35, 0.16); break; } if (e.id === 'wirbel') { this.sweep(200, 1900, 0.8, 0.7); this.tone('sawtooth', 90, 260, 0.7, 0.1); break; } this.sweep(600, 2400, 0.28, 0.35); break;
      case 'stuntEnd': if (['wirbel', 'meteor', 'phoenix'].includes(e.id)) { this.burst('lowpass', 700, 0.4, 0.8); this.tone('sine', 170, 55, 0.3, 0.26); } break;
      case 'stunt': [0, 5, 9, 12].forEach((n, i) => { const f = 988 * 2 ** (n / 12); this.tone('triangle', f, f, 0.16, 0.15, i * 0.05); }); break;
      case 'charged': [0, 7, 12].forEach((n, i) => { const f = 784 * 2 ** (n / 12); this.tone('sine', f, f, 0.22, 0.18, i * 0.07); }); break;
      case 'power':
        if (e.kind === 'rakete') { this.sweep(260, 2600, 2, 0.8); this.tone('sawtooth', 70, 240, 1.1, 0.16); }
        else if (e.kind === 'eis') [0, 3, 7, 10, 14, 19].forEach((n, i) => { const f = 1320 * 2 ** (n / 12); this.tone('triangle', f, f * 1.01, 0.4, 0.13, i * 0.05); });
        else if (e.kind === 'schirm') { this.burst('lowpass', 900, 0.25, 0.9); this.sweep(300, 1500, 1.6, 0.4); [0, 4, 9].forEach((n, i) => { const f = 494 * 2 ** (n / 12); this.tone('triangle', f, f, 0.3, 0.15, 0.1 + i * 0.09); }); }
        else if (e.kind === 'mond') { this.tone('sine', 180, 920, 1.1, 0.24); this.tone('triangle', 360, 1840, 1.1, 0.08, 0.06); }
        else if (e.kind === 'werfer') { this.tone('square', 220, 440, 0.12, 0.14); this.tone('square', 330, 660, 0.12, 0.14, 0.1); }
        else { this.tone('sawtooth', 210, 85, 1, 0.34); this.tone('square', 150, 62, 0.95, 0.16, 0.04); this.burst('lowpass', 700, 1.1, 0.7); }
        break;
      case 'rescue': this.burst('lowpass', 500, 0.5, 1); this.sweep(200, 3200, 1.1, 0.9); [0, 1, 2, 3].forEach(i => this.tone('triangle', 180 * (1 + i * 0.5), 520 * (1 + i * 0.4), 0.18, 0.2, i * 0.07)); break;
      case 'wing': if (!this.sample('schirm', 0.8)) this.sweep(300, 1500, 1, 0.4); break;
      case 'loopStar': [0, 4, 7, 12].forEach((n, i) => { const f = 880 * 2 ** (n / 12); this.tone('triangle', f, f, 0.18, 0.18, i * 0.05); }); break;
      case 'belly': this.burst('lowpass', 420, 0.4, 1); this.tone('sawtooth', 260, 120, 0.35, 0.16); this.sweep(900, 300, 0.7, 0.4); break;
      case 'helmet': this.burst('bandpass', 1500, 0.2, 0.9); this.tone('triangle', 900, 420, 0.25, 0.22); this.tone('sine', 1350, 1300, 0.4, 0.1, 0.03); break;
      case 'item': if (e.id === 'pfeife') { [0, 0.16].forEach(d => this.tone('sine', 2100, 2600, 0.13, 0.22, d)); this.tone('sine', 2300, 1700, 0.3, 0.2, 0.32); break; } this.sweep(260, 2600, 1, 0.7); [0, 7, 12].forEach((n, i) => { const f = 660 * 2 ** (n / 12); this.tone('triangle', f, f, 0.16, 0.16, i * 0.07); }); break;
      case 'cloudOn': this.burst('lowpass', 1100, 0.35, 0.45); this.tone('sine', 520, 780, 0.22, 0.1); break;
      case 'cushion': this.sweep(420, 1500, 0.26, 0.3); this.tone('sine', 260 + 160 * e.weak, 420 + 220 * e.weak, 0.16, 0.12); break;
      case 'gliderEnd': this.sweep(1800, 300, 0.6, 0.4); this.tone('triangle', 660, 330, 0.25, 0.14); break;
      case 'shot': this.sweep(900, 260, 0.3, 0.55); this.tone('square', 190, 70, 0.14, 0.16); break;
      case 'werkTick': { const f = 420 * 2 ** (e.n / 8); this.tone('square', f, f * 0.8, 0.035, 0.07); this.tone('triangle', f * 3, f * 2, 0.03, 0.05); break; }
      case 'werkLos': if (e.good) [0, 7, 12].forEach((n, i) => { const f = 784 * 2 ** (n / 12); this.tone('triangle', f, f, 0.2, 0.17, i * 0.035); }); else if (e.slip) this.tone('sawtooth', 320, 70, 0.4, 0.14); break;
      case 'glocke': { const f = 523.25 * 2 ** (e.note / 12); this.tone('sine', f * 2, f * 2, 0.5, 0.2); this.tone('triangle', f * 4, f * 4, 0.28, 0.07); this.tone('sine', f * 5.4, f * 5.4, 0.16, 0.04); break; }
      case 'ring': [0, 7, 12].forEach((n, i) => { const f = 659 * 2 ** ((n + (e.n - 1) * 2 + (e.trick ? 5 : 0)) / 12); this.tone('triangle', f, f, 0.24, 0.17, i * 0.04); }); break;
      case 'glockenAlle': case 'ringAlle': [0, 4, 7, 12, 16].forEach((n, i) => { const f = 659 * 2 ** (n / 12); this.tone('triangle', f, f, 0.26, 0.17, i * 0.07); }); break;
      case 'ortStart': [0, 7, 12, 19].forEach((n, i) => { const f = 523 * 2 ** (n / 12); this.tone('triangle', f, f, 0.24, 0.17, i * 0.05); }); break;
      case 'ortHit': [0, 4, 7].forEach((n, i) => { const f = 523 * 2 ** ((n + (e.n - 1) * 5) / 12); this.tone('triangle', f, f, 0.26, 0.19, i * 0.045); }); this.burst('bandpass', 900, 0.14, 0.5); break;
      case 'ortMiss': this.tone('sine', e.soft ? 240 : 300, e.soft ? 190 : 130, 0.18, e.soft ? 0.08 : 0.16); break;
      case 'ortGate': if (e.solved && ['spreng', 'um'].includes(e.how)) { this.burst('lowpass', 420, 0.7, 1); this.tone('sine', 120, 36, 0.5, 0.34); } else this.tone('sawtooth', 90, 150, 0.6, 0.07); break;
      case 'ortDone': (e.solved ? [0, 4, 7, 12, 7, 12, 16] : [0, 4, 7]).forEach((n, i) => { const f = 523 * 2 ** (n / 12); this.tone('triangle', f, f, 0.26, 0.2, i * 0.08); }); break;
      case 'blast': this.burst('lowpass', 520, 0.45, 1); this.tone('sine', 140, 40, 0.35, 0.3); break;
      case 'geyser': this.sweep(240, 2400, 0.9, 0.8); this.tone('sine', 70, 190, 0.5, 0.26); break;
      case 'stomp': this.burst('lowpass', 240, 0.4, 1); this.tone('sine', 120, 45, 0.35, 0.3); break;
      case 'freeze': this.burst('highpass', 4200, 0.35, 0.3); break;
      case 'boost': this.sweep(500, 3600, 0.55, 0.5); this.tone('sine', 220, 880, 0.35, 0.14); break;
      case 'crash': this.burst('lowpass', 900, 0.5, 0.8); this.tone('sawtooth', 300, 70, 0.4, 0.16); break;
      case 'hit': case 'smash': this.burst('bandpass', 700, 0.28, 0.9); this.tone('square', 150, 50, 0.18, 0.18); break;
      case 'mount': if (e.kind === 'duck') [0, 0.16, 0.3].forEach((d, i) => { this.tone('sawtooth', 620 - i * 40, 330, 0.12, 0.13, d); this.tone('square', 930 - i * 60, 500, 0.1, 0.05, d); }); else if (e.kind === 'glider') { this.sweep(400, 2200, 1.1, 0.5); [0, 7, 12].forEach((n, i) => { const f = 440 * 2 ** (n / 12); this.tone('triangle', f, f, 0.22, 0.16, i * 0.08); }); } else if (e.kind === 'yeti') { this.tone('sawtooth', 130, 260, 0.22, 0.24); this.tone('sawtooth', 250, 110, 0.35, 0.22, 0.2); } else { this.tone('sawtooth', 60, 210, 0.5, 0.26); } break;
      case 'dismount': this.tone('triangle', 700, 220, 0.3, 0.24); this.burst('lowpass', 800, 0.3, 0.5); break;
      case 'over': this.burst('lowpass', 260, 1.4, 1); [523, 415, 330, 262].forEach((f, i) => this.tone('triangle', f, f * 0.98, 0.3, 0.2, 0.15 + i * 0.16)); break;
      case 'ui': this.tone('sine', 520, 700, 0.07, 0.14); break;
      case 'win': [0, 4, 7, 12].forEach((n, i) => { const f = 523 * 2 ** (n / 12); this.tone('triangle', f, f, 0.25, 0.2, i * 0.09); }); break;
    }
  }
}
