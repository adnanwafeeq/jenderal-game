// Server WebSocket kecil (RFC 6455) supaya game tidak butuh "npm install".
const crypto = require('crypto');
const { ServerResponse } = require('http');
const { EventEmitter } = require('events');
const MAX = 16 * 1024;

class Socket extends EventEmitter {
  constructor(s) {
    super();
    this.s = s; this.buf = Buffer.alloc(0); this.parts = []; this.open = true; this.alive = true;
    s.setNoDelay(true); s.setTimeout(0);
    s.on('data', d => { this.buf = Buffer.concat([this.buf, d]); this.read(); });
    s.on('error', () => this.end()); s.on('close', () => this.end()); s.on('end', () => this.end());
  }
  end() { if (!this.open) return; this.open = false; this.s.destroy(); this.emit('close'); }
  read() {
    while (this.open && this.buf.length >= 2) {
      const b = this.buf, fin = b[0] & 128, op = b[0] & 15;
      let len = b[1] & 127, o = 2;
      if (!(b[1] & 128) || len === 127) return this.end();
      if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); o = 4; }
      if (len > MAX) return this.end();
      if (b.length < o + 4 + len) return;
      const mask = b.subarray(o, o + 4), data = Buffer.from(b.subarray(o + 4, o + 4 + len));
      for (let i = 0; i < len; i++) data[i] ^= mask[i & 3];
      this.buf = b.subarray(o + 4 + len);
      this.alive = true;
      if (op === 8) return this.end();
      if (op === 9) this.frame(10, data);
      else if (op < 3) {
        this.parts.push(data);
        if (this.parts.reduce((n, p) => n + p.length, 0) > MAX) return this.end();
        if (fin) { const t = Buffer.concat(this.parts).toString(); this.parts = []; this.emit('message', t); }
      }
    }
  }
  frame(op, data) {
    if (!this.open) return;
    const n = data.length;
    const h = n < 126 ? Buffer.from([128 | op, n]) : n < 65536 ? Buffer.from([128 | op, 126, n >> 8, n & 255]) : null;
    if (h) this.s.write(Buffer.concat([h, data]));
  }
  send(obj) { this.frame(1, Buffer.from(JSON.stringify(obj))); }
  ping() { if (!this.alive) return this.end(); this.alive = false; this.frame(9, Buffer.alloc(0)); }
}

function attach(server, onConnect) {
  const all = new Set();
  server.on('upgrade', (req, s) => {
    s.on('error', () => {});
    // Proxy atau pemeriksa kesehatan bisa menawarkan protokol lain (misalnya h2c): jawab sebagai HTTP biasa
    if (!/^websocket$/i.test(req.headers.upgrade || '')) {
      const res = new ServerResponse(req);
      res.shouldKeepAlive = false; res.assignSocket(s); res.on('finish', () => s.end());
      return server.emit('request', req, res);
    }
    const key = req.headers['sec-websocket-key'];
    let same = false;
    try { same = new URL(req.headers.origin).host === req.headers.host; } catch {}
    if (!key || !same) return s.destroy();
    const acc = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
    const w = new Socket(s); all.add(w); w.on('close', () => all.delete(w));
    onConnect(w);
  });
  setInterval(() => all.forEach(w => w.ping()), 10000).unref();
  return all;
}
module.exports = { attach };
