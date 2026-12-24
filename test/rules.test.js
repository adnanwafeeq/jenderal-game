const test = require('node:test'), A = require('node:assert');
const R = require('../public/rules.js'), { Game } = require('../game.js');
const c = s => s === 'JH' ? 52 : s === 'JM' ? 53 : R.RANKS.indexOf(s.slice(0, -1)) * 4 + 'CDSL'.indexOf(s.slice(-1));
const cs = s => s.split(' ').map(c);
const ok = (a, top) => R.check(cs(a), top ? R.classify(cs(top)) : null, false).ok;
const run = (g, steps) => { let ev; for (const [s, m] of steps) { const r = m ? g.play(s, cs(m)) : g.pass(s); A.ok(!r.error, `${s} ${m}: ${r.error}`); ev = r.events; } return ev; };

test('kartu satuan dan kartu 2', () => {
  A.ok(ok('5C', '3C')); A.ok(!ok('5D', '3C')); A.ok(!ok('3C', '5C'));
  A.ok(ok('2S', '2D')); A.ok(ok('2L', '2S')); A.ok(!ok('2C', '2D')); A.ok(!ok('2S', 'JD'));
});
test('joker sesuai warna', () => {
  A.ok(ok('JH', '5C')); A.ok(ok('JH', '2S')); A.ok(!ok('JH', '5D')); A.ok(ok('JM', '2L')); A.ok(!ok('JM', '4S')); A.ok(ok('JM'));
});
test('susunan dan kartu jadi', () => {
  A.ok(ok('4C 5C 6C')); A.ok(!ok('4C 5C')); A.ok(!ok('4C 5D 6C')); A.ok(!ok('AC 2C 3C'));
  A.ok(ok('5L 6L 7L', '4C 5C 6C')); A.ok(!ok('5L 6L 7L 8L', '4C 5C 6C')); A.ok(!ok('4C 5C 6C', '3C'));
  A.ok(ok('7C 7D 7L 3C 3S')); A.ok(!ok('7C 7D 7L 9C 9S')); A.ok(ok('8C 8D 8L', '7C 7D 7L 3C 3S'));
  A.ok(!ok('10C 10D 10S 10L')); A.ok(ok('10C 10D 10S 10L', 'JM')); A.ok(!ok('10C 10D 10S 10L', '5C'));
});
test('contoh putaran 1 dan 2 dari panduan', () => {
  const g = new Game([cs('3C JC 7D 2S 4L'), cs('5C QC 9D 2L 4S'), cs('8C KC 4D JD 5L'), cs('9C 2D 6L 6S')]);
  A.ok(g.play(0, cs('JC')).error); A.ok(g.pass(0).error);
  let ev = run(g, [[0, '3C'], [1, '5C'], [2, '8C'], [3, '9C'], [0, 'JC'], [1, 'QC'], [2, 'KC'], [3], [0], [1]]);
  A.deepStrictEqual(ev.at(-1), { e: 'round', leader: 2, from: 2 });
  ev = run(g, [[2, '4D'], [3], [0, '7D'], [1, '9D'], [2, 'JD'], [3, '2D'], [0, '2S'], [1, '2L'], [2], [3], [0]]);
  A.strictEqual(ev.at(-1).leader, 1);
});
test('joker ditangkap di tengah', () => {
  const g = new Game([cs('3C JM 5D'), cs('10C 10D 10S 10L 4C'), cs('6C 8C'), cs('9C QC')]);
  run(g, [[0, '3C'], [1], [2], [3], [0, 'JM'], [1, '10C 10D 10S 10L']]);
  A.deepStrictEqual(g.rank, [4, 1, null, null]); A.strictEqual(g.turn, 2); A.ok(g.captured[0]);
});
test('joker ditangkap di akhir', () => {
  const g = new Game([cs('3C JM'), cs('10C 10D 10S 10L 4C'), cs('6C 8C'), cs('9C QC')]);
  run(g, [[0, '3C'], [1], [2], [3], [0, 'JM'], [1, '10C 10D 10S 10L']]);
  A.deepStrictEqual(g.rank, [1, 2, null, null]); A.ok(!g.captured[0]);
});
test('waris ke pemain berikutnya bila pemenang putaran sudah habis', () => {
  const g = new Game([cs('3C'), cs('4D 5D'), cs('6D 8D'), cs('9D QD')]);
  run(g, [[0, '3C'], [1], [2], [3]]);
  A.strictEqual(g.turn, 1); A.strictEqual(g.top, null);
});
