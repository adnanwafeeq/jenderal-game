const test = require('node:test'), A = require('node:assert'), { execSync } = require('child_process'), path = require('path'), fs = require('fs');
const makeQR = require('../public/qr.js');
// Dibandingkan dengan pustaka qrcode-terminal bawaan npm (bila ada)
let lib; try { lib = path.join(execSync('npm root -g').toString().trim(), 'npm/node_modules/qrcode-terminal/vendor/QRCode'); } catch {}
test('QR sama persis dengan pustaka acuan', { skip: !(lib && fs.existsSync(lib)) }, () => {
  const Q = require(lib), EC = require(path.join(lib, 'QRErrorCorrectLevel'));
  for (const s of ['http://192.168.1.10:3030/?m=DFUK', 'http://192.168.100.100:3030/?m=ABCD']) {
    const q = new Q(3, EC.L); q.addData(s); q.makeImpl(false, 0);
    A.deepStrictEqual(makeQR(s), q.modules.map(r => r.map(v => (v ? 1 : 0))));
  }
});
