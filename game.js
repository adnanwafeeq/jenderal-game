// Mesin permainan: murni logika, tanpa jaringan.
const { randomInt } = require('crypto');
const R = require('./public/rules.js');

function shuffled() {
  const d = Array.from({ length: 54 }, (_, i) => i);
  for (let i = 53; i > 0; i--) { const j = randomInt(i + 1); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

class Game {
  constructor(hands, players = 4) {
    if (!hands) {
      hands = Array.from({ length: players }, () => []);
      const off = randomInt(players);
      shuffled().forEach((c, i) => hands[(i + off) % players].push(c));
    }
    this.hands = hands.map(h => [...h].sort((a, b) => a - b));
    this.n = this.hands.length;
    this.rank = this.hands.map(() => null);
    this.captured = this.hands.map(() => false);
    this.turn = this.hands.findIndex(h => h.includes(R.OPENER));
    this.first = true;
    this.top = null;      // {kind, rank, suit, len, cards, by}
    this.passed = new Set();
    this.pile = [];       // semua turunan sejak kartu dibagikan; tetap di meja sampai ronde selesai
    this.trick = 0;       // nomor putaran
    this.seen = new Set();
    this.over = false;
  }
  active(s) { return this.rank[s] === null; }
  activeSeats() { return this.hands.map((_, s) => s).filter(s => this.active(s)); }
  next(s) { for (let i = 1; i <= this.n; i++) if (this.active((s + i) % this.n)) return (s + i) % this.n; return -1; }
  bestFree() { for (let r = 1; r <= this.n; r++) if (!this.rank.includes(r)) return r; }
  worstFree() { for (let r = this.n; r >= 1; r--) if (!this.rank.includes(r)) return r; }

  play(seat, cards) {
    if (this.over || seat !== this.turn) return { error: 'Belum giliranmu.' };
    if (!Array.isArray(cards) || !cards.length || !cards.every(c => this.hands[seat].includes(c))) return { error: 'Kartu tidak ada di tanganmu.' };
    const res = R.check(cards, this.top, this.first);
    if (!res.ok) return { error: res.why };
    const ev = [];
    this.first = false;
    this.hands[seat] = this.hands[seat].filter(c => !cards.includes(c));
    cards.forEach(c => this.seen.add(c));
    const combo = res.combo;
    const sorted = combo.kind === 'set'
      ? [...cards].sort((a, b) => (R.rank(b) === combo.rank) - (R.rank(a) === combo.rank) || a - b)
      : [...cards].sort((a, b) => a - b);
    ev.push({ e: 'play', seat, cards: sorted, kind: combo.kind, left: this.hands[seat].length });
    this.pile.push({ seat, cards: sorted, kind: combo.kind, trick: this.trick });

    if (combo.kind === 'quad') {
      const victim = this.top.by, mid = this.active(victim);
      ev.push({ e: 'capture', seat, victim, mid });
      if (mid) {
        this.rank[victim] = this.worstFree();
        this.captured[victim] = true;
        this.hands[victim] = [];
        ev.push({ e: 'lose', seat: victim, rank: this.rank[victim] });
      }
      this.finish(seat, ev);
      if (!this.settle(ev)) this.newRound(this.next(seat), seat, ev);
      return { events: ev };
    }
    this.top = { ...combo, cards: sorted, by: seat };
    this.passed.clear();
    if (!this.hands[seat].length) { this.finish(seat, ev); if (this.settle(ev)) return { events: ev }; }
    this.turn = this.next(seat);
    return { events: ev };
  }

  pass(seat) {
    if (this.over || seat !== this.turn) return { error: 'Belum giliranmu.' };
    if (!this.top) return { error: 'Kamu yang membuka putaran, tidak bisa pass.' };
    this.passed.add(seat);
    const ev = [{ e: 'pass', seat }];
    const by = this.top.by;
    if (this.activeSeats().every(s => s === by || this.passed.has(s))) this.newRound(this.active(by) ? by : this.next(by), by, ev);
    else this.turn = this.next(seat);
    return { events: ev };
  }

  finish(seat, ev) {
    this.rank[seat] = this.bestFree();
    this.hands[seat] = [];
    ev.push({ e: 'finish', seat, rank: this.rank[seat] });
  }
  settle(ev) {
    const a = this.activeSeats();
    if (a.length > 1) return false;
    if (a.length) this.rank[a[0]] = this.bestFree();
    this.over = true; this.turn = -1;
    ev.push({ e: 'over', ranks: [...this.rank] });
    return true;
  }
  newRound(leader, from, ev) {
    this.top = null; this.passed.clear(); this.trick++;
    this.turn = leader;
    ev.push({ e: 'round', leader, from });
  }
}
module.exports = { Game };
