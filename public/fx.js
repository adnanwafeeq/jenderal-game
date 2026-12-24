// Meja peta perang (WebGL2) + partikel (canvas 2D). Lampu gantung berayun ke pemain yang mendapat giliran.
const FX = (() => {
  const bg = document.getElementById('bg'), cv = document.getElementById('fx'), x = cv.getContext('2d');
  const world = document.getElementById('world');
  let W, H, D, low = false, gl, P1, P2, tex, ink, t0 = performance.now(), last = t0;
  const lamp = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, i: 1, ti: 1, flick: 0 };
  let danger = 0, tDanger = 0, trauma = 0, flash = 0, flashCol = '255,240,210', shock = { x: 0, y: 0, t: 9, p: 0 };
  let ps = [], bolts = [], rings = [];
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
  precision highp float; in vec2 uv; out vec4 o; uniform sampler2D m,k; uniform vec2 r,L,par; uniform float t,I,dg; uniform vec4 sh; ${NOISE}
  void main(){ float mn=min(r.x,r.y); vec2 p=(uv-.5)*r/mn; vec2 d=p-sh.xy; float dl=length(d)+1e-4, rad=sh.z*1.5; float wv=exp(-pow((dl-rad)*9.,2.))*exp(-sh.z*2.6)*sh.w;
    vec2 q=uv+par*.012-(d/dl)*wv*.05*mn/r; vec4 c=texture(m,q); vec2 e=1.6/r; float hx=texture(m,q+vec2(e.x,0)).a-c.a, hy=texture(m,q+vec2(0,e.y)).a-c.a;
    vec3 n=normalize(vec3(-hx*22.+d.x/dl*wv,-hy*22.+d.y/dl*wv,1.)); vec4 g=texture(k,vec2(q.x,1.-q.y)); vec3 col=mix(c.rgb,g.rgb/max(g.a,.001),g.a);
    vec3 l=vec3(L-p,.52); float dd=dot(l,l); float df=max(dot(n,normalize(l)),0.); float at=.62/(.24+dd*1.9);
    vec3 warm=mix(vec3(2.15,1.48,.80),vec3(1.6,.38,.22),dg)*I; vec3 amb=mix(vec3(.13,.19,.31),vec3(.24,.06,.09),dg);
    vec3 z=col*(warm*df*at+amb); float fog=fbm(p*1.7+vec2(t*.035,-t*.02)); z+=warm*.10*smoothstep(.42,.85,fog)*at; z+=warm*wv*.22;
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
  const ring = (px, py, r, col = '255,214,150', w = 5, d = .55) => rings.push({ x: px, y: py, r, c: col, w, t: 0, d });
  const shake = n => { if (!low) trauma = Math.min(1, trauma + n); };
  const kick = (px, py, p) => { const [a, b] = toP(px, py); shock = { x: a, y: b, t: 0, p: low ? 0 : p }; lamp.vx += R(-1, 1) * p * .8; lamp.vy += R(-1, 1) * p * .8; };
  function bolt(px, py) {
    const pts = [[px + R(-140, 140), -10]], n = 13; for (let i = 1; i <= n; i++) { const k = i / n; pts.push([pts[0][0] + (px - pts[0][0]) * k + (i < n ? R(-34, 34) : 0), -10 + (py + 10) * k]); }
    bolts.push({ p: pts, t: 0, d: .5 });
  }
  function firework(px, py) { const c = [['#ffd27a', '#fff2d0'], ['#e8495a', '#ffc2b0'], ['#7fc4f0', '#e4f5ff'], ['#7bd3a0', '#e2ffe9']][Math.random() * 4 | 0]; burst(px, py, 70, { sp: 330, g: 130, life: 1.5, size: 2.6, col: c }); ring(px, py, 120, '255,235,200', 3); }
  function confetti(n) { if (low) n /= 4; for (let i = 0; i < n; i++) add({ k: 'conf', x: R(0, W), y: R(-H * .5, -10), vx: R(-30, 30), vy: R(90, 200), g: 24, l: R(3, 5.5), m: 5, s: R(5, 9), c: ['#e0a63c', '#c4343a', '#f7f0df', '#5f9bc4', '#4fa57e'][i % 5], r: R(0, 6), w: R(-7, 7) }); }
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
      gl.uniform1f(u('t'), t % 1000); gl.uniform1f(u('I'), I); gl.uniform1f(u('dg'), danger); gl.uniform4f(u('sh'), shock.x, shock.y, Math.min(shock.t, 5), shock.p); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, H);
    if (!low && Math.random() < dt * 5) add({ k: 'mote', x: W / 2 + R(-.4, .4) * W, y: R(.1, .9) * H, vx: R(-9, 9), vy: R(-14, -3), g: 0, l: R(3, 6), m: 6, s: R(.7, 1.7), c: '#ffe2ae', r: 0, w: 0 });
    ps = ps.filter(p => (p.l -= dt) > 0 && p.y < H + 60);
    for (const pass of [0, 1]) {
      x.globalCompositeOperation = pass ? 'lighter' : 'source-over';
      for (const p of ps) {
        const add1 = p.k === 'spark' || p.k === 'mote'; if (add1 !== !!pass) continue;
        if (p.k !== 'mote') { const f = Math.exp(-dt * (p.k === 'smoke' ? 2.4 : p.k === 'conf' ? .3 : 1.5)); p.vx *= f; p.vy *= f; }
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt; const a = Math.min(1, p.l / p.m * 1.6);
        if (p.k === 'smoke') { const q = p.s * (2.2 - p.l / p.m), g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, q); g.addColorStop(0, `rgba(${p.c},${a * .22})`); g.addColorStop(1, `rgba(${p.c},0)`); x.fillStyle = g; x.fillRect(p.x - q, p.y - q, q * 2, q * 2); }
        else if (p.k === 'spark') { x.globalAlpha = a; x.strokeStyle = p.c; x.lineWidth = p.s * a; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * .035, p.y - p.vy * .035); x.stroke(); x.globalAlpha = 1; }
        else if (p.k === 'mote') { x.globalAlpha = Math.sin(Math.min(1, p.l / p.m) * 3.14) * .5; x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.s, 0, 7); x.fill(); x.globalAlpha = 1; }
        else { x.save(); x.globalAlpha = Math.min(1, p.l); x.translate(p.x + Math.sin(p.r) * 8, p.y); x.rotate(p.r); x.scale(1, Math.cos(p.r * 1.7)); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); x.restore(); }
      }
    }
    rings = rings.filter(r => (r.t += dt) < r.d); for (const r of rings) { const k = r.t / r.d, e = 1 - Math.pow(1 - k, 3); x.strokeStyle = `rgba(${r.c},${1 - k})`; x.lineWidth = r.w * (1 - k) + .5; x.beginPath(); x.ellipse(r.x, r.y, r.r * e, r.r * e * .86, 0, 0, 7); x.stroke(); }
    bolts = bolts.filter(b => (b.t += dt) < b.d); for (const b of bolts) { const a = 1 - b.t / b.d; for (const [w, c] of [[16, `rgba(150,180,255,${a * .2})`], [6, `rgba(190,212,255,${a * .55})`], [2, `rgba(255,255,255,${a})`]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); b.p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.stroke(); } }
    x.globalCompositeOperation = 'source-over';
    if (flash > .01) { x.fillStyle = `rgba(${flashCol},${flash * .5})`; x.fillRect(0, 0, W, H); flash *= Math.exp(-dt * 6); }
  }
  initGL(); resize(); let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(resize, 120); }); requestAnimationFrame(frame);
  return {
    burst, dust, ring, shake, kick, bolt, firework, confetti, resize,
    flash: (n, c) => { if (!low) { flash = n; flashCol = c || '255,240,210'; } },
    lampTo: (a, b) => { lamp.tx = a; lamp.ty = b; }, lamp: v => (lamp.ti = v), flicker: s => (lamp.flick = s), danger: v => (tDanger = v), low: v => (low = v)
  };
})();
