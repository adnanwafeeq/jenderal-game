// Aturan Jenderal — dipakai bersama oleh server dan browser.
// Kartu: id 0..51 => angka = floor(id/4) (0='3' ... 12='2'), bunga = id%4 (0♣ 1♦ 2♠ 3♥). 52 = Joker hitam, 53 = Joker merah.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Rules = make();
})(typeof self !== 'undefined' ? self : this, function () {
  const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
  const SUITS = ['Clover', 'Diamond', 'Sekop', 'Love'];
  const TWO = 12, BLACK = 52, RED = 53, OPENER = 0;
  const isJoker = c => c >= 52;
  const rank = c => (isJoker(c) ? 13 : c >> 2);
  const suit = c => (isJoker(c) ? -1 : c & 3);
  // 0 = hitam (♣ ♠), 1 = merah (♦ ♥)
  const color = c => (isJoker(c) ? c - 52 : c & 1);

  function classify(cards) {
    const n = cards.length;
    if (!n || new Set(cards).size !== n) return null;
    if (n === 1) {
      const c = cards[0];
      return isJoker(c) ? { kind: 'joker', color: color(c), len: 1 } : { kind: 'single', rank: rank(c), suit: suit(c), len: 1 };
    }
    if (n < 3 || cards.some(isJoker)) return null;
    const s = [...cards].sort((a, b) => a - b);
    const groups = {};
    s.forEach(c => (groups[rank(c)] = (groups[rank(c)] || 0) + 1));
    const ks = Object.keys(groups).map(Number);
    if (n === 4 && ks.length === 1) return { kind: 'quad', rank: ks[0], len: 4 };
    if (n === 3 && ks.length === 1) return { kind: 'set', rank: ks[0], len: 3 };
    if (n === 5 && ks.length === 2) {
      const three = ks.find(k => groups[k] === 3), two = ks.find(k => groups[k] === 2);
      if (three === undefined || two === undefined || two > three) return null;
      return { kind: 'set', rank: three, len: 5, follower: two };
    }
    if (s.every((c, i) => !i || (suit(c) === suit(s[0]) && rank(c) === rank(s[i - 1]) + 1)))
      return { kind: 'seq', rank: rank(s[n - 1]), suit: suit(s[0]), len: n };
    return null;
  }

  // top = kombinasi teratas di meja (null saat membuka putaran); first = langkah pertama permainan
  function check(cards, top, first) {
    const c = classify(cards);
    const no = why => ({ ok: false, why, combo: c });
    if (!c) return no('Kombinasi kartu ini tidak sah.');
    if (c.kind === 'quad' && !(top && top.kind === 'joker')) return no('Empat kartu sama hanya untuk menangkap Joker.');
    if (first && !cards.includes(OPENER)) return no('Pembukaan wajib memakai 3 Clover.');
    if (!top) return { ok: true, combo: c };
    if (top.kind === 'joker') return c.kind === 'quad' ? { ok: true, combo: c } : no('Joker hanya bisa ditangkap dengan empat kartu sama.');
    if (top.kind === 'single') {
      if (c.kind === 'joker') return c.color === (top.suit & 1) ? { ok: true, combo: c } : no('Warna Joker tidak cocok dengan bunga di meja.');
      if (c.kind !== 'single') return no('Kombinasi hanya boleh turun saat membuka putaran.');
      if (c.rank === TWO && top.rank === TWO) return c.suit > top.suit ? { ok: true, combo: c } : no('Bunga kartu 2 ini lebih rendah.');
      if (c.suit !== top.suit) return no('Harus bunga yang sama: ' + SUITS[top.suit] + '.');
      return c.rank > top.rank ? { ok: true, combo: c } : no('Angkanya harus lebih tinggi.');
    }
    if (c.kind !== top.kind) return no(top.kind === 'seq' ? 'Harus dilawan dengan susunan.' : 'Harus dilawan dengan kartu jadi.');
    if (top.kind === 'seq' && c.len !== top.len) return no('Susunan harus ' + top.len + ' kartu.');
    return c.rank > top.rank ? { ok: true, combo: c } : no('Kombinasinya harus lebih tinggi.');
  }

  function candidates(hand) {
    const out = hand.map(c => [c]), has = new Set(hand), by = {};
    hand.forEach(c => { if (!isJoker(c)) (by[rank(c)] = by[rank(c)] || []).push(c); });
    for (const c of hand) {
      if (isJoker(c)) continue;
      const run = [c];
      for (let x = c + 4; x < 52 && has.has(x); x += 4) { run.push(x); if (run.length >= 3) out.push([...run]); }
    }
    const pairs = [];
    for (const g of Object.values(by)) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) pairs.push([g[i], g[j]]);
    for (const g of Object.values(by)) {
      if (g.length === 4) out.push([...g]);
      if (g.length < 3) continue;
      const trips = g.length === 3 ? [g] : g.map(x => g.filter(y => y !== x));
      for (const t of trips) {
        out.push([...t]);
        for (const p of pairs) if (rank(p[0]) < rank(t[0])) out.push([...t, ...p]);
      }
    }
    return out;
  }
  const legalMoves = (hand, top, first) => candidates(hand).filter(m => check(m, top, first).ok);

  return { RANKS, SUITS, TWO, BLACK, RED, OPENER, isJoker, rank, suit, color, classify, check, legalMoves };
});
