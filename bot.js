// Lawan komputer. Hanya memakai informasi yang juga terlihat pemain lain.
const R = require('./public/rules.js');

// Perkiraan jumlah giliran untuk menghabiskan kartu (makin kecil makin baik)
function burden(hand) {
  let left = [...hand].sort((a, b) => a - b), total = 0;
  for (let s = 0; s < 4; s++) {
    let run = [];
    const flush = () => { if (run.length >= 3) { total += 1; left = left.filter(c => !run.includes(c)); } run = []; };
    for (const c of left.filter(c => R.suit(c) === s)) { if (run.length && c !== run[run.length - 1] + 4) flush(); run.push(c); }
    flush();
  }
  const by = {};
  left.forEach(c => (by[R.rank(c)] = by[R.rank(c)] || []).push(c));
  const trips = Object.keys(by).map(Number).filter(r => by[r].length === 3);
  for (const r of trips.sort((a, b) => b - a)) {
    if (!by[r]) continue;
    total += 1; delete by[r];
    const p = Object.keys(by).map(Number).find(x => x < r && by[x].length === 2);
    if (p !== undefined) delete by[p];
  }
  for (const [r, g] of Object.entries(by)) total += g.length * (r >= 13 ? 0.35 : r == R.TWO ? 0.55 : 1.25 - r * 0.045);
  return total;
}

function choose(g, seat) {
  const hand = g.hands[seat];
  const moves = R.legalMoves(hand, g.top, g.first);
  if (!moves.length) return null;
  const quad = moves.find(m => R.classify(m).kind === 'quad');
  if (quad) return quad;
  const out = moves.find(m => m.length === hand.length);
  if (out) return out;
  const known = new Set([...g.seen, ...hand]);
  const jokerSafe = R.RANKS.every((_, r) => [0, 1, 2, 3].some(s => known.has(r * 4 + s)));
  const danger = Math.min(...g.activeSeats().filter(s => s !== seat).map(s => g.hands[s].length)) <= 3;
  const base = burden(hand);
  let best = null, score = -1e9;
  for (const m of moves) {
    const c = R.classify(m), rest = hand.filter(x => !m.includes(x));
    let v = (base - burden(rest)) * 10;
    if (c.kind === 'joker') v -= jokerSafe ? (danger ? 0 : 5) : 60;
    else {
      v -= c.rank * (g.top ? 0.25 : danger ? 0.1 : 0.7);
      if (c.kind === 'single' && c.rank === R.TWO && !danger && hand.length > 5) v -= 5;
    }
    if (!g.top) v += m.length * 1.5;
    if (v > score) { score = v; best = m; }
  }
  if (g.top && score < (danger ? -8 : -1)) return null;
  return best;
}
module.exports = { choose, burden };
