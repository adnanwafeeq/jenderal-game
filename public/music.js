// Backsound: satu lagu mars 32 birama dengan warna gamelan (saron, bonang, kendang, gong, suling, brass, string).
// Contoh nada tiap instrumen dihitung sekali di awal, lalu diputar ulang, supaya ringan di HP.
// Suasana: 0 lobi, 1 bermain, 2 menegang (ada yang hampir habis), 3 Joker di meja, 4 hasil ronde
class Music {
  constructor(sound) {
    const c = this.c = sound.c; this.out = sound.duck; this.rev = sound.revM; this.kit = {}; this.ch = {};
    this.level = 0; this.step = 0; this.bpm = 88; this.ready = false;
    // [volume, posisi kiri-kanan, gema]
    const mix = { saron: [.5, .25, .5], bonL: [.27, -.6, .35], bonR: [.27, .6, .35], gong: [.42, 0, .5], suling: [.44, -.12, .7], brass: [.42, .18, .5], str: [.26, 0, .45], bass: [.36, 0, .04],
      kick: [.5, 0, .1], tung: [.42, -.3, .2], tak: [.55, .35, .2], snare: [.42, .12, .22], shake: [.36, .45, .08], cym: [.34, -.25, .4], timp: [.42, -.1, .4] };
    for (const [k, [v, p, w]] of Object.entries(mix)) {
      const g = c.createGain(), s = c.createGain(); g.gain.value = v; s.gain.value = w;
      if (c.createStereoPanner) { const n = c.createStereoPanner(); n.pan.value = p; g.connect(n); n.connect(this.out); n.connect(s); } else { g.connect(this.out); g.connect(s); }
      s.connect(this.rev); this.ch[k] = g;
    }
  }

  // ---------- instrumen
  async build(yieldTo = () => new Promise(r => setTimeout(r, 0))) {
    const SR = 32000, T = Math.PI * 2, X = Math.exp, sin = Math.sin, rnd = () => Math.random() * 2 - 1, mf = m => 440 * 2 ** ((m - 69) / 12);
    let rest = performance.now();
    // Hitung sepotong demi sepotong supaya layar tidak membeku di HP
    const put = async (name, dur, f, base = 60, sus) => {
      const n = dur * SR | 0, b = this.c.createBuffer(1, n, SR), d = b.getChannelData(0); let pk = 0;
      for (let i = 0; i < n; i++) { if (!(i & 1023) && performance.now() - rest > 7) { await yieldTo(); rest = performance.now(); } const v = f(i / SR, i); d[i] = v; if (v > pk) pk = v; else if (-v > pk) pk = -v; }
      const fade = Math.min(n, SR * .01 | 0); for (let i = 0; i < n; i++) d[i] /= pk || 1; if (!sus) for (let i = 0; i < fade; i++) d[n - 1 - i] *= i / fade;
      this.kit[name] = { b, base, sus };
    };
    const lp = () => { let y = 0, k = 0, last = 0; return (x, f) => { if (f !== last) { last = f; k = 1 - X(-T * f / SR); } return (y += (x - y) * k); }; };
    const metal = (f, parts, click) => { const l = lp(); return t => { let v = 0; for (const [m, a, d] of parts) v += a * sin(T * f * m * t) * X(-t / d); return v * Math.min(1, t * 900) + l(rnd(), 5000) * click * X(-t * 160); }; };
    // gabungan gergaji sedikit sumbang: dasar string dan brass
    const saws = (f, dets, vib, vr) => { const ph = dets.map(() => Math.random()); return t => { let v = 0; for (let i = 0; i < dets.length; i++) { ph[i] += f * (1 + dets[i] + vib * sin(T * vr * t + i * 1.7)) / SR; ph[i] -= ph[i] | 0; v += ph[i] * 2 - 1; } return v / dets.length; }; };
    const jobs = [
      () => put('saron', 2.2, metal(mf(76), [[1, 1, .75], [1.004, .5, .9], [2.76, .34, .22], [5.41, .16, .08], [8.9, .07, .04]], .35), 76),
      () => put('bon', 1.1, metal(mf(74), [[1, 1, .3], [1.007, .35, .34], [1.52, .22, .12], [2.02, .4, .15], [3.46, .16, .06]], .22), 74),
      () => put('gong', 6, (t => { const m = metal(mf(38), [[1, 1, 2.4], [1.012, .8, 2.6], [1.49, .42, 1.3], [2.03, .55, 1.5], [2.71, .3, .8], [3.34, .2, .6], [4.6, .1, .35]], .1); return x => m(x) * (1 - .35 * X(-x * 14)); })(), 38),
      () => { const f = mf(81), l1 = lp(), l2 = lp(); let ph = 0; return put('suling', 3.4, t => { const v = Math.min(1, Math.max(0, t - .22) * 3); ph += f * (1 + .0065 * v * sin(T * 5.3 * t) - .018 * X(-t * 38)) / SR; const n = rnd(), br = l1(n, 5200) - l2(n, 1500); return Math.min(1, t * 26) * (sin(T * ph) + .26 * sin(2 * T * ph) + .1 * sin(3 * T * ph) + .03 * sin(4 * T * ph) + br * (.16 + .7 * X(-t * 30))) * (1 + .07 * v * sin(T * 5.3 * t + 1)); }, 81, true); },
      () => { const s = saws(mf(62), [-.0035, 0, .004, .0012], .0011, 5), a = lp(), b = lp(); return put('brass', 3, t => { const k = 900 + 4200 * Math.min(1, t * 13) * (.55 + .45 * X(-t * 3)); return b(a(s(t), k), k * 1.4) * Math.min(1, t * 34); }, 62, true); },
      () => { const s = saws(mf(62), [-.007, -.003, .0005, .0042, .0078], .0016, 4.6), a = lp(), b = lp(); return put('str', 5.5, t => b(a(s(t), 2600), 4200), 62, true); },
      () => { const s = saws(mf(38), [0, .0015], 0, 1), a = lp(), b = lp(); return put('bass', 1.6, t => { const k = 260 + 2300 * X(-t * 9); return (b(a(s(t), k), k) * 1.7 + .45 * sin(T * mf(38) * t)) * Math.min(1, t * 260) * X(-t * 1.9); }, 38); },
      () => { const l = lp(); let ph = 0; return put('kick', .55, t => { ph += (46 + 105 * X(-t * 26)) / SR; return sin(T * ph) * X(-t * 8) + l(rnd(), 2600) * .4 * X(-t * 130); }); },
      () => { const l = lp(); let ph = 0; return put('tung', .5, t => { ph += (172 + 50 * X(-t * 30)) / SR; return sin(T * ph) * X(-t * 11) + .3 * sin(T * ph * 1.59) * X(-t * 24) + l(rnd(), 1800) * .25 * X(-t * 120); }); },
      () => { const a = lp(), b = lp(); return put('tak', .16, t => { const n = rnd(); return (a(n, 5200) - b(n, 900)) * X(-t * 46) + .3 * sin(T * 640 * t) * X(-t * 70); }); },
      () => { const a = lp(); return put('snare', .3, t => { const n = rnd(); return (n - a(n, 1500)) * X(-t * 20) * .8 + (sin(T * 195 * t) + .6 * sin(T * 312 * t)) * X(-t * 32) * .7; }); },
      () => { const a = lp(); return put('shake', .09, t => { const n = rnd(); return (n - a(n, 6000)) * Math.min(1, t * 120) * X(-t * 52); }); },
      () => { const a = lp(); return put('cym', 2.4, t => { const n = rnd(); return (n - a(n, 4200)) * (X(-t * 2.1) + .5 * X(-t * 22)); }); },
      () => { const l = lp(); let ph = 0; return put('timp', 1.7, t => { ph += (73.4 + 9 * X(-t * 20)) / SR; return sin(T * ph) * X(-t * 2.6) + .5 * sin(T * ph * 1.5) * X(-t * 4.4) + .25 * sin(T * ph * 1.99) * X(-t * 6) + l(rnd(), 700) * .5 * X(-t * 50); }, 38); }
    ];
    for (const j of jobs) await j();
    this.ready = true;
  }
  // Bunyikan satu nada. len dipakai instrumen tiup dan gesek (nadanya ditahan lalu dilepas)
  hit(ch, name, t, midi, v, len, a = .02) {
    const k = this.kit[name]; if (!k || v <= 0) return;
    const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = k.b; if (midi != null) s.playbackRate.value = 2 ** ((midi - k.base) / 12);
    s.connect(g); g.connect(this.ch[ch]); s.start(t);
    if (k.sus) { const r = name === 'str' ? .5 : .11, end = Math.min(t + len, t + k.b.duration / s.playbackRate.value - r - .02); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, Math.max(t + a, end)); g.gain.linearRampToValueAtTime(0, Math.max(t + a, end) + r); s.stop(end + r + .05); } else g.gain.value = v;
  }

  // ---------- lagu
  setLevel(n) { if (n > this.level && n < 4 && n > 1) this.fill = true; if (n !== this.level && (n === 4 || this.level === 4)) this.step = 0; this.level = n; }
  tempo() { return [88, 100, 112, 100, 104][this.level]; }
  // Jadwalkan satu langkah (1/16) dan kembalikan lamanya
  tick(t) {
    this.bpm += (this.tempo() - this.bpm) * .12; const d = 60 / this.bpm / 4;
    if (this.ready) this.bar(t, d);
    this.step++; return d;
  }
  bar(t, d) {
    const L = this.level, s = this.step % 16, bar = this.step >> 4, form = bar % 32, sec = form >> 3, b8 = form % 8, B = sec === 2, round = bar >> 5;
    const M = Music, ch = (B ? M.CB : M.CA)[b8], hum = v => v * (.88 + Math.random() * .24), at = t + (s % 2 ? d * .06 : 0) + Math.random() * .004;
    if (this.fill && s === 0) { this.fill = false; this.hit('cym', 'cym', t, null, .8); this.hit('timp', 'timp', t, 38, .9); }

    // Joker di meja: melodi berhenti, tinggal nada menggantung dan genderang yang mengejar
    if (L === 3) {
      if (s % 8 === 0) { [50, 51, 57].forEach((n, i) => this.hit('str', 'str', t, n + 12, .4 - i * .06, d * 7.6, .25)); if (bar % 2) this.hit('brass', 'brass', t, s ? 51 : 50, .5, d * 5, .2); }
      if (s % 2 === 0) this.hit('bass', 'bass', t, s === 14 ? 39 : 38, s % 4 ? .5 : .75);
      if ([0, 3, 6, 10, 12].includes(s)) this.hit('timp', 'timp', t, s === 10 ? 41 : 38, s ? .5 : .85);
      this.hit('shake', 'shake', at, null, s % 4 ? .5 : 1); if (s % 4 === 2) this.hit('tak', 'tak', at, null, .5);
      if (s === 0 && bar % 4 === 0) this.hit('gong', 'gong', t, 37, .8);
      return;
    }

    // Akor: string panjang, dua suara dalam bergerak seperlunya
    if (s === 0) { const v = [.62, .5, .52, 0, .6][L]; M.pad(ch).forEach((n, i) => this.hit('str', 'str', t, n, v * (i ? .8 : 1), d * 15.4, .3)); }
    if (s === 0 && b8 === 0) this.hit('gong', 'gong', t, 38, L ? .75 : .6); else if (s === 0 && b8 === 4) this.hit('gong', 'gong', t, 45, .32);

    // Bas
    const bp = L === 0 ? { 0: [0, .8], 8: [7, .5], 14: [0, .35] } : L === 2 ? { 0: [0, .95], 2: [0, .5], 4: [12, .6], 6: [0, .55], 8: [7, .8], 10: [0, .5], 12: [12, .6], 14: [7, .55] } : { 0: [0, .95], 3: [0, .45], 6: [12, .5], 8: [7, .75], 11: [0, .4], 14: [12, .5] };
    if (bp[s]) this.hit('bass', 'bass', at, ch[0] + bp[s][0], hum(bp[s][1]));

    // Bonang berjalin: dua pemain bergantian kiri dan kanan
    const tones = M.arp(ch), pat = [0, 2, 1, 3, 2, 4, 1, 3, 0, 2, 4, 3, 2, 4, 3, 1];
    if (L || s % 2 === 0) this.hit(s % 2 ? 'bonR' : 'bonL', 'bon', at, tones[pat[(s + b8 * 2) % 16]], hum((L ? .62 : .7) * (s % 4 ? .75 : 1)));

    // Kendang dan genderang
    const on = (str, i = s) => str[i] !== '.' ? (str[i] === 'x' ? 1 : .5) : 0, last = b8 === 7 && s > 11;
    const K = ['x.......o.......', 'x.....o.x..o....', 'x...x...x...x.o.', '', 'x.....o.x.....o.'][L], G = ['....o.....o...o.', '...o..x...o.x.o.', '..o..o.o..o.xoxo', '', '...o..x...o.x.oo'][L], Q = ['............o...', '....x..o....x..o', '....x.o.....x.oo', '', '....x..o....x.o.'][L];
    if (on(K)) this.hit('kick', 'kick', at, null, hum(on(K) * (L ? .85 : .55))); if (on(G)) this.hit('tung', 'tung', at, 60 + (s % 4 === 2 ? 5 : 0), hum(on(G) * .8)); if (on(Q)) this.hit('tak', 'tak', at, null, hum(on(Q) * .8));
    this.hit('shake', 'shake', at, null, hum(s % 4 === 2 ? .9 : s % 2 ? .3 : .5) * (L ? 1 : .55));
    if (L === 2 || L === 4) { const r = on(L === 2 ? 'x.ooo.oox.ooo.xo' : 'x..oo...x..oo.oo'); if (r) this.hit('snare', 'snare', at, null, hum(r * .75)); }
    if (last && L) { this.hit('tung', 'tung', t, 66 - (s - 12) * 3, .9); if (L > 1) this.hit('snare', 'snare', t, null, .5 + (s - 12) * .15); }
    if (L && s === 0 && b8 === 0) this.hit('cym', 'cym', t, null, .55); if (L > 1 && s === 0 && b8 % 2 === 0) this.hit('timp', 'timp', t, ch[0], .7);

    // Melodi: instrumennya bergantian supaya tidak membosankan
    const line = (B ? M.B : M.A)[b8]; for (const [k, n, len] of line) if (k === s) {
      const lead = L === 4 ? 2 : (sec + round + (L ? 0 : 1)) % 3, v = hum(L === 1 ? .8 : .95), u = at + .004;
      if (lead === 0 || L === 0 && B) this.hit('suling', 'suling', u, n, v, len * d * .94, .03);
      else if (lead === 1) { this.hit('saron', 'saron', u, n, v); this.hit('saron', 'saron', u, n - 12, v * .5); }
      else { this.hit('brass', 'brass', u, n - 12, v * .9, len * d * .86); this.hit('saron', 'saron', u, n, v * .45); }
      if (L === 4) this.hit('suling', 'suling', u, n, v * .6, len * d * .9, .03);
    }
    // Sahutan brass di akhir kalimat
    if (L && b8 % 4 === 3 && [8, 10, 12].includes(s)) M.pad(ch).slice(1).forEach(n => this.hit('brass', 'brass', at, n, L === 1 ? .32 : .5, d * (s === 12 ? 3.4 : 1.4)));
    if (L === 2 && s % 8 === 0) this.hit('brass', 'brass', at, ch[0] + 12, .42, d * 3);
  }
  // Suara tengah akor di sekitar C4 sampai C5, dan nada bonang satu oktaf di atasnya
  static pad([r, q]) { return [r + 12, r + 19, r + 24 + q].map(n => (n > 72 ? n - 12 : n)); }
  static arp([r, q]) { const b = [0, q, 7, 12, 12 + q].map(n => r + 24 + n); return b[0] < 65 ? b.map(n => n + 12) : b; }
}
// [nada dasar bas, terts]. Dm Dm Bes C | Dm Bes Gm A, lalu F C Dm Bes | Gm Dm Bes A
Music.CA = [[38, 3], [38, 3], [34, 4], [36, 4], [38, 3], [34, 4], [31, 3], [33, 4]];
Music.CB = [[41, 4], [36, 4], [38, 3], [34, 4], [31, 3], [38, 3], [34, 4], [33, 4]];
// [langkah, nada, panjang]
Music.A = [[[0, 74, 6], [6, 74, 2], [8, 81, 6], [14, 79, 2]], [[0, 77, 4], [4, 76, 2], [6, 77, 2], [8, 74, 7]], [[0, 74, 6], [6, 77, 2], [8, 82, 4], [12, 81, 4]], [[0, 79, 6], [6, 76, 2], [8, 72, 7]],
  [[0, 74, 6], [6, 74, 2], [8, 81, 6], [14, 84, 2]], [[0, 82, 4], [4, 81, 4], [8, 77, 4], [12, 74, 4]], [[0, 79, 4], [4, 81, 2], [6, 82, 2], [8, 81, 4], [12, 79, 4]], [[0, 81, 4], [4, 79, 2], [6, 76, 2], [8, 73, 7]]];
Music.B = [[[0, 84, 8], [8, 81, 4], [12, 77, 4]], [[0, 79, 6], [6, 81, 2], [8, 79, 7]], [[0, 77, 6], [6, 79, 2], [8, 81, 7]], [[0, 82, 4], [4, 81, 4], [8, 79, 4], [12, 77, 4]],
  [[0, 79, 6], [6, 82, 2], [8, 86, 7]], [[0, 84, 4], [4, 81, 4], [8, 77, 7]], [[0, 74, 4], [4, 77, 4], [8, 82, 4], [12, 81, 4]], [[0, 79, 4], [4, 76, 4], [8, 81, 7]]];
