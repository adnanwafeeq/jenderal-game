const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { randomBytes, randomInt } = require('crypto');
const { exec } = require('child_process');
const { attach } = require('./ws.js'), { Game } = require('./game.js'), bot = require('./bot.js');

const PUB = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
let port = +process.env.PORT || 3030;
// Mode online: server publik (Render mengisi RENDER=true). Tanpa ini, game berjalan untuk jaringan lokal.
const ONLINE = process.env.ONLINE === '1' || process.env.RENDER === 'true';
const MAX_CLIENTS = 400, GRACE = ONLINE ? 300000 : 60000;

// Di server online semua berkas dimuat sekali ke memori, supaya tidak bergantung pada disk yang lambat
const files = new Map();
if (ONLINE) for (const n of fs.readdirSync(PUB)) files.set(path.join(PUB, n), fs.readFileSync(path.join(PUB, n)));
const load = (f, cb) => (files.has(f) ? cb(null, files.get(f)) : fs.readFile(f, cb));

const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(req.url.replace(/^https?:\/\/[^/]*/i, '').split('?')[0]) || '/'; } catch { res.writeHead(400).end(); return; }
  if (p === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok'); return; }
  const f = path.join(PUB, p === '/' ? 'index.html' : p);
  if (!f.startsWith(PUB + path.sep) || !MIME[path.extname(f)]) { res.writeHead(404).end(); return; }
  load(f, (e, d) => e ? res.writeHead(404).end() : res.writeHead(200, { 'Content-Type': MIME[path.extname(f)], 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' }).end(d));
});

function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) for (const a of list) {
    if (a.family !== 'IPv4' || a.internal || a.address.startsWith('169.254.')) continue;
    out.push({ name, ip: a.address, mask: a.netmask, v: /vEthernet|WSL|Hyper-V|VirtualBox|VMware|docker|Tailscale|ZeroTier/i.test(name) ? 1 : 0 });
  }
  // Adaptor virtual tidak bisa dijangkau perangkat lain; pakai hanya bila tidak ada yang lain
  const real = out.filter(a => !a.v);
  return real.length ? real : out;
}

const BOTS = ['Sersan Bima', 'Letnan Sari', 'Kopral Jago', 'Mayor Hasan', 'Kapten Gatot', 'Sersan Wulan', 'Kopral Togar', 'Letnan Harun'];
const MIN = 3, MAX = 8;
const rooms = new Map();
const clients = new Set();
const cleanName = s => String(s || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 14) || 'Prajurit';
// Jeda agar animasi di layar pemain selesai sebelum giliran berikutnya berjalan
const HOLD = { deal: 4300, joker: 2600, capture: 4600, round: 900, finish: 1500, lose: 300, seq: 1100, set: 1100 };
const holdFor = ev => ev.reduce((t, e) => t + (HOLD[e.e] || 0) + (e.e === 'play' ? HOLD[e.kind] || 350 : 0), 0);

class Room {
  constructor() {
    do { this.code = Array.from({ length: ONLINE ? 5 : 4 }, () => 'ABCDEFGHJKLMNPRSTUVWXYZ'[randomInt(23)]).join(''); } while (rooms.has(this.code));
    this.seats = [null, null, null, null];
    this.host = null; this.owner = null; this.open = !ONLINE; this.timer = 30; this.game = null; this.phase = 'lobby'; this.round = 0;
    rooms.set(this.code, this);
  }
  humans() { return this.seats.filter(s => s && !s.bot); }
  fixHost() {
    const h = this.humans();
    if (!h.some(s => s.id === this.host && s.ws)) this.host = (h.find(s => s.ws) || h[0] || {}).id || null;
  }
  join(ws) {
    let i = this.seats.findIndex(s => s && s.id === ws.id);
    if (i < 0) {
      i = this.seats.findIndex(s => s && s.bot && s.was === ws.id); // kembali ke kursi sendiri setelah keluar
      if (i < 0) i = this.seats.findIndex(s => !s);
      if (i < 0) i = this.seats.findIndex(s => s.bot);
      if (i < 0 && this.phase === 'lobby' && this.seats.length < MAX) i = this.seats.push(null) - 1;
      if (i < 0) return false;
      const score = this.seats[i] ? this.seats[i].score : 0;
      this.seats[i] = { id: ws.id, name: ws.name, avatar: ws.avatar, bot: false, score };
    }
    const s = this.seats[i];
    clearTimeout(s.gone); s.ws = ws; ws.room = this;
    clearTimeout(this.dead);
    this.owner = this.owner || ws.id;
    if (this.owner === ws.id) this.host = ws.id; // pembuat meja yang sempat terputus tetap tuan meja
    this.fixHost();
    if (this.game && this.game.turn === i) this.schedule([]);
    this.push([{ e: 'join', seat: i }]);
    pushRooms();
    return true;
  }
  drop(ws, leave) {
    const i = this.seats.findIndex(s => s && s.ws === ws);
    ws.room = null;
    if (i < 0) return;
    const s = this.seats[i]; s.ws = null;
    const remove = () => {
      const i = this.seats.indexOf(s); // kursi bisa bergeser saat ukuran meja diubah
      if (i < 0 || s.ws) return;
      this.seats[i] = this.phase === 'lobby' ? null : { ...s, id: 'bot' + i, was: s.id, bot: true, away: false, gone: null };
      this.fixHost(); this.push([{ e: 'leave', name: s.name, bot: this.phase !== 'lobby' }]);
      this.checkEmpty(); pushRooms();
      if (!this.humans().length) this.close();
    };
    if (leave && this.owner === s.id) this.owner = 'pergi';
    // Di HP, membuka aplikasi lain untuk mengirim tautan bisa memutus koneksi sebentar
    if (leave) remove(); else s.gone = setTimeout(remove, this.phase === 'lobby' ? GRACE : 180000);
    if (!rooms.has(this.code)) return;
    this.fixHost();
    if (this.game && this.game.turn === i) this.schedule([]);
    this.push([]); pushRooms();
  }
  close() { clearTimeout(this.tm); this.seats.forEach(s => s && clearTimeout(s.gone)); rooms.delete(this.code); pushRooms(); }
  resize(n) {
    const h = this.humans();
    if (n < Math.max(MIN, h.length) || n > MAX) return;
    this.seats = Array.from({ length: n }, (_, i) => h[i] || null);
    this.push([]); pushRooms();
  }
  // Pemain kembali ke lobi meja; selama ronde berjalan bot memainkan kartunya
  exit(i) {
    const s = this.seats[i];
    if (this.phase === 'lobby' || s.away) return;
    if (this.phase === 'end' && s.id === this.host) return this.toLobby();
    s.away = true;
    if (this.checkEmpty()) return;
    if (this.game.turn === i) this.schedule([]);
    this.push([{ e: 'away', seat: i, name: s.name }]);
  }
  back(i) {
    const s = this.seats[i];
    if (this.phase === 'lobby' || !s.away) return;
    s.away = false;
    if (this.game.turn === i) this.schedule([]);
    this.push([{ e: 'back', seat: i }]);
  }
  // Tidak ada lagi manusia yang bermain: ronde dihentikan
  checkEmpty() {
    const h = this.humans();
    if (this.phase === 'lobby' || !h.length || !h.every(s => s.away)) return false;
    this.toLobby(); return true;
  }
  toLobby(events = []) {
    clearTimeout(this.tm); this.game = null; this.phase = 'lobby';
    this.seats = this.seats.map(s => (s && s.bot ? null : s));
    this.humans().forEach(s => (s.away = false));
    this.push(events); pushRooms();
  }
  start() {
    const used = new Set(this.seats.filter(Boolean).map(s => s.name));
    this.seats = this.seats.map((s, i) => {
      if (s) return s;
      const free = BOTS.map((n, k) => [n, k]).filter(([n]) => !used.has(n));
      const [name, k] = free[randomInt(free.length)]; used.add(name);
      return { id: 'bot' + i, name, avatar: k, bot: true, score: 0 };
    });
    this.humans().forEach(s => (s.away = false));
    this.game = new Game(null, this.seats.length); this.phase = 'play'; this.round++;
    this.emit([{ e: 'deal', starter: this.game.turn }]); pushRooms();
  }
  act(seat, cards) {
    const r = cards ? this.game.play(seat, cards) : this.game.pass(seat);
    if (r.error) return r.error;
    if (this.game.over) { this.phase = 'end'; this.game.rank.forEach((k, i) => (this.seats[i].score += this.game.n - k)); }
    this.emit(r.events);
  }
  emit(ev) { this.schedule(ev); this.push(ev); }
  schedule(ev) {
    clearTimeout(this.tm); this.deadline = 0;
    const g = this.game;
    if (!g || g.over) return;
    const s = this.seats[g.turn], hold = holdFor(ev);
    // Kalau semua pemain manusia sudah selesai, bot menuntaskan ronde lebih cepat
    const watched = this.seats.some((x, i) => x.ws && !x.away && g.active(i));
    if (s.bot || !s.ws || s.away) this.tm = setTimeout(() => this.auto(true), hold + (watched ? (!s.bot && !s.away ? 4000 : bot.choose(g, g.turn) ? 800 + randomInt(1100) : 250 + randomInt(450)) : 250));
    else if (this.timer) { this.deadline = Date.now() + hold + this.timer * 1000; this.total = this.timer * 1000; this.tm = setTimeout(() => this.auto(false), hold + this.timer * 1000 + 400); }
  }
  auto(smart) {
    const g = this.game, t = g.turn;
    const m = smart || !g.top ? bot.choose(g, t) : null;
    const err = this.act(t, m);
    if (err) { console.error('Langkah otomatis gagal:', err); this.act(t, null); }
  }
  view(i) {
    const g = this.game, away = !!this.seats[i].away;
    return {
      code: this.code, phase: away ? 'lobby' : this.phase, running: away && this.phase === 'play', you: i, host: this.seats.findIndex(s => s && s.id === this.host), open: this.open, timer: this.timer, round: this.round,
      seats: this.seats.map((s, k) => s && {
        name: s.name, avatar: s.avatar, bot: s.bot, on: s.bot || !!s.ws, away: !!s.away, score: s.score,
        count: g ? g.hands[k].length : 0, rank: g ? g.rank[k] : null, captured: g ? g.captured[k] : false
      }),
      hand: g ? g.hands[i] : [], turn: g ? g.turn : -1, first: g ? g.first : false,
      top: g ? g.top : null, passed: g ? [...g.passed] : [], pile: g ? g.pile : [],
      left: this.deadline ? this.deadline - Date.now() : 0, total: this.total || 0
    };
  }
  push(events) { this.seats.forEach((s, i) => s && s.ws && s.ws.send({ t: 'up', events: s.away ? events.filter(e => e.e === 'leave' || e.e === 'join') : events, state: this.view(i) })); }
}

const roomList = () => [...rooms.values()].filter(r => r.open).map(r => ({
  code: r.code, host: (r.seats.find(s => s && s.id === r.host) || {}).name || '-', humans: r.humans().length, size: r.seats.length, playing: r.phase === 'play',
  full: r.humans().length >= (r.phase === 'lobby' ? MAX : r.seats.length)
}));
function pushRooms() { const rs = roomList(); clients.forEach(w => { if (w.id && !w.room) w.send({ t: 'rooms', rooms: rs }); }); }

attach(server, ws => {
  if (clients.size >= MAX_CLIENTS) return ws.end();
  clients.add(ws);
  let budget = 60, misses = 0;
  const refill = setInterval(() => { budget = Math.min(60, budget + 20); }, 2000);
  ws.on('close', () => { clearInterval(refill); clients.delete(ws); if (ws.room) ws.room.drop(ws, false); });
  ws.on('message', txt => {
    if (--budget < 0) return ws.end();
    let m; try { m = JSON.parse(txt); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const room = ws.room, fail = msg => ws.send({ t: 'err', msg });
    if (m.t === 'hello') {
      if (ws.id) return;
      const tok = typeof m.token === 'string' && /^[a-f0-9]{32}$/.test(m.token) ? m.token : null;
      const old = tok && [...clients].find(w => w !== ws && w.id === tok);
      ws.id = tok && !(old && m.soft) ? tok : randomBytes(16).toString('hex');
      if (old && ws.id === tok) { if (old.room) old.room.drop(old, false); old.send({ t: 'replaced' }); old.id = null; }
      const mine = [...rooms.values()].find(r => r.seats.some(s => s && s.id === ws.id));
      ws.send({ t: 'hello', seated: !!mine, token: ws.id, online: ONLINE, urls: ONLINE ? [] : lanAddresses().map(a => `http://${a.ip}:${port}`), nets: ONLINE ? [] : lanAddresses().map(a => ({ ip: a.ip, mask: a.mask })), port, rooms: roomList() });
      if (mine) mine.join(ws);
      return;
    }
    if (!ws.id) return;
    const seat = room ? room.seats.findIndex(s => s && s.ws === ws) : -1;
    const isHost = room && room.host === ws.id;
    if (m.t === 'create' || m.t === 'join') {
      if (room) return;
      ws.name = cleanName(m.name); ws.avatar = Number.isInteger(m.avatar) && m.avatar >= 0 && m.avatar < 8 ? m.avatar : 0;
      if (m.t === 'create' && rooms.size >= 100) return fail('Terlalu banyak meja terbuka.');
      const r = m.t === 'create' ? new Room() : rooms.get(String(m.code || '').toUpperCase());
      if (!r) { if (++misses > 12) return ws.end(); return fail('Meja itu tidak ditemukan. Periksa kodenya.'); }
      if (!r.join(ws)) return fail(r.phase === 'lobby' ? 'Meja itu sudah penuh.' : 'Meja itu penuh dan sedang main. Coba lagi setelah kembali ke lobi.');
    } else if (!room) return;
    else if (m.t === 'leave') { room.drop(ws, true); ws.send({ t: 'left', rooms: roomList() }); }
    else if (m.t === 'timer' && isHost && [0, 15, 30, 60].includes(m.v)) { room.timer = m.v; room.push([]); }
    else if (m.t === 'size' && isHost && room.phase !== 'play' && Number.isInteger(m.v)) { if (room.phase === 'end') room.toLobby(); room.resize(m.v); }
    else if (m.t === 'open' && isHost && typeof m.v === 'boolean') { room.open = m.v; room.push([]); pushRooms(); }
    else if (m.t === 'exit') room.exit(seat);
    else if (m.t === 'back') room.back(seat);
    else if (m.t === 'stop' && isHost && room.phase === 'play') room.toLobby([{ e: 'stop', name: room.seats[seat].name }]);
    else if (m.t === 'start' && isHost && room.phase !== 'play') room.start();
    else if ((m.t === 'play' || m.t === 'pass') && room.phase === 'play' && !room.seats[seat].away) {
      const err = room.act(seat, m.t === 'play' ? (Array.isArray(m.cards) ? m.cards : []) : null);
      if (err) fail(err);
    } else if (m.t === 'emote' && Number.isInteger(m.i) && m.i >= 0 && m.i < 8) {
      if (Date.now() - (ws.lastEmote || 0) < 900) return;
      ws.lastEmote = Date.now();
      room.seats.forEach(s => s && s.ws && s.ws.send({ t: 'emote', seat, i: m.i }));
    }
  });
});

let tries = 0;
server.on('error', e => {
  if (e.code === 'EADDRINUSE' && !ONLINE && tries++ < 10) { port++; server.listen(port, '0.0.0.0'); }
  else { console.error('Server gagal berjalan:', e.message); process.exit(1); }
});
server.on('listening', () => {
  if (ONLINE) return console.log('Jenderal mode online, port ' + port);
  console.log('\n  JENDERAL sudah berjalan.\n\n  Di komputer ini :  http://localhost:' + port);
  lanAddresses().forEach(a => console.log('  Perangkat lain  :  http://' + a.ip + ':' + port + '   (' + a.name + ')'));
  console.log('\n  Semua perangkat harus di jaringan yang sama. Tutup jendela ini untuk mematikan game.\n');
  if (process.argv.includes('--open')) exec((process.platform === 'win32' ? 'start "" ' : process.platform === 'darwin' ? 'open ' : 'xdg-open ') + 'http://localhost:' + port);
});
server.listen(port, '0.0.0.0');
