/* =====================================================================
   НАМАЗ · ҚАҒАЗ ӘЛЕМ — негіз (three.js r149)
   Ашылмалы кітап әлемі: бәрі қағаздан қиылған 3D пішіндер, ал адамдар — 2D қағаз бейнелер.
   Рендер: HDR → сия контуры → bloom → DOF → түс. Әр кадр уақыттан ғана тәуелді (детерминистік).
   ===================================================================== */
'use strict';
(() => {
const T = THREE, X = window.NZ = {T};
const PI = Math.PI, TAU = PI * 2, D2R = PI / 180;
const max = Math.max, min = Math.min;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const s5 = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const E = {
  lin: t => t, o2: t => 1 - (1 - t) ** 2, o3: t => 1 - (1 - t) ** 3, o5: t => 1 - (1 - t) ** 5, i2: t => t * t, i3: t => t ** 3,
  io2: t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2, io3: t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2,
  ioS: t => -(Math.cos(PI * t) - 1) / 2, s5: t => s5(0, 1, t),
  oBack: t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2,
  oEl: t => t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-9 * t) * Math.sin((t * 8 - .75) * TAU / 3.2) + 1,
};
// a..b аралығындағы еркін жүріс: at(t, басы, ұзақтығы, иілімі)
const at = (t, a, d, e = E.io3) => e(clamp((t - a) / d));
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const lin = h => new T.Color(h).convertSRGBToLinear();
Object.assign(X, {PI, TAU, D2R, clamp, lerp, ss, s5, E, at, rng, V, lin});

/* ---------------------------------------------------------------- түстер: кітаптың кремі, күмбездің ферузасы, зер */
const PAL = X.PAL = {ink: '#16302B', cream: '#F6EBD3', paper: '#EBDDBE', gold: '#D9A441', goldHi: '#FFD98A', firuza: '#1F8E8A', green: '#1E5A4A', clay: '#C4623A', rose: '#D98A7E', wood: '#8A5A3A'};

/* ---------------------------------------------------------------- шу */
const _perm = (() => { const r = rng(7), p = Array.from({length: 256}, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } return p.concat(p); })();
const _g2 = (h, x, y) => { const a = (h & 7) * PI / 4; return Math.cos(a) * x + Math.sin(a) * y; };
function noise2(x, y) {
  const X0 = Math.floor(x), Y0 = Math.floor(y), xf = x - X0, yf = y - Y0, xi = X0 & 255, yi = Y0 & 255;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const aa = _perm[_perm[xi] + yi], ab = _perm[_perm[xi] + yi + 1], ba = _perm[_perm[xi + 1] + yi], bb = _perm[_perm[xi + 1] + yi + 1];
  return lerp(lerp(_g2(aa, xf, yf), _g2(ba, xf - 1, yf), u), lerp(_g2(ab, xf, yf - 1), _g2(bb, xf - 1, yf - 1), u), v) * 1.4;
}
const fbm = (x, y, o = 4) => { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * noise2(x * f, y * f); f *= 2.03; a *= .5; } return s; };
Object.assign(X, {noise2, fbm});
const GLN = X.GLN = `
float h21(vec2 p){p=fract(p*vec2(233.34,851.73));p+=dot(p,p+23.45);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm2(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
`;

/* ---------------------------------------------------------------- канвас, қағаз талшығы */
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function ctex(c, o = {}) { const t = new T.CanvasTexture(c); t.encoding = o.srgb === false ? T.LinearEncoding : T.sRGBEncoding; t.anisotropy = 8;
  if (o.rep) { t.wrapS = t.wrapT = T.RepeatWrapping; } return t; }
const grainTex = (() => { const S = 256, c = canvas(S, S), g = c.getContext('2d'), r = rng(31); g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 5200; i++) { const x = r() * S, y = r() * S, a = r() * TAU, l = 3 + r() * 13, v = r() < .5 ? 255 : 0; g.strokeStyle = `rgba(${v},${v},${v},${.035 + r() * .05})`; g.lineWidth = .6 + r() * .9;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { if (x + ox < -20 || x + ox > S + 20 || y + oy < -20 || y + oy > S + 20) continue; g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l, x + ox + Math.cos(a + .5) * l * 1.6, y + oy + Math.sin(a + .5) * l * 1.6); g.stroke(); } }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.LinearEncoding; t.anisotropy = 4; return t; })();
X.canvas = canvas; X.ctex = ctex; X.grainTex = grainTex;

/* ---------------------------------------------------------------- қағаз материалы (Lambert + талшық + уақыт реңкі) */
const SH = X.SH = {tGrain: {value: grainTex}, uSpread: {value: 0}, uTints: {value: Array.from({length: 5}, () => V(1, 1, 1))}, uStepW: {value: 40}, uTime: {value: 0}};
const _mc = new Map();
function patch(m, o = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, SH, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vLP,vLN,vWP;uniform float uTime;${o.vhead || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vert || ''}\nvLP=transformed;vLN=normal;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
vWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;vLP+=vec3(instanceMatrix[3][0],instanceMatrix[3][1],instanceMatrix[3][2]);
#else
vWP=(modelMatrix*vec4(transformed,1.)).xyz;
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLP,vLN,vWP;uniform sampler2D tGrain;uniform float uSpread,uStepW,uTime;uniform vec3 uTints[5];${o.fhead || ''}
float grain(){vec3 w=abs(vLN);w/=(w.x+w.y+w.z);return texture2D(tGrain,vLP.yz*.33).r*w.x+texture2D(tGrain,vLP.xz*.33).r*w.y+texture2D(tGrain,vLP.xy*.33).r*w.z;}
vec3 dayTint(float x){float k=clamp(x/uStepW-.5,0.,3.999);int i=int(floor(k));float f=smoothstep(.34,.66,fract(k));vec3 a=uTints[0],b=uTints[1];if(i==1){a=uTints[1];b=uTints[2];}else if(i==2){a=uTints[2];b=uTints[3];}else if(i==3){a=uTints[3];b=uTints[4];}return mix(a,b,f);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb*=1.+(grain()-.5)*${(o.grain ?? .34).toFixed(3)};${o.frag || ''}`)
      .replace('#include <output_fragment>', `${o.noTint ? '' : 'outgoingLight*=mix(vec3(1.),dayTint(vWP.x),uSpread);'}${o.out || ''}\n#include <output_fragment>`);
  };
  m.customProgramCacheKey = () => 'nz' + (o.key || '') + (o.grain ?? '');
  return m;
}
function paper(c, o = {}) {
  const {key, ...p} = o, k = c + '|' + JSON.stringify(p);
  let m = _mc.get(k);
  if (!m) { const q = {...p}; if (q.emissive) q.emissive = lin(q.emissive); const gr = q.grain; delete q.grain;
    m = patch(new T.MeshLambertMaterial({color: lin(c), ...q}), {grain: gr, key: gr === undefined ? '' : 'g' + gr}); _mc.set(k, m); }
  return m;
}
X.paper = paper; X.patch = patch;
const vcMat = X.vcMat = patch(new T.MeshLambertMaterial({vertexColors: true}), {key: 'vc'});
X.vcNT = patch(new T.MeshLambertMaterial({vertexColors: true}), {key: 'vcnt', noTint: 1});
const vcMat2 = X.vcMat2 = patch(new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide}), {key: 'vc2'});
// зер (алтын фольга): Lambert + жасанды шағылыс
const gold = X.gold = (o = {}) => { const u = o.u || {}; for (const [k, v] of [['uFill', 1], ['uSweep', -999], ['uSwW', 9]]) u[k] = u[k] || {value: v};
  const m = patch(new T.MeshLambertMaterial({color: lin(o.c || '#D39A35'), side: o.side || T.FrontSide, emissive: lin(o.e || '#5A3506'), map: o.map || null, transparent: !!o.map, depthWrite: !o.map}), {key: 'gold' + (o.map ? 'm' : ''), grain: .1, uniforms: u, fhead: 'uniform float uFill,uSweep,uSwW;',
  out: `{vec3 N=normalize(vNormal);vec3 R=reflect(-normalize(vViewPosition),N);float b=smoothstep(-.1,.75,R.y)*.55+pow(max(0.,sin(R.y*5.+R.x*3.2+.6)),5.)*.9;outgoingLight+=vec3(1.,.72,.3)*b*.75;float q=(vWP.x-vWP.z*.35-uSweep)/uSwW;outgoingLight=outgoingLight*mix(.05,1.,uFill)+vec3(1.,.86,.58)*exp(-q*q)*1.5*uFill;}`}); m.userData.u = u; return m; };

/* ---------------------------------------------------------------- геометрия көмекшілері */
const m4 = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz));
// [геометрия, матрица, түс | (x,y,z)=>түс] тізімін бір торға біріктіру
function merge(list) {
  let n = 0; const parts = list.map(([g, m, c]) => { const gg = g.index ? g.toNonIndexed() : g.clone(); if (m) gg.applyMatrix4(m); n += gg.attributes.position.count; return [gg, c]; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0; const memo = new Map();
  const col = h => { let c = memo.get(h); if (!c) memo.set(h, c = lin(h)); return c; };
  for (const [g, c] of parts) { const pa = g.attributes.position.array, k = g.attributes.position.count; P.set(pa, o * 3); N.set(g.attributes.normal.array, o * 3);
    const fn = typeof c === 'function', cc = fn ? null : c && c.isColor ? c : col(c);
    for (let i = 0; i < k; i++) { let q = cc; if (fn) { const v = c(pa[i * 3], pa[i * 3 + 1], pa[i * 3 + 2], g.attributes.normal.array[i * 3 + 1]); q = v.isColor ? v : col(v); } C[(o + i) * 3] = q.r; C[(o + i) * 3 + 1] = q.g; C[(o + i) * 3 + 2] = q.b; } o += k; }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setAttribute('color', new T.BufferAttribute(C, 3));
  G.computeBoundingSphere(); return G;
}
const shape = pts => { const s = new T.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
// қағаз парақ: пішін + аздаған қалыңдық
const sheet = (s, d = .08, seg = 10) => { const g = new T.ExtrudeGeometry(s, {depth: d, bevelEnabled: false, curveSegments: seg}); g.translate(0, 0, -d / 2); return g; };
function rrect(w, h, r, x0 = -w / 2, y0 = -h / 2) { const s = new T.Shape(), x = x0, y = y0;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
// сүйір арка (михраб пішіні): ені w, биіктігі h
function archPath(w, h, o = {}) { const s = new (o.hole ? T.Path : T.Shape)(), a = w / 2, sp = h - (o.rise || w * .62), x = o.x || 0, y = o.y || 0;
  s.moveTo(x - a, y); s.lineTo(x - a, y + sp); s.bezierCurveTo(x - a, y + sp + (h - sp) * .58, x - a * .42, y + sp + (h - sp) * .74, x, y + h);
  s.bezierCurveTo(x + a * .42, y + sp + (h - sp) * .74, x + a, y + sp + (h - sp) * .58, x + a, y + sp); s.lineTo(x + a, y); s.lineTo(x - a, y); return s; }
const star8 = (R, r) => { const p = []; for (let i = 0; i < 16; i++) { const a = i * PI / 8, q = i % 2 ? r : R; p.push([Math.cos(a) * q, Math.sin(a) * q]); } return shape(p); };
// ай: сыртқы доға + ішкі доға
function crescent(R, k = .8, off = .34) { const s = new T.Shape(), n = 40, p = [], a0 = .62; for (let i = 0; i <= n; i++) { const a = a0 + (TAU - 2 * a0) * i / n; p.push([Math.cos(a) * R, Math.sin(a) * R]); }
  const q = p[p.length - 1], c = [R * off, 0], r2 = Math.hypot(p[0][0] - c[0], p[0][1]), b0 = Math.atan2(q[1], q[0] - c[0]), b1 = Math.atan2(p[0][1], p[0][0] - c[0]); const sweep = TAU - ((b1 - b0 + TAU) % TAU);
  for (let i = 1; i < n; i++) { const a = b0 - sweep * i / n; p.push([c[0] + Math.cos(a) * r2, Math.sin(a) * r2]); } return shape(p); }
// ауданы нөл үшбұрыштың нормалі де нөл болады → normalize() NaN береді де, bloom жарқылға айналдырады. Көрші нормаль көшіріледі
const fixN = g => { const at = g.attributes.normal; if (!at || g.userData.fixN) return g; g.userData.fixN = 1; const a = at.array; let l = -1, lead = 0;
  for (let i = 0; i < a.length; i += 3) { if (a[i] * a[i] + a[i + 1] * a[i + 1] + a[i + 2] * a[i + 2] > 1e-10) { if (l < 0) lead = i; l = i; } else if (l >= 0) { a[i] = a[l]; a[i + 1] = a[l + 1]; a[i + 2] = a[l + 2]; } }
  for (let i = 0; i < lead; i += 3) { a[i] = a[lead]; a[i + 1] = a[lead + 1]; a[i + 2] = a[lead + 2]; } return g; };
const mesh = (g, m, parent, x = 0, y = 0, z = 0, o = {}) => { const q = new T.Mesh(fixN(g), m); q.position.set(x, y, z); if (o.r) q.rotation.set(...o.r); if (o.s) typeof o.s === 'number' ? q.scale.setScalar(o.s) : q.scale.set(...o.s);
  q.castShadow = o.cast !== false; q.receiveShadow = o.recv !== false; if (parent) parent.add(q); return q; };
const group = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };
Object.assign(X, {m4, merge, shape, sheet, rrect, archPath, star8, crescent, mesh, group,
  GB: new T.BoxGeometry(1, 1, 1), GS: new T.SphereGeometry(1, 24, 16), GC: new T.CylinderGeometry(1, 1, 1, 24), GP: new T.PlaneGeometry(1, 1)});

/* ---------------------------------------------------------------- сахна, камера, жарық */
const scene = X.scene = new T.Scene(), cam = X.cam = new T.PerspectiveCamera(32, 16 / 9, .1, 1400);
scene.fog = new T.Fog(0xffffff, 40, 200);
const sun = X.sun = new T.DirectionalLight(0xffffff, 1), hemi = X.hemi = new T.HemisphereLight(0xffffff, 0xffffff, .6);
sun.castShadow = true; sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; sun.shadow.radius = 3.2;
scene.add(sun, sun.target, hemi);
const LAMPS = X.LAMPS = [0, 1, 2].map(() => { const l = new T.PointLight(0xffb45a, 0, 14, 1.6); scene.add(l); return l; });

/* ---------------------------------------------------------------- тәулік: k = 0 таң · 1 бесін · 2 екінті · 3 ақшам · 4 құптан · 5 келесі таң */
const c3 = h => { const c = lin(h); return V(c.r, c.g, c.b); };
const TIMES = X.TIMES = [
  {top: '#7C9BC9', mid: '#F0BFB2', hor: '#FFE3B8', sun: '#FFC896', sunI: 1.1, hs: '#D2D2EA', hg: '#EFCBAE', hI: .74, az: -52, el: 25, card: '#FFF1E2', ink: '#3A3350', expo: 1.0, bloom: .32, star: 0, tint: [1.02, .93, .95]},
  {top: '#3A9DB4', mid: '#93D2CF', hor: '#EDF6E3', sun: '#FFF4DC', sunI: .86, hs: '#D4F0F0', hg: '#DDE3BC', hI: .66, az: -24, el: 58, card: '#FFFFFF', ink: '#16302B', expo: 1.0, bloom: .2, star: 0, tint: [1.0, 1.02, 1.0]},
  {top: '#7DB7A9', mid: '#F6DDA2', hor: '#FDF0CC', sun: '#FFD993', sunI: .98, hs: '#F3E4C2', hg: '#DDB06C', hI: .58, az: 38, el: 31, card: '#FFF6E0', ink: '#3A2A18', expo: 1.0, bloom: .28, star: 0, tint: [1.05, .96, .8]},
  {top: '#35275C', mid: '#A8426B', hor: '#FF9D55', sun: '#FF9050', sunI: .95, hs: '#8A6CB0', hg: '#C8644C', hI: .6, az: 66, el: 11, card: '#FFD9C0', ink: '#221634', expo: 1.0, bloom: .42, star: .18, tint: [.98, .66, .62]},
  {top: '#06172A', mid: '#0E3347', hor: '#2C6A73', sun: '#A6D2E6', sunI: .4, hs: '#3E7590', hg: '#173A48', hI: .62, az: -36, el: 42, card: '#A9C6D2', ink: '#04101A', expo: 1.0, bloom: .6, star: 1, tint: [.36, .55, .68]},
].map(o => ({...o, top: c3(o.top), mid: c3(o.mid), hor: c3(o.hor), sun: c3(o.sun), hs: c3(o.hs), hg: c3(o.hg), card: c3(o.card), ink: c3(o.ink), tint: V(...o.tint)}));
SH.uTints.value.forEach((v, i) => v.copy(TIMES[i].tint));
const ENV = X.ENV = {};   // ағымдағы күй
function timeAt(k) { k = ((k % 5) + 5) % 5; const i = Math.floor(k), f = k - i, a = TIMES[i], b = TIMES[(i + 1) % 5], o = {};
  for (const q in a) o[q] = a[q].isVector3 ? a[q].clone().lerp(b[q], f) : lerp(a[q], b[q], f);
  if (i === 4) { o.az = lerp(-36, -62, f); } return o; }
X.timeAt = timeAt;
const skyU = {uTop: {value: V()}, uMid: {value: V()}, uHor: {value: V()}, uSun: {value: V(0, 1, 0)}, uSunC: {value: V()}, uDark: {value: 0}, uGlow: {value: 1}, uSpread: SH.uSpread, uTime: SH.uTime,
  uT: {value: TIMES.map(t => t.top)}, uM: {value: TIMES.map(t => t.mid)}, uH: {value: TIMES.map(t => t.hor)}, uSX: {value: new T.Vector2(-.5, .5)}, uRes: {value: new T.Vector2(1600, 900)}};
X.skyU = skyU;
const sky = X.sky = new T.Mesh(new T.SphereGeometry(900, 32, 24), new T.ShaderMaterial({side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 vD;uniform vec3 uTop,uMid,uHor,uSun,uSunC,uT[5],uM[5],uH[5];uniform float uDark,uGlow,uSpread,uTime;uniform vec2 uSX,uRes;
${GLN}
vec3 g3(vec3 h,vec3 m,vec3 t,float y){return y<.3?mix(h,m,smoothstep(-.06,.3,y)):mix(m,t,smoothstep(.3,.95,y));}
vec3 pick(vec3 a[5],float k){int i=int(floor(k));float f=smoothstep(.1,.9,fract(k));if(i==0)return mix(a[0],a[1],f);if(i==1)return mix(a[1],a[2],f);if(i==2)return mix(a[2],a[3],f);return mix(a[3],a[4],f);}
void main(){vec3 d=normalize(vD);float y=d.y*1.55;vec3 c=g3(uHor,uMid,uTop,y);
 float sd=max(dot(d,uSun),0.);c+=uSunC*(pow(sd,5.)*.16+pow(sd,40.)*.35)*uGlow;
 if(uSpread>0.){float k=clamp(mix(uSX.x,uSX.y,gl_FragCoord.x/uRes.x),0.,3.999);vec3 s=g3(pick(uH,k),pick(uM,k),pick(uT,k),gl_FragCoord.y/uRes.y*1.02-.12);c=mix(c,s,uSpread);}
 float q=n2(gl_FragCoord.xy*.9)*.5+fbm2(d.xy*60.)*.5;c*=1.+(q-.5)*.045;
 vec3 dk=mix(vec3(.0040,.0046,.0085),vec3(.0016,.0018,.0036),smoothstep(.0,.9,abs(d.y)));c=mix(c,dk,uDark);
 gl_FragColor=vec4(c,1.);}`}));
sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
const CARD = X.CARD = {uTint: {value: V(1, 1, 1)}, uFogC: {value: V()}, uFogR: {value: new T.Vector2(40, 200)}, uSpread: SH.uSpread, uTints: SH.uTints, uStepW: SH.uStepW};
// Орта (env) өрістері: k — тәулік уақыты; dark — аспан қараңғы бөлмеге айналады; spread — әр тақта өз уақытының түсінде;
// sunK/hemiK — жарық еселігі; az/el + sunW — жарық бағытын ауыстыру; sd/sunA — аспандағы Күн орны мен айқындығы; mo/moonA — Ай
const DEF = X.ENVDEF = {k: 1, dark: 0, spread: 0, sunK: 1, hemiK: 1, sunW: 0, warm: 0, fogN: 44, fogF: 190, shadow: 16, expo: 1, bloomK: 1, ink: .62, vig: .3, glow: 1, card: 1, sunR: 24, sunA: 0, moonA: 0, coc: 5, focus: 14, flash: 0, fade: 0, cloudA: 1, starA: 1, wide: 0, sat: 1.04};
X.mixEnv = (a, b, f) => { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const va = a[k] ?? (k in DEF ? DEF[k] : b[k]), vb = b[k] ?? (k in DEF ? DEF[k] : a[k]);
  o[k] = typeof va === 'number' ? lerp(va, vb, f) : va && va.isVector3 ? va.clone().lerp(vb, f) : Array.isArray(va) ? va.map((q, i) => lerp(q, vb[i], f)) : f < .5 ? va : vb; } return o; };
X.applyEnv = e0 => { const e = {...DEF, ...e0}, t = timeAt(e.k); Object.assign(ENV, e, {t});
  skyU.uTop.value.copy(t.top); skyU.uMid.value.copy(t.mid); skyU.uHor.value.copy(t.hor); skyU.uDark.value = e.dark; skyU.uSunC.value.copy(t.sun); skyU.uGlow.value = e.glow * max(e.sunA, .35);
  const az = lerp(t.az, e.az ?? t.az, e.sunW) * D2R, el = lerp(t.el, e.el ?? t.el, e.sunW) * D2R, dir = V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el) * .8).normalize(), sd = e.sd || [Math.sin(az), Math.sin(el) * .6];
  skyU.uSun.value.set(sd[0], sd[1], -1).normalize();
  const tg = e.at || V(), R = e.shadow; sun.target.position.copy(tg); sun.position.copy(tg).addScaledVector(dir, R * 4);
  const sc = sun.shadow.camera; sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = R * .4; sc.far = R * 9; sc.updateProjectionMatrix(); sun.shadow.normalBias = .02 + R * .0022;
  const w = e.warm, sl = (v, c) => lerp(v, c, w); sun.color.setRGB(sl(t.sun.x, 1), sl(t.sun.y, .72), sl(t.sun.z, .42)); sun.intensity = lerp(t.sunI, 1, w) * e.sunK;
  hemi.color.setRGB(sl(t.hs.x, .5), sl(t.hs.y, .55), sl(t.hs.z, .68)); hemi.groundColor.setRGB(sl(t.hg.x, .3), sl(t.hg.y, .24), sl(t.hg.z, .2)); hemi.intensity = lerp(t.hI, .6, w) * e.hemiK;
  const fc = t.hor.clone().lerp(t.mid, .35).lerp(V(.0034, .0040, .0074), e.dark); scene.fog.color.setRGB(fc.x, fc.y, fc.z); scene.fog.near = e.fogN; scene.fog.far = e.fogF;
  CARD.uTint.value.copy(t.card).lerp(V(1, .94, .84), max(w, e.dark * .6)).multiplyScalar(e.card); CARD.uFogC.value.copy(fc); CARD.uFogR.value.set(e.fogN, e.fogF);
  SH.uSpread.value = e.spread; if (e.sx) skyU.uSX.value.set(...e.sx);
  PU.uExpo.value = e.expo * t.expo; PU.uBloom.value = lerp(t.bloom, .55, e.dark) * e.bloomK; PU.uInk.value.copy(t.ink).lerp(V(.01, .012, .016), e.dark); PU.uInkA.value = e.ink; PU.uVig.value = e.vig; PU.uSat.value = e.sat;
  PU.uFocus.value = e.focus; PU.uCoc.value = e.coc; PU.uFlash.value = e.flash; PU.uFade.value = e.fade; return ENV; };

/* ---------------------------------------------------------------- рендерер және кейінгі өңдеу */
let R, W = 1600, H = 900, MSAA = 4; const rt = X.rt = {};
const mk = (w, h, o) => new T.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), Object.assign({minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false}, o));
function alloc() {
  Object.values(rt).forEach(r => { if (r.depthTexture) r.depthTexture.dispose(); r.dispose(); }); const HF = T.HalfFloatType;
  const dt = new T.DepthTexture(W, H, T.UnsignedIntType); dt.minFilter = dt.magFilter = T.NearestFilter;
  rt.hdr = mk(W, H, {type: HF, depthBuffer: true, samples: MSAA, depthTexture: dt});
  rt.ink = mk(W, H, {type: HF});
  rt.q1 = mk(W >> 1, H >> 1, {type: HF}); rt.q1b = mk(W >> 1, H >> 1, {type: HF}); rt.q2 = mk(W >> 2, H >> 2, {type: HF}); rt.q2b = mk(W >> 2, H >> 2, {type: HF}); rt.q3 = mk(W >> 3, H >> 3, {type: HF}); rt.q3b = mk(W >> 3, H >> 3, {type: HF});
  for (const k of ['A', 'B']) rt[k] = mk(W, H, {});
  PU.uPx.value.set(1 / W, 1 / H); skyU.uRes.value.set(W, H);
}
X.size = () => [W, H];
X.setSize = (w, h) => { W = w; H = h; R.setSize(w, h, false); alloc(); };
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const sm = X.sm = (fs, u) => new T.ShaderMaterial({vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false});
const fsS = new T.Scene(), fsC = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsQ = new T.Mesh(new T.PlaneGeometry(2, 2)); fsQ.frustumCulled = false; fsS.add(fsQ);
const pass = X.pass = (m, t) => { fsQ.material = m; R.setRenderTarget(t); R.render(fsS, fsC); };
const mDown = sm(`uniform sampler2D t;uniform vec2 px;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv+px*vec2(-1.,-1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px*vec2(1.,1.)).rgb;gl_FragColor=vec4(min(c*.25,vec3(40.)),1.);}`, {t: {value: null}, px: {value: new T.Vector2()}});
const mBlur = sm(`uniform sampler2D t;uniform vec2 dir;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb*.227027;c+=(texture2D(t,vUv+dir*1.384615).rgb+texture2D(t,vUv-dir*1.384615).rgb)*.316216;c+=(texture2D(t,vUv+dir*3.230769).rgb+texture2D(t,vUv-dir*3.230769).rgb)*.070270;gl_FragColor=vec4(c,1.);}`, {t: {value: null}, dir: {value: new T.Vector2()}});
const down = (s, d) => { mDown.uniforms.t.value = s.texture; mDown.uniforms.px.value.set(.5 / s.width, .5 / s.height); pass(mDown, d); };
const blur = (a, b, k = 1) => { mBlur.uniforms.t.value = a.texture; mBlur.uniforms.dir.value.set(k / a.width, 0); pass(mBlur, b); mBlur.uniforms.t.value = b.texture; mBlur.uniforms.dir.value.set(0, k / a.height); pass(mBlur, a); };
const PU = X.PU = {uPx: {value: new T.Vector2()}, tC: {value: null}, tD: {value: null}, tB1: {value: null}, tB2: {value: null}, tB3: {value: null}, uNF: {value: new T.Vector2(.1, 1400)}, uInk: {value: V()}, uInkA: {value: .6},
  uFocus: {value: 12}, uCoc: {value: 0}, uExpo: {value: 1}, uBloom: {value: .3}, uSat: {value: 1.04}, uVig: {value: .34}, uTime: SH.uTime, uFlash: {value: 0}, uFade: {value: 0}};
const LIND = 'float ld(vec2 uv){float z=texture2D(tD,uv).r*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}';
// сия контуры: 1/z лапласианы (жазықтықта нөл, шет пен қырда үлкен)
const mInk = sm(`uniform sampler2D tC,tD;uniform vec2 uPx,uNF;uniform vec3 uInk;uniform float uInkA,uFocus,uCoc;varying vec2 vUv;${LIND}
bool bad(vec3 c){return any(isnan(c))||any(isinf(c));}
void main(){vec3 c=texture2D(tC,vUv).rgb;if(bad(c)){c=texture2D(tC,vUv+vec2(uPx.x*2.,0.)).rgb;if(bad(c))c=texture2D(tC,vUv-vec2(0.,uPx.y*3.)).rgb;if(bad(c))c=vec3(0.);}c=clamp(c,0.,24.);float d=ld(vUv);if(uInkA>.001&&d<420.){float w=1./d;vec2 p=uPx*max(1.,1./(uPx.y*1000.));
 float e=abs(1./ld(vUv+vec2(p.x,0.))+1./ld(vUv-vec2(p.x,0.))-2.*w)+abs(1./ld(vUv+vec2(0.,p.y))+1./ld(vUv-vec2(0.,p.y))-2.*w);
 e=smoothstep(.0055,.03,e*d);float k=clamp(abs(1./max(d,.03)-1./uFocus)*uCoc,0.,1.);e*=uInkA*exp(-d*.0062)*(1.-k*.6);c=mix(c,uInk*(.25+.5*dot(c,vec3(.3333))),e);}
 gl_FragColor=vec4(c,1.);}`, PU);
const mComp = sm(`uniform sampler2D tC,tD,tB1,tB2,tB3;uniform vec2 uPx,uNF;uniform float uFocus,uCoc,uExpo,uBloom,uSat,uVig,uTime,uFlash,uFade;varying vec2 vUv;
${GLN}${LIND}
vec3 tone(vec3 c){vec3 a=vec3(.72),k=max(c-a,0.);return min(c,a)+(1.-a)*(1.-exp(-k/(1.-a)));}
void main(){vec3 c=texture2D(tC,vUv).rgb;
 if(uCoc>0.){float d=ld(vUv);float k=clamp(abs(1./max(d,.03)-1./uFocus)*uCoc,0.,1.);vec3 b1=texture2D(tB1,vUv).rgb,b2=texture2D(tB2,vUv).rgb;c=mix(c,mix(b1,b2,smoothstep(.4,1.,k)),smoothstep(.02,.42,k));}
 vec3 g=texture2D(tB1,vUv).rgb*.2+texture2D(tB2,vUv).rgb*.35+texture2D(tB3,vUv).rgb*.45;float l=dot(g,vec3(.2126,.7152,.0722));c+=g*(max(l-.82,0.)/max(l,1e-4))*uBloom*1.6+g*uBloom*.045;
 c*=uExpo;c+=vec3(1.,.9,.7)*uFlash;c=tone(c);c=pow(c,vec3(1./2.2));
 float y=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(y),c,uSat);vec2 q=vUv-.5;c*=1.-uVig*dot(q,q)*1.5;c+=(h21(vUv*913.7+fract(uTime*.37))-.5)*.016;c*=1.-uFade;
 gl_FragColor=vec4(c,1.);}`, PU);
X.renderShot = target => {
  PU.uNF.value.set(cam.near, cam.far); R.setClearColor(0x000000, 1); R.setRenderTarget(rt.hdr); R.clear(); R.render(scene, cam);
  PU.tC.value = rt.hdr.texture; PU.tD.value = rt.hdr.depthTexture; pass(mInk, rt.ink);
  down(rt.ink, rt.q1); blur(rt.q1, rt.q1b, 1.1); down(rt.q1, rt.q2); blur(rt.q2, rt.q2b, 1.3); down(rt.q2, rt.q3); blur(rt.q3, rt.q3b, 1.8); blur(rt.q3, rt.q3b, 3);
  PU.tC.value = rt.ink.texture; PU.tB1.value = rt.q1.texture; PU.tB2.value = rt.q2.texture; PU.tB3.value = rt.q3.texture; pass(mComp, target);
};
X.init3 = (cv, o = {}) => {
  R = X.R = new T.WebGLRenderer({canvas: cv, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.preserve});
  R.setPixelRatio(1); R.autoClear = false; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.outputEncoding = T.LinearEncoding; R.toneMapping = T.NoToneMapping;
  if (o.msaa !== undefined) MSAA = o.msaa; sun.shadow.mapSize.set(o.shadow || 2048, o.shadow || 2048); X.setSize(o.w || 1600, o.h || 900);
};
X.setCam = (p, l, fov, roll = 0) => { cam.position.copy(p); cam.up.set(Math.sin(roll), Math.cos(roll), 0); cam.lookAt(l); cam.fov = fov; cam.aspect = W / H; cam.near = .15; cam.far = 1400; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };

/* ---------------------------------------------------------------- жарқыл спрайты (аддитив) */
const glowTex = (() => { const S = 128, c = canvas(S, S), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(255,255,255,.55)'); r.addColorStop(.3, 'rgba(255,255,255,.32)'); r.addColorStop(.45, 'rgba(255,255,255,.16)'); r.addColorStop(.62, 'rgba(255,255,255,.07)'); r.addColorStop(.8, 'rgba(255,255,255,.02)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, S, S); return ctex(c, {srgb: false}); })();
X.glowTex = glowTex;
X.glow = (parent, col = '#FFD28A', size = 1, a = 1) => { const c = lin(col), m = new T.SpriteMaterial({map: glowTex, color: c, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: a, fog: false}), s = new T.Sprite(m); s.scale.setScalar(size); s.userData.c = c.clone(); if (parent) parent.add(s);
  s.pow = (p, z) => { m.color.copy(s.userData.c).multiplyScalar(p); s.visible = p > .002; if (z) s.scale.setScalar(z); }; return s; };
// жарқын (HDR) түс
X.emit = (col, k = 1, o = {}) => new T.MeshBasicMaterial({color: lin(col).multiplyScalar(k), fog: false, ...o});
})();
