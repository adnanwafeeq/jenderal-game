// Pemeriksa kesehatan server hosting bisa mengirim permintaan dalam beberapa bentuk; semuanya harus dijawab 200.
const test = require('node:test'), A = require('node:assert'), net = require('net'), { spawn } = require('child_process'), path = require('path');
const P = 34573;
const raw = q => new Promise(done => {
  const s = net.connect(P, 'localhost', () => s.write(q)); let d = '';
  s.on('data', x => (d += x)); s.on('error', () => {}); s.on('close', () => done(d)); s.setTimeout(3000, () => s.destroy());
});
const ask = (line, extra = 'Connection: close\r\n') => raw(line + ' HTTP/1.1\r\nHost: x\r\n' + extra + '\r\n');

test('pemeriksaan kesehatan dijawab untuk semua bentuk permintaan', async t => {
  const p = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, ONLINE: '1', PORT: P }, stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => p.kill());
  await new Promise(r => p.stdout.once('data', r));
  for (const url of ['/healthz', '/']) {
    A.match(await ask('GET ' + url), /^HTTP\/1\.1 200 /);
    A.match(await ask('HEAD ' + url), /^HTTP\/1\.1 200 /);
    A.match(await ask('GET http://x:10000' + url), /^HTTP\/1\.1 200 /, 'alamat lengkap');
    A.match(await ask('GET ' + url, 'Connection: Upgrade, HTTP2-Settings\r\nUpgrade: h2c\r\nHTTP2-Settings: AAMAAABkAAQAAP__\r\n'), /^HTTP\/1\.1 200 /, 'tawaran h2c');
  }
  A.match(await ask('GET /../server.js'), / 404 /);
});
