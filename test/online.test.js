// Menjalankan server sungguhan dan berbicara lewat WebSocket mentah.
const test = require('node:test'), A = require('node:assert'), net = require('net'), { spawn } = require('child_process'), path = require('path');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function serve(env, port) {
  const p = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, RENDER: '', ONLINE: '', ...env, PORT: port }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { p.stdout.once('data', r); p.once('exit', () => j(Error('server mati'))); }); return p;
}
const client = (port, origin = 'http://localhost:' + port) => new Promise((ok, no) => {
  const s = net.connect(port, 'localhost'), c = { msgs: [], closed: false, close: () => s.destroy() }; let buf = Buffer.alloc(0), up = false;
  s.on('connect', () => s.write(`GET / HTTP/1.1\r\nHost: localhost:${port}\r\nOrigin: ${origin}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGVzdHRlc3R0ZXN0dGVzdA==\r\nSec-WebSocket-Version: 13\r\n\r\n`));
  s.on('error', () => {}); s.on('close', () => { c.closed = true; if (!up) no(Error('ditolak')); });
  c.send = o => { const d = Buffer.from(JSON.stringify(o)), h = d.length < 126 ? Buffer.from([129, 128 | d.length]) : Buffer.from([129, 254, d.length >> 8, d.length & 255]); s.write(Buffer.concat([h, Buffer.alloc(4), d])); };
  c.last = t => c.msgs.filter(m => m.t === t).at(-1);
  c.wait = async (t, f = () => true) => { for (let i = 0; i < 150; i++) { const m = c.msgs.filter(m => m.t === t && f(m)).at(-1); if (m) return m; await sleep(20); } throw Error('tidak menerima ' + t); };
  s.on('data', d => { buf = Buffer.concat([buf, d]); if (!up) { const i = buf.indexOf('\r\n\r\n'); if (i < 0) return; up = true; buf = buf.subarray(i + 4); ok(c); }
    while (buf.length > 1) { let n = buf[1], o = 2; if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); o = 4; } if (buf.length < o + n) return; if ((buf[0] & 15) === 1) c.msgs.push(JSON.parse(buf.subarray(o, o + n))); buf = buf.subarray(o + n); } });
});
const hi = async (port, token) => { const c = await client(port); c.send({ t: 'hello', token }); await c.wait('hello'); return c; };

test('mode online: meja privat, kode, dan pengaman', async t => {
  const P = 34571, p = await serve({ ONLINE: '1' }, P); t.after(() => p.kill());
  const a = await hi(P), b = await hi(P), h = a.last('hello');
  A.ok(h.online); A.deepStrictEqual([h.urls, h.nets], [[], []], 'alamat internal server tidak boleh bocor');
  a.send({ t: 'create', name: 'A', avatar: 0 }); const st = (await a.wait('up')).state; A.strictEqual(st.code.length, 5); A.strictEqual(st.open, false);
  const c = await hi(P); A.deepStrictEqual(c.last('hello').rooms, []);
  a.send({ t: 'open', v: true }); await b.wait('rooms', m => m.rooms.length === 1); a.send({ t: 'open', v: false }); await b.wait('rooms', m => m === b.last('rooms') && !m.rooms.length);
  b.send({ t: 'join', name: 'B', avatar: 1, code: st.code.toLowerCase() }); A.strictEqual((await b.wait('up')).state.you, 1);
  b.send({ t: 'open', v: true }); await sleep(100); A.strictEqual(b.last('up').state.open, false, 'hanya tuan meja');
  a.close(); await b.wait('up', m => m.state.host === 1); const a2 = await hi(P, h.token); await a2.wait('up', m => m.state.host === 0); // tuan meja kembali
  for (let i = 0; i < 13; i++) c.send({ t: 'join', code: 'ZZZZ' + i, name: 'C' }); await sleep(200); A.ok(c.closed, 'menebak kode diputus');
  const d = await hi(P); for (let i = 0; i < 80; i++) d.send({ t: 'x' }); await sleep(200); A.ok(d.closed, 'banjir pesan diputus');
  await A.rejects(client(P, 'https://situs-lain.example'));
  const r = await fetch(`http://localhost:${P}/`); A.strictEqual(r.headers.get('x-frame-options'), 'DENY'); [a2, b].forEach(x => x.close());
});
test('mode lokal: meja tetap terlihat', async t => {
  const P = 34572, p = await serve({}, P); t.after(() => p.kill());
  const a = await hi(P), b = await hi(P); A.ok(!a.last('hello').online);
  a.send({ t: 'create', name: 'A', avatar: 0 }); await b.wait('rooms', m => m.rooms.length === 1); A.strictEqual(a.last('up').state.code.length, 4); [a, b].forEach(x => x.close());
});
