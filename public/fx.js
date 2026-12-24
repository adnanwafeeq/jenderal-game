// Meja peta perang (WebGL2) + partikel (canvas 2D). Lampu gantung berayun ke pemain yang mendapat giliran.
const FX = (() => {
  const bg = document.getElementById('bg'), cv = document.getElementById('fx'), x = cv.getContext('2d');
  const world = document.getElementById('world');
  let W, H, D, low = false, gl, P1, P2, tex, ink, t0 = performance.now(), last = t0;
  const lamp = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, i: 1, ti: 1, flick: 0 };
  let danger = 0, tDanger = 0, trauma = 0, flash = 0, flashCol = '255,240,210', shock = { x: 0, y: 0, t: 9, p: 0 };
  let ps = [], bolts = [], rings = [], movers = [], cracks = [], lights = [], heat = 0, tHeat = 0, home = true, plane = null;
  const VS = `#version 300 es
  in vec2 p; out vec2 uv; void main(){uv=p*.5+.5; gl_Position=vec4(p,0,1);}`;
  const NOISE = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}`;
  const F1 = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o; uniform vec2 r; ${NOISE}
  void main(){ vec2 p=(uv-.5)*r/min(r.x,r.y); float h=fbm(p*1.9+vec2(3.7,8.1));
    float sea=.44; vec3 land=mix(vec3(.17,.34,.47),vec3(.42,.56,.60),smoothstep(sea,.78,h)); vec3 wat=mix(vec3(.055,.14,.25),vec3(.09,.21,.34),smoothstep(.15,sea,h));
    float isl=smoothstep(sea-.002,sea+.002,h); vec3 c=mix(wat,land,isl);
    float k=h*26., w=fwidth(k); float ln=1.-smoothstep(0.,w*1.3,abs(fract(k-.5)-.5)); float k5=h*5.2, w5=fwidth(k5); float l5=1.-smoothstep(0.,w5*1.8,abs(fract(k5-.5)-.5));
    c=mix(c,vec3(.72,.82,.84),(ln*.20+l5*.28)*mix(.35,1.,isl)); float cst=1.-smoothstep(0.,fwidth(h)*2.2,abs(h-sea)); c=mix(c,vec3(.93,.87,.70),cst*.75);
    c*=.93+.14*ns(uv*r*.7); c*=.96+.08*ns(uv*r*vec2(.02,.35)); o=vec4(c,h);}`;
  const F2 = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o; uniform sampler2D m,k; uniform vec2 r,L,par; uniform float t,I,dg; uniform vec4 sh,fl[4]; uniform vec3 fc[4]; ${NOISE}
  void main(){ float mn=min(r.x,r.y); vec2 p=(uv-.5)*r/mn; vec2 d=p-sh.xy; float dl=length(d)+1e-4, rad=sh.z*1.5; float wv=exp(-pow((dl-rad)*9.,2.))*exp(-sh.z*2.6)*sh.w;
    vec2 q=uv+par*.012-(d/dl)*wv*.05*mn/r; vec4 c=texture(m,q); vec2 e=1.6/r; float hx=texture(m,q+vec2(e.x,0)).a-c.a, hy=texture(m,q+vec2(0,e.y)).a-c.a;
    vec3 n=normalize(vec3(-hx*22.+d.x/dl*wv,-hy*22.+d.y/dl*wv,1.)); vec4 g=texture(k,vec2(q.x,1.-q.y)); vec3 col=mix(c.rgb,g.rgb/max(g.a,.001),g.a);
    vec3 l=vec3(L-p,.52); float dd=dot(l,l); float df=max(dot(n,normalize(l)),0.); float at=.62/(.24+dd*1.9);
    vec3 warm=mix(vec3(2.15,1.48,.80),vec3(1.6,.38,.22),dg)*I; vec3 amb=mix(vec3(.13,.19,.31),vec3(.24,.06,.09),dg);
    float fog=fbm(p*1.7+vec2(t*.035,-t*.02)); float sea=1.-smoothstep(.425,.445,c.a); float gl=ns(p*vec2(95.,210.)+vec2(t*1.3,t*.5))*ns(p*vec2(80.,175.)-vec2(t*.9,-t*1.1));
    vec3 z=col*(warm*df*at+amb)*(1.-.22*smoothstep(.45,.8,fog)); z+=warm*at*sea*pow(gl,3.)*.42;
    for(int i=0;i<4;i++){ if(fl[i].z<.004) continue; vec3 a=vec3(fl[i].xy-p,.16); float e=dot(a,a); z+=(col*max(dot(n,normalize(a)),0.)*1.5+.10+.25*smoothstep(.4,.8,fog))*fc[i]*fl[i].z*.05/(.022+e*fl[i].w); } z+=warm*.10*smoothstep(.42,.85,fog)*at; z+=warm*wv*.22;
    z*=1.-smoothstep(.55,1.35,length((uv-.5)*vec2(1.5,1.7)))*.6; z=z/(1.+z*.22); z+=(h2(uv*r+t)-.5)*.018; o=vec4(pow(max(z,0.),vec3(.92)),1);}`;
  function prog(f) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    return { p, u: n => gl.getUniformLocation(p, n) };
  }
  function initGL() {
    gl = bg.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) return;
    try { P1 = prog(F1); P2 = prog(F2); } catch (e) { console.error(e); gl = null; return; }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }
  // Coretan strategi di atas peta: garis kisi, panah serangan, kompas
  function inkCanvas(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), s = Math.min(w, h);
    g.strokeStyle = 'rgba(190,215,225,.16)'; g.fillStyle = 'rgba(200,222,230,.4)'; g.lineWidth = Math.max(1, s / 900); g.font = `${s * .017}px Bahnschrift,sans-serif`;
    const st = s / 6; for (let i = 1; i * st < w; i++) { g.beginPath(); g.moveTo(i * st, 0); g.lineTo(i * st, h); g.stroke(); g.fillText(String(10 + i), i * st + 5, s * .02); } for (let i = 1; i * st < h; i++) { g.beginPath(); g.moveTo(0, i * st); g.lineTo(w, i * st); g.stroke(); g.fillText(String.fromCharCode(64 + i), 5, i * st - 5); }
    const arrow = (a, b, q, d, col) => { g.strokeStyle = g.fillStyle = col; g.lineWidth = s * .011; g.setLineDash([s * .03, s * .014]); g.beginPath(); g.moveTo(a * w, b * h); g.quadraticCurveTo(q[0] * w, q[1] * h, d[0] * w, d[1] * h); g.stroke(); g.setLineDash([]); const an = Math.atan2((d[1] - q[1]) * h, (d[0] - q[0]) * w); g.save(); g.translate(d[0] * w, d[1] * h); g.rotate(an); g.beginPath(); g.moveTo(s * .042, 0); g.lineTo(-s * .012, -s * .026); g.lineTo(-s * .012, s * .026); g.fill(); g.restore(); };
    arrow(.10, .80, [.20, .52], [.33, .56], 'rgba(196,52,58,.62)'); arrow(.90, .22, [.80, .50], [.68, .46], 'rgba(238,226,190,.42)'); arrow(.72, .90, [.66, .70], [.58, .69], 'rgba(196,52,58,.5)');
    g.strokeStyle = 'rgba(196,52,58,.6)'; g.lineWidth = s * .006; for (const [a, b] of [[.40, .60], [.27, .30], [.76, .67]]) { const k = s * .014; g.beginPath(); g.moveTo(a * w - k, b * h - k); g.lineTo(a * w + k, b * h + k); g.moveTo(a * w + k, b * h - k); g.lineTo(a * w - k, b * h + k); g.stroke(); }
    g.save(); g.translate(w * .86, h * .78); g.strokeStyle = g.fillStyle = 'rgba(236,222,184,.5)'; g.lineWidth = s * .002; const R = s * .075;
    g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, R * .86, 0, 7); g.stroke();
    for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); const q = i % 2 ? R * .6 : R * 1.18; g.beginPath(); g.moveTo(0, -q); g.lineTo(R * .13, -R * .16); g.lineTo(0, 0); g.fill(); g.beginPath(); g.moveTo(0, -q); g.lineTo(-R * .13, -R * .16); g.lineTo(0, 0); g.stroke(); g.restore(); } g.restore();
    return c;
  }
  function mkTex(unit, w, h, src) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    if (src) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  function resize() {
    W = innerWidth; H = innerHeight; D = Math.min(devicePixelRatio || 1, W < 800 ? 1.5 : 1.25);
    cv.width = W * D; cv.height = H * D; bg.width = W * D; bg.height = H * D;
    if (!gl) return;
    if (tex) { gl.deleteTexture(tex); gl.deleteTexture(ink); }
    const w = bg.width, h = bg.height;
    tex = mkTex(0, w, h); const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, w, h); gl.useProgram(P1.p); gl.uniform2f(P1.u('r'), w, h);
    // tekstur tidak boleh terikat saat menjadi target
    gl.bindTexture(gl.TEXTURE_2D, null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
    ink = mkTex(1, w, h, inkCanvas(w, h)); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
  }
  const R = (a, b) => a + Math.random() * (b - a);
  const toP = (px, py) => { const m = Math.min(W, H); return [(px - W / 2) / m, -(py - H / 2) / m]; };
  const add = p => { if (ps.length < (low ? 120 : 700)) ps.push(p); };
  function burst(px, py, n, o = {}) {
    const { sp = 260, col = ['#ffd99a', '#ffb45c', '#fff3d8'], g = 260, life = .8, size = 2.4, kind = 'spark', up = 0, ang, spread = 7 } = o;
    if (low) n = Math.ceil(n / 4);
    for (let i = 0; i < n; i++) { const a = ang == null ? R(0, 6.283) : ang + R(-spread, spread), v = sp * Math.pow(Math.random(), .6); add({ k: kind, x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, g, l: R(.5, 1) * life, m: life, s: size * R(.6, 1.4), c: col[i % col.length], r: R(0, 6), w: R(-8, 8) }); }
  }
  const dust = (px, py, n, sp = 90) => burst(px, py, n, { kind: 'smoke', sp, g: -14, life: 1.1, size: 13, col: ['214,196,160'] });
  // Cahaya sesaat yang menerangi peta: warna 0..1, d = seberapa cepat padam, w = makin kecil makin luas
  const light = (px, py, i, c = [1, .72, .38], d = 5, w = 1) => { const [a, b] = toP(px, py); if (low) i *= .3; lights.push({ x: a, y: b, i, c, d, w }); if (lights.length > 4) lights.shift(); };
  // Percikan berbentuk lambang kartu
  const suits = (px, py, n, su, sp = 300) => burst(px, py, n, { kind: 'suit', sp, up: 120, g: 420, life: 1.15, size: 9, col: [su] });
  // Benda bergerak dari satu titik ke titik lain: jejak kartu, peluru, roket
  const move = o => { if (!low) movers.push({ t: 0, ...o }); };
  const arc = (m, k) => [m.a[0] + (m.b[0] - m.a[0]) * k, m.a[1] + (m.b[1] - m.a[1]) * k - (m.h || 0) * 4 * k * (1 - k)];
  const trail = (a, b, ms, col = '#ffcf7a', wait = 0) => move({ k: 'trail', a: [a.x, a.y], b: [b.x, b.y], d: ms / 1000, h: 60, c: col, t: -wait / 1000 });
  const shell = (a, b, ms, wait = 0) => move({ k: 'shell', a: [a.x, a.y], b: [b.x, b.y], d: ms / 1000, h: H * .3, t: -wait / 1000 });
  const tracer = (a, b, wait = 0) => move({ k: 'tracer', a: [a.x, a.y], b: [b.x + R(-50, 50), b.y + R(-34, 34)], d: .15, t: -wait / 1000 });
  function rocket(px, py) { if (low) return firework(px, py); move({ k: 'rocket', a: [px + R(-70, 70), H + 10], b: [px, py], d: .55 }); }
  // Retakan menjalar dari satu titik
  function crack(px, py, n = 9, len = 300, col = '255,120,110') {
    len = Math.min(len, W * .36); const L = []; for (let i = 0; i < n; i++) { let a = i / n * 6.283 + R(-.25, .25), q = [px, py]; const l = [q]; for (let k = 0, m = R(.5, 1) * len; k < 7; k++) { a += R(-.5, .5); q = [q[0] + Math.cos(a) * m / 7, q[1] + Math.sin(a) * m / 7 * .86]; l.push(q); if (k === 3 && Math.random() < .7) { const c = a + (Math.random() < .5 ? .8 : -.8); L.push([q, [q[0] + Math.cos(c) * m * .22, q[1] + Math.sin(c) * m * .2]]); } } L.push(l); }
    cracks.push({ L, t: 0, d: 1.5, c: col });
  }
  function flyover() { if (!low && !plane) { const d = Math.random() < .5 ? 1 : -1; plane = { t: 0, d, y: R(.2, .7) * H, s: R(.9, 1.25) * Math.min(W, H) * .2, a: R(-.18, .18) }; return d; } return 0; }
  function drawPlane(dt) {
    const p = plane; p.t += dt / 6.2; if (p.t > 1) { plane = null; return; } const s = p.s;
    x.save(); x.globalCompositeOperation = 'source-over'; x.translate(p.d > 0 ? -s + (W + 2 * s) * p.t : W + s - (W + 2 * s) * p.t, p.y + Math.sin(p.a) * W * (p.t - .5) * p.d); x.rotate(p.d > 0 ? p.a : Math.PI + p.a); x.fillStyle = 'rgba(4,9,18,.34)';
    x.beginPath(); x.ellipse(0, 0, s * .5, s * .058, 0, 0, 7); x.fill();
    x.beginPath(); x.moveTo(s * .16, 0); x.lineTo(s * .02, -s * .62); x.lineTo(-s * .1, -s * .62); x.lineTo(-s * .1, 0); x.lineTo(-s * .1, s * .62); x.lineTo(s * .02, s * .62); x.fill();
    x.beginPath(); x.moveTo(-s * .36, 0); x.lineTo(-s * .43, -s * .2); x.lineTo(-s * .51, -s * .2); x.lineTo(-s * .48, 0); x.lineTo(-s * .51, s * .2); x.lineTo(-s * .43, s * .2); x.fill();
    for (const y of [-.38, -.19, .19, .38]) { x.beginPath(); x.ellipse(s * .1, y * s, s * .1, s * .026, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(s * .2, y * s, s * .008, s * .085, 0, 0, 7); x.fill(); } x.restore();
  }
  const ring = (px, py, r, col = '255,214,150', w = 5, d = .55) => rings.push({ x: px, y: py, r, c: col, w, t: 0, d });
  const shake = n => { if (!low) trauma = Math.min(1, trauma + n); };
  const kick = (px, py, p) => { const [a, b] = toP(px, py); shock = { x: a, y: b, t: 0, p: low ? 0 : p }; lamp.vx += R(-1, 1) * p * .8; lamp.vy += R(-1, 1) * p * .8; };
  function bolt(px, py) {
    const pts = [[px + R(-140, 140), -10]], n = 13; for (let i = 1; i <= n; i++) { const k = i / n; pts.push([pts[0][0] + (px - pts[0][0]) * k + (i < n ? R(-34, 34) : 0), -10 + (py + 10) * k]); }
    bolts.push({ p: pts, t: 0, d: .5 });
  }
  function firework(px, py) { const c = [['#ffd27a', '#fff2d0'], ['#e8495a', '#ffc2b0'], ['#7fc4f0', '#e4f5ff'], ['#7bd3a0', '#e2ffe9']][Math.random() * 4 | 0]; burst(px, py, 90, { sp: 380, g: 130, life: 1.6, size: 2.8, col: c }); burst(px, py, 26, { kind: 'glit', sp: 230, g: 90, life: 2.2, size: 2.2, col: ['#fff6dd'] }); ring(px, py, 130, '255,235,200', 3); light(px, py, 1.6, { '#ffd27a': [1, .75, .4], '#e8495a': [1, .3, .3], '#7fc4f0': [.4, .7, 1], '#7bd3a0': [.4, 1, .6] }[c[0]], 3.2); }
  function confetti(n) { if (low) n /= 4; for (let i = 0; i < n; i++) add({ k: 'conf', x: R(0, W), y: R(-H * .5, -10), vx: R(-30, 30), vy: R(90, 200), g: 24, l: R(3, 5.5), m: 5, s: R(5, 9), c: ['#e0a63c', '#c4343a', '#f7f0df', '#5f9bc4', '#4fa57e'][i % 5], r: R(0, 6), w: R(-7, 7) }); }
  const sprites = {};
  function sprite(col, size = 64) {
    if (sprites[col]) return sprites[col]; const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), k = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    k.addColorStop(0, `rgba(${col},1)`); k.addColorStop(.35, `rgba(${col},.42)`); k.addColorStop(1, `rgba(${col},0)`); g.fillStyle = k; g.fillRect(0, 0, size, size); return (sprites[col] = c);
  }
  const glow = (px, py, q, col, a) => { x.globalAlpha = a; x.drawImage(sprite(col), px - q, py - q, q * 2, q * 2); x.globalAlpha = 1; };
  // Lambang: 0 Clover, 1 Diamond, 2 Sekop, 3 Love
  function pip(su, s) {
    x.beginPath();
    if (su === 1) { x.moveTo(0, -s); x.lineTo(s * .72, 0); x.lineTo(0, s); x.lineTo(-s * .72, 0); }
    else if (su === 3) { x.moveTo(0, s * .9); x.bezierCurveTo(-s * 1.5, -s * .1, -s * .7, -s * 1.15, 0, -s * .4); x.bezierCurveTo(s * .7, -s * 1.15, s * 1.5, -s * .1, 0, s * .9); }
    else { if (su === 2) { x.moveTo(0, -s); x.bezierCurveTo(s * 1.4, s * .05, s * .7, s * .9, 0, s * .35); x.bezierCurveTo(-s * .7, s * .9, -s * 1.4, s * .05, 0, -s); } else for (const [a, b] of [[0, -.5], [-.5, .18], [.5, .18]]) { x.moveTo(a * s + s * .46, b * s); x.arc(a * s, b * s, s * .46, 0, 7); } x.moveTo(0, 0); x.lineTo(s * .3, s); x.lineTo(-s * .3, s); }
    x.fill();
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000), t = (now - t0) / 1000; last = now;
    const ax = (lamp.tx + Math.sin(t * .7) * .03 - lamp.x) * 9 - lamp.vx * 1.7, ay = (lamp.ty + Math.cos(t * .53) * .02 - lamp.y) * 9 - lamp.vy * 1.7;
    lamp.vx += ax * dt; lamp.vy += ay * dt; lamp.x += lamp.vx * dt; lamp.y += lamp.vy * dt; lamp.i += (lamp.ti - lamp.i) * Math.min(1, dt * 5); lamp.flick = Math.max(0, lamp.flick - dt);
    danger += (tDanger - danger) * Math.min(1, dt * 3); shock.t += dt; trauma = Math.max(0, trauma - dt * 1.7);
    const s2 = trauma * trauma; world.style.transform = s2 > .001 ? `translate(${Math.sin(t * 71) * s2 * 22}px,${Math.cos(t * 83) * s2 * 18}px) rotate(${Math.sin(t * 61) * s2 * 1.1}deg)` : '';
    if (gl) {
      const I = lamp.i * (1 + Math.sin(t * 13) * .008 + Math.sin(t * 31) * .008) * (lamp.flick > 0 && !low ? (Math.sin(t * 47) > 0 ? .35 : 1) : 1) + flash * .9;
      gl.viewport(0, 0, bg.width, bg.height); gl.useProgram(P2.p); const u = P2.u;
      gl.uniform1i(u('m'), 0); gl.uniform1i(u('k'), 1); gl.uniform2f(u('r'), bg.width, bg.height); gl.uniform2f(u('L'), lamp.x, lamp.y); gl.uniform2f(u('par'), lamp.x * .5, lamp.y * .5);
      gl.uniform1f(u('t'), t % 1000); gl.uniform1f(u('I'), I); gl.uniform1f(u('dg'), danger); gl.uniform4f(u('sh'), shock.x, shock.y, Math.min(shock.t, 5), shock.p);
      const la = new Float32Array(16), lc = new Float32Array(12); lights.forEach((q, i) => { la.set([q.x, q.y, q.i, q.w], i * 4); lc.set(q.c, i * 3); }); gl.uniform4fv(u('fl'), la); gl.uniform3fv(u('fc'), lc); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, H);
    lights = lights.filter(q => (q.i *= Math.exp(-dt * q.d)) > .006); heat += (tHeat - heat) * Math.min(1, dt * 2);
    if (!low) {
      if (Math.random() < heat * dt * 34) add({ k: 'ember', x: W / 2 + R(-.16, .16) * Math.min(W, 1100), y: H * .46 + R(-30, 50), vx: R(-16, 16), vy: R(-95, -40), g: -16, l: R(1, 2.4), m: 2.4, s: R(1.3, 2.8), c: 0, r: R(0, 6), w: 0 });
      if (home && Math.random() < dt * 1.1) add({ k: 'card', x: W > 900 ? (Math.random() < .5 ? R(0, W / 2 - 330) : R(W / 2 + 330, W)) : R(0, W), y: -40, vx: R(-14, 14), vy: R(46, 86), g: 5, l: 12, m: 12, s: R(20, 34), c: Math.random() * 4 | 0, r: R(0, 6), w: R(.5, 1.5) });
    }
    if (!low && Math.random() < dt * 5) add({ k: 'mote', x: W / 2 + R(-.4, .4) * W, y: R(.1, .9) * H, vx: R(-9, 9), vy: R(-14, -3), g: 0, l: R(3, 6), m: 6, s: R(.7, 1.7), c: '#ffe2ae', r: 0, w: 0 });
    ps = ps.filter(p => (p.l -= dt) > 0 && p.y < H + 60 && (home || p.k !== 'card'));
    if (plane) drawPlane(dt);
    for (const pass of [0, 1]) {
      x.globalCompositeOperation = pass ? 'lighter' : 'source-over';
      for (const p of ps) {
        const add1 = p.k === 'spark' || p.k === 'mote' || p.k === 'glit' || p.k === 'ember'; if (add1 !== !!pass) continue;
        if (p.k !== 'mote') { const f = Math.exp(-dt * (p.k === 'smoke' ? 2.4 : p.k === 'conf' || p.k === 'card' ? .3 : 1.5)); p.vx *= f; p.vy *= f; }
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt; const a = Math.min(1, p.l / p.m * 1.6);
        if (p.k === 'smoke') { glow(p.x, p.y, p.s * (2.2 - p.l / p.m), p.c, a * .3); }
        else if (p.k === 'spark') { x.globalAlpha = a; x.strokeStyle = p.c; x.lineWidth = p.s * a; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * .035, p.y - p.vy * .035); x.stroke(); x.globalAlpha = 1; }
        else if (p.k === 'mote') { x.globalAlpha = Math.sin(Math.min(1, p.l / p.m) * 3.14) * .5; x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.s, 0, 7); x.fill(); x.globalAlpha = 1; }
        else if (p.k === 'glit') { x.globalAlpha = a * (Math.sin(p.l * 40 + p.r) > 0 ? 1 : .15); x.fillStyle = p.c; x.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); x.globalAlpha = 1; }
        else if (p.k === 'ember') { p.vx += Math.sin(t * 3 + p.r) * 26 * dt; glow(p.x, p.y, p.s * 3.2, '255,150,60', a * .55); x.fillStyle = '#ffe3b0'; x.globalAlpha = a; x.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); x.globalAlpha = 1; }
        else if (p.k === 'suit') { x.save(); x.globalAlpha = a; x.translate(p.x, p.y); x.rotate(p.r * .5); x.fillStyle = 'rgba(8,14,26,.55)'; x.translate(1.5, 2.5); pip(p.c, p.s); x.translate(-1.5, -2.5); x.fillStyle = p.c & 1 ? '#f0525f' : '#eaf1f7'; pip(p.c, p.s); x.restore(); }
        else if (p.k === 'card') { x.save(); x.globalAlpha = Math.min(1, p.l, (p.m - p.l) * 1.5) * (W > 900 ? .8 : .3); x.translate(p.x + Math.sin(p.r) * 26, p.y); x.rotate(p.r * .4); x.scale(Math.cos(p.r * 1.3), 1); const w = p.s, h = p.s * 1.4, fr = Math.cos(p.r * 1.3) > 0; x.fillStyle = fr ? '#f3ead6' : '#1c4668'; x.fillRect(-w / 2, -h / 2, w, h); if (fr) { x.fillStyle = p.c & 1 ? '#c4263a' : '#17202e'; pip(p.c, w * .26); } else { x.strokeStyle = '#e6ab42'; x.lineWidth = 1.2; x.strokeRect(-w * .38, -h * .4, w * .76, h * .8); } x.restore(); }
        else { x.save(); x.globalAlpha = Math.min(1, p.l); x.translate(p.x + Math.sin(p.r) * 8, p.y); x.rotate(p.r); x.scale(1, Math.cos(p.r * 1.7)); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); x.restore(); }
      }
    }
    rings = rings.filter(r => (r.t += dt) < r.d); for (const r of rings) { const k = r.t / r.d, e = 1 - Math.pow(1 - k, 3); x.strokeStyle = `rgba(${r.c},${1 - k})`; x.lineWidth = r.w * (1 - k) + .5; x.beginPath(); x.ellipse(r.x, r.y, r.r * e, r.r * e * .86, 0, 0, 7); x.stroke(); }
    bolts = bolts.filter(b => (b.t += dt) < b.d); for (const b of bolts) { const a = 1 - b.t / b.d; for (const [w, c] of [[16, `rgba(150,180,255,${a * .2})`], [6, `rgba(190,212,255,${a * .55})`], [2, `rgba(255,255,255,${a})`]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); b.p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.stroke(); } }
    const done = []; movers = movers.filter(m => { m.t += dt; if (m.t >= m.d) { done.push(m); return false; } return true; });
    for (const m of movers) {
      if (m.t < 0) continue; const k = m.t / m.d, e = m.k === 'trail' ? 1 - Math.pow(1 - k, 1.7) : k, [px, py] = arc(m, e);
      if (m.k === 'tracer') { const [qx, qy] = arc(m, Math.max(0, e - .4)); x.lineCap = 'round'; for (const [w, c] of [[7, 'rgba(255,170,70,.35)'], [2.4, 'rgba(255,246,214,1)']]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(qx, qy); x.lineTo(px, py); x.stroke(); } continue; }
      glow(px, py, m.k === 'trail' ? 30 : 24, m.k === 'trail' ? '255,196,110' : '255,176,90', m.k === 'trail' ? .5 : .95);
      const n = m.k === 'trail' ? 2 : 3; for (let i = 0; i < n; i++) add({ k: 'spark', x: px + R(-7, 7), y: py + R(-7, 7), vx: R(-30, 30), vy: R(-20, 40), g: 60, l: R(.15, .5), m: .5, s: R(1, 2.4), c: m.c || '#ffb45c', r: 0, w: 0 });
      if (m.k === 'shell') add({ k: 'smoke', x: px, y: py, vx: R(-8, 8), vy: R(-8, 8), g: -8, l: .7, m: .7, s: 8, c: '170,170,175', r: 0, w: 0 });
    }
    for (const m of done) { const [px, py] = m.b; if (m.k === 'rocket') firework(px, py); else if (m.k === 'tracer') { burst(px, py, 7, { sp: 230, life: .35 }); light(px, py, .5, [1, .75, .4], 11, 2.4); } else if (m.k === 'shell') { burst(px, py, 26, { sp: 420, life: .7 }); dust(px, py, 5, 150); light(px, py, 1.6); } }
    cracks = cracks.filter(q => (q.t += dt) < q.d); for (const q of cracks) { const g = Math.min(1, q.t / .16), a = 1 - Math.pow(q.t / q.d, 2); x.lineJoin = 'round'; for (const [w, c] of [[9, `rgba(${q.c},${a * .22})`], [2.6, `rgba(255,236,226,${a * .9})`]]) { x.strokeStyle = c; x.lineWidth = w * (.4 + .6 * a); x.beginPath(); for (const l of q.L) { const n = Math.max(2, Math.ceil(l.length * g)); for (let i = 0; i < n && i < l.length; i++) i ? x.lineTo(...l[i]) : x.moveTo(...l[i]); } x.stroke(); } }
    x.globalCompositeOperation = 'source-over';
    if (flash > .01) { x.fillStyle = `rgba(${flashCol},${flash * .5})`; x.fillRect(0, 0, W, H); flash *= Math.exp(-dt * 6); }
  }
  initGL(); resize(); let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(resize, 120); }); requestAnimationFrame(frame);
  return {
    burst, dust, ring, shake, kick, bolt, firework, confetti, resize, light, suits, trail, shell, tracer, rocket, crack, flyover, heat: v => (tHeat = v), home: v => (home = v),
    flash: (n, c) => { if (!low) { flash = n; flashCol = c || '255,240,210'; } },
    lampTo: (a, b) => { lamp.tx = a; lamp.ty = b; }, lamp: v => (lamp.ti = v), flicker: s => (lamp.flick = s), danger: v => (tDanger = v), low: v => (low = v)
  };
})();
