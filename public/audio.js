// Semua musik dan efek suara disintesis langsung (Web Audio), tanpa berkas audio. Lagunya ada di music.js.
class Sound {
  constructor(ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    this.c = ctx || new C(); const c = this.c;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .16;
    this.master = c.createGain(); this.master.gain.value = .8; this.master.connect(lim); lim.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.music = c.createGain(); this.music.connect(this.master);
    this.duck = c.createGain(); this.duck.connect(this.music);
    const n = c.sampleRate * 2; this.noiseBuf = c.createBuffer(1, n, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // Gema tenda komando: pantulan awal rapat, ekor yang makin gelap
    const len = c.sampleRate * 1.9 | 0, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const a = ir.getChannelData(ch); let y = 0; for (let i = 0; i < len; i++) { const k = i / len; y += (Math.random() * 2 - 1 - y) * (.75 - .6 * k); a[i] = y * Math.pow(1 - k, 3.4); } for (const ms of [11, 19, 27, 41]) a[(ms + ch * 3) * c.sampleRate / 1000 | 0] += .7; }
    const verb = (g, to) => { const r = c.createConvolver(), o = c.createGain(); r.buffer = ir; o.gain.value = g; r.connect(o); o.connect(to); return r; };
    this.revS = verb(.34, this.sfx); this.revM = verb(.42, this.duck); this.dst = this.sfx; this.level = 0;
  }
  setVolumes(m, s) { this.music.gain.setTargetAtTime(m * .74, this.c.currentTime, .05); this.sfx.gain.setTargetAtTime(s, this.c.currentTime, .05); }
  // --- blok pembangun
  env(t, a, peak, dec, wet) {
    const g = this.c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, .0002), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + dec); g.connect(this.dst);
    if (wet) { const w = this.c.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.revS); }
    return g;
  }
  tone(t, f, o = {}) {
    const { type = 'sine', to, a = .004, d = .3, v = .3, wet = 0, lp, det = 0, glide } = o;
    const x = this.c.createOscillator(); x.type = type; x.frequency.setValueAtTime(f, t); x.detune.value = det;
    if (to) x.frequency.exponentialRampToValueAtTime(to, t + (glide || d));
    const g = this.env(t, a, v, d, wet);
    if (lp) { const q = this.c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; x.connect(q); q.connect(g); } else x.connect(g);
    x.start(t); x.stop(t + a + d + .05);
  }
  noise(t, o = {}) {
    const { type = 'bandpass', f = 1000, to, q = 1, a = .002, d = .1, v = .3, wet = 0 } = o;
    const s = this.c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const b = this.c.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + a + d);
    s.connect(b); b.connect(this.env(t, a, v, d, wet)); s.start(t, Math.random() * 1.5); s.stop(t + a + d + .05);
  }
  bell(t, f, v = .2, d = 1.6, wet = .5) { [[1, 1, 1], [2.76, .42, .5], [5.4, .2, .25], [1.006, .5, 1.1]].forEach(([m, a, l]) => this.tone(t, f * m, { v: v * a, d: d * l, a: .003, wet })); }
  brass(t, f, d = .4, v = .16) { [-7, 0, 7].forEach(det => this.tone(t, f, { type: 'sawtooth', det, a: .03, d, v: v / 2, lp: Math.min(f * 6, 4200), wet: .5 })); }
  drum(t, v = .5, f = 95) { this.tone(t, f * 1.9, { to: f * .55, glide: .12, d: .42, v, wet: .25 }); this.noise(t, { type: 'lowpass', f: 700, d: .07, v: v * .5 }); }
  snare(t, v = .2) { this.noise(t, { type: 'highpass', f: 1700, d: .11, v, wet: .12 }); this.tone(t, 210, { to: 150, d: .07, v: v * .6 }); }
  // Kartu menyentuh meja kayu: jepretan tajam, badan kertas, lalu ketukan kayu
  card(t, v = 1, p = 1) { this.noise(t, { type: 'highpass', f: 3200 * p, d: .018, v: .75 * v }); this.noise(t + .003, { f: 1150 * p, q: .8, d: .05, v: 1.1 * v }); this.tone(t + .003, 235 * p, { to: 120, d: .07, v: .5 * v, wet: .12 }); }
  // Gesekan kertas dan udara
  paper(t, v = 1, up = 1, d = .12) { this.noise(t, { f: up > 0 ? 1500 : 4200, to: up > 0 ? 4800 : 1300, q: 1.1, a: d * .35, d: d * .65, v: .75 * v }); }
  metal(t, f, v = .16, d = 1.1) { [1, 1.6, 2.39, 3.74, 5.53].forEach((m, i) => this.tone(t, f * m, { type: i > 2 ? 'sine' : 'triangle', d: d * (1 - i * .15), v: v * (1 - i * .12), wet: .5 })); this.noise(t, { type: 'highpass', f: 3400, d: .05, v: v * 2.4 }); }
  blast(t, v = 1) { this.noise(t, { type: 'highpass', f: 2200, d: .07, v: .6 * v }); this.tone(t, 135, { to: 27, glide: .6, d: 1.3, v: .95 * v, wet: .3 }); this.noise(t, { type: 'lowpass', f: 3200, to: 90, d: 1.3, v: .85 * v, wet: .5 }); for (let i = 0; i < 12; i++) this.noise(t + .15 + Math.random() * .9, { f: 1400 + Math.random() * 3200, q: 4, d: .03, v: .22 * v * Math.random(), wet: .2 }); }
  crowd(t, d = 2.6, v = .5) {
    [[620, 1], [1150, .8], [2500, .4]].forEach(([f, a]) => this.noise(t, { f, to: f * 1.18, q: 2.2, a: d * .3, d: d * .7, v: v * a, wet: .5 }));
    for (let i = 0; i < 46; i++) this.noise(t + .15 + Math.random() * (d - .5), { f: 1000 + Math.random() * 1300, q: 1.6, d: .035, v: v * (.25 + Math.random() * .5), wet: .25 });
  }
  // Musik mengecil sebentar supaya efek besar terasa besar
  dip(to = .4, sec = .8) { const g = this.duck.gain, t = this.c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .03); g.setTargetAtTime(1, t + sec, .35); }
  // --- efek suara. x: varian atau kekuatan, pan: arah dari -1 (kiri) sampai 1 (kanan)
  play(name, x = 0, pan = 0) {
    if (this.c.state === 'suspended') return;
    const t = this.c.currentTime + .005, r = Math.random, near = (a, b) => a + r() * (b - a);
    const S = {
      hover: () => this.noise(t, { f: near(3800, 4600), q: 2.5, d: .022, v: .22 }),
      tick: () => { this.paper(t, .7, x ? -1 : 1, .07); this.tone(t, x ? 520 : 700, { to: x ? 390 : 990, d: .06, v: .16, type: 'triangle' }); },
      click: () => { this.tone(t, 430, { to: 250, d: .06, v: .4, type: 'triangle' }); this.noise(t, { f: 2700, d: .025, v: .6 }); this.noise(t + .055, { f: 1700, d: .02, v: .28 }); },
      deal: () => { this.paper(t, 1, -1, .07); this.card(t + .05, .42, near(1, 1.35)); },
      whoosh: () => { this.noise(t, { f: 380, to: 3000, q: 1.3, a: .09, d: .15, v: .8 }); this.paper(t + .05, .45, 1, .12); },
      shuffle: () => { for (let i = 0; i < 26; i++) this.noise(t + Math.pow(i / 26, .8) * .55, { f: near(2300, 3800), q: 2, d: .016, v: .35 + .4 * Math.sin(i / 26 * 3.14) }); this.card(t + .66, .7, .9); },
      sort: () => { for (let i = 0; i < 9; i++) this.noise(t + i * .024, { f: 1900 + i * 260, q: 2, d: .03, v: .6 }); },
      // Makin panjang adu kartunya (x), makin berat bunyinya
      slam: () => { const h = Math.min(x, 8); this.card(t, 1.15, near(.92, 1.06)); this.drum(t, .75 + h * .07, 86 - h * 2); if (h > 2) this.tone(t, [294, 349, 392, 440, 523, 587][h - 3], { type: 'triangle', d: .45, v: .13, wet: .7 }); },
      two: () => { this.dip(.4, .7); this.card(t, 1.3, .8); this.drum(t, 1.3, 62); this.metal(t, 392, .17, 1.4); this.brass(t + .02, 293.7, .5, .26); this.brass(t + .02, 440, .5, .2); this.noise(t, { type: 'lowpass', f: 2400, to: 120, d: .6, v: .5, wet: .4 }); },
      pass: () => { [0, .13].forEach(o => { this.tone(t + o, 205, { to: 120, d: .08, v: .5, type: 'triangle', wet: .15 }); this.noise(t + o, { type: 'lowpass', f: 1300, d: .035, v: .55 }); }); },
      turn: () => { [[0, 293.7, .13], [.13, 293.7, .1], [.24, 440, .5]].forEach(([o, f, d]) => this.brass(t + o, f, d, .22)); this.bell(t + .24, 880, .07, .9); this.drum(t + .24, .35); },
      emote: () => { const f = [440, 523, 587, 392, 330, 659, 494, 698][x % 8]; this.tone(t, f, { to: f * 1.5, d: .1, v: .4, type: 'triangle' }); this.tone(t + .09, f * 1.5, { d: .16, v: .3, type: 'triangle', wet: .3 }); this.noise(t, { f: 3000, d: .02, v: .3 }); },
      clock: () => { this.noise(t, { f: 2300, q: 5, d: .045, v: 1.7 }); this.tone(t, x < 3 ? 1560 : 1170, { d: .07, v: .3 + (5 - x) * .03 }); if (x < 4) this.tone(t, 72, { to: 45, d: .16, v: .5 }); },
      error: () => { [0, .1].forEach((o, i) => this.tone(t + o, 185 - i * 45, { type: 'square', d: .1 + i * .06, v: .13, lp: 1100 })); this.noise(t, { type: 'lowpass', f: 500, d: .06, v: .4 }); },
      alert: () => { [0, .11, .22].forEach(o => this.metal(t + o, 740, .09, .4)); this.snare(t, .2); },
      join: () => { [[0, 392], [.1, 523], [.2, 659]].forEach(([o, f]) => this.brass(t + o, f, o > .1 ? .4 : .09, .17)); this.drum(t + .2, .45); },
      leave: () => { [[0, 392], [.14, 294]].forEach(([o, f]) => this.tone(t + o, f, { type: 'triangle', d: .25, v: .25, wet: .4 })); this.noise(t, { f: 1800, to: 400, a: .08, d: .3, v: .4 }); },
      start: () => { this.dip(.3, 1); for (let i = 0; i < 16; i++) this.snare(t + i * .045, .06 + i * .02); [[.72, 293.7], [.72, 440], [.72, 587.3]].forEach(([o, f]) => this.brass(t + o, f, .8, .2)); this.drum(t + .72, 1, 70); this.noise(t + .72, { type: 'highpass', f: 5000, d: 1.4, v: .3, wet: .4 }); },
      // Susunan: rentetan senapan menyapu dari kiri ke kanan
      seq: () => { this.dip(.45, .6); for (let i = 0; i < x + 2; i++) { const u = t + i * .075; this.noise(u, { type: 'highpass', f: 1000, d: .05, v: .75, wet: .35 }); this.noise(u, { f: 2600, to: 700, q: 1, d: .06, v: .7 }); this.tone(u, 190 + i * 16, { to: 58, d: .11, v: .55 }); } for (let i = 0; i < 3; i++) this.noise(t + .12 + i * .13, { f: 6200, to: 2100, q: 9, a: .01, d: .2, v: .3, wet: .5 }); this.brass(t + .1, 440, .5, .2); },
      // Mortir: dentum pelontar lalu siulan turun
      mortar: () => { this.tone(t, 160, { to: 48, d: .22, v: .8, wet: .2 }); this.noise(t, { type: 'lowpass', f: 900, d: .12, v: .7 }); this.tone(t + .1, 1900, { to: 620, glide: .5, a: .18, d: .34, v: .13, wet: .5 }); this.noise(t + .1, { f: 2600, to: 900, q: 7, a: .2, d: .3, v: .35 }); },
      boom: () => { this.dip(.2, 1.1); this.blast(t); this.brass(t + .06, 146.8, 1, .22); this.brass(t + .06, 220, 1, .18); },
      thunder: () => { this.noise(t, { type: 'highpass', f: 1800, d: .16, v: .7, wet: .6 }); for (let i = 0; i < 7; i++) this.noise(t + r() * .16, { f: 3000 + r() * 3000, q: 2, d: .03, v: .5 }); [.07, .32, .62, 1].forEach((o, i) => this.noise(t + o, { type: 'lowpass', f: 640 - i * 100, to: 60, a: .03, d: .9 + i * .3, v: .8 - i * .13, wet: .5 })); this.tone(t + .05, 70, { to: 28, d: 2, v: .6 }); },
      // Suasana jauh di luar tenda: x > 0 meriam, selain itu guntur
      far: () => { if (x) [0, near(.3, .6), near(.8, 1.2)].forEach(o => { this.tone(t + o, 78, { to: 34, d: .6, v: .3, wet: .6 }); this.noise(t + o, { type: 'lowpass', f: 420, to: 90, a: .012, d: .7, v: .38, wet: .8 }); }); else [0, .4, .9].forEach((o, i) => this.noise(t + o, { type: 'lowpass', f: 380 - i * 60, to: 70, a: .25, d: 1.3, v: .4 - i * .08, wet: .7 })); },
      plane: () => { const d = 6; [[92, 1], [93.6, .9], [184.5, .4], [277, .2]].forEach(([f, a]) => this.tone(t, f * 1.05, { type: 'sawtooth', to: f * .9, glide: d, a: d * .48, d: d * .52, v: .085 * a, lp: 620, wet: .4 })); this.noise(t, { f: 520, to: 320, q: .7, a: d * .48, d: d * .52, v: .11, wet: .3 }); },
      joker: () => { this.dip(.12, 1.8); S.thunder(); [622, 587, 440, 466, 311, 293].forEach((f, i) => this.bell(t + .5 + i * .11, f, .13, .9, .8)); [0, .13, .26, .39, .54].forEach((o, i) => { this.tone(t + .62 + o, 330 - i * 26, { to: 220 - i * 20, type: 'sawtooth', a: .02, d: .1, v: .12, lp: 1500, wet: .8 }); }); this.brass(t + .02, 77.8, 1.8, .3); this.brass(t + .02, 110, 1.8, .22); },
      heart: () => { this.tone(t, 66, { to: 40, d: .2, v: .85 }); this.tone(t, 132, { to: 70, d: .1, v: .25 }); this.tone(t + .23, 56, { to: 35, d: .24, v: .6 }); },
      clang: () => { this.metal(t, 311 * (1 + x * .12), .2, 1.1); this.drum(t, .65, 70); this.noise(t + .02, { f: 5200, to: 2600, q: 6, d: .18, v: .3, wet: .3 }); },
      siren: () => { this.dip(.4, 1.1); [0, .5].forEach(o => this.tone(t + o, 420, { type: 'sawtooth', to: 880, glide: .4, a: .05, d: .46, v: .14, lp: 2100, wet: .5 })); for (let i = 0; i < 18; i++) this.snare(t + i * .05, .04 + i * .009); },
      capture: () => { this.dip(.1, 1.6); this.blast(t, 1.05); this.metal(t + .04, 196, .24, 2); this.noise(t, { f: 7000, to: 1500, q: 3, d: .22, v: .6, wet: .4 }); [[.35, 293.7], [.5, 349.2], [.65, 440], [.8, 587.3]].forEach(([o, f]) => { this.brass(t + o, f, o > .7 ? 1 : .16, .24); this.drum(t + o, .5); }); },
      round: () => { this.noise(t, { f: 3200, to: 500, q: 1, a: .08, d: .3, v: .7 }); for (let i = 0; i < 6; i++) this.noise(t + .05 + i * .035, { f: near(1800, 3000), q: 2, d: .025, v: .5 }); this.brass(t + .16, 293.7, .3, .15); this.brass(t + .16, 440, .3, .13); },
      lead: () => { [587.3, 880].forEach((f, i) => this.bell(t + i * .09, f, .12, .9)); },
      finish: () => { this.dip(.3, 1.4); [293.7, 370, 440, 587.3].forEach((f, i) => { this.brass(t + i * .11, f, i === 3 ? 1 : .2, .22); this.drum(t + i * .11, .4); }); this.noise(t + .33, { type: 'highpass', f: 5000, d: 1.2, v: .28, wet: .4 }); this.crowd(t + .3, 2, .3); },
      win: () => { this.dip(.12, 3); const m = [[0, 293.7], [.16, 293.7], [.32, 293.7], [.48, 440], [.8, 370], [.96, 440], [1.12, 587.3]]; m.forEach(([o, f], i) => { const d = i === 6 ? 1.8 : .22; this.brass(t + o, f, d, .26); this.brass(t + o, f * .749, d, .16); this.drum(t + o, .5); }); for (let i = 0; i < 14; i++) this.snare(t + 1.12 + i * .05, .07 + i * .009); [587, 740, 880, 1175].forEach((f, i) => this.bell(t + 1.2 + i * .1, f, .14, 2)); this.noise(t + 1.12, { type: 'highpass', f: 4500, d: 1.8, v: .35, wet: .4 }); this.crowd(t + 1, 3.6, .5); },
      lose: () => { this.dip(.15, 2.2); [[0, 293.7], [.3, 277.2], [.6, 233.1], [.95, 146.8]].forEach(([o, f], i) => { this.brass(t + o, f, i === 3 ? 1.6 : .3, .22); this.brass(t + o, f / 2, i === 3 ? 1.6 : .3, .14); }); this.drum(t + .95, .8, 58); this.bell(t + .95, 146.8, .16, 2.6); },
      rise: () => { this.brass(t, [220, 293.7, 370, 440][x] || 440, .3, .18); this.drum(t, .6 + x * .1, 90 - x * 6); },
      rocket: () => { this.tone(t, 640, { to: 2100, glide: .5, a: .05, d: .5, v: .08, wet: .4 }); this.noise(t, { f: 900, to: 3600, q: 3, a: .1, d: .42, v: .3 }); },
      firework: () => { const o = r() * .05; this.tone(t + o, 120, { to: 42, d: .35, v: .5, wet: .4 }); this.noise(t + o, { type: 'lowpass', f: 2400, to: 150, d: .5, v: .6, wet: .6 }); for (let i = 0; i < 22; i++) this.noise(t + o + .12 + r() * .8, { type: 'highpass', f: 3600 + r() * 2500, d: .02, v: .28 * r() + .05, wet: .2 }); }
    };
    if (!S[name]) return;
    // Bunyi kecil dikuatkan supaya tidak tenggelam oleh musik
    const g = this.c.createGain(); g.gain.value = { hover: 2.4, tick: 2.8, click: 2.5, deal: 1.8, whoosh: 1.4, sort: 1.7, error: 2.2, emote: 1.7, rocket: 2.2, leave: 1.6, clock: 1.4, lead: 1.3 }[name] || 1; this.dst = g;
    if (pan && this.c.createStereoPanner) { const p = this.c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(this.sfx); } else g.connect(this.sfx);
    S[name](); this.dst = this.sfx;
  }
  // --- musik
  async start() {
    if (this.song) return; this.song = new Music(this); this.song.level = this.level; this.rain();
    await this.song.build(); this.nextT = this.c.currentTime + .1; this.song.step = 0;
    setInterval(() => {
      const now = this.c.currentTime; if (this.c.state !== 'running') return; if (this.nextT < now - .2) this.nextT = now + .05;
      while (this.nextT < now + .3) this.nextT += this.song.tick(this.nextT);
    }, 60);
  }
  setLevel(n) { this.level = n; if (this.song) this.song.setLevel(n); }
  // Hujan tipis di atap tenda
  rain() {
    const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = .35; g.gain.value = .02; l.frequency.value = .07; lg.gain.value = .008;
    l.connect(lg); lg.connect(g.gain); s.connect(f); f.connect(g); g.connect(this.music); s.start(); l.start();
  }
}
