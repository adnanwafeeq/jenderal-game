(() => {
const $ = id => document.getElementById(id), el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const txt = (t, c, s) => { const e = el(t, c); e.textContent = s; return e; };
const store = { get: (k, d) => { try { const v = localStorage.getItem('jd_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('jd_' + k, JSON.stringify(v)); } catch {} } };
const title = r => { const n = S.seats.length; return r === 1 ? 'Jenderal' : r === n ? 'Prajurit' : (n < 5 ? ['Kolonel', 'Kapten'] : ['Kolonel', 'Mayor', 'Kapten', 'Letnan', 'Sersan', 'Kopral'])[r - 2]; };
const SAY = ['Siap, laksanakan!', 'Gas terus!', 'Mantap!', 'Waduh…', 'Awas Joker!', 'Cepat dong!', 'Hampir saja!', 'Hormat, Jenderal!'];
let ws, S = null, screen = 'home', urls = [], sel = new Set(), byRank = store.get('byrank', false), snd = null, dealing = false, deadline = 0, hintI = 0, gen = 0;
const queue = []; let busy = false;
const cfg = { vm: store.get('vm', .6), vs: store.get('vs', .9), low: store.get('low', matchMedia('(prefers-reduced-motion: reduce)').matches), auto: store.get('auto', false) };
let cancel, cancelled = new Promise(r => (cancel = r));
const wait = ms => Promise.race([cancelled, new Promise(r => setTimeout(r, document.hidden || queue.length > 4 ? 0 : ms))]);
// Hentikan animasi yang sedang berjalan supaya pindah layar terasa langsung
function abort() { gen++; cancel(); cancelled = new Promise(r => (cancel = r)); }
function toLobby() { abort(); send({ t: 'exit' }); }
const sfx = (n, x, pan) => snd && snd.play(n, x, pan);
// Arah suara mengikuti letak pemain di layar
const panOf = s => (S && L.seat && rel(s) ? (L.seat[rel(s)].x / L.W * 2 - 1) * .75 : 0);
let streak = 0; // berapa kali beruntun kartu diadu dalam satu putaran
const warned = new Set();
const send = o => ws && ws.readyState === 1 && ws.send(JSON.stringify(o));

// ---------- suara
function wake() {
  try { if (!snd) { snd = new Sound(); snd.setVolumes(cfg.vm, cfg.vs); snd.start(); music(); } if (snd.c.state !== 'running') snd.c.resume(); } catch (e) { console.warn('Audio tidak tersedia', e); }
}
addEventListener('pointerdown', wake); addEventListener('keydown', wake);
document.addEventListener('visibilitychange', () => { if (snd) document.hidden ? snd.c.suspend() : snd.c.resume(); });
function music() {
  if (!snd) return;
  let l = 0;
  if (S && S.phase === 'end') l = 4; else if (S && S.phase === 'play') l = S.top && S.top.kind === 'joker' ? 3 : S.seats.some(s => s.rank === null && s.count <= 4) ? 2 : 1;
  snd.setLevel(l);
}

// ---------- sambungan
let tries = 0;
function connect() {
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  let own = null; try { own = sessionStorage.getItem('jd_tok'); } catch {}
  ws.onopen = () => { tries = 0; send({ t: 'hello', token: own || store.get('tok', null), soft: !own }); };
  ws.onmessage = e => { const m = JSON.parse(e.data); ({ hello, rooms: m => rooms(m.rooms), up: m => { queue.push(m); pump(); }, err: m => { toast(m.msg); if (/tidak ditemukan/.test(m.msg)) badInvite(); sfx('error'); }, emote: m => S && say(m.seat, SAY[m.i], 'emote'), left: m => { reset(); rooms(m.rooms); }, replaced: () => { ws.onclose = null; ws.close(); $('lost').hidden = false; $('lost').firstElementChild.textContent = 'Game ini dibuka di tab lain. Muat ulang halaman untuk bermain di sini.'; } }[m.t] || (() => {}))(m); };
  ws.onclose = () => { $('lost').hidden = false; setTimeout(connect, Math.min(4000, 500 * ++tries)); };
}
function reset() { document.querySelectorAll('dialog[open]').forEach(d => d.close()); abort(); queue.length = 0; S = null; dealing = false; $('result').hidden = true; clearPile(); $('fly').innerHTML = ''; hand.clear(); go('home'); }
let online = false, net = { nets: [], port: 3030 };
function hello(m) {
  try { sessionStorage.setItem('jd_tok', m.token); } catch {} store.set('tok', m.token);
  $('lost').hidden = true; urls = m.urls; online = !!m.online; $('opennet').hidden = $('helpnet').hidden = online; $('openlbl').textContent = online ? 'Meja terbuka' : 'Meja di jaringan ini'; net = { nets: m.nets || [], port: m.port }; rooms(m.rooms);
  if (!m.seated) { if (S) toast('Meja sebelumnya sudah ditutup.'); reset(); }
}
function toast(s, info) { const t = $('toast'); t.textContent = s; t.classList.toggle('info', !!info); t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); }
function go(s) { if (screen !== s) { screen = s; document.body.dataset.screen = s; } FX.home(s !== 'play'); if (s !== 'play') { FX.heat(0); FX.lampTo(0, .12); FX.lamp(1); FX.danger(0); } music(); }

// ---------- beranda
document.querySelectorAll('.logo').forEach((l, i) => (l.innerHTML = Art.logo(i)));
let avatar = store.get('avatar', Math.random() * 8 | 0);
$('name').value = store.get('name', '');
for (let i = 0; i < 8; i++) {
  const b = el('button', '', Art.portrait(i)); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', 'Potret ' + (i + 1)); b.setAttribute('aria-checked', i === avatar);
  b.onclick = () => { avatar = i; store.set('avatar', i); sfx('click'); [...$('avatars').children].forEach((c, k) => c.setAttribute('aria-checked', k === i)); }; $('avatars').append(b);
}
const invited = (new URLSearchParams(location.search).get('m') || '').toUpperCase().slice(0, 5);
if (invited) $('create').textContent = 'Gabung ke meja ' + invited;
const badInvite = () => { if (invited && !enter.failed) { enter.failed = true; $('create').textContent = 'Buat meja baru'; history.replaceState(null, '', '/'); } };
$('codego').onclick = () => { const c = $('codein').value.trim().toUpperCase(); if (c.length < 4) { $('codein').focus(); return toast('Isi kode meja dulu.'); } enter(c); };
$('codein').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('codego').click(); } };
function enter(code) {
  const name = $('name').value.trim(); if (!name) { $('name').focus(); return toast('Isi namamu dulu.'); }
  store.set('name', name); sfx('click'); send(code ? { t: 'join', code, name, avatar } : { t: 'create', name, avatar });
}
$('enlist').onsubmit = e => { e.preventDefault(); enter(invited && !enter.failed ? invited : null); };
function rooms(list) {
  const box = $('rooms'); box.innerHTML = '';
  if (!list.length) return box.append(txt('p', '', online ? 'Belum ada meja terbuka. Buat satu, atau masuk dengan kode.' : 'Belum ada meja. Buat satu, lalu ajak yang lain.'));
  list.forEach(r => { const b = el('button', 'rm'); b.type = 'button'; b.append(txt('b', '', 'Meja ' + r.host), txt('span', '', r.humans + '/' + r.size + (r.playing ? ', sedang main' : ' pemain'))); b.disabled = r.full; b.onclick = () => enter(r.code); box.append(b); });
}

// ---------- lobi
[[0, 'Bebas'], [15, '15 dtk'], [30, '30 dtk'], [60, '60 dtk']].forEach(([v, n]) => { const b = txt('button', '', n); b.dataset.v = v; b.onclick = () => { sfx('click'); send({ t: 'timer', v }); }; $('timer').append(b); });
[3, 4, 5, 6, 7, 8].forEach(v => { const b = txt('button', '', v); b.dataset.v = v; b.onclick = () => { sfx('click'); send({ t: 'size', v }); }; $('size').append(b); });
$('tolobby').onclick = () => { sfx('click'); toLobby(); };
$('back').onclick = () => { sfx('click'); send({ t: 'back' }); }; $('stop').onclick = () => { sfx('click'); send({ t: 'stop' }); };
[[false, 'Pakai kode'], [true, 'Terbuka']].forEach(([v, n]) => { const b = txt('button', '', n); b.dataset.v = v; b.onclick = () => { sfx('click'); send({ t: 'open', v }); }; $('access').append(b); });
$('share').onclick = async () => {
  sfx('click'); const url = $('url').dataset.u;
  try { if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ title: 'Jenderal', text: 'Ayo main Jenderal di mejaku!', url }); else { await navigator.clipboard.writeText(url); toast('Tautan disalin.', true); } } catch (e) { if (e.name !== 'AbortError') toast('Tautan tidak bisa disalin. Salin alamatnya dari lobi.'); }
};
$('start').onclick = $('again').onclick = () => { sfx('click'); send({ t: 'start' }); };
let lobKey = '';
function lobby() {
  const host = S.you === S.host; [...$('access').children].forEach(b => { b.setAttribute('aria-pressed', b.dataset.v === String(S.open)); b.disabled = !host; });
  $('share').hidden = !(window.isSecureContext && navigator.clipboard) || !online; $('how').textContent = online ? 'Pindai, atau kirim tautan ini ke pemain lain:' : 'Pindai, atau ketik alamat ini di browser perangkat lain pada Wi-Fi yang sama:'; $('code').textContent = S.code;
  const key = JSON.stringify(S.seats.map(s => s && [s.name, s.avatar, s.on, s.away, S.running]).concat(S.host));
  if (key !== lobKey) {
    lobKey = key; $('lseats').innerHTML = ''; $('lseats').classList.toggle('many', S.seats.length > 4);
    S.seats.forEach((s, i) => { const li = el('li', s ? 'on' : ''); const f = el('div', 'face', s ? Art.portrait(s.avatar) : ''); li.append(f, txt('span', '', s ? s.name : 'Diisi bot')); const tag = s && (!s.on ? 'terputus' : S.running && !s.away ? 'bermain' : i === S.host ? 'tuan meja' : i === S.you ? 'kamu' : ''); if (tag) li.append(txt('em', '', tag)); $('lseats').append(li); });
  }
  [...$('timer').children].forEach(b => { b.setAttribute('aria-pressed', +b.dataset.v === S.timer); b.disabled = !host || S.running; });
  const hum = S.seats.filter(s => s && !s.bot).length; [...$('size').children].forEach(b => { b.setAttribute('aria-pressed', +b.dataset.v === S.seats.length); b.disabled = !host || S.running || +b.dataset.v < hum; });
  $('running').hidden = !S.running; $('stop').hidden = !host;
  $('start').hidden = !host || S.running; const h = S.seats[S.host]; $('lwait').textContent = S.running ? 'Ronde masih berjalan dan bot memainkan kartumu.' : host ? '' : 'Menunggu ' + (h ? h.name : 'tuan meja') + ' membagikan kartu.';
  const local = !online && isLocal(), base = local ? urls[0] : location.origin;
  const u = base ? base + '/?m=' + S.code : '';
  if ($('url').dataset.u !== u) {
    $('url').dataset.u = u; $('url').textContent = (online ? u : base) || 'Komputer ini belum tersambung ke jaringan.'; $('qr').innerHTML = '';
    const q = u && makeQR(u); $('qr').hidden = !q; if (q) $('qr').innerHTML = `<svg viewBox="0 0 29 29" shape-rendering="crispEdges" role="img" aria-label="Kode QR alamat meja"><path d="${q.map((r, y) => r.map((v, x) => v ? `M${x} ${y}h1v1h-1z` : '').join('')).join('')}"/></svg>`;
    $('alt').textContent = local && urls.length > 1 ? 'Kalau tidak terbuka, coba ' + urls.slice(1, 3).join(' atau ') : '';
  }
}

// ---------- tata letak meja
let L = {};
// Kursi lawan searah jarum jam: kolom kiri (dari bawah), baris atas, kolom kanan
function around(N, port, short, W, H) {
  const m = N - 1, side = m > 5 ? 2 : 1, top = m - side * 2, sx = short ? 80 : Math.max(100, W * .09), cy = L.cy;
  const ys = side === 1 ? [cy] : short ? [cy + 84, cy - 14] : [cy + 100, cy - 90];
  const xs = port ? [[], [W / 2], [W * .3, W * .64], [W * .15, W * .43, W * .71]][top] : [[], [W / 2], [W * .36, W * .64], [W * .27, W * .5, W * .73]][top];
  let l = ys.map(y => ({ x: sx, y, p: 'left' })), r = ys.map(y => ({ x: W - sx, y, p: 'right' })).reverse();
  if (port) { l = [{ x: 56, y: H * .25, p: 'left' }]; r = [{ x: W - 56, y: H * .25 + (H < 720 ? 40 : 20), p: 'right' }]; if (side === 2) { l = [{ x: 54, y: H * .295, p: 'left' }, { x: W * .3, y: H * .175, p: 'left' }]; r = [{ x: W * .68, y: H * .175, p: 'right' }, { x: W - 54, y: H * .295, p: 'right' }]; } }
  return [...l, ...xs.map(x => ({ x, y: port ? (side === 2 ? 46 : 62) : short ? 44 : 92, p: 'top' })), ...r];
}
function layout() {
  const N = S ? S.seats.length : 4; document.body.classList.toggle('crowd', N > 6);
  const W = innerWidth, H = innerHeight, port = W < 700 && H > W, short = H < 520;
  const cw = port ? Math.min(74, (W - 16) / 5.2) : Math.min(108, H * (short ? .2 : .15), W / 9), pw = port ? Math.min(88, W * .22) : Math.min(116, H * (short ? .2 : .155));
  const rows = port ? 2 : 1, ch = cw * 1.4, handH = port ? ch * 1.62 + 12 : ch + 14;
  document.documentElement.style.setProperty('--cw', cw + 'px'); document.documentElement.style.setProperty('--pw', pw + 'px');
  L = { W, H, port, short, cw, ch, pw, ph: pw * 1.4, rows, handH, cx: W / 2, cy: port ? H * (N > 6 ? .45 : .40) : short ? H * .33 : H * .41 };
  L.seat = [
    { x: port ? 40 : short ? 36 : 96, y: port ? H - handH - 178 : H - (short ? 44 : 86) },
    ...around(N, port, short, W, H)];
  L.left = port ? 0 : short ? 66 : 130;
  $('hand').style.height = handH + 'px'; $('dock').style.bottom = handH + (port ? 14 : short ? 10 : 30) + 'px';
  $('banner').style.setProperty('--by', L.cy + L.ph * .62 + 'px');
  $('suitcall').style.left = L.cx + 'px'; $('suitcall').style.top = L.cy + L.ph * .72 + 'px';
}
const rel = s => (s - S.you + S.seats.length) % S.seats.length;
const at = s => (rel(s) === 0 ? { x: L.W / 2, y: L.H - L.handH / 2 } : L.seat[rel(s)]);

// ---------- pemain
const seatEl = {};
function seats() {
  for (const p of Object.keys(seatEl)) if (+p >= S.seats.length) { seatEl[p].remove(); delete seatEl[p]; }
  S.seats.forEach((s, i) => {
    const p = rel(i); let e = seatEl[p];
    if (!e) { e = seatEl[p] = el('div', 'seat'); e.innerHTML = '<div class="pic"><div class="av"></div><div class="cnt"></div></div><div class="nm"></div><div class="sub"></div><div class="fan"></div>'; (p ? $('seats') : $('me')).append(e); e.q = c => e.querySelector(c); count(e, 0, p); }
    e.dataset.p = p ? L.seat[p].p : 'me';
    e.style.left = L.seat[p].x + 'px'; e.style.top = L.seat[p].y + 'px'; if (!p) { e.style.position = 'fixed'; }
    if (e.a !== s.avatar) { e.a = s.avatar; e.q('.av').innerHTML = Art.portrait(s.avatar); }
    e.q('.nm').textContent = p ? s.name : 'Kamu'; e.q('.sub').textContent = !s.on ? 'terputus' : s.away ? 'di lobi' : s.rank ? title(s.rank) : s.score ? s.score + ' poin' : '';
    if (!dealing) count(e, s.count, p); e.q('.cnt').hidden = !!s.rank;
    e.classList.toggle('turn', S.turn === i && !dealing); e.classList.toggle('few', !s.rank && s.count > 0 && s.count <= 3 && !dealing); e.classList.toggle('off', !!s.captured);
    let m = e.q('.medal'); if (s.rank && !m) { m = txt('div', 'medal' + (s.rank === S.seats.length ? ' last' : ''), s.rank); e.q('.pic').append(m); } else if (!s.rank && m) m.remove();
  });
}
function count(e, n, p) {
  if (e.n === n) return; e.n = n; e.q('.cnt').textContent = n; if (!p) return;
  const f = e.q('.fan'); while (f.children.length > n) f.lastChild.remove(); while (f.children.length < n) f.append(el('i', '', Art.card().querySelector('.b').innerHTML));
  [...f.children].forEach((c, i) => { const k = i - (n - 1) / 2; c.style.transform = `translateX(calc(-50% + ${k * 5}px)) rotate(${k * 4}deg)`; });
}
function say(seat, s, cls) { const e = seatEl[rel(seat)]; if (!e) return; const o = e.querySelector('.say'); if (o) o.remove(); const b = txt('div', 'say ' + (cls === 'pass' ? 'p' : ''), s); e.append(b); setTimeout(() => b.remove(), 1700); if (cls === 'emote') sfx('emote', SAY.indexOf(s), panOf(seat)); }

// ---------- kartu di tangan
const hand = (() => {
  const m = new Map(); let order = [];
  const pos = i => {
    const n = order.length, row = L.rows === 2 && n > 7 ? (i < Math.ceil(n / 2) ? 0 : 1) : L.rows - 1, k = L.rows === 2 && n > 7 ? Math.ceil(n / 2) : n;
    const c = row && n > 7 && L.rows === 2 ? n - k : k, j = row && n > 7 && L.rows === 2 ? i - k : i;
    const avail = L.W - 16 - L.left * 2, gap = c > 1 ? Math.min(L.cw * .66, (avail - L.cw) / (c - 1)) : 0, mid = j - (c - 1) / 2;
    const arc = L.port ? 0 : Math.min(1.3, 12 / c);
    return { x: L.W / 2 + mid * gap - L.cw / 2, y: (L.rows === 2 && row ? L.ch * .62 : 6) + (L.port ? 0 : mid * mid * arc * .55), r: mid * arc };
  };
  function sort() { order.sort((a, b) => byRank ? Rules.rank(a) - Rules.rank(b) || a - b : (Rules.suit(a) + 5) % 5 - (Rules.suit(b) + 5) % 5 || a - b); }
  function draw() {
    const legal = playable();
    order.forEach((id, i) => { const c = m.get(id), p = pos(i), s = sel.has(id); c.style.zIndex = i; if (!c.held) c.style.transform = `translate(${p.x}px,${p.y - (s ? L.cw * .24 : 0)}px) rotate(${p.r}deg)`; c.classList.toggle('sel', s); c.classList.toggle('no', !!legal && !legal.has(id)); c.setAttribute('aria-pressed', s); });
  }
  function make(id) {
    const c = Art.card(id); c.setAttribute('role', 'button'); c.setAttribute('aria-label', Art.cardName(id)); c.tabIndex = 0; let d = null;
    c.style.transform = `translate(${L.W / 2 - L.cw / 2}px,${-L.H * .4}px)`;
    c.onpointerdown = e => { d = { x: e.clientX, y: e.clientY, up: 0 }; c.setPointerCapture(e.pointerId); };
    c.onpointermove = e => { if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!c.held && Math.hypot(dx, dy) < 12) return; if (!c.held) { c.held = true; c.classList.add('drag'); } const p = pos(order.indexOf(id)); c.style.transform = `translate(${p.x + dx}px,${p.y + dy}px) rotate(${dx * .04}deg) scale(1.08)`; };
    c.onpointerup = e => { if (!d) return; const dy = e.clientY - d.y, was = c.held; d = null; c.held = false; c.classList.remove('drag'); if (!was) toggle(id); else if (dy < -L.ch * .6) { if (!sel.has(id)) { if (sel.size && !tryOk([...sel, id])) sel.clear(); sel.add(id); } actions(); throwIt(); } draw(); };
    c.onpointercancel = () => { d = null; c.held = false; c.classList.remove('drag'); draw(); };
    c.ondblclick = () => { sel = new Set([id]); actions(); if (tryOk([id])) throwIt(); };
    c.onkeydown = e => { if (e.key === ' ') { e.preventDefault(); toggle(id); } };
    return c;
  }
  return {
    draw, resort() { sort(); draw(); },
    set(ids) { for (const [id, c] of m) if (!ids.includes(id)) { c.remove(); m.delete(id); sel.delete(id); } ids.forEach(id => { if (!m.has(id)) { const c = make(id); m.set(id, c); $('hand').append(c); c.offsetWidth; } }); order = [...ids]; sort(); draw(); },
    take(id) { const c = m.get(id); if (!c) return null; const p = pos(order.indexOf(id)); const lift = sel.has(id) ? L.cw * .24 : 0; c.remove(); m.delete(id); sel.delete(id); order = order.filter(x => x !== id); return { x: p.x + L.cw / 2, y: L.H - L.handH + p.y - lift + L.ch / 2 }; },
    clear() { for (const c of m.values()) c.remove(); m.clear(); order = []; sel.clear(); }
  };
})();
const mine = () => S && S.phase === 'play' && S.turn === S.you && !dealing && !busy;
const tryOk = ids => Rules.check(ids, S.top, S.first).ok;
let movesKey, movesVal;
function moves() { const k = JSON.stringify([S.hand, S.top, S.first]); if (k !== movesKey) { movesKey = k; movesVal = Rules.legalMoves(S.hand, S.top, S.first); } return movesVal; }
const playable = () => (mine() ? new Set(moves().flat()) : null);
function toggle(id) { const off = sel.has(id); off ? sel.delete(id) : sel.add(id); sfx('tick', off ? 1 : 0); hand.draw(); actions(); }
function throwIt() { if (!mine() || !sel.size) return; const r = Rules.check([...sel], S.top, S.first); if (!r.ok) { toast(r.why); sfx('error'); return; } send({ t: 'play', cards: [...sel] }); }
const suitTag = s => `<span class="${s & 1 ? 'red' : 'blk'}">${Art.suitIcon(s)}</span>`;
function actions() {
  const my = mine(), mv = my ? moves() : [], q = my && S.top && S.top.kind === 'joker' ? mv[0] : null, st = $('status');
  $('pass').hidden = !my || !S.top; $('play').hidden = !my || !!q; $('catch').hidden = !q; $('hint').hidden = !my || !!q || !mv.length;
  $('play').disabled = !sel.size || !tryOk([...sel]); $('pass').classList.toggle('nudge', my && !mv.length); $('sort').textContent = byRank ? 'Urut bunga' : 'Urut angka';
  st.classList.toggle('my', my); st.hidden = dealing;
  if (!S || S.phase !== 'play') return;
  const me = S.seats[S.you];
  if (me.rank) st.textContent = me.captured ? 'Jokermu tertangkap. Kamu kalah di ronde ini.' : `Juara ${me.rank}, ${title(me.rank)}! Tonton sisanya.`;
  else if (!my) st.textContent = S.turn >= 0 && S.turn !== S.you ? 'Giliran ' + S.seats[S.turn].name : 'Giliranmu';
  else if (S.first) st.textContent = 'Kamu memegang 3 Clover. Buka permainan dengannya.';
  else if (!S.top) st.textContent = 'Kamu membuka putaran. Turunkan kartu atau kombinasi apa saja.';
  else if (q) st.textContent = 'Kamu punya penangkap Joker!';
  else if (!mv.length) st.textContent = 'Tidak ada kartumu yang bisa melawan.';
  else st.textContent = S.top.kind === 'single' ? `Giliranmu. Lawan ${Art.cardName(S.top.cards[0])}, atau pass.` : 'Giliranmu. Lawan dengan kombinasi lebih tinggi, atau pass.';
}
$('play').onclick = throwIt; $('pass').onclick = () => mine() && send({ t: 'pass' });
$('catch').onclick = () => mine() && send({ t: 'play', cards: moves()[0] });
$('hint').onclick = () => { if (!mine()) return; const mv = [...moves()].sort((a, b) => S.top ? Rules.rank(a[0]) - Rules.rank(b[0]) : b.length - a.length || a[0] - b[0]); sel = new Set(mv[hintI++ % mv.length]); sfx('tick'); hand.draw(); actions(); };
$('sort').onclick = () => { byRank = !byRank; store.set('byrank', byRank); sfx('sort'); hand.resort(); actions(); };
addEventListener('keydown', e => { if (screen !== 'play' || document.querySelector('dialog[open]') || e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase(); if (k === 'enter' && e.target.tagName !== 'BUTTON') $('catch').hidden ? throwIt() : $('catch').click(); else if (k === 'p' && !$('pass').hidden) $('pass').click(); else if (k === 'h') $('hint').click(); });

// ---------- tumpukan di meja
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function spot(n, i, k) {
  const g = Math.min(L.pw * .62, (L.W * (L.port ? .62 : .5)) / n), j = n === 1 ? 1 : .25;
  const extra = n === 5 && k === 'set' && i > 2 ? L.pw * .22 : 0;
  return { x: L.cx + (i - (n - 1) / 2) * g + extra + (rnd() - .5) * L.pw * .3 * j, y: L.cy + (rnd() - .5) * L.ph * .2 * j, r: (rnd() - .5) * (n === 1 ? 26 : 5) };
}
const tf = (p, w, h, s = 1, z = 0) => `translate3d(${p.x - w / 2}px,${p.y - h / 2}px,${z}px) rotate(${p.r || 0}deg) scale(${s})`;
function clearPile() { $('pile').innerHTML = ''; $('suitcall').hidden = true; }
function stale() { [...$('pile').children].forEach(c => { c.classList.add('old'); c.classList.remove('hot', 'jok'); });
}
// Setelah putaran selesai, kartunya tidak hilang: didorong menjadi tumpukan longgar di tengah meja
function heap(id) {
  const h = k => { const v = Math.sin((id + 1) * k) * 43758.5453; return v - Math.floor(v); }, a = h(12.9898) * 6.283, d = Math.sqrt(h(78.233));
  return { x: L.cx + Math.cos(a) * d * Math.min(L.pw * 2.1, L.W * .27), y: L.cy + Math.sin(a) * d * L.ph * (L.short ? .16 : .42), r: (h(37.719) - .5) * 90 };
}
function rebuildPile() {
  clearPile();
  const now = S.pile.length && S.top ? S.pile[S.pile.length - 1].trick : -1;
  S.pile.forEach((g, gi) => { const last = S.top && gi === S.pile.length - 1; g.cards.forEach((id, i) => { const c = Art.card(id), p = g.trick === now ? spot(g.cards.length, i, g.kind) : heap(id); c.style.transform = tf(p, L.pw, L.ph); c.classList.add(!last ? 'old' : g.kind === 'joker' ? 'jok' : 'hot'); $('pile').append(c); }); });
  callout();
}
function callout() {
  const c = $('suitcall'), t = S && S.top; c.hidden = !t || S.phase !== 'play'; if (!t) return;
  c.innerHTML = t.kind === 'single' ? (t.rank === 12 ? `Kartu 2 ${suitTag(t.suit)}, lawan dengan 2 lebih tinggi` : `Ikuti ${suitTag(t.suit)} di atas ${Rules.RANKS[t.rank]}`) : t.kind === 'joker' ? 'Joker! Adakah penangkap?' : t.kind === 'seq' ? `Susunan ${t.len} kartu, lawan di atas ${Rules.RANKS[t.rank]}` : `Kartu jadi ${Rules.RANKS[t.rank]}, lawan lebih tinggi`;
}
async function fly(id, from, to, o = {}) {
  const c = Art.card(id), { ms = 420, faceUp, s0 = .5, spin = 0, lift = 260 } = o; $('fly').append(c); const inn = c.firstChild; inn.style.transition = 'none';
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - 60, r: (to.r || 0) + spin / 2 };
  if (!document.hidden) {
    if (!faceUp) inn.animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(180deg)', offset: .15 }, { transform: 'rotateY(0deg)' }], { duration: ms * .9, fill: 'both' });
    const a = c.animate([{ transform: tf({ ...from, r: (to.r || 0) + spin }, L.pw, L.ph, s0) }, { transform: tf(mid, L.pw, L.ph, 1.05, lift), offset: .55, easing: 'cubic-bezier(.5,0,1,.6)' }, { transform: tf(to, L.pw, L.ph, 1) }], { duration: ms, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'both' });
    await Promise.race([a.finished.catch(() => {}), new Promise(r => setTimeout(r, ms + 120))]); a.cancel(); inn.getAnimations().forEach(x => x.cancel());
  }
  c.style.transform = tf(to, L.pw, L.ph); return c;
}
function banner(big, small, cls = '', d = 1600) { if (document.hidden) return; const b = el('div', 'ban ' + cls); b.style.setProperty('--d', d + 'ms'); b.append(txt('b', '', big)); if (small) b.append(txt('span', '', small)); $('banner').append(b); setTimeout(() => b.remove(), d); }
const nameOf = i => (i === S.you ? 'Kamu' : S.seats[i].name);

// Roket kembang api: naik dulu, lalu meledak
function launch(x, y) { const pan = (x / L.W * 2 - 1) * .7; FX.rocket(x, y); sfx('rocket', 0, pan); setTimeout(() => sfx('firework', 0, pan), cfg.low ? 0 : 550); }
// Bayangan Joker raksasa muncul dari meja
function ghost(id) { if (document.hidden || cfg.low) return; const g = el('div', 'wraith'); g.append(Art.card(id)); $('banner').append(g); setTimeout(() => g.remove(), 1500); }
// Jeruji jatuh menutup Joker yang tertangkap
function cage() { if (document.hidden || cfg.low) return; const c = el('div', 'cage', '<i></i>'.repeat(7)); c.style.cssText = `left:${L.cx}px;top:${L.cy}px;width:${L.pw * 2.3}px;height:${L.ph * 1.7}px`; $('banner').append(c); setTimeout(() => c.remove(), 2500); }

// ---------- animasi peristiwa
const E = {
  async deal(e, st) {
    $('result').hidden = true; clearPile(); hand.clear(); dealing = true; Object.values(seatEl).forEach(x => { count(x, 0, x.dataset.p !== 'me'); x.classList.remove('off', 'turn', 'few'); });
    const sizes = st.seats.map(s => s.count); S = { ...st, hand: [], turn: -1 }; go('play'); layout(); seats(); actions(); banner('Ronde ' + st.round, 'Kartu dibagikan', '', 1500); FX.lampTo(0, 0); FX.lamp(1.1); streak = 0; warned.clear(); FX.heat(0); FX.kick(L.cx, L.cy, .5); sfx('shuffle');
    const deck = []; for (let i = 0; i < 6; i++) { const c = Art.card(); c.style.transform = tf({ x: L.cx - i, y: L.cy - i * 1.5 }, L.pw, L.ph); $('pile').append(c); deck.push(c); }
    await wait(500); const got = sizes.map(() => 0), h = [...st.hand].sort(() => Math.random() - .5), G = gen;
    for (let n = 0, k = st.turn; n < 54; k = (k + 1) % sizes.length) {
      if (got[k] >= sizes[k]) { if (got.every((g, i) => g >= sizes[i])) break; continue; }
      if (G !== gen) return;
      const c = Art.card(), p = at(k), my = k === S.you, m = ++got[k]; n++;
      if (!document.hidden) { $('fly').append(c); c.animate([{ transform: tf({ x: L.cx, y: L.cy }, L.pw, L.ph) }, { transform: tf({ ...p, r: 200 }, L.pw, L.ph, my ? .8 : .3) }], { duration: 300, easing: 'cubic-bezier(.3,0,.5,1)', fill: 'both' }); setTimeout(() => c.remove(), 300); }
      setTimeout(() => { if (G !== gen || !dealing) return; const x = seatEl[rel(k)]; count(x, m, rel(k)); if (my) { S.hand = h.slice(0, m); hand.set(S.hand); } }, document.hidden ? 0 : 280);
      if (n % 2) sfx('deal', 0, panOf(k)); await wait(44);
    }
    await wait(340); deck.forEach(c => c.remove()); dealing = false; hand.set(st.hand);
    sfx('start'); say(e.starter, 'Pegang 3 Clover!'); await wait(400); FX.light(L.cx, L.cy, 1.4); FX.ring(L.cx, L.cy, 260, '255,214,150', 6, .8); FX.kick(L.cx, L.cy, .8); await wait(350);
  },
  async play(e) {
    const n = e.cards.length, my = e.seat === S.you, src = at(e.seat); seed = e.cards[0] * 7919 + e.left * 131 + 17; stale(); $('suitcall').hidden = true; streak++; const pan = panOf(e.seat);
    const from = e.cards.map(id => (my && hand.take(id)) || src); if (my) hand.draw(); const se = seatEl[rel(e.seat)]; if (se) count(se, e.left, rel(e.seat));
    if (e.kind === 'joker') { sfx('heart'); FX.lamp(.18); FX.danger(1); await wait(650); }
    if (e.kind === 'quad') { FX.lamp(.35); sfx('siren'); banner('Penangkap Joker!', nameOf(e.seat), 'danger', 1300); await wait(900); }
    const jp = { x: L.cx, y: L.cy }, muzzle = { x: src.x, y: src.y - (my ? L.ch * .5 : 0) };
    if (e.kind === 'set') { sfx('mortar', 0, pan); FX.light(muzzle.x, muzzle.y, 1); FX.dust(muzzle.x, muzzle.y, 6, 140); [-1, 1, 0].forEach((k, i) => FX.shell(muzzle, { x: L.cx + k * L.pw * 1.1, y: L.cy + (k ? 20 : -10) }, 520, 90 + i * 70)); await wait(180); }
    if (e.kind === 'seq') for (let i = 0; i < n * 4; i++) FX.tracer(muzzle, jp, 260 + i * 48);
    const land = e.cards.map((id, i) => {
      const o = L.pw * .74, to = e.kind === 'quad' ? { x: jp.x + (i % 2 ? o : -o), y: jp.y + (i > 1 ? L.ph * .34 : -L.ph * .34), r: [-14, 14, 12, -12][i] } : spot(n, i, e.kind);
      return wait(i * (e.kind === 'quad' ? 230 : 85)).then(() => { sfx(e.kind === 'quad' ? 'whoosh' : n > 1 ? 'deal' : 'whoosh', 0, pan); if (e.kind !== 'joker') FX.trail(from[i], to, 400, Rules.suit(id) & 1 ? '#ff8f7a' : '#a9d4f5'); return fly(id, from[i], to, { faceUp: my, s0: my ? L.cw / L.pw : .35, spin: e.kind === 'joker' ? 720 : (i % 2 ? 40 : -50), ms: e.kind === 'joker' ? 700 : 400, lift: e.kind === 'joker' ? 420 : 260 }); }).then(c => {
        c.classList.add(e.kind === 'joker' ? 'jok' : 'hot'); $('pile').append(c);
        if (e.kind === 'quad') { sfx('clang', i); FX.light(to.x, to.y, 1.5, [1, .35, .25]); FX.crack(to.x, to.y, 5, 110); FX.burst(to.x, to.y, 26, { sp: 380 }); FX.ring(to.x, to.y, 90, '255,120,110', 5); FX.shake(.4); FX.kick(to.x, to.y, .5); }
        else if (e.kind === 'set' || e.kind === 'seq') { FX.dust(to.x, to.y + L.ph * .4, 4); if (e.kind === 'seq') { FX.suits(to.x, to.y, 4, Rules.suit(id)); FX.burst(to.x, to.y, 16, { sp: 520, ang: -.35, spread: .25, g: 60, life: .5 }); FX.shake(.18); FX.kick(to.x, to.y, .35); } }
      });
    });
    if (e.kind === 'seq') { setTimeout(() => sfx('seq', n), 330); banner('Susunan ' + n + ' kartu', nameOf(e.seat), 'brass', 1400); }
    await Promise.all(land); if (navigator.vibrate && my) navigator.vibrate(18);
    if (e.kind === 'single') { const two = e.cards[0] >> 2 === 12, h = Math.min(streak, 8), su = Rules.suit(e.cards[0]); sfx(two ? 'two' : 'slam', streak); FX.light(L.cx, L.cy, two ? 2.4 : .5 + h * .13, su & 1 ? [1, .45, .35] : [.55, .75, 1], two ? 3 : 6); FX.suits(L.cx, L.cy, two ? 22 : 4 + h, su, two ? 460 : 240 + h * 20); if (two) { FX.crack(L.cx, L.cy, 9, 260, '255,206,120'); FX.flash(.35); } else if (h > 4) FX.burst(L.cx, L.cy, h * 3, { sp: 260 + h * 24 }); FX.dust(L.cx, L.cy + L.ph * .4, two ? 12 : 6); FX.ring(L.cx, L.cy, two ? 240 : 120, two ? '255,206,120' : '235,220,185', two ? 7 : 3); FX.kick(L.cx, L.cy, two ? 1 : .35); FX.shake(two ? .5 : .2); if (two) FX.burst(L.cx, L.cy, 34); }
    if (e.kind === 'set') { sfx('boom'); FX.light(L.cx, L.cy, 4, [1, .62, .28], 2.6, .6); FX.crack(L.cx, L.cy, 8, 240, '255,170,90'); FX.flash(.6); FX.kick(L.cx, L.cy, 1.5); FX.shake(.8); FX.burst(L.cx, L.cy, 80, { sp: 560 }); FX.dust(L.cx, L.cy, 20, 260); FX.ring(L.cx, L.cy, 340, '255,190,110', 10, .8); banner(n === 5 ? 'Kartu jadi + pengikut' : 'Kartu jadi', nameOf(e.seat), 'brass', 1400); await wait(450); }
    if (e.kind === 'joker') {
      sfx('joker'); ghost(e.cards[0]); FX.light(L.cx, L.cy, 5, [.6, .72, 1], 2, .5); FX.crack(L.cx, L.cy, 12, Math.max(340, L.W * .34)); FX.bolt(L.cx, L.cy); FX.bolt(L.cx + 20, L.cy); FX.flash(1, '205,220,255'); FX.flicker(1); FX.shake(1); FX.kick(L.cx, L.cy, 1.8); FX.burst(L.cx, L.cy, 110, { sp: 620, col: ['#ff5b5b', '#ffd0c0', '#ffffff', '#9db8ff'] }); FX.ring(L.cx, L.cy, 420, '255,90,90', 12, .9);
      banner(e.cards[0] === 53 ? 'Joker Merah' : 'Joker Hitam', nameOf(e.seat), 'danger', 1900); await wait(450); FX.bolt(L.cx - 60, L.cy - 20); await wait(700); FX.lamp(.4);
    }
    FX.heat(Math.min(1, Math.max(0, streak - 2) * .16));
    if (e.left > 0 && e.left <= 3 && !warned.has(e.seat)) { warned.add(e.seat); sfx('alert', 0, pan); if (!my) say(e.seat, 'Tinggal ' + e.left + '!'); const q = at(e.seat); FX.ring(q.x, q.y, 90, '255,110,110', 5, .7); FX.light(q.x, q.y, 1, [1, .3, .25], 3); }
  },
  async away(e) { toast(e.name + ' kembali ke lobi, bot memainkan kartunya.', true); },
  async stop(e) { toast(e.name + ' mengakhiri ronde.', true); },
  async leave(e) { toast(e.name + (e.bot ? ' keluar, digantikan bot.' : ' meninggalkan meja.'), true); sfx('leave'); },
  async pass(e) { say(e.seat, 'Pass', 'pass'); sfx('pass', 0, panOf(e.seat)); { const q = at(e.seat); FX.dust(q.x, q.y, 3, 60); } await wait(280); },
  async capture(e) {
    sfx('capture'); cage(); FX.heat(0); FX.light(L.cx, L.cy, 5, [1, .32, .22], 1.8, .5); FX.crack(L.cx, L.cy, 12, 420); FX.flash(1, '255,120,110'); FX.shake(1); FX.kick(L.cx, L.cy, 2); FX.burst(L.cx, L.cy, 150, { sp: 680, col: ['#ff5b5b', '#ffd99a', '#fff'] }); FX.dust(L.cx, L.cy, 24, 300); FX.lamp(1.3); FX.danger(.5);
    if (navigator.vibrate && e.victim === S.you) navigator.vibrate([80, 60, 200]);
    banner('Tertangkap!', e.mid ? `${nameOf(e.victim)} langsung kalah` : `${nameOf(e.victim)} sudah aman, ${nameOf(e.seat)} ikut menang`, 'tangkap', 2600); await wait(2300); FX.danger(0);
  },
  async lose(e) { if (e.seat === S.you) { hand.clear(); sfx('lose'); } seatEl[rel(e.seat)].classList.add('off'); await wait(200); },
  async finish(e) {
    const p = at(e.seat); if (e.seat === S.you) hand.clear(); sfx('finish'); banner('Juara ' + e.rank, `${nameOf(e.seat)}, ${title(e.rank)}`, 'brass', 1700); FX.lampTo(...lampFor(e.seat)); for (let i = 0; i < 3; i++) { launch(p.x + (i - 1) * 90, Math.min(p.y, L.H * .62) - 40 * i); await wait(230); } await wait(600);
  },
  async round(e) {
    streak = 0; FX.heat(0); sfx('round'); FX.danger(0); FX.lamp(1); $('suitcall').hidden = true;
    stale(); [...$('pile').children].forEach(x => { const to = tf(heap(+x.dataset.id), L.pw, L.ph), from = x.style.transform; x.style.transform = to; if (!document.hidden && from !== to) x.animate([{ transform: from }, { transform: to }], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' }); });
    FX.dust(L.cx, L.cy, 6, 160); await wait(480); sfx('lead', 0, panOf(e.leader)); { const q = at(e.leader); FX.ring(q.x, q.y, 100, '255,214,150', 4, .6); FX.light(q.x, q.y, .8, [1, .8, .45], 3); } say(e.leader, e.leader === e.from ? 'Hak waris!' : 'Dapat waris!');
  },
  async over() { await wait(500); }
};
const lampFor = s => { const p = rel(s), q = L.seat[p]; return p ? [(q.x - L.W / 2) / (L.W / 2) * .5, (L.cy - q.y) / L.cy * .37 + .02] : [0, -.24]; };

async function pump() {
  if (busy) return; busy = true;
  while (queue.length) {
    const { events, state } = queue.shift(), at0 = performance.now(), G = gen, prev = S, fresh = !prev || prev.phase === 'lobby' && state.phase !== 'lobby' && !events.some(e => e.e === 'deal');
    if (prev && state.phase !== 'lobby' && !fresh) { S = { ...prev, seats: prev.seats.map((s, i) => state.seats[i] ? { ...(s || state.seats[i]), name: state.seats[i].name, avatar: state.seats[i].avatar } : s), you: state.you }; $('status').classList.remove('my'); if (events.length && !['join', 'leave', 'away', 'back'].includes(events[0].e)) { $('status').hidden = true; ['pass', 'play', 'catch', 'hint'].forEach(k => ($(k).hidden = true)); } }
    if (!fresh || events.some(e => e.e === 'deal')) for (const e of events) if (E[e.e]) { try { await E[e.e](e, state); } catch (err) { console.error(err); dealing = false; } if (G !== gen) break; }
    if (G !== gen) continue;
    apply(state, prev, events, at0, fresh);
  }
  busy = false; if (S && S.phase === 'play') { hand.draw(); actions(); autoPass(); }
}
function apply(st, prev, ev, at0, fresh) {
  const wasMine = prev && prev.phase === 'play' && prev.turn === prev.you && !ev.some(e => ['play', 'pass', 'deal', 'round'].includes(e.e));
  S = st; deadline = st.left ? at0 + st.left : 0; dealing = false;
  if (st.phase === 'lobby') { if (screen === 'play') { document.querySelectorAll('dialog[open]').forEach(d => d.close()); $('fly').innerHTML = $('banner').innerHTML = ''; $('result').hidden = true; clearPile(); hand.clear(); } go('lobby'); lobby(); if (ev.length && ev[0].e === 'join' && ev[0].seat !== st.you) sfx('join'); document.body.classList.remove('myturn'); return; }
  go('play'); layout(); seats(); hand.set(st.hand);
  if (fresh || !$('pile').children.length && st.pile.length) rebuildPile(); callout();
  document.body.classList.toggle('myturn', st.phase === 'play' && st.turn === st.you);
  if (st.phase === 'play') {
    $('result').hidden = true; FX.lampTo(...lampFor(st.turn)); const j = st.top && st.top.kind === 'joker'; FX.danger(j ? .8 : 0); FX.lamp(j ? .5 : 1);
    if (st.turn === st.you && !wasMine) { hintI = 0; sfx('turn'); FX.light(L.W / 2, L.H - L.handH * .6, 1.1, [1, .8, .45], 2.4, .5); FX.ring(L.W / 2, L.H - L.handH / 2, Math.min(420, L.W * .5), '255,214,150', 4, .7); if (navigator.vibrate) navigator.vibrate(40); }
  } else if ($('result').hidden || fresh) result(ev.some(e => e.e === 'over')); else resultFoot();
}
function autoPass() { if (cfg.auto && mine() && S.top && !moves().length) { const k = movesKey; setTimeout(() => { if (mine() && movesKey === k && S.top && !moves().length) send({ t: 'pass' }); }, 700 + Math.random() * 900); } }
function resultFoot() { const h = S.you === S.host; $('again').hidden = !h; $('rwait').textContent = h ? '' : 'Menunggu ' + S.seats[S.host].name + ' memulai ronde berikutnya.'; }
function result(party) {
  const me = S.seats[S.you]; $('status').textContent = 'Ronde selesai'; ['pass', 'play', 'catch', 'hint'].forEach(k => ($(k).hidden = true));
  $('rtitle').textContent = me.rank === 1 ? 'Hormat, Jenderal!' : me.captured ? 'Jokermu tertangkap' : me.rank === S.seats.length ? 'Kamu urutan terakhir' : `Kamu juara ${me.rank}`;
  $('podium').innerHTML = ''; const by = S.seats.map((s, i) => ({ ...s, i })).sort((a, b) => a.rank - b.rank);
  (by.length > 4 ? [by[1], by[0], by[2]] : [by[1], by[0], by[2], by[3]].filter(Boolean)).forEach(s => { const li = el('li', 'r' + s.rank); li.style.animationDelay = (4 - s.rank) * .22 + 's'; li.append(el('div', 'face', Art.portrait(s.avatar)), txt('strong', '', nameOf(s.i))); const b = el('div', 'blk2'); b.append(txt('b', '', s.rank), txt('span', '', title(s.rank)), txt('span', '', s.score + ' poin')); li.append(b); $('podium').append(li); });
  $('rest').innerHTML = ''; if (by.length > 4) by.slice(3).forEach(s => { const li = el('li'), d = el('div'); d.append(txt('strong', '', nameOf(s.i)), txt('span', '', title(s.rank) + ', ' + s.score + ' poin')); li.append(txt('b', '', s.rank), el('div', 'face', Art.portrait(s.avatar)), d); li.style.animationDelay = '.9s'; $('rest').append(li); });
  resultFoot(); $('result').hidden = false; FX.lampTo(0, .1); FX.lamp(1.1); FX.danger(0);
  if (!party) return; [3, 2, 1].forEach((k, i) => setTimeout(() => { const li = $('podium').querySelector('.r' + k); if (!li || $('result').hidden) return; const b = li.getBoundingClientRect(); FX.dust(b.left + b.width / 2, b.bottom - 8, 8, 130); FX.burst(b.left + b.width / 2, b.top + 50, k === 1 ? 50 : 16, { sp: 300 }); }, 500 + i * 220));
  sfx(me.rank === 1 ? 'win' : me.rank === S.seats.length ? 'lose' : 'finish');
  if (me.rank < S.seats.length) { FX.confetti(me.rank === 1 ? 160 : 60); for (let i = 0; i < (me.rank === 1 ? 9 : 3); i++) setTimeout(() => { if (!$('result').hidden) launch(L.W * (.12 + Math.random() * .76), L.H * (.1 + Math.random() * .35)); }, 700 + i * 420); }
}

// ---------- alat, dialog
SAY.forEach((s, i) => { const b = txt('button', '', s); b.onclick = () => { send({ t: 'emote', i }); $('emotes').hidden = true; }; $('emotes').append(b); });
const ex = ids => `<div class="ex">${ids.map(i => Art.card(i).outerHTML).join('')}</div>`;
$('helpbody').innerHTML = `<section><h3>Tujuan</h3>Habiskan kartu di tangan secepat mungkin. 52 kartu dan 2 Joker dibagi habis ke semua pemain (3 sampai 8 orang). Pemegang 3 Clover membuka permainan.</section>
<section><h3>Urutan</h3>3 terendah, lalu 4 sampai 10, J, Q, K, A, dan 2 tertinggi. Ikuti bunga yang sama dengan angka lebih tinggi. Khusus kartu 2, bunga lebih tinggi melawan yang lebih rendah: Clover, Diamond, Sekop, Love.${ex([48, 49, 50, 51])}</section>
<section><h3>Pass dan waris</h3>Setelah pass kamu boleh bermain lagi selama putaran belum berakhir. Kalau semua lawan pass, pemain terakhir membuka putaran baru.</section>
<section><h3>Susunan</h3>Minimal tiga kartu berurutan berbunga sama. Hanya turun saat membuka putaran, dan dilawan susunan sama panjang yang lebih tinggi.${ex([4, 8, 12])}</section>
<section><h3>Kartu jadi</h3>Tiga kartu berangka sama, boleh ditambah pengikut dua kartu berangka sama yang lebih rendah. Hanya turun saat membuka putaran, dan dilawan tiga kartu berangka lebih tinggi.${ex([16, 17, 19, 0, 2])}</section>
<section><h3>Joker dan penangkapnya</h3>Joker hitam tertinggi untuk Clover dan Sekop, Joker merah untuk Diamond dan Love. Empat kartu berangka sama menangkap Joker lawan. Kalau lawan masih punya kartu, ia langsung kalah. Kalau itu kartu terakhirnya, ia tetap menang. Penangkap mendapat juara berikutnya.${ex([53, 28, 29, 30, 31])}</section>
<section><h3>Kontrol</h3>Ketuk kartu untuk memilih, lalu Turunkan. Bisa juga lempar kartu ke atas atau ketuk dua kali. Keyboard: Enter turunkan, P pass, H saran.</section>`;
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'), c = e.target.closest('[data-close]'); if (c) { sfx('click'); c.closest('dialog').close(); }
  if (!a) { if (!e.target.closest('#emotes')) $('emotes').hidden = true; return; } sfx('click');
  ({ net: netGuide, help: () => { $('dset').close(); $('dhelp').showModal(); }, exit: () => {
    if (S.phase === 'end') return toLobby();
    const others = S.seats.some((s, i) => i !== S.you && !s.bot && !s.away); $('stopall').hidden = !(others && S.you === S.host);
    $('exitmsg').textContent = others ? 'Pemain lain tetap bermain dan bot memainkan kartumu. Selama ronde berjalan, kamu bisa kembali bermain dari lobi.' : 'Tidak ada pemain lain yang sedang bermain, jadi ronde ini dihentikan.'; $('dexit').showModal(); },
    golobby: () => { $('dexit').close(); toLobby(); }, stop: () => { $('dexit').close(); send({ t: 'stop' }); }, settings: () => $('dset').showModal(), emote: () => ($('emotes').hidden = !$('emotes').hidden), leave: () => { $('dset').close(); send({ t: 'leave' }); } })[a.dataset.act]();
});
const lowFx = () => { FX.low(cfg.low); document.body.classList.toggle('calm', cfg.low); };
$('vm').value = cfg.vm; $('vs').value = cfg.vs; $('fxlow').checked = cfg.low; $('autop').checked = cfg.auto; lowFx();
$('vm').oninput = $('vs').oninput = () => { cfg.vm = +$('vm').value; cfg.vs = +$('vs').value; store.set('vm', cfg.vm); store.set('vs', cfg.vs); snd && snd.setVolumes(cfg.vm, cfg.vs); }; $('vs').onchange = () => sfx('slam');
$('fxlow').onchange = () => { cfg.low = $('fxlow').checked; store.set('low', cfg.low); lowFx(); }; $('autop').onchange = () => { cfg.auto = $('autop').checked; store.set('auto', cfg.auto); if (S) autoPass(); };

// ---------- panduan jaringan
const isLocal = () => /^(localhost|127\.|\[)/.test(location.hostname);
$('netbody').innerHTML = `<section><h3>Untuk tuan rumah</h3><ol><li>Sambungkan komputer ke Wi-Fi yang akan dipakai bersama, lalu jalankan game.</li><li>Kalau Windows meminta izin untuk Node.js, pilih Izinkan dan centang jenis jaringan yang kamu pakai.</li><li>Buat meja, lalu tunjukkan kode QR atau alamat di lobi.</li></ol></section>
<section><h3>Untuk pemain lain</h3><ol><li>Sambungkan perangkat ke Wi-Fi yang sama. Di HP, matikan data seluler dan VPN dulu.</li><li>Pindai kode QR tuan rumah, atau ketik alamatnya di browser.</li><li>Kalau kamu juga menjalankan game ini di komputermu, isi alamat tuan rumah di atas. Meja di komputer lain tidak muncul sendiri di daftar mejamu.</li></ol></section>
<section><h3>Masih tidak bisa masuk?</h3><ul><li>Pastikan nama Wi-Fi di kedua perangkat persis sama, bukan jaringan tamu.</li><li>Pastikan alamat diawali http, bukan https, dan nomor setelah titik dua ikut ditulis.</li><li>Wi-Fi kantor, kampus, atau kafe sering memblokir hubungan antarperangkat. Nyalakan hotspot di satu HP, lalu sambungkan semua perangkat ke hotspot itu.</li><li>Di Windows, buka Izinkan aplikasi melalui Windows Firewall dan pastikan Node.js tercentang.</li><li>Jendela server di komputer tuan rumah harus tetap terbuka.</li></ul></section>`;
function netGuide() {
  const p = $('netme'); p.textContent = ''; $('ipmsg').textContent = ''; $('joinip').hidden = !!S;
  const local = isLocal(), b = txt('b', '', local ? urls[0] || '' : location.origin);
  if (local && !urls.length) p.textContent = 'Komputer ini belum tersambung ke jaringan. Sambungkan ke Wi-Fi atau hotspot dulu, lalu jalankan ulang game.';
  else p.append(local ? 'Alamat komputer ini untuk pemain lain: ' : 'Kamu sudah tersambung ke komputer tuan rumah di ', b);
  $('dnet').showModal();
}
// Terima "192.168.1.10", "192.168.1.10:3030", atau tautan lengkap dari QR
function parseHost(s) {
  const m = s.trim().match(/^(?:http:\/\/)?(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?::(\d{1,5}))?(?:\/(?:\?m=([a-z]{4}))?)?$/i); if (!m) return null;
  const q = m.slice(1, 5).map(Number), port = +(m[5] || 3030); if (q.some(n => n > 255) || !port || port > 65535) return null;
  if (!(q[0] === 10 || q[0] === 192 && q[1] === 168 || q[0] === 172 && q[1] > 15 && q[1] < 32)) return null;
  return { ip: q.join('.'), origin: `http://${q.join('.')}:${port}`, path: m[6] ? '/?m=' + m[6].toUpperCase() : '/' };
}
const num = ip => ip.split('.').reduce((n, x) => (n * 256 + +x) >>> 0, 0);
const sameNet = ip => net.nets.some(n => ((num(n.ip) & num(n.mask)) >>> 0) === ((num(ip) & num(n.mask)) >>> 0));
$('joinip').onsubmit = async e => {
  e.preventDefault(); const h = parseHost($('ip').value), msg = $('ipmsg');
  if (!h) { msg.textContent = 'Alamatnya belum benar. Contoh: 192.168.1.10:3030, lihat di lobi tuan rumah.'; return; }
  $('gojoin').disabled = true; msg.textContent = 'Mencari komputer tuan rumah…';
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 4000); let ok = false;
  try { await fetch(h.origin + '/icon.svg', { mode: 'no-cors', cache: 'no-store', signal: ac.signal }); ok = true; } catch {}
  clearTimeout(t); $('gojoin').disabled = false;
  if (ok) { msg.textContent = 'Ketemu. Menyambungkan…'; location.href = h.origin + h.path; return; }
  msg.textContent = isLocal() && !sameNet(h.ip) ? `Sepertinya beda jaringan. Komputer ini memakai ${net.nets.map(n => n.ip).join(', ') || 'jaringan kosong'}, sedangkan tuan rumah ${h.ip}. Sambungkan keduanya ke Wi-Fi yang sama.` : 'Komputer itu tidak menjawab. Pastikan game sudah berjalan di sana dan diizinkan di firewall.';
};

// ---------- suasana: percikan saat menekan, dan perang di kejauhan
addEventListener('pointerdown', e => { if (e.target.closest('button,.card')) { FX.burst(e.clientX, e.clientY, 7, { sp: 150, life: .35, size: 1.8, g: 120 }); FX.light(e.clientX, e.clientY, .22, [1, .8, .45], 7, 2); } }, true);
if (matchMedia('(hover:hover)').matches) document.addEventListener('pointerover', e => { const b = e.target.closest('button,#hand .card'); if (b && !b.disabled && !b.contains(e.relatedTarget)) sfx('hover'); });
(function ambient() {
  setTimeout(() => {
    ambient(); if (document.hidden || !snd || busy || S && S.top && S.top.kind === 'joker') return;
    const k = Math.random(), x = Math.random() * innerWidth, pan = x / innerWidth * 1.6 - .8;
    if (k < .34) { if (FX.flyover()) sfx('plane'); }
    else if (k < .7) { sfx('far', 1, pan); for (let i = 0; i < 3; i++) setTimeout(() => FX.light(x + i * 40 - 40, -20, .8, [1, .6, .3], 6, .5), i * 420); FX.shake(.08); }
    else { FX.light(x, -40, 1.3, [.6, .72, 1], 4, .22); setTimeout(() => FX.light(x, -40, .9, [.6, .72, 1], 5, .22), 130); setTimeout(() => sfx('far', 0, pan), 500); }
  }, 16000 + Math.random() * 18000);
})();

// ---------- jam giliran dan detak jantung
let beat = 0, lastSec = 0;
setInterval(() => {
  if (!S || S.phase !== 'play' || dealing) return; const now = performance.now(), e = seatEl[rel(Math.max(0, S.turn))], left = deadline - now;
  if (e && S.turn >= 0) { e.q('.pic').style.setProperty('--p', deadline ? Math.max(0, Math.min(1, left / S.total)) : 1); e.classList.toggle('low', !!deadline && left < 6000); const s = Math.ceil(left / 1000); if (deadline && S.turn === S.you && s <= 5 && s > 0 && s !== lastSec) { lastSec = s; sfx('clock', s); FX.light(L.W / 2, L.H, .5, [1, .3, .25], 4, .4); } }
  if (S.top && S.top.kind === 'joker' && now - beat > 900 && !document.hidden) { beat = now; sfx('heart'); FX.shake(.1); }
}, 100);
addEventListener('resize', () => { layout(); if (S && S.phase !== 'lobby') { seats(); hand.draw(); if (!busy) rebuildPile(); } });
layout(); go('home'); FX.lampTo(0, .12); connect();
})();
