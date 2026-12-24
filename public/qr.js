// Pembuat QR ringkas: mode byte, versi 3, koreksi L, mask 0 (maks. 53 karakter).
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.makeQR = f(); })(typeof self !== 'undefined' ? self : this, () => text => {
  const N = 29, bytes = [...new TextEncoder().encode(text)];
  if (bytes.length > 53) return null;
  const bits = []; const put = (v, n) => { while (n--) bits.push((v >> n) & 1); };
  put(4, 4); put(bytes.length, 8); bytes.forEach(b => put(b, 8)); put(0, Math.min(4, 440 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 0; data.length < 55; p ^= 1) data.push(p ? 17 : 236);
  const mul = (a, b) => { let r = 0; for (; b; b >>= 1) { if (b & 1) r ^= a; a = (a << 1) ^ (a & 128 ? 285 : 0); } return r; };
  let gen = [1], root = 1;
  for (let i = 0; i < 15; i++) { const g = [...gen, 0]; gen.forEach((c, k) => (g[k + 1] ^= mul(c, root))); gen = g; root = mul(root, 2); }
  const rem = [...data, ...Array(15).fill(0)];
  for (let i = 0; i < 55; i++) { const c = rem[i]; if (c) gen.forEach((g, k) => (rem[i + k] ^= mul(g, c))); }
  const all = [...data, ...rem.slice(55)];
  const m = Array.from({ length: N }, () => Array(N).fill(null));
  const set = (r, c, v) => { if (r >= 0 && c >= 0 && r < N && c < N) m[r][c] = v ? 1 : 0; };
  for (const [R, C] of [[0, 0], [0, N - 7], [N - 7, 0]]) for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) {
    const d = Math.max(Math.abs(r - 3), Math.abs(c - 3)); set(R + r, C + c, d !== 2 && d !== 4);
  }
  for (let r = -2; r < 3; r++) for (let c = -2; c < 3; c++) set(22 + r, 22 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  for (let i = 8; i < N - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const F = '111011111000100';
  for (let i = 0; i < 15; i++) {
    const v = +F[i];
    if (i < 6) set(8, i, v); else if (i < 8) set(8, i + 1, v); else if (i === 8) set(7, 8, v); else set(14 - i, 8, v);
    if (i < 7) set(N - 1 - i, 8, v); else set(8, N - 15 + i, v);
  }
  set(N - 8, 8, 1);
  let k = 0, up = true;
  for (let c = N - 1; c > 0; c -= 2) {
    if (c === 6) c--;
    for (let i = 0; i < N; i++) { const r = up ? N - 1 - i : i; for (const x of [c, c - 1]) if (m[r][x] === null) {
      const b = k < 560 ? (all[k >> 3] >> (7 - (k & 7))) & 1 : 0; k++; m[r][x] = b ^ ((r + x) % 2 === 0 ? 1 : 0); } }
    up = !up;
  }
  return m;
});
