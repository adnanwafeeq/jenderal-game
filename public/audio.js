// Semua musik dan efek suara disintesis langsung (Web Audio), tanpa berkas audio.
class Sound {
  constructor(ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    this.c = ctx || new C(); const c = this.c;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .18;
    this.master = c.createGain(); this.master.gain.value = .8; this.master.connect(lim); lim.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.music = c.createGain(); this.music.connect(this.master);
    this.duck = c.createGain(); this.duck.connect(this.music);
    const n = c.sampleRate * 2; this.noiseBuf = c.createBuffer(1, n, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const a = ir.getChannelData(ch); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3.2); }
    this.revS = c.createConvolver(); this.revS.buffer = ir; const g1 = c.createGain(); g1.gain.value = .32; this.revS.connect(g1); g1.connect(this.sfx);
    this.revM = c.createConvolver(); this.revM.buffer = ir; const g2 = c.createGain(); g2.gain.value = .4; this.revM.connect(g2); g2.connect(this.duck);
    this.level = 0; this.step = 0;
  }
  setVolumes(m, s) { this.music.gain.setTargetAtTime(m, this.c.currentTime, .05); this.sfx.gain.setTargetAtTime(s, this.c.currentTime, .05); }
  // --- blok pembangun
  env(t, a, peak, dec, wet, bus) {
    const g = this.c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, .0002), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + dec);
    g.connect(bus || this.sfx);
    if (wet) { const w = this.c.createGain(); w.gain.value = wet; g.connect(w); w.connect(bus ? this.revM : this.revS); }
    return g;
  }
  tone(t, f, o = {}) {
    const { type = 'sine', to, a = .004, d = .3, v = .3, wet = 0, bus, lp, det = 0, glide } = o;
    const x = this.c.createOscillator(); x.type = type; x.frequency.setValueAtTime(f, t); x.detune.value = det;
    if (to) x.frequency.exponentialRampToValueAtTime(to, t + (glide || d));
    const g = this.env(t, a, v, d, wet, bus);
    if (lp) { const q = this.c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; x.connect(q); q.connect(g); } else x.connect(g);
    x.start(t); x.stop(t + a + d + .05);
  }
  noise(t, o = {}) {
    const { type = 'bandpass', f = 1000, to, q = 1, a = .002, d = .1, v = .3, wet = 0, bus } = o;
    const s = this.c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const b = this.c.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + a + d);
    s.connect(b); b.connect(this.env(t, a, v, d, wet, bus)); s.start(t, Math.random() * 1.5); s.stop(t + a + d + .05);
  }
  // Bilah logam ala gamelan: parsial tak harmonis
  bell(t, f, v = .2, d = 1.6, bus, wet = .5) { [[1, 1, 1], [2.76, .42, .5], [5.4, .2, .25], [1.006, .5, 1.1]].forEach(([m, a, l]) => this.tone(t, f * m, { v: v * a, d: d * l, a: .003, bus, wet })); }
  brass(t, f, d = .4, v = .16, bus) { [-7, 0, 7].forEach(det => this.tone(t, f, { type: 'sawtooth', det, a: .035, d, v: v / 2, lp: Math.min(f * 5, 3200), wet: .5, bus })); }
  drum(t, v = .5, f = 95, bus) { this.tone(t, f * 1.9, { to: f * .55, glide: .12, d: .42, v, bus, wet: .25 }); this.noise(t, { type: 'lowpass', f: 700, d: .07, v: v * .5, bus }); }
  snare(t, v = .2, bus) { this.noise(t, { type: 'highpass', f: 1700, d: .11, v, bus, wet: .12 }); this.tone(t, 210, { to: 150, d: .07, v: v * .6, bus }); }
  // --- efek suara
  play(name, x = 0) {
    if (this.c.state === 'suspended') return;
    const t = this.c.currentTime + .005, r = Math.random;
    const S = {
      tick: () => this.noise(t, { f: 3600 + r() * 900, q: 3, d: .04, v: 1.3 }),
      click: () => { this.tone(t, 420, { to: 260, d: .06, v: .45, type: 'triangle' }); this.noise(t, { f: 2500, d: .03, v: .5 }); },
      deal: () => this.noise(t, { f: 2400 + r() * 1600, to: 900, q: 1.2, d: .08, v: 1.2 }),
      whoosh: () => this.noise(t, { f: 400, to: 2600, q: 1.4, a: .1, d: .16, v: .8 }),
      slam: () => { this.drum(t, 1.2 + x * .4, 82); this.noise(t, { f: 1500, q: .7, d: .08, v: 1.3, wet: .15 }); },
      pass: () => { [0, .13].forEach(o => { this.tone(t + o, 190, { to: 120, d: .07, v: .4, type: 'triangle' }); this.noise(t + o, { type: 'lowpass', f: 900, d: .04, v: .3 }); }); },
      turn: () => { this.brass(t, 293.7, .16, .2); this.brass(t + .15, 440, .5, .24); },
      emote: () => { this.tone(t, 520, { to: 880, d: .14, v: .4, type: 'triangle' }); },
      clock: () => { this.noise(t, { f: 2100, q: 5, d: .05, v: 1.8 }); this.tone(t, 1300, { d: .05, v: .28 }); },
      error: () => { this.tone(t, 170, { type: 'square', d: .1, v: .1, lp: 800 }); this.tone(t + .12, 130, { type: 'square', d: .16, v: .1, lp: 800 }); },
      seq: () => { for (let i = 0; i < x; i++) { this.noise(t + i * .085, { type: 'highpass', f: 900, d: .07, v: .42, wet: .3 }); this.tone(t + i * .085, 150 + i * 28, { to: 60, d: .12, v: .4 }); } this.noise(t, { f: 500, to: 3800, q: 2, a: .2, d: .5, v: .2, wet: .3 }); },
      boom: () => { this.tone(t, 130, { to: 26, glide: .7, d: 1.4, v: .95, wet: .3 }); this.noise(t, { type: 'lowpass', f: 2600, to: 90, d: 1.3, v: .75, wet: .5 }); this.noise(t, { type: 'highpass', f: 2500, d: .08, v: .4 }); },
      thunder: () => { this.noise(t, { type: 'highpass', f: 1800, d: .16, v: .6, wet: .6 }); [.07, .32, .62, 1].forEach((o, i) => this.noise(t + o, { type: 'lowpass', f: 520 - i * 90, to: 60, a: .03, d: .9 + i * .3, v: .75 - i * .13, wet: .5 })); this.tone(t + .05, 70, { to: 28, d: 2, v: .6 }); },
      joker: () => { this.play('thunder'); [0, 1, 2, 3, 4, 5].forEach(i => this.bell(t + .5 + i * .11, [622, 587, 440, 466, 311, 293][i], .12, .9, null, .7)); },
      heart: () => { this.tone(t, 62, { to: 38, d: .2, v: .85 }); this.tone(t + .23, 54, { to: 34, d: .24, v: .6 }); },
      clang: () => { [311, 497, 742, 1163, 1721].forEach((f, i) => this.tone(t, f * (1 + x * .06), { type: 'triangle', d: 1.1 - i * .15, v: .16, wet: .5 })); this.noise(t, { type: 'highpass', f: 3000, d: .06, v: .4 }); this.drum(t, .5, 70); },
      siren: () => { [0, .5].forEach(o => this.tone(t + o, 420, { type: 'sawtooth', to: 860, glide: .4, a: .05, d: .46, v: .11, lp: 1800, wet: .5 })); },
      round: () => { this.noise(t, { f: 2200, to: 500, q: 1, a: .08, d: .24, v: .24 }); this.brass(t + .1, 220, .3, .14); this.brass(t + .1, 329.6, .3, .12); },
      finish: () => { [293.7, 370, 440, 587.3].forEach((f, i) => this.brass(t + i * .11, f, i === 3 ? .9 : .2, .2)); this.drum(t + .33, .6); },
      win: () => { const m = [[0, 293.7], [.16, 293.7], [.32, 293.7], [.48, 440], [.8, 370], [.96, 440], [1.12, 587.3]]; m.forEach(([o, f], i) => { const d = i === 6 ? 1.8 : .22; this.brass(t + o, f, d, .24); this.brass(t + o, f * .749, d, .14); this.drum(t + o, .4); }); for (let i = 0; i < 14; i++) this.snare(t + 1.12 + i * .05, .05 + i * .008); [587, 740, 880, 1175].forEach((f, i) => this.bell(t + 1.2 + i * .1, f, .13, 2)); },
      lose: () => { [[0, 293.7], [.3, 277.2], [.6, 233.1], [.95, 146.8]].forEach(([o, f], i) => this.brass(t + o, f, i === 3 ? 1.6 : .3, .2)); this.drum(t + .95, .6, 60); },
      firework: () => { const o = r() * .1; this.noise(t + o, { type: 'lowpass', f: 1300, to: 120, d: .5, v: .3, wet: .6 }); for (let i = 0; i < 9; i++) this.noise(t + o + .12 + r() * .45, { type: 'highpass', f: 4000, d: .02, v: .12 }); }
    };
    S[name] && S[name]();
  }
  // --- musik generatif: mars malam dengan nada mirip pelog di D
  start() {
    if (this.timer) return;
    this.rain(); this.nextT = this.c.currentTime + .1;
    this.timer = setInterval(() => {
      const now = this.c.currentTime; if (this.nextT < now - .2) this.nextT = now + .05;
      while (this.nextT < now + .25) { this.tickMusic(this.nextT); this.nextT += 60 / 88 / 4; this.step++; }
    }, 60);
  }
  // Hujan di atap tenda
  rain() {
    const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = .35; g.gain.value = .035; l.frequency.value = .07; lg.gain.value = .012;
    l.connect(lg); lg.connect(g.gain); s.connect(f); f.connect(g); g.connect(this.music); s.start(); l.start();
  }
  setLevel(n) { this.level = n; this.duck.gain.setTargetAtTime(n === 3 ? .35 : 1, this.c.currentTime, .3); }
  tickMusic(t) {
    const s = this.step % 16, bar = Math.floor(this.step / 16), L = this.level, B = this.duck;
    const roots = [73.42, 73.42, 58.27, 55], root = roots[(bar >> 1) % 4];
    if (s === 0 && bar % 2 === 0) [1, 1.5, 2].forEach((m, i) => [-6, 6].forEach(det => this.tone(t, root * m, { type: 'sawtooth', det, a: 1.2, d: 4.6, v: .032 - i * .006, lp: 420 + L * 130, bus: B, wet: .4 })));
    if (s === 0 && bar % 8 === 0) { this.tone(t, 65, { to: 62, a: .02, d: 4.5, v: .24, bus: B, wet: .6 }); this.bell(t, 131, .05, 4, B); }
    const P = [293.7, 311.1, 370, 440, 466.2, 587.3], phr = [[0, 3], [3, 4], [6, 3], [8, 1], [12, 0]], ph2 = [[0, 5], [4, 4], [6, 3], [10, 2], [12, 1], [14, 0]], ph3 = [[0, 2], [4, 1], [8, 0]];
    const cyc = bar % 8, line = cyc === 0 || cyc === 4 ? phr : cyc === 2 ? ph2 : cyc === 5 || cyc === 6 ? ph3 : null;
    if (line && L < 3) line.forEach(([k, n]) => { if (k === s) this.bell(t, P[n] * (bar % 16 > 7 ? 2 : 1), L ? .055 : .08, 1.8, B); });
    if (L >= 1) {
      const kick = L === 3 ? [] : [0, 6, 8, 11]; if (kick.includes(s)) this.drum(t, s === 0 ? .34 : .2, s === 11 ? 120 : 78, B);
      if (L < 3 && s % 2 === 0) this.tone(t, root * ([1, 1, 2, 1, 1.5, 1, 2, 1.5][s / 2]), { type: 'sawtooth', d: .17, v: L === 2 ? .1 : .055, lp: L === 2 ? 900 : 520, bus: B, wet: .15 });
    }
    if (L === 2) {
      const v = [.1, 0, .03, .03, .08, 0, .03, 0, .1, 0, .03, .03, .08, .04, .05, .06][s]; if (v) this.snare(t, v, B);
      if (bar % 4 === 3 && s > 9) this.snare(t, .03 + (s - 9) * .012, B);
    }
    if (L === 3) [622.3, 659.3].forEach(f => this.tone(t, f, { type: 'sawtooth', d: .09, v: .035, lp: 1900, bus: B, wet: .5 }));
  }
}
