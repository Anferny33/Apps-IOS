// Alle Geräusche entstehen per Web Audio, es gibt keine Klangdateien.
export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.coinStreak = 0; this.coinAt = 0; }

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
    this.master = a.createGain(); this.master.gain.value = this.muted ? 0 : 0.8;
    const comp = a.createDynamicsCompressor(); this.master.connect(comp); comp.connect(a.destination);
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
    const o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain(); o.type = 'sawtooth'; o.frequency.value = 60; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(this.master); o.start(); this.motor = { o, f, g }; // Schneemobil und Glider
  }

  setMuted(b) { this.muted = b; if (this.ctx) this.master.gain.setTargetAtTime(b ? 0 : 0.8, this.ctx.currentTime, 0.03); }

  suspend() { this.ctx?.suspend?.().catch(() => {}); }

  quiet() { if (this.ctx) for (const l of [this.wind, this.carve, this.rumble, this.rail, this.motor]) l.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15); }

  /** Dauergeräusche an Tempo, Zustand und Lawine anpassen. */
  update(game) {
    if (!this.ctx) return;
    const r = game.rider, now = this.ctx.currentTime, v = Math.min(1, r.speed / 1000), lead = r.x - game.avalanche.x;
    const set = (l, val) => l.g.gain.setTargetAtTime(val, now, 0.07);
    set(this.wind, game.tube ? 0.06 : 0.05 + v * v * 0.24); this.wind.f.frequency.setTargetAtTime(300 + v * 950, now, 0.1);
    set(this.carve, r.state === 'ground' ? 0.02 + v * 0.05 + Math.abs(r.head) * 0.14 : 0); set(this.rail, r.state === 'grind' ? 0.35 : 0);
    const ride = game.over ? null : r.mount, glide = ride === 'glider', weak = glide && r.fly < 1.6 && Math.sin(now * 23) > 0;
    set(this.motor, ride === 'snowmobile' ? 0.1 + v * 0.07 : glide ? (weak ? 0.02 : 0.055) : 0);
    this.motor.o.frequency.setTargetAtTime(glide ? 150 + Math.max(0, -r.vy) * 0.16 : 46 + v * 74 + (r.state === 'air' ? 26 : 0), now, 0.08); this.motor.f.frequency.setTargetAtTime(glide ? 900 : 380 + v * 320, now, 0.1);
    const step = Math.floor(game.time * 5.6); if (ride === 'yeti' && r.state === 'ground' && step !== this.step && !this.muted) this.burst('lowpass', step % 2 ? 170 : 210, 0.13, 0.55); this.step = step; // stampft
    set(this.rumble, !game.avalanche.loose ? 0 : Math.max(game.time - game.avalanche.since < 2.6 ? 0.9 : 0, Math.max(0, 1 - lead / 1100) * 1.7));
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
    const scale = [0, 2, 4, 7, 9, 12, 14, 16], note = i => 660 * 2 ** (scale[Math.min(i, 7)] / 12);
    switch (e.type) {
      case 'jump': this.tone('sine', 260, 620, 0.16, 0.22); this.burst('highpass', 1800, 0.12, 0.12); break;
      case 'lip': this.sweep(500, 1900, 0.4, 0.4); break;
      case 'land': this.burst('lowpass', 520, 0.2, 0.25 + Math.min(0.5, e.impact / 1200)); break;
      case 'coin': {
        const now = this.ctx.currentTime; this.coinStreak = now - this.coinAt < 0.45 ? this.coinStreak + 1 : 0; this.coinAt = now;
        const f = note(this.coinStreak % 8) * 1.5; this.tone('triangle', f, f, 0.12, 0.16); this.tone('sine', f * 2, f * 2, 0.16, 0.07, 0.04); break;
      }
      case 'trick': [0, 4, 7].forEach((n, i) => { const f = 440 * 2 ** (n / 12); this.tone('triangle', f, f, 0.2, 0.18, i * 0.06); }); break;
      case 'gate': [0, 5, 9].forEach((n, i) => { const f = 988 * 2 ** (n / 12); this.tone('triangle', f, f, 0.16, 0.13, i * 0.05); }); break;
      case 'near': this.sweep(2600, 700, 0.22, 0.45); break; // der Fels saust vorbei
      case 'loop': [0, 4, 7, 12, 16].forEach((n, i) => { const f = 523 * 2 ** (n / 12); this.tone('triangle', f, f, 0.22, 0.17, i * 0.06); }); this.sweep(400, 2400, 0.7, 0.4); break;
      case 'slick': this.sweep(3200, 5200, 0.5, 0.2); break;
      case 'avalanche': this.burst('lowpass', 150, 2.6, 1.6); this.burst('lowpass', 900, 0.35, 0.8); this.tone('sine', 62, 30, 1.8, 0.4); break;
      case 'herd': [0, 0.16, 0.3].forEach((d, i) => { this.tone('sawtooth', 620 - i * 40, 330, 0.12, 0.13, d); this.tone('square', 930 - i * 60, 500, 0.1, 0.05, d); }); break;
      case 'charged': [0, 7, 12].forEach((n, i) => { const f = 784 * 2 ** (n / 12); this.tone('sine', f, f, 0.22, 0.18, i * 0.07); }); break;
      case 'power':
        if (e.kind === 'rakete') { this.sweep(260, 2600, 2, 0.8); this.tone('sawtooth', 70, 240, 1.1, 0.16); }
        else if (e.kind === 'eis') [0, 3, 7, 10, 14, 19].forEach((n, i) => { const f = 1320 * 2 ** (n / 12); this.tone('triangle', f, f * 1.01, 0.4, 0.13, i * 0.05); });
        else if (e.kind === 'schirm') { this.burst('lowpass', 900, 0.25, 0.9); this.sweep(300, 1500, 1.6, 0.4); [0, 4, 9].forEach((n, i) => { const f = 494 * 2 ** (n / 12); this.tone('triangle', f, f, 0.3, 0.15, 0.1 + i * 0.09); }); }
        else if (e.kind === 'mond') { this.tone('sine', 180, 920, 1.1, 0.24); this.tone('triangle', 360, 1840, 1.1, 0.08, 0.06); }
        else if (e.kind === 'werfer') { this.tone('square', 220, 440, 0.12, 0.14); this.tone('square', 330, 660, 0.12, 0.14, 0.1); }
        else { this.tone('sawtooth', 210, 85, 1, 0.34); this.tone('square', 150, 62, 0.95, 0.16, 0.04); this.burst('lowpass', 700, 1.1, 0.7); }
        break;
      case 'gliderEnd': this.sweep(1800, 300, 0.6, 0.4); this.tone('triangle', 660, 330, 0.25, 0.14); break;
      case 'shot': this.sweep(900, 260, 0.3, 0.55); this.tone('square', 190, 70, 0.14, 0.16); break;
      case 'blast': this.burst('lowpass', 520, 0.45, 1); this.tone('sine', 140, 40, 0.35, 0.3); break;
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
