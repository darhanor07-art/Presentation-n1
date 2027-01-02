/* =====================================================================
   РЕЖИССЁР — сахналар тізімі, камера, орта, ауысу. Сахна = {terr, cam, env, make, tick, end}.
   Уақыт t: камера орнына жеткен сәтте 0 (ұшып келе жатқанда теріс). Бәрі t-дан ғана тәуелді.
   ===================================================================== */
(() => {
const X = NZ, T = THREE, {PI, TAU, D2R, clamp, lerp, ss, s5, E, at, rng, V, lin, m4, merge, shape, sheet, rrect, archPath, star8, mesh, group, paper, GB, GS, GC, shade} = X;
const {sin, cos, abs, max, min, floor, hypot} = Math, SW = X.SW, SHH = X.SHH;
X.SC = []; X.add = d => { d.i = X.SC.length; X.SC.push(d); return d; };

/* ---------------------------------------------------------------- сахна құралдары */
// қағаз бүктемесі: жерден көтеріліп тұрады (f: 0 — жатыр, 1 — тік)
X.fold = (o, f, ax = 'x', dir = -1) => { o.visible = f > .004; o.rotation[ax] = dir * PI / 2 * (1 - f); };
X.pop = (o, f) => { o.visible = f > .004; o.scale.y = max(.001, f); };
X.grow = (o, f, k = 1) => { o.visible = f > .004; o.scale.setScalar(max(.001, f) * k); };
X.up = (t, a, d = .75) => E.oBack(clamp((t - a) / d));      // көтерілу қисығы
X.hit = (t, a, d) => { const u = (t - a) / d; return u > 0 && u < 1 ? sin(PI * u) : 0; };   // бір реттік серпін
// секіріп түсу (баллистика): басы p0, жылдамдық v, уақыт u; жерге тигенде тоқтайды
X.fall = (p0, v, u, g = 9.8, y0 = 0, b = .3) => { let y = p0[1] + v[1] * u - g * u * u / 2, tt = (v[1] + Math.sqrt(max(0, v[1] * v[1] + 2 * g * (p0[1] - y0)))) / g, uu = u; if (u > tt) { const w = u - tt, v2 = g * tt * b - v[1] * b, tb = 2 * v2 / g; y = w < tb ? y0 + v2 * w - g * w * w / 2 : y0; uu = tt + min(w, tb) * .5; } return [p0[0] + v[0] * uu, max(y0, y), p0[2] + v[2] * uu]; };
// адам тобы: бір адамды қосу
X.man = (S, style, o = {}) => { const p = new X.Person(S.g, style, o); S.people.push(p); return p; };
// салқын сақина (дыбыс, жарық толқыны)
X.ring = (parent, col = '#FFE3A0', w = .05) => { const m = mesh(new T.RingGeometry(1 - w, 1, 96), new T.MeshBasicMaterial({color: lin(col), transparent: true, depthWrite: false, side: T.DoubleSide, fog: false}), parent, 0, 0, 0, {cast: false, recv: false}); m.visible = false; m.set = (r, a, k = 1) => { m.visible = a > .003; m.scale.setScalar(max(.001, r)); m.material.opacity = a; m.material.color.copy(lin(col)).multiplyScalar(k); }; return m; };
// жарық бағаны
X.beamMat = (col, k = 1) => new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: {uC: {value: lin(col).multiplyScalar(k)}, uA: {value: 1}, uT: {value: 0}}, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vUv;uniform vec3 uC;uniform float uA,uT;void main(){float e=pow(max(0.,1.-abs(vUv.x*2.-1.)),1.6);float f=pow(1.-vUv.y,1.1)*smoothstep(0.,.06,vUv.y+.03);gl_FragColor=vec4(uC*e*f*uA*(.9+.1*sin(uT*1.3+vUv.y*9.)),1.);}'});
// жарқын сызық: қалыптардың ұқсастығын көрсету үшін
X.bar = (parent, col = '#FFD36B') => { const g = group(parent), mt = X.emit(col, 1.55), nc = {cast: false, recv: false}, b = mesh(GB, mt, g, 0, 0, 0, nc), c = [0, 1].map(() => mesh(new T.CylinderGeometry(.5, .5, 1, 18), mt, g, 0, 0, 0, {...nc, r: [PI / 2, 0, 0]})); g.set = (x, y, z, w, h) => { g.visible = w > .01 && h > .01; g.position.set(x, y, z); const v = h > w, t = min(w, h), L = max(0, max(w, h) - t) / 2; b.scale.set(v ? t : L * 2, v ? L * 2 : t, .04); c.forEach((q, i) => { q.scale.set(t, .04, t); q.position.set(v ? 0 : (i ? L : -L), v ? (i ? L : -L) : 0, 0); }); }; return g; };
// жайнамаз
X.rugTex = (() => { let t; return () => { if (t) return t; const w = 512, h = 880, c = X.canvas(w, h), g = c.getContext('2d'), K = X.PK, R = '#9E2F3C', DK = '#5E1822', GD = '#EFC25C', TQ = '#1F7F78', CR = '#F6E8C8'; g.fillStyle = R; g.fillRect(0, 0, w, h); const fr = (o, lw, col) => { g.strokeStyle = col; g.lineWidth = lw; g.strokeRect(o, o, w - 2 * o, h - 2 * o); };
  g.fillStyle = TQ; g.fillRect(26, 26, w - 52, h - 52); g.fillStyle = R; g.fillRect(84, 84, w - 168, h - 168); fr(26, 6, GD); fr(84, 6, GD); fr(13, 3, GD); fr(96, 2, CR);
  const mot = (x, y, a, s, c2, m = 'horn') => { g.save(); g.translate(x, y); g.rotate(a); K.MOT[m](g, s, c2); g.restore(); }; for (let i = 0; i < 7; i++) { const x = 84 + (w - 168) * (i + .5) / 7; mot(x, 55, PI, 44, i % 2 ? CR : GD); mot(x, h - 55, 0, 44, i % 2 ? CR : GD); } for (let i = 0; i < 14; i++) { const y = 84 + (h - 168) * (i + .5) / 14; mot(55, y, PI / 2, 44, i % 2 ? GD : CR); mot(w - 55, y, -PI / 2, 44, i % 2 ? GD : CR); } for (const [x, y] of [[55, 55], [w - 55, 55], [55, h - 55], [w - 55, h - 55]]) mot(x, y, 0, 46, CR, 'dia');
  const arch = (ww, top, bot, f, s, lw) => { const x = w / 2, a = ww / 2; g.beginPath(); g.moveTo(x - a, bot); g.lineTo(x - a, top + ww * .62); g.bezierCurveTo(x - a, top + ww * .26, x - a * .42, top + ww * .17, x, top); g.bezierCurveTo(x + a * .42, top + ww * .17, x + a, top + ww * .26, x + a, top + ww * .62); g.lineTo(x + a, bot); g.closePath(); if (f) { g.fillStyle = f; g.fill(); } g.strokeStyle = s; g.lineWidth = lw; g.stroke(); };
  arch(282, 176, h - 120, DK, GD, 8); arch(246, 206, h - 138, TQ, CR, 3); g.strokeStyle = GD; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, 210); g.lineTo(w / 2, 330); g.stroke(); g.fillStyle = GD; g.beginPath(); g.moveTo(w / 2 - 22, 350); g.quadraticCurveTo(w / 2, 318, w / 2 + 22, 350); g.quadraticCurveTo(w / 2 + 30, 392, w / 2, 408); g.quadraticCurveTo(w / 2 - 30, 392, w / 2 - 22, 350); g.fill(); g.fillStyle = CR; g.beginPath(); g.arc(w / 2, 370, 8, 0, TAU); g.fill();
  for (const s of [-1, 1]) { mot(w / 2 + s * 128, 148, s * .6, 58, GD); mot(w / 2 + s * 74, h - 196, s * .5, 52, GD); mot(w / 2 + s * 62, 480, -s * .2, 46, CR); } mot(w / 2, h - 236, 0, 92, GD); mot(w / 2, 560, 0, 60, CR, 'dia'); mot(w / 2, 560, 0, 36, R, 'dia');
  const im = g.getImageData(0, 0, w, h), d = im.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (y * w + x) * 4, v = ((x + y * 2) % 4 < 2 ? 7 : -7) + ((y % 4) < 1 ? -10 : 3); d[k] += v; d[k + 1] += v; d[k + 2] += v; } g.putImageData(im, 0, 0); t = X.ctex(c); t.canvas = c; return t; }; })();
X.rug = (parent, x, z, o = {}) => { const g = group(parent, x, .012, z), w = o.w || .82, l = o.l || 1.5, top = mesh(new T.PlaneGeometry(l, w), X.patch(new T.MeshLambertMaterial({map: X.rugTex().rot || (X.rugTex().rot = (() => { const t = X.rugTex().clone(); t.center.set(.5, .5); t.rotation = PI / 2; t.needsUpdate = true; return t; })())}), {key: 'rug', grain: .2}), g, 0, .035, 0, {r: [-PI / 2, 0, 0], cast: false}); const L = [[GB, m4(0, .012, 0, l, .04, w), '#5E1822']]; for (let i = 0; i < 22; i++) for (const s of [-1, 1]) L.push([GB, m4(s * (l / 2 + .05), .008, (i / 21 - .5) * w * .96, .11, .012, .018), '#F3E3BE']); g.add(mesh(merge(L), X.vcMat)); return g; };
// сөйлеу бұлты, тегі — HTML арқылы беріледі (pin)

// жіп/таспа: әр кадрда қисығы өзгереді (камераға қараған жіңішке жолақ)
X.ribbon = (parent, n, w, mat) => { const g = new T.BufferGeometry(), P = new Float32Array((n + 1) * 6), I = []; for (let i = 0; i < n; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array((n + 1) * 6).map((_, i) => i % 3 === 2 ? 1 : 0), 3)); g.setIndex(I); const m = new T.Mesh(g, mat); m.frustumCulled = false; parent.add(m);
  m.set = f => { let pr = null; for (let i = 0; i <= n; i++) { const q = f(i / n), nx = f(min(1, i / n + .01)), pv = f(max(0, i / n - .01)), dx = nx[0] - pv[0], dy = nx[1] - pv[1], l = hypot(dx, dy) || 1, a = -dy / l * w, b = dx / l * w; P.set([q[0] + a, q[1] + b, q[2], q[0] - a, q[1] - b, q[2]], i * 6); } g.attributes.position.needsUpdate = true; }; return m; };
// өсетін сабақ: path(s) бойымен, rad(s) жуандығымен; m.grow(f)
X.vine = (parent, path, rad, mat, n = 90, k = 9) => { const P = [], N = [], I = [], fr = (s) => { const a = path(max(0, s - .004)), b = path(min(1, s + .004)), d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = V(0, 0, 1).cross(d).normalize(), v = d.clone().cross(u); return [u, v]; }; for (let i = 0; i <= n; i++) { const s = i / n, c = path(s), [u, v] = fr(s), r = rad(s); for (let j = 0; j < k; j++) { const a = j / k * TAU, x = u.x * cos(a) + v.x * sin(a), y = u.y * cos(a) + v.y * sin(a), z = u.z * cos(a) + v.z * sin(a); P.push(c[0] + x * r, c[1] + y * r, c[2] + z * r); N.push(x, y, z); } } for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + (j + 1) % k; I.push(a, b, a + k, a + k, b, b + k); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); const m = mesh(g, mat, parent); m.frustumCulled = false; m.grow = f => { m.visible = f > .01; g.setDrawRange(0, floor(clamp(f) * n) * k * 6); }; m.path = path; return m; };

/* ---------------------------------------------------------------- камера */
const camAt = (d, t) => { const K = typeof d.cam === 'function' ? d.cam(t) : d.cam, base = d.terr === undefined || d.terr === null ? [0, 0] : [d.terr * SW, d.terr * SHH]; let q; if (!Array.isArray(K[0])) q = K; else if (t <= K[0][0]) q = K[0].slice(1); else if (t >= K[K.length - 1][0]) q = K[K.length - 1].slice(1); else for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const a = K[i - 1], b = K[i], f = (b[8] || E.ioS)(clamp((t - a[0]) / (b[0] - a[0]))); q = a.slice(1, 8).map((v, j) => lerp(v, b[j + 1], f)); break; }
  const dr = d.drift ?? 1, s = hypot(q[0] - q[3], q[1] - q[4], q[2] - q[5]) * .0052 * dr; return {p: V(q[0] + base[0] + sin(t * .31) * s * 1.6, q[1] + base[1] + sin(t * .23 + 1) * s, q[2] + sin(t * .19 + 2) * s), l: V(q[3] + base[0], q[4] + base[1], q[5]), f: q[6]}; };
const envAt = (d, t) => { const e = {...(typeof d.env === 'function' ? d.env(t) : d.env)}, b = d.terr === undefined || d.terr === null ? [0, 0] : [d.terr * SW, d.terr * SHH]; const a = e.at || [0, 0, 0]; e.at = V(a[0] + b[0], a[1] + b[1], a[2]); return e; };

/* ---------------------------------------------------------------- сахнаны құру, қосу, өшіру */
X.sceneBuild = i => { const d = X.SC[i]; if (!d || d.S) return d; const S = d.S = {g: group(X.scene), pins: {}, people: [], d}; S.g.name = 'sc' + i; if (d.terr !== undefined && d.terr !== null) S.g.position.set(d.terr * SW, d.terr * SHH, 0); S.W = (x, y, z) => V(x, y, z).add(S.g.position); S.g.visible = false; if (d.make) d.make(S); return d; };
const active = new Set();
const setActive = ids => { for (const i of [...active]) if (!ids.includes(i)) { const d = X.SC[i]; d.S.g.visible = false; d.S.people.forEach(p => p.off()); if (d.exit) d.exit(d.S); active.delete(i); } for (const i of ids) if (!active.has(i)) { X.sceneBuild(i); X.SC[i].S.g.visible = true; active.add(i); } };
X.lead = (i, from) => { const d = X.SC[i]; if (from === undefined || from < 0 || from !== i - 1) return .7; return (d.dur || 2.4) * .72; };   // t = 0 сәтіне дейінгі ұшу уақыты
X.tdur = (i, from) => from === undefined || from < 0 ? 0 : from === i - 1 ? (X.SC[i].dur || 2.4) : .9;
// бір кадр: i — қазіргі слайд, tau — оған өткелі бері; from — алдыңғы слайд, tf — оның ауысқандағы уақыты
X.shoot = (i, tau, from = -1, tf = 0, target = null) => {
  const d = X.sceneBuild(i), D = X.tdur(i, from), ld = X.lead(i, from), t = tau - ld, fly = D > 0 && tau < D, jump = fly && from !== i - 1, f = fly ? clamp(tau / D) : 1; setActive(fly ? [from, i] : [i]);
  let c = camAt(d, t), e = envAt(d, t); const P = fly ? X.SC[from] : null;
  const wide = (q) => q.terr === undefined || q.terr === null;
  // дүниенің қай бөлігі көрінеді
  const need = new Set(); [d, P].forEach(q => { if (!q) return; if (wide(q)) { if (!q.noWorld) for (let j = 0; j < 5; j++) need.add(j); } else for (const j of q.need || [q.terr - 1, q.terr, q.terr + 1]) if (j >= 0 && j < 5) need.add(j); }); const cutS = [d, P].every(q => !q || q.slabs) ? max(...[d, P].filter(Boolean).map(q => q.slabs)) : 5;
  X.TER.forEach((g, j) => { g.visible = need.has(j); if (!wide(d) && !(P && wide(P))) g.scale.y = 1; }); const anyW = wide(d) || (P && wide(P)); X.BOOK.visible = anyW; X.wingF = [0, 0, 0, 0, 0]; if (!wide(d)) X.wingF[d.terr] = P && !wide(P) && P.terr === d.terr ? 1 : fly ? ss(.72, 1, f) : 1; if (P && !wide(P) && P.terr !== d.terr) X.wingF[P.terr] = 1 - ss(0, .2, f);
  X.SLABS.forEach((a, j) => a.forEach(m => m.visible = j < cutS)); if (!anyW) for (let j = 0; j < 5; j++) X.slabHome(j, 1); if (!anyW) X.niches(0);
  X.ctx = {i, t, tau, f, fly};
  if (fly && !jump) { const te = tf + tau, c0 = camAt(P, te), e0 = envAt(P, te), k = (d.camEase || E.s5)(f), ar = d.arc || [0, 0, 0], sw = sin(PI * k); P.tick && P.tick(te, P.S, {out: clamp(tau / min(1.1, D * .5)), f, next: i}); d.tick && d.tick(t, d.S, {out: 0, f}); c.p.lerpVectors(c0.p, c.p, k); c.p.x += ar[0] * sw; c.p.y += ar[1] * sw; c.p.z += ar[2] * sw; const kl = (d.lookEase || E.s5)(clamp(f * 1.04)); c.l.lerpVectors(c0.l, c.l, kl); c.f = lerp(c0.f, c.f, k); e0.focus = e0.focus ?? 0; e = X.mixEnv(e0, e, ss(d.envA ?? .12, d.envB ?? .88, f)); delete e.focus; if (d.fx) d.fx(e, f, c, tau); }
  else if (jump) { const a = tau / D; if (a < .5) { const te = tf + tau; c = camAt(P, te); e = envAt(P, te); setActive([from]); P.tick && P.tick(te, P.S, {out: 0, f: 0}); X.SC[i].S && (X.SC[i].S.g.visible = false); } else { setActive([i]); d.tick && d.tick(t, d.S, {out: 0, f: 1}); } e.fade = max(e.fade || 0, 1 - abs(a * 2 - 1)); }
  else d.tick && d.tick(t, d.S, {out: 0, f: 1});
  if (!e.focus) e.focus = c.p.distanceTo(c.l); X.applyEnv(e); X.setCam(c.p, c.l, c.f); active.forEach(q => { const z = X.SC[q]; z.late && z.late(q === i ? t : tf + tau, z.S); }); X.worldTick(tau + i * 7 + 20); active.forEach(q => X.aimAll(X.SC[q].S.g)); [0, 1, 2, 3, 4].forEach(j => X.TER[j].lifeTick && X.TER[j].lifeTick(tau)); X.renderShot(target); X.camNow = c; return t; };
const pv = new T.Vector3();
// pin: 3D нүктенің экрандағы орны (1920×1080 сахна бірлігінде)
X.pin = (i, name) => { const S = X.SC[i].S; if (!S) return null; const q = S.pins[name]; if (!q) return null; const v = typeof q === 'function' ? q() : q; if (!v) return null; pv.copy(v).project(X.cam); return [(pv.x * .5 + .5) * 1920, (.5 - pv.y * .5) * 1080, pv.z < 1]; };
})();
