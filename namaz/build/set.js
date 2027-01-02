/* =====================================================================
   ҚАҒАЗ ДҮНИЕ — бес алып тақтадан қаланған баспалдақ.
   Әр тақта — бір намаз уақыты: таң · бесін · екінті · ақшам · құптан. Бір тақтаның үсті — бір тараудың сахнасы.
   Бір ағаш бес тақтада бес күйде тұрады: өскін → гүл → жеміс → жалаңаш бұтақ → қар мен шам.
   ===================================================================== */
(() => {
const X = NZ, T = THREE, {PI, TAU, D2R, clamp, lerp, ss, rng, V, lin, m4, merge, shape, sheet, rrect, archPath, star8, crescent, mesh, group, noise2, fbm, E, GB, GS, GC, paper, shade} = X;
const {sin, cos, abs, floor, hypot, max, min} = Math;
const SW = X.SW = 40, SHH = X.SHH = 10, ZF = X.ZF = 13, ZB = X.ZB = -27;
X.P3 = (k, x, y, z) => V(k * SW + x, k * SHH + y, z);   // k тақтадағы жергілікті нүкте → әлем

/* ---------------------------------------------------------------- 3D қағаз әріптер */
const _gs = new Map();
function glyphShapes(ch) { if (_gs.has(ch)) return _gs.get(ch); const g = GLYPHS[ch], p = new T.ShapePath(); if (!g) { _gs.set(ch, []); return []; }
  g.d.forEach(c => { if (c[0] === 'M') p.moveTo(c[1], c[2]); else if (c[0] === 'L') p.lineTo(c[1], c[2]); else if (c[0] === 'Q') p.quadraticCurveTo(c[1], c[2], c[3], c[4]); else p.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]); });
  const s = p.toShapes(false); _gs.set(ch, s); return s; }
// мәтін → [әріптің геометриясы, x ығысуы]; size — бас әріп биіктігіне жуық
X.letters = (str, size, depth, track = 0) => { let x = 0; const out = []; for (const ch of str) { if (ch === ' ') { x += .24 * size; continue; } const g = GLYPHS[ch]; if (!g) continue; const ge = new T.ExtrudeGeometry(glyphShapes(ch), {depth: depth / size, bevelEnabled: false, curveSegments: 5}); ge.scale(size, size, size); ge.translate(0, 0, -depth / 2); out.push([ge, x, g.w * size]); x += g.w * size + track; } out.width = x - track; return out; };
X.text3 = (str, size, depth, col, track) => { const L = X.letters(str, size, depth, track); return merge(L.map(([g, x]) => [g, m4(x - L.width / 2, 0, 0), col])); };

/* ---------------------------------------------------------------- тақталардың түстері */
const SLAB = X.SLAB = [
  {n: 'ТАҢ', a: '#DB9C8F', b: '#CF8C82', top: '#8FAE93', top2: '#7C9F88', edge: '#F3D9C4', hill: ['#D9B5C6', '#B49ABC', '#8593AD'], leaf: ['#9DBB96', '#86AB8D', '#B4C79F']},
  {n: 'БЕСІН', a: '#2C9893', b: '#258681', top: '#94C06C', top2: '#7FB062', edge: '#DDF0D8', hill: ['#BFE2CC', '#8CC8A9', '#67AE86'], leaf: ['#5FA65A', '#7DBB5E', '#48904F']},
  {n: 'ЕКІНТІ', a: '#DFA643', b: '#D09533', top: '#DDB661', top2: '#CDA250', edge: '#FBEBC0', hill: ['#F3DDA8', '#E6C277', '#CFA252'], leaf: ['#E0A63A', '#D5873A', '#EBC35A']},
  {n: 'АҚШАМ', a: '#A54058', b: '#93354C', top: '#A9634F', top2: '#985445', edge: '#F0B48E', hill: ['#8D4774', '#6B345F', '#4F284C'], leaf: ['#B5523A', '#8E3B3A', '#C9743A']},
  {n: 'ҚҰПТАН', a: '#1F4860', b: '#193D53', top: '#5E8C9C', top2: '#4D7B8C', edge: '#CFE6EC', hill: ['#2C6074', '#214E62', '#183E51'], leaf: ['#2F6170', '#3A7280', '#27525F']},
];
const GRASS = SLAB.map(s => s.top);

/* ---------------------------------------------------------------- қағаз өсімдіктер */
// толқынды шеңбер (ағаш басы)
const blob = (rx, ry, sd, n = 46, k = .09) => { const r = rng(sd), a = r() * TAU, b = r() * TAU, p = []; for (let i = 0; i < n; i++) { const t = i / n * TAU, q = 1 + k * sin(t * 5 + a) + k * .6 * sin(t * 8 + b); p.push([cos(t) * rx * q, sin(t) * ry * q]); } return shape(p); };
// ойыққа кигізілген қағаз ағаш: тік қиылысқан үш парақ
X.pTree = (h, col, sd = 1, o = {}) => { const r = rng(sd), tr = o.trunk || '#7A5138', L = [], ch = h * (o.ch || .62), rx = (o.w || .36) * h, cy = h - ch * .5, n = o.n || 3;
  for (let i = 0; i < 2; i++) L.push([sheet(shape([[-h * .05, 0], [h * .05, 0], [h * .028, h * .6], [-h * .028, h * .6]]), h * .03), m4(0, 0, 0, 1, 1, 1, 0, i * PI / 2, 0), tr]);
  for (let i = 0; i < n; i++) { const a = i / n * PI + .2; if (o.kind === 'pine') { for (let j = 0; j < 3; j++) { const w = rx * (1 - j * .27), y = h * (.22 + j * .24); L.push([sheet(shape([[-w, 0], [-w * .5, h * .03], [0, -h * .02], [w * .5, h * .03], [w, 0], [0, h * .42]]), h * .018), m4(0, y, 0, 1, 1, 1, 0, a, 0), shade(col, j * -.0 + (i % 2) * .08)]); } }
    else L.push([sheet(blob(rx, ch * .55, sd * 7 + i), h * .022), m4(0, cy, 0, 1, 1, 1, 0, a, 0), i % 2 ? shade(col, .09) : col]); }
  if (o.dots) for (let i = 0; i < o.dots; i++) { const a = r() * TAU, u = Math.acos(r() * 1.7 - .85), q = .9; L.push([new T.CircleGeometry(h * .022, 7), m4(cos(a) * sin(u) * rx * q, cy + cos(u) * ch * .5 * q, sin(a) * sin(u) * rx * q, 1, 1, 1, 0, PI / 2 - a, 0), o.dotCol || '#F8E1E0']); }
  return merge(L); };
const tuft = (h, sd) => { const r = rng(sd), L = [], n = 4; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 1.1 + (r() - .5) * .2, q = h * (.7 + r() * .5); L.push([sheet(shape([[-h * .07, 0], [h * .07, 0], [sin(a) * q + .005, cos(a) * q]]), .012), m4(0, 0, (r() - .5) * .08, 1, 1, 1, 0, (r() - .5) * .8, 0), '#FFFFFF']); } return merge(L); };
// тармақталатын ағаш қаңқасы: бес тақтада бірдей — оны тану керек
function branches(sd = 5, H = 1) { const r = rng(sd), seg = [], tips = []; const rec = (p, d, len, rad, lv) => { const q = p.clone().addScaledVector(d, len); seg.push([p, q, rad, rad * .68]); if (lv === 0) { tips.push([q, d]); return; } if (lv < 3) tips.push([p.clone().lerp(q, .7), d]);
    const n = lv > 2 ? 3 : 2, a0 = r() * TAU; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU + (r() - .5) * .6, tl = .5 + r() * .34, u = V(cos(a), 0, sin(a) * .8); const dd = d.clone().multiplyScalar(cos(tl)).addScaledVector(u.sub(d.clone().multiplyScalar(u.dot(d))).normalize(), sin(tl)); dd.y += .12; rec(q, dd.normalize(), len * (.72 + r() * .12), rad * .66, lv - 1); } };
  rec(V(), V(.05, 1, 0).normalize(), 1.9 * H, .26 * H, 4); return {seg, tips}; }
const BR = branches(11);
const limb = (a, b, r0, r1, col) => { const d = b.clone().sub(a), L = d.length(), g = new T.CylinderGeometry(r1, r0, L, 7, 1); g.translate(0, L / 2, 0); const q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()); return [g, new T.Matrix4().compose(a, q, V(1, 1, 1)), col]; };
const leafG = (() => { const s = new T.Shape(); s.moveTo(0, -.5); s.quadraticCurveTo(.36, -.08, 0, .5); s.quadraticCurveTo(-.36, -.08, 0, -.5); const g = new T.ShapeGeometry(s, 5); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, abs(p.getX(i)) * .55); g.computeVertexNormals(); return g; })();
X.leafG = leafG;
X.lifeTree = k => {   // бір ағаштың бес жасы
  const g = new T.Group(), bark = ['#8A6A4E', '#7A5138', '#7A4E30', '#5E3A34', '#3E5560'][k], r = rng(40 + k);
  if (k === 0) { const L = [limb(V(), V(.03, .62, 0), .05, .035, '#7FA06A'), limb(V(.03, .6, 0), V(-.02, 1.15, 0), .035, .02, '#8DB274')]; for (const [x, y, rz, s] of [[.2, .55, -1.05, .5], [-.18, .72, 1.1, .46], [.15, .95, -.8, .42], [-.12, 1.1, .7, .36], [.0, 1.35, 0, .4]]) L.push([leafG, m4(x, y, .02, s * .8, s, s, 0, 0, rz), '#8FC27A']); g.add(mesh(merge(L), X.vcMat2)); return g; }
  const S = k === 1 ? 1.02 : 1.08, L = BR.seg.map(([a, b, r0, r1]) => limb(a, b, r0, r1, bark)); const tr = mesh(merge(L), X.vcMat, g); tr.scale.setScalar(S);
  const cols = {1: ['#6DB35C', '#84C468', '#549A50', '#9BD07A'], 2: ['#E9B13F', '#DE8C3A', '#F1C95E', '#C96A35'], 3: ['#C9743A', '#A8453A'], 4: []}[k], N = {1: 820, 2: 820, 3: 46, 4: 0}[k];
  if (N) { const im = new T.InstancedMesh(leafG, X.patch(new T.MeshLambertMaterial({side: T.DoubleSide}), {key: 'leaf', grain: .2}), N), c = new T.Color(); for (let i = 0; i < N; i++) { const [p, d] = BR.tips[floor(r() * BR.tips.length)], q = p.clone().multiplyScalar(S).add(V((r() - .5) * 1.25, (r() - .5) * .95, (r() - .5) * 1.25)), s = (k === 3 ? .34 : .42) + r() * .3;
      im.setMatrixAt(i, m4(q.x, q.y, q.z, s, s, s, r() * 3, r() * TAU, r() * 3)); im.setColorAt(i, c.copy(lin(cols[floor(r() * cols.length)]))); } im.castShadow = true; im.receiveShadow = true; g.add(im); }
  const at2 = (n, f) => { const Q = []; for (let i = 0; i < n; i++) { const [p, d] = BR.tips[floor(r() * BR.tips.length)]; Q.push(f(p.clone().multiplyScalar(S).add(V((r() - .5) * 1.1, (r() - .5) * .8, (r() - .5) * 1.1)), i)); } return Q.flat(); };
  if (k === 1) { const pet = new T.CircleGeometry(.13, 6), L2 = at2(150, q => [[pet, m4(q.x, q.y, q.z, 1, 1, 1, r() * 2 - 1, r() * TAU, 0), r() < .5 ? '#FFF6F2' : '#F9D5D3']]); g.add(mesh(merge(L2), X.vcMat2)); }
  if (k === 2) { const ap = new T.SphereGeometry(.17, 10, 8), L2 = at2(38, q => [[ap, m4(q.x, q.y - .1, q.z), r() < .6 ? '#C23B2E' : '#D9543A']]); g.add(mesh(merge(L2), X.vcMat)); }
  if (k === 4) { const L2 = BR.seg.map(([a, b, r0, r1]) => { const d = b.clone().sub(a); if (abs(d.clone().normalize().y) > .96) return null; const u = V(0, max(r0, .05) * .75, 0); return limb(a.clone().add(u), b.clone().add(u), r0 * .8, r1 * .85, '#EAF6FA'); }).filter(Boolean); const sn = mesh(merge(L2), X.vcMat, g); sn.scale.setScalar(S);
    g.lamps = []; const tp = BR.tips.filter(([p]) => p.y > 2.4).sort((a, b) => a[0].x - b[0].x), n = 9; for (let i = 0; i < n; i++) { const p = tp[floor((i + .5) / n * tp.length)][0].clone().multiplyScalar(S), y = .5 + (i % 3) * .35; mesh(GC, paper('#CFE6EC'), g, p.x, p.y - y / 2, p.z, {s: [.008, y, .008], cast: false}); const b = mesh(new T.OctahedronGeometry(.17, 0), X.emit('#FFC766', 1.9), g, p.x, p.y - y - .14, p.z, {cast: false}); b.scale.y = 1.35; const gl = X.glow(g, '#FFB84F', 1.5, .5); gl.position.copy(b.position); g.lamps.push([b, gl]); } }
  return g; };

/* ---------------------------------------------------------------- құрылыстар */
const lathe = (pts, n = 32) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), n);
const domeG = (r, h, n = 36) => { const p = []; for (let i = 0; i <= 22; i++) { const t = i / 22; p.push([max(.001, r * Math.pow(cos(t * PI / 2), .82) * (1 + .13 * sin(PI * min(1, t * 1.25)))), h * (t * .86 + .14 * t * t * t)]); } return lathe(p, n); };
const ribs = (c1, c2, n) => (x, y, z) => (floor((Math.atan2(z, x) / TAU + 1) * n + .25) % 2 ? c1 : c2);
X.domeG = domeG; X.ribs = ribs;
const cresG = (() => { const g = sheet(crescent(1, .8, .34), .22, 20); g.rotateZ(PI / 2); return g; })();
X.cresG = cresG;
const spire = (x, y, z, s, L) => { L.push([GC, m4(x, y + s * .9, z, s * .07, s * 1.8, s * .07), '#E0AC48'], [GS, m4(x, y + s * .5, z, s * .22, s * .22, s * .22), '#E0AC48'], [cresG, m4(x, y + s * 2.35, z, s * .55, s * .55, s * .55), '#E8B654']); };
X.spire = spire;
X.minaret = (h, r, wall, cap, L, x, z) => { L.push([new T.CylinderGeometry(r * .86, r, h * .7, 14), m4(x, h * .35, z), wall], [new T.CylinderGeometry(r * 1.45, r * .95, h * .045, 14), m4(x, h * .71, z), '#E9D7AE'], [new T.CylinderGeometry(r * 1.45, r * 1.45, h * .03, 14), m4(x, h * .745, z), cap], [new T.CylinderGeometry(r * .7, r * .74, h * .14, 12), m4(x, h * .82, z), wall], [new T.ConeGeometry(r * .98, h * .17, 14), m4(x, h * .975, z), cap]); spire(x, h * 1.05, z, r * .9, L); for (let i = 1; i < 4; i++) L.push([new T.CylinderGeometry(r * 1.02, r * 1.02, h * .012, 14), m4(x, h * .17 * i, z), cap]); };
// мешіт: арка-есік, терезелер, күмбез, екі мұнара
X.mosque = (o = {}) => { const g = new T.Group(), L = [], w = o.w || 7, h = o.h || 3.6, d = o.d || 5, wall = o.wall || '#F3E6C9', dm = o.dome || '#1F8E8A', dm2 = o.dome2 || '#17716E', trim = '#E0AC48', dark = o.dark || '#1C4640', lit = o.lit;
  L.push([GB, m4(0, h / 2, 0, w, h, d), wall], [GB, m4(0, h + .1, 0, w + .35, .2, d + .35), trim], [GB, m4(0, h + .32, 0, w - .2, .26, d - .2), wall], [GB, m4(0, .14, 0, w + .5, .28, d + .5), '#DCC9A0']);
  L.push([new T.CylinderGeometry(w * .3, w * .31, .9, 32), m4(0, h + .8, 0), wall], [new T.CylinderGeometry(w * .32, w * .32, .14, 32), m4(0, h + 1.28, 0), trim], [domeG(w * .32, w * .4), m4(0, h + 1.3, 0), ribs(dm, dm2, 14)]); spire(0, h + 1.25 + w * .4, 0, .62, L);
  for (const s of [-1, 1]) { L.push([domeG(w * .1, w * .13, 20), m4(s * w * .39, h + .44, d * .32), ribs(dm, dm2, 8)]); spire(s * w * .39, h + .4 + w * .13, d * .32, .22, L); }
  if (o.min !== 0) for (const s of [-1, 1]) X.minaret(o.mh || 9, .42, wall, dm, L, s * (w / 2 + .75), d * .18);
  // портал
  const po = rrect(w * .36, h * 1.16, .05, -w * .18, 0); po.holes.push(archPath(w * .22, h * .86, {hole: 1})); L.push([sheet(po, .5), m4(0, 0, d / 2 + .2), shade(wall, -.0)], [sheet(rrect(w * .38, .16, .03), .6), m4(0, h * 1.18, d / 2 + .2), trim]);
  g.add(mesh(merge(L), X.vcMat));
  const winM = lit ? X.emit('#FFC062', lit) : paper(dark), dr = mesh(sheet(archPath(w * .22, h * .86), .06), lit ? X.emit('#FFB552', lit * .8) : paper(dark), g, 0, 0, d / 2 + .03, {cast: false}); const wG = sheet(archPath(w * .085, h * .44), .05), wf = sheet((() => { const s = archPath(w * .115, h * .5, {y: -.06}); s.holes.push(archPath(w * .085, h * .44, {hole: 1})); return s; })(), .12);
  for (const s of [-1, 1]) for (const q of [.27, .4]) { mesh(wG, winM, g, s * w * q, h * .28, d / 2 + .03, {cast: false}); mesh(wf, paper(trim), g, s * w * q, h * .28, d / 2 + .05); } g.door = dr; return g; };
X.yurt = (s = 1, c = '#F6ECD6', o = {}) => { const L = [], r = 1.5 * s, h = 1.15 * s; L.push([new T.CylinderGeometry(r, r * 1.02, h, 28), m4(0, h / 2, 0), c], [lathe([[r * 1.04, h], [r * .78, h + .42 * s], [r * .3, h + .8 * s], [.001, h + .86 * s]], 28), null, shade(c, .05)], [new T.CylinderGeometry(r * .24, r * .28, .1 * s, 18), m4(0, h + .86 * s, 0), '#8A5A3A']);
  for (const [y, q, cc] of [[h * .93, .07, '#B8473A'], [h * .5, .05, '#1F8E8A'], [h * .12, .06, '#B8473A']]) L.push([new T.CylinderGeometry(r * 1.03, r * 1.035, q * s, 28, 1, true), m4(0, y, 0), cc]);
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; L.push([new T.CircleGeometry(.1 * s, 4), m4(sin(a) * r * 1.035, h * .72, cos(a) * r * 1.035, 1, 1.3, 1, 0, a, 0), '#D9A441']); }
  L.push([sheet(rrect(.72 * s, .95 * s, .05, -.36 * s, 0), .1 * s), m4(0, 0, r * 1.0), '#8E3B34'], [sheet(rrect(.5 * s, .74 * s, .04, -.25 * s, 0), .1 * s), m4(0, .06 * s, r * 1.03), '#D9A441']); return merge(L); };
X.house = (w, h, d, wall, roof, o = {}) => { const L = [[GB, m4(0, h / 2, 0, w, h, d), wall]]; const rf = sheet(shape([[-w * .6, 0], [w * .6, 0], [0, h * .62]]), d * 1.14); L.push([rf, m4(0, h, 0), roof]); L.push([sheet(archPath(w * .24, h * .62, {rise: w * .14}), .06), m4(w * (o.dx || 0), 0, d / 2 + .03), '#5A3A2A']); for (const s of o.win || [-.3, .3]) L.push([sheet(rrect(w * .17, h * .24, .03), .06), m4(w * s, h * .58, d / 2 + .03), o.lit ? '#FFD27A' : '#2E5A5A'], [sheet(rrect(w * .21, h * .05, .01), .1), m4(w * s, h * .43, d / 2 + .04), '#E9D7AE']); return merge(L); };
// бұлт: шеңберлер бірлестігі
X.cloudG = (w, sd, d = .5) => { const r = rng(sd), n = 5 + floor(r() * 3), C = []; for (let i = 0; i < n; i++) { const u = i / (n - 1); C.push([(u - .5) * w * .78, w * .05 * sin(u * 9 + sd), w * (.1 + .1 * sin(PI * u) + r() * .04)]); }
  const L = C.map(([x, y, q], i) => [new T.CylinderGeometry(q, q, d, 26), m4(x, y + q * .35, (i % 2) * .05, 1, 1, 1, PI / 2, 0, 0), '#FFFFFF']); L.push([GB, m4(0, -w * .035, 0, w * .86, w * .1, d * .98), '#FFFFFF']); return merge(L); };
X.star = sheet(star8(.5, .23), .1);

/* ---------------------------------------------------------------- тақталар мен сахна безегі */
const TER = X.TER = [];
function slab(j) {
  const s = SLAB[j], x0 = j * SW, x1 = 5 * SW, yT = j * SHH, L = [], r = rng(90 + j), n = 6, hh = SHH / n;
  for (let i = 0; i < n; i++) { const y = yT - SHH + i * hh, o = r() * .34, ol = r() * .3; const q = i === n - 1 ? .14 : 0; L.push([GB, m4((x0 + ol + x1) / 2, y + (hh - q) / 2, (ZF - o + ZB) / 2, x1 - x0 - ol, hh - q, ZF - o - ZB), i % 2 ? s.a : s.b]); }
  // үстіңгі парақ пен шашақ жиек
  L.push([new T.BoxGeometry(1, 1, 1, 28, 1, 26), m4(x0 + SW / 2 + 1, yT - .11, (ZF + ZB) / 2 + .15, SW + 2.4, .22, ZF - ZB + .8), (x, y, z, ny) => ny > .5 ? lin(s.top).lerp(lin(s.top2), clamp(.5 + 1.2 * fbm(x * .16, z * .16))) : lin(s.top2)]);
  const fr = (len, sd) => { const q = rng(sd), p = [[0, 0]], N = Math.round(len / .55); p.push([len, 0]); for (let i = N; i >= 0; i--) { p.push([i / N * len, -(.35 + q() * .3)]); if (i) p.push([(i - .5) / N * len, -(.8 + q() * .55)]); } return shape(p); };
  L.push([sheet(fr(SW + 2, 5 + j), .1), m4(x0 - .2, yT, ZF + .5), s.top2], [sheet(fr(ZF - ZB + .6, 25 + j), .1), m4(x0 - .2, yT, ZF + .5, 1, 1, 1, 0, PI / 2, 0), s.top2]);
  const g = mesh(merge(L), X.vcNT, X.scene); g.name = 'slab' + j;
  const t = mesh(X.text3(s.n, 5.2, .5, '#F6E3B4', .25), X.goldMat, X.scene, x0 + 3 + X.letters(s.n, 5.2, .5, .25).width / 2, yT - 7.1, ZF + .35); t.name = 'name' + j; return [g, t];
}
function dress(j) {
  const s = SLAB[j], G = group(X.scene, j * SW, j * SHH, 0), r = rng(300 + j * 17), L = []; TER[j] = G; G.name = 'ter' + j;
  // үш қабат төбе (қағаз сахна артқы көрінісі)
  const LW = []; const hillS = (z, h, am, fq, c, sd) => { for (const [x0, x1, Q] of [[-1, SW + 1, L], [-46, -.6, LW]]) { const p = [[x0, 0], [x1, 0]]; for (let i = 60; i >= 0; i--) { const x = lerp(x0, x1, i / 60); p.push([x, h + am * (fbm(x * fq + sd, sd * 3.1, 3) * 1.6 + .25 * sin(x * .21 + sd))]); } Q.push([sheet(shape(p), .35), m4(0, 0, z - (Q === LW ? .02 : 0)), c]); } };
  hillS(-23.5, 6.4, 3.2, .085, s.hill[0], 3 + j * 2.3); hillS(-18.5, 3.9, 2.6, .11, s.hill[1], 8 + j * 1.7); hillS(-13.6, 1.7, 1.5, .15, s.hill[2], 13 + j * 2.9);
  G.back = mesh(merge(L), X.vcMat, G); LW.push([GB, m4(-23.5, -.3, -19, 47, .6, 13), s.hill[2]]); G.wing = mesh(merge(LW), X.vcMat, G); X.WING.push(G.wing);
  // жақын кадрда тақтаның сол жиегі көрінбес үшін жер қанатпен бірге созылады
  mesh(merge([[new T.BoxGeometry(1, 1, 1, 28, 1, 26), m4(-23.1, -.112, (ZF + ZB) / 2 + .15, 46, .22, ZF - ZB + .8), (x, y, z, ny) => ny > .5 ? lin(s.top).lerp(lin(s.top2), clamp(.5 + 1.2 * fbm((x + j * SW) * .16, z * .16))) : lin(s.top2)]]), X.vcNT, G.wing, 0, 0, 0, {cast: false});
  // ағаштар — төбелердің арасында
  const TR = []; for (let i = 0; i < 20; i++) { const z = [-12, -15.5, -20.5][i % 3] + r() * 1.4, x = 1 + r() * (SW - 2), h = 2.2 + r() * 2.2, c = s.leaf[floor(r() * 3)], pine = j === 4 || (j === 0 && i % 2) || (j === 2 && i % 5 === 0); TR.push([X.pTree(h, c, i * 3 + j, pine ? {kind: 'pine', w: .27} : {w: .24 + r() * .14}), m4(x, [0, .3, 1.4][i % 3], z)]); }
  const tg = []; TR.forEach(([g, m]) => { g.applyMatrix4(m); tg.push(g); }); G.trees = mesh(joinVC(tg), X.vcMat, G);
  // шөп, гүл, тас
  const tf = tuft(.34, 4), N = j === 4 ? 70 : 240, im = new T.InstancedMesh(tf, X.patch(new T.MeshLambertMaterial({side: T.DoubleSide, vertexColors: true}), {key: 'tuft', grain: .1, vert: 'transformed.x+=sin(uTime*1.6+instanceMatrix[3][0]*1.3+instanceMatrix[3][2])*.07*transformed.y;'}), N), c = new T.Color(), ca = lin(s.top2).multiplyScalar(.86), cb = lin(s.leaf[0]);
  for (let i = 0; i < N; i++) { let x, z; do { x = .6 + r() * (SW - 1.2); z = -11.5 + r() * 24; } while (z > -2.4 && z < 6.4 && r() < .86); const q = .7 + r() * .8; im.setMatrixAt(i, m4(x, 0, z, q, q, q, 0, r() * .8 - .4, 0)); im.setColorAt(i, c.copy(ca).lerp(cb, r())); } im.receiveShadow = true; G.add(im); G.tuft = im;
  if (j < 3) { const F = [], fc = [['#F7E3EE', '#E9B6C8', '#FFFFFF'], ['#FFFFFF', '#F7D354', '#E8705A'], ['#FFF3C9', '#D9543A', '#E9963A']][j]; for (let i = 0; i < 90; i++) { let x, z; do { x = 1 + r() * (SW - 2); z = -11 + r() * 23.4; } while (z > -2.2 && z < 6.2 && r() < .9); const h = .22 + r() * .22, cc = fc[floor(r() * 3)]; F.push([GC, m4(x, h / 2, z, .012, h, .012), '#6E9A5A']); for (let k = 0; k < 2; k++) F.push([new T.CircleGeometry(.085, 7), m4(x, h, z, 1, 1, 1, -.9, k * PI / 2, 0), cc]); } G.add(mesh(merge(F), X.vcMat2)); }
  const S = []; for (let i = 0; i < 12; i++) { const z = i % 2 ? 9 + r() * 3 : -10 + r() * 5, q = .16 + r() * .3; S.push([new T.DodecahedronGeometry(q, 0), m4(1 + r() * (SW - 2), q * .4, z, 1.3, .8, 1, r(), r() * 3, 0), ['#C9BBA8', '#CFC8AE', '#C7A873', '#7E4A4A', '#A9C3CC'][j]]); } G.add(mesh(merge(S), X.vcMat));
  // бес жастағы ағаш
  G.life = X.lifeTree(j); G.life.position.set(31.5, 0, -3.2); G.add(G.life);
  return G;
}
// тек vertex color геометрияларын біріктіру (жылдам)
function joinVC(list) { let n = 0; list.forEach(g => n += g.attributes.position.count); const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0; for (const g of list) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); C.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; } const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setAttribute('color', new T.BufferAttribute(C, 3)); G.computeBoundingSphere(); return G; }
X.joinVC = joinVC;
X.WING = [];
X.buildWorld = () => {
  X.goldMat = X.patch(new T.MeshLambertMaterial({vertexColors: true, emissive: lin('#5A3E10')}), {key: 'gname', grain: .12, noTint: 1});
  X.SLABS = [0, 1, 2, 3, 4].map(slab); [0, 1, 2, 3, 4].forEach(dress);
  // ауылдар мен қалалар — артқы көріністе
  { const G = TER[0], L = []; [[6, -9.5, 1.25, '#F6ECD6'], [10.4, -11, 1, '#EFE0C4'], [26, -10, 1.15, '#F4E6CC']].forEach(([x, z, s, c]) => { const g = X.yurt(s, c); g.translate(x, 0, z); L.push(g); }); G.add(mesh(joinVC(L), X.vcMat)); }
  { const G = TER[1], L = [], r = rng(12); [[2.6, -10, 3.4, 2.6], [7.2, -11.4, 3, 3.1], [12, -10.6, 3.2, 2.4], [30.5, -11.2, 3.2, 2.9], [36.4, -10.4, 3.6, 2.5]].forEach(([x, z, w, h], i) => { const g = X.house(w, h, 2.6, ['#F7EBD0', '#F2D9B4', '#EFE6D2'][i % 3], ['#C4623A', '#B8503A', '#D07A45'][i % 3], {dx: i % 2 ? .1 : -.1}); g.translate(x, 0, z); L.push(g); }); G.add(mesh(joinVC(L), X.vcMat)); const m = X.mosque({w: 8.4, h: 4, mh: 10.5}); m.position.set(21, 0, -11.2); G.add(m); G.mosque = m; }
  { const G = TER[4], L = []; [[3.4, -10, 3.2, 2.6], [8, -11.4, 3, 3], [33.5, -11, 3.2, 2.7]].forEach(([x, z, w, h], i) => { const g = X.house(w, h, 2.6, ['#3E6273', '#365868', '#456B7C'][i % 3], '#DCEFF4', {lit: 1}); g.translate(x, 0, z); L.push(g); }); const q = G.houses = mesh(joinVC(L), X.vcMat, G); const m = X.mosque({w: 8.4, h: 4, mh: 10.5, wall: '#5D8494', dome: '#2C7C86', dome2: '#226A74', lit: 1.25}); m.position.set(20, 0, -11.4); G.add(m); G.mosque = m; }
  // бұлттар
  X.CLOUDS = []; const cm = X.patch(new T.MeshLambertMaterial({vertexColors: true, emissive: lin('#3A3A3A')}), {key: 'cloud', grain: .1}); X.cloudMat = cm; const r = rng(77);
  for (let i = 0; i < 26; i++) { const w = 7 + r() * 9, m = mesh(X.cloudG(w, i + 2), cm, X.scene, -30 + i * 10 + r() * 6, 0, -30 - r() * 26, {cast: false, recv: false}); const k = (m.position.x) / SW; m.userData = {x: m.position.x, y: max(0, k) * SHH + 7 + r() * 10, sp: .1 + r() * .2, ph: r() * 9}; X.CLOUDS.push(m); }
  // жұлдыздар: жіпке ілінген сегізбұрыштар (құптан тақтасының үстінде)
  const SG = X.STARS = group(X.scene); const N = 130, st = new T.InstancedMesh(X.star, X.emit('#FFE2A0', 1.05), N), th = [], q = rng(5), cc = new T.Color(); X.starI = st; st.userData.p = [];
  for (let i = 0; i < N; i++) { const x = 150 + q() * 62, y = 47 + Math.pow(q(), .8) * 30, z = -14 - q() * 38, s = .28 + q() * .6; st.userData.p.push([x, y, z, s, q() * TAU]); st.setMatrixAt(i, m4(x, y, z, s, s, s, 0, 0, q())); st.setColorAt(i, cc.setRGB(1, 1, 1).multiplyScalar(.5 + q() * .7)); if (i % 3 === 0) th.push([GB, m4(x, y + 20, z, .018, 40, .018), '#6F93A3']); } SG.add(st); SG.threads = mesh(merge(th), X.vcMat, SG, 0, 0, 0, {cast: false, recv: false});
  // Күн мен Ай: зерленген қағаз шеңбер
  X.SUN = group(X.scene); X.SUN.disc = new T.Mesh(new T.CircleGeometry(1, 48), new T.MeshBasicMaterial({color: 0xffffff, fog: false, transparent: true, depthWrite: false})); const ray = new T.Shape(), nR = 24; for (let i = 0; i <= nR * 2; i++) { const a = i / (nR * 2) * TAU, R = i % 2 ? 1.22 : 1.52; i ? ray.lineTo(cos(a) * R, sin(a) * R) : ray.moveTo(R, 0); } const ho = new T.Path(); ho.absarc(0, 0, 1.12, 0, TAU, true); ray.holes.push(ho);
  X.SUN.rays = new T.Mesh(new T.ShapeGeometry(ray, 24), new T.MeshBasicMaterial({color: 0xffffff, fog: false, transparent: true, opacity: .8, depthWrite: false})); X.SUN.add(X.SUN.disc, X.SUN.rays); X.SUN.children.forEach(m => m.renderOrder = -9);
  X.MOON = new T.Mesh((() => { const g = new T.ShapeGeometry(crescent(1, .8, .36), 24); g.rotateZ(-.5); return g; })(), new T.MeshBasicMaterial({color: 0xffffff, fog: false, transparent: true, depthWrite: false})); X.MOON.renderOrder = -9; X.scene.add(X.MOON);
};
// әр кадрда: бұлт, жұлдыз, Күн мен Ай
X.worldTick = t => { const e = X.ENV;
  X.SH.uTime.value = t; X.CLOUDS.forEach(c => { const u = c.userData; c.position.x = u.x + sin(t * u.sp * .25 + u.ph) * 3; c.position.y = u.y + sin(t * .3 + u.ph) * .25; c.visible = e.cloudA > .5 && e.dark < .5; });
  const k = ((e.k % 5) + 5) % 5, CT = [[1, .93, .93], [1, 1, 1], [1, .97, .88], [.88, .53, .6], [.3, .46, .56], [1, .93, .93]], ci = floor(k), cf = k - ci; X.cloudMat.color.setRGB(...CT[ci].map((v, i) => lerp(v, CT[ci + 1][i], cf))); const nt = X.timeAt(k).star * e.starA * (1 - e.dark); X.STARS.visible = nt > .3; if (X.STARS.visible) { const st = X.starI; st.material.color.copy(lin('#FFE2A0')).multiplyScalar(1.05 * ss(.3, 1, nt)); st.userData.p.forEach(([x, y, z, s, a], i) => st.setMatrixAt(i, m4(x, y + sin(t * .5 + a) * .12, z, s, s, s, 0, sin(t * .35 + a) * .9, sin(t * .2 + a) * .15))); st.instanceMatrix.needsUpdate = true; X.STARS.threads.visible = nt > .8; }
  const t0 = X.timeAt(k), c = X.cam.position, S = X.SUN, D = 560, day = e.sunA * (1 - e.dark), sd = e.sd || [0, .3]; S.visible = day > .01; S.position.set(c.x + sd[0] * D, c.y + sd[1] * D, c.z - D); S.scale.setScalar(e.sunR); S.quaternion.copy(X.cam.quaternion); S.rays.rotation.z = t * .05; const hot = V(1, 1, 1).lerp(t0.sun, .75); S.disc.material.color.setRGB(hot.x * 1.6, hot.y * 1.35, hot.z * 1.1); S.rays.material.color.setRGB(hot.x * 1.15, hot.y * .95, hot.z * .7); S.disc.material.opacity = day; S.rays.material.opacity = day * .75;
  const M = X.MOON, mo = e.mo || [-.34, .3, 20], ma = e.moonA * (1 - e.dark); M.visible = ma > .01; M.position.set(c.x + mo[0] * 420, c.y + mo[1] * 420, c.z - 420); M.scale.setScalar(mo[2]); M.quaternion.copy(X.cam.quaternion); M.material.color.setRGB(1.25, 1.12, .78); M.material.opacity = ma;
  X.WING.forEach((w, j) => { const f = (X.wingF || [])[j] || 0; w.visible = f > .01; w.scale.y = max(.001, f); });
};
})();
