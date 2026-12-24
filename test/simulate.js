// Dipakai sim-*.test.js; node --test menjalankan tiap berkas secara paralel.
const test = require('node:test'), A = require('node:assert');
const { Game } = require('../game.js'), { choose } = require('../bot.js');
module.exports = total => test('permainan bot selesai dengan peringkat lengkap', () => {
  let caps = 0, moves = 0;
  for (let n = 0, players; n < total; n++) {
    players = 3 + n % 6; const g = new Game(null, players); let k = 0, laid = 0;
    const sz = g.hands.map(h => h.length); A.ok(sz.length === players && sz.reduce((a, b) => a + b) === 54 && Math.max(...sz) - Math.min(...sz) <= 1);
    while (!g.over) {
      A.ok(++k < 1500, 'macet'); const s = g.turn; A.ok(g.active(s));
      const m = choose(g, s), r = m ? g.play(s, m) : g.pass(s);
      A.ok(!r.error, r.error); laid += m ? m.length : 0; A.strictEqual(g.pile.reduce((a, p) => a + p.cards.length, 0), laid);
      if (r.events.some(e => e.e === 'capture')) caps++;
    }
    moves += k; A.deepStrictEqual([...g.rank].sort(), g.rank.map((_, i) => i + 1));
  }
  console.log('rata-rata langkah', (moves / total).toFixed(1), '| penangkapan', caps);
});
