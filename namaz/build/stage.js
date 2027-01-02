/* =====================================================================
   КІТАП — бәрі осының ішінен шығады.
   Мұқабасында зер таңба (михраб пен бес текпешек) және атауы; ашылғанда беттерінде 24 сағат,
   сосын сол бетте бес намаздың баспалдағы мен бес михраб көтеріледі.
   ===================================================================== */
(() => {
const X = NZ, T = THREE, {PI, TAU, D2R, clamp, lerp, ss, s5, rng, V, lin, m4, merge, shape, sheet, rrect, archPath, star8, crescent, mesh, group, paper, GB, GC, GS, E, at} = X;
const {sin, cos, abs, max, min, floor, hypot} = Math, SW = X.SW, SHH = X.SHH;
const BK = X.BK = {cx: 100, y: -10, W: 150, D: 110, cz: -7};   // беттің биіктігі y = −10: баспалдақтың табаны осында

/* ---------------------------------------------------------------- жарықпен сызу: қисықтардың бойымен жүгіретін сәуле */
const lineMat = u => new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: u,
  vertexShader: 'attribute float aS,aE;varying float vS,vE;void main(){vS=aS;vE=aE;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying float vS,vE;uniform float uP,uA;uniform vec3 uC;void main(){float h=uP*1.16;float a=step(vS,h);float hd=exp(-max(h-vS,0.)*26.);float e=pow(1.-abs(vE),1.5);gl_FragColor=vec4(uC*(.95+hd*7.)*e*a*uA,1.);}'});
X.lightLines = (paths, w, parent, z = 0) => {   // paths: [[ [x,y],… ], …]
  const P = [], S = [], Q = [], I = []; let n = 0;
  paths.forEach((p, pi) => { let L = 0; const acc = [0]; for (let i = 1; i < p.length; i++) acc.push(L += hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const off = (pi % 3) * .03;
    p.forEach((q, i) => { const a = p[max(0, i - 1)], b = p[min(p.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w, s = acc[i] / L * .97 + off; P.push(q[0] + nx, q[1] + ny, z, q[0] - nx, q[1] - ny, z); S.push(s, s); Q.push(1, -1); if (i) I.push(n - 2, n - 1, n, n, n - 1, n + 1); n += 2; }); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new T.Float32BufferAttribute(S, 1)); g.setAttribute('aE', new T.Float32BufferAttribute(Q, 1)); g.setIndex(I);
  const u = {uP: {value: 0}, uA: {value: 1}, uC: {value: V(1, .74, .36)}}, m = new T.Mesh(g, lineMat(u)); m.frustumCulled = false; if (parent) parent.add(m); m.u = u; return m; };
const outline = (sh, n = 14) => { const r = [sh.getPoints(n).map(p => [p.x, p.y])]; (sh.holes || []).forEach(h => r.push(h.getPoints(n).map(p => [p.x, p.y]))); r.forEach(q => { const a = q[0], b = q[q.length - 1]; if (hypot(a[0] - b[0], a[1] - b[1]) > 1e-3) q.push([...a]); }); return r; };
X.outline = outline;
// әріптердің контурлары
X.textLines = (str, size, track = 0) => { const out = []; let x = 0; for (const ch of str) { const g = GLYPHS[ch]; if (!g) { x += size * .24; continue; } const p = new T.ShapePath(); g.d.forEach(c => { if (c[0] === 'M') p.moveTo(c[1], c[2]); else if (c[0] === 'L') p.lineTo(c[1], c[2]); else if (c[0] === 'Q') p.quadraticCurveTo(c[1], c[2], c[3], c[4]); else p.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]); });
  p.subPaths.forEach(q => { const r = q.getPoints(7).map(v => [x + v.x * size, v.y * size]); r.push([...r[0]]); out.push(r); }); x += g.w * size + track; } const w = x - track; out.forEach(p => p.forEach(q => q[0] -= w / 2)); return out; };

/* ---------------------------------------------------------------- таңба: михраб + бес текпешек */
X.emblemShapes = (h = 34) => { const w = h * .74, t = h * .052, out = [], fr = archPath(w, h); fr.holes.push(archPath(w - t * 2, h - t * 2.15, {hole: 1, y: t, rise: (w - t * 2) * .62})); out.push(fr);
  const iw = w - t * 4.4, sw = iw / 5; const sp = [[-iw / 2, t * 2]], rh = h * .078; for (let j = 0; j < 5; j++) sp.push([-iw / 2 + sw * j, t * 2 + rh * (j + 1)], [-iw / 2 + sw * (j + 1), t * 2 + rh * (j + 1)]); sp.push([iw / 2, t * 2]); out.push(shape(sp)); const st = star8(h * .068, h * .034); out.push(shape(st.getPoints().map(p => [p.x + iw * .5 - sw * .5, p.y + h * .52]))); return out; };

/* ---------------------------------------------------------------- мұқабадағы зер: өрнек, шағын жазулар (канвас → фольга) */
const horn = (g, s, lw) => {   // қошқар мүйіз
  g.lineWidth = lw; g.lineCap = 'round'; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(0, s * .95); g.bezierCurveTo(k * s * .12, s * .2, k * s * .95, s * .35, k * s * .92, -s * .2); g.bezierCurveTo(k * s * .88, -s * .66, k * s * .3, -s * .6, k * s * .34, -s * .2); g.bezierCurveTo(k * s * .38, s * .02, k * s * .66, -s * .02, k * s * .6, -s * .22); g.stroke(); } };
X.horn = horn;
function coverFoil(w, h) { const k = 13, c = X.canvas(w * k, h * k), g = c.getContext('2d'); g.scale(k, k); g.translate(w / 2, h / 2); g.strokeStyle = g.fillStyle = '#fff';
  const a = w / 2 - 6.5, b = h / 2 - 6.5; g.lineWidth = .9; g.strokeRect(-a, -b, a * 2, b * 2); g.lineWidth = .32; g.strokeRect(-a + 1.9, -b + 1.9, a * 2 - 3.8, b * 2 - 3.8);
  for (const [x, y, r] of [[-1, -1, PI * .75], [1, -1, -PI * .75], [1, 1, -PI * .25], [-1, 1, PI * .25]]) { g.save(); g.translate(x * (a - 9.6), y * (b - 9.6)); g.rotate(r); horn(g, 6.6, .95); g.beginPath(); g.arc(0, -6.4, .9, 0, TAU); g.fill(); g.restore(); }
  for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) { g.save(); g.translate(s * (a - 5.2), i * 11); g.rotate(s * PI / 2); horn(g, 2.7, .5); g.restore(); }
  const t = new T.CanvasTexture(c); t.encoding = T.LinearEncoding; t.anisotropy = 8; return t; }
function pageTex(side) { const w = 146, h = 106, k = 8, c = X.canvas(w * k, h * k), g = c.getContext('2d'), r = rng(side > 0 ? 3 : 8); g.scale(k, k); g.fillStyle = '#F1E5CB'; g.fillRect(0, 0, w, h); g.strokeStyle = '#B98F45'; g.lineWidth = .5; g.strokeRect(6, 6, w - 12, h - 12); g.lineWidth = .2; g.strokeRect(7.4, 7.4, w - 14.8, h - 14.8);
  g.fillStyle = 'rgba(60,70,62,.20)'; for (const x0 of [13, 77]) for (let y = 16; y < h - 15; y += 4.1) { let x = x0; const end = x0 + 56 - (r() < .12 ? 20 + r() * 20 : 0); while (x < end) { const q = 2 + r() * 7; g.fillRect(x, y, min(q, end - x), 1.15); x += q + 1.1; } }
  g.strokeStyle = 'rgba(185,143,69,.75)'; for (const [x, y, a] of [[12, 12, PI * .75], [w - 12, 12, -PI * .75], [w - 12, h - 12, -PI * .25], [12, h - 12, PI * .25]]) { g.save(); g.translate(x, y); g.rotate(a); horn(g, 3.4, .5); g.restore(); }
  const gr = g.createLinearGradient(side > 0 ? 0 : w, 0, side > 0 ? 26 : w - 26, 0); gr.addColorStop(0, 'rgba(90,64,30,.42)'); gr.addColorStop(1, 'rgba(90,64,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); return X.ctex(c); }

/* ---------------------------------------------------------------- кітаптың өзі */
X.buildBook = () => {
  const G = X.BOOK = group(X.scene, BK.cx, BK.y, BK.cz), {W, D} = BK, leather = '#154238', leather2 = '#0F342C';
  const prof = s => { const p = [[0, -7]]; p.push([W, -7]); p.push([W - 1, -.5]); for (let i = 30; i >= 0; i--) { const x = (W - 1) * i / 30; p.push([x, -5.2 * Math.exp(-x / 7) - .6 * (x / W)]); } return shape(p.map(([x, y]) => [x * s, y])); };
  const half = s => { const g = new T.Group(), L = []; const e = new T.ExtrudeGeometry(prof(s), {depth: D, bevelEnabled: false}); e.translate(0, 0, -D / 2); L.push([e, null, '#E9DCBE']);
    for (let i = 0; i < 7; i++) { const d = 1.2 + i * .85, x0 = d < 5.1 ? 7 * Math.log(5.2 / d) + 1.4 : .2; L.push([GB, m4(s * ((W + x0) / 2 + .1), -d, 0, W - x0, .12, D + .25), i % 2 ? '#D9C79E' : '#F4EAD2']); }
    L.push([GB, m4(s * (W / 2 + 2.2), -8, 0, W + 4.4, 2, D + 6), leather], [GB, m4(s * (W / 2 + 2.2), -9.04, 0, W + 3, .1, D + 4.6), leather2]); g.add(mesh(merge(L), X.vcNT));
    const pg = mesh(new T.PlaneGeometry(W - 1, D - 3, 34, 1), X.patch(new T.MeshLambertMaterial({map: pageTex(s), polygonOffset: true, polygonOffsetFactor: -2}), {key: 'page', grain: .16, noTint: 1}), g, 0, 0, 0, {cast: false}); const q = pg.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i) + W / 2, z = -q.getY(i); q.setXYZ(i, s * (s > 0 ? x : W - x), -5.2 * Math.exp(-(s > 0 ? x : W - x) / 7) - .6 * ((s > 0 ? x : W - x) / W) + .09, z); } pg.geometry.computeVertexNormals(); g.page = pg; return g; };
  G.right = half(1); G.left = half(-1); G.add(G.right, G.left); G.spine = mesh(GB, paper(leather2), G, 0, 0, 0, {s: [19, 2, D + 6]});
  // мұқаба беті: зер
  const H = group(G.left, -W / 2 - 2.2, -9.12, 0); H.rotation.z = PI; const A = group(H); A.rotation.x = -PI / 2; G.art = A;
  const u = G.gu = {uFill: {value: 1}, uSweep: {value: -999}, uSwW: {value: 9}}, gm = X.gold({u}), fo = X.gold({u, map: coverFoil(W + 4.4, D + 6)}); G.foil = mesh(new T.PlaneGeometry(W + 4.4, D + 6), fo, A, 0, 0, .1, {cast: false, recv: false});
  const em = X.emblemShapes(36), EY = 1.5, TS = 27, TY = -25.5; G.emb = group(A, 0, EY, 0); em.forEach(s => mesh(sheet(s, 1.3, 14), gm, G.emb, 0, 0, .65));
  const L = X.letters('НАМАЗ', TS, 1.9, 2.2); G.let = L.map(([g, x]) => mesh(g, gm, A, x - L.width / 2, TY, .95)); G.letW = L.width;
  const lines = []; em.forEach(s => outline(s, 16).forEach(p => lines.push(p.map(([x, y]) => [x, y + EY])))); G.lnE = X.lightLines(lines, .34, A, 1.7); G.lnT = X.lightLines(X.textLines('НАМАЗ', TS, 2.2).map(p => p.map(([x, y]) => [x, y + TY])), .34, A, 2.2);
  G.sub = null;
  // үстел
  const tc = X.canvas(512, 512), tg = tc.getContext('2d'), rg = tg.createRadialGradient(256, 256, 10, 256, 256, 256); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(.45, 'rgba(255,255,255,.75)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); tg.fillStyle = rg; tg.fillRect(0, 0, 512, 512);
  G.table = mesh(new T.PlaneGeometry(900, 900), new T.MeshLambertMaterial({color: lin('#2B2A33'), transparent: true, map: X.ctex(tc), depthWrite: false}), G, 0, -9.3, 20, {r: [-PI / 2, 0, 0], cast: false}); G.table.renderOrder = -5;
  // 0 — жабық, 1 — ашық
  G.open = f => { const a = PI * (1 - f); G.left.rotation.z = -a; const c = 1 - f; G.spine.position.set(-c * 1.6, lerp(-8.06, 0, c), 0); G.spine.rotation.z = -a / 2; G.spine.scale.x = lerp(6, 20, c); G.right.page.visible = f > .002; G.left.page.visible = f > .002; A.visible = f < .999; };
  G.open(0); return G; };
// кітап мұқабасындағы шағын жазулар — шрифт жүктелгеннен кейін салынады
X.coverText = (lines) => { const G = X.BOOK, w = 120, h = 30, k = 16, c = X.canvas(w * k, h * k), g = c.getContext('2d'); g.scale(k, k); g.fillStyle = '#fff'; g.textAlign = 'center'; lines.forEach(([t, y, sz, f]) => { g.font = `${f} ${sz}px "Alegreya"`; g.fillText(t, w / 2, y); }); const t = new T.CanvasTexture(c); t.encoding = T.LinearEncoding; t.anisotropy = 8; G.sub = mesh(new T.PlaneGeometry(w, h), X.gold({u: {uFill: {value: 1}, uSweep: G.gu.uSweep, uSwW: G.gu.uSwW}, map: t}), G.art, 0, -42.5, .14, {cast: false, recv: false}); return G.sub; };

/* ---------------------------------------------------------------- бес михраб: тәуліктің бес аспаны */
X.buildNiches = () => {
  const G = X.NICHE = []; const w = 38.4, h = 33, grad = (j) => { const c = X.canvas(512, 440), g = c.getContext('2d'), t = X.TIMES[j], css = v => '#' + new T.Color(v.x, v.y, v.z).convertLinearToSRGB().getHexString(), q = g.createLinearGradient(0, 440, 0, 0); q.addColorStop(0, css(t.hor)); q.addColorStop(.36, css(t.mid)); q.addColorStop(1, css(t.top)); g.fillStyle = q; g.fillRect(0, 0, 512, 440);
    const sunP = [[.3, .36], [.5, .8], [.66, .6], [.74, .36]][j]; if (sunP) { const x = sunP[0] * 512, y = (1 - sunP[1]) * 440, gl = g.createRadialGradient(x, y, 10, x, y, 190); gl.addColorStop(0, 'rgba(255,240,200,.85)'); gl.addColorStop(1, 'rgba(255,230,180,0)'); g.fillStyle = gl; g.fillRect(0, 0, 512, 440); g.fillStyle = ['#FFF1CF', '#FFFDF0', '#FFF3C4', '#FFD08A'][j]; g.beginPath(); g.arc(x, y, [34, 30, 34, 42][j], 0, TAU); g.fill(); g.strokeStyle = g.fillStyle; g.lineWidth = 5; for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, r = [34, 30, 34, 42][j]; g.beginPath(); g.moveTo(x + cos(a) * (r + 9), y + sin(a) * (r + 9)); g.lineTo(x + cos(a) * (r + (i % 2 ? 18 : 26)), y + sin(a) * (r + (i % 2 ? 18 : 26))); g.stroke(); } }
    else { const r = rng(6); g.fillStyle = '#FFE2A0'; for (let i = 0; i < 46; i++) { const x = r() * 512, y = r() * 300, s = 2 + r() * 5; g.save(); g.translate(x, y); g.rotate(r()); g.beginPath(); for (let k = 0; k < 16; k++) { const a = k * PI / 8, q = k % 2 ? s * .45 : s; g.lineTo(cos(a) * q, sin(a) * q); } g.fill(); g.restore(); } g.fillStyle = '#FFF0C4'; g.beginPath(); g.arc(256, 112, 46, .35, TAU - .35 - .9 + .55); g.fill(); g.fillStyle = css(t.top.clone().lerp(t.mid, .3)); g.beginPath(); g.arc(276, 100, 39, 0, TAU); g.fill(); } return X.ctex(c); };
  for (let j = 0; j < 5; j++) { const g = group(X.scene, j * SW + SW / 2, j * SHH, -26.6), sh = new T.ShapeGeometry(archPath(w, h, {rise: 21}), 24), uv = sh.attributes.uv, p = sh.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h);
    g.sky = new T.Mesh(sh, new T.MeshBasicMaterial({map: grad(j), fog: false, side: T.DoubleSide})); g.add(g.sky); const fr = archPath(w + 1.5, h + 1.3, {rise: 21.6}); fr.holes.push(archPath(w - .6, h - .5, {hole: 1, rise: 20.7})); g.fr = mesh(sheet(fr, 1.2, 24), X.goldN || (X.goldN = X.gold()), g, 0, 0, .3); g.visible = false; G.push(g); }
  // f: 0..1 (бәрі немесе жеке массив)
  X.niches = f => G.forEach((g, j) => { const q = typeof f === 'number' ? f : f[j]; g.visible = q > .004; g.scale.set(1, max(.001, q), 1); }); return G; };

/* ---------------------------------------------------------------- баспалдақтың құрылуы: бес тілім → бес тақта */
// күй: s = {x, y, z, w, h, d} (ортасы x, табаны y) → тақта торының түрлендіруі
const _A = new T.Matrix4(), _B = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler();
X.slabTo = (j, x, y, z, w, h, d, ry = 0) => { const L = 5 * SW - j * SW; _A.compose(V(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), V(w / L, h / SHH, d / 40)).multiply(_B.makeTranslation(-(j * SW + L / 2), -(j - 1) * SHH, 7));
  const [m, n] = X.SLABS[j]; m.userData.b = m.userData.b || m.position.clone(); m.matrixAutoUpdate = n.matrixAutoUpdate = false; m.matrix.copy(_A).multiply(_B.makeTranslation(m.userData.b.x, m.userData.b.y, m.userData.b.z)); m.matrixWorldNeedsUpdate = true;
  // атау тақтамен бірге қысылмайды: масштабы бір қалыпты, сол жақ шетке байланған
  if (!n.userData.w) { n.geometry.computeBoundingBox(); n.userData.w = n.geometry.boundingBox.max.x - n.geometry.boundingBox.min.x; } const nw = n.userData.w, k = max(.001, min(h / SHH, w * .84 / nw));
  n.matrix.compose(V(x, y, z), _q, V(1, 1, 1)).multiply(_B.makeTranslation(-w / 2 + (3 + nw / 2) * k, (h - SHH * k) / 2 + 2.9 * k, d / 2 + .35)).multiply(_B.makeScale(k, k, k)); n.matrixWorldNeedsUpdate = true; };
X.HOUR = {x: 100, y: BK.y, z: -7, w: 27, h: 30, d: 24};   // «бір сағат» — бес тілімнен жиналған қалып
X.slabHome = (j, f) => {   // f: 0 — сағат қалыбында, 1 — өз орнында
  const H = X.HOUR, L = 5 * SW - j * SW, a = [H.x, H.y + j * H.h / 5, H.z, H.w, H.h / 5, H.d], b = [j * SW + L / 2, (j - 1) * SHH, -7, L, SHH, 40], q = a.map((v, i) => lerp(v, b[i], f)); X.slabTo(j, ...q); };
// бүкіл баспалдақ параққа сіңеді (s: 1 — тік тұр, 0 — жиналды)
X.sink = s => { const k = max(.001, s); for (let j = 0; j < 5; j++) { const L = 5 * SW - j * SW; X.slabTo(j, j * SW + L / 2, -SHH + k * j * SHH, -7, L, SHH * k, 40); const g = X.TER[j]; g.position.y = -SHH + k * (j + 1) * SHH; g.scale.y = k; } };
X.slabsVisible = v => X.SLABS.forEach(a => a.forEach(m => m.visible = v));

/* ---------------------------------------------------------------- тозаң мен сәуле (кинолық жарық) */
X.motes = (n, box, size, parent, sd = 1, col = '#FFD9A0') => { const r = rng(sd), P = [], A = []; for (let i = 0; i < n; i++) { P.push((r() - .5) * box[0], (r() - .5) * box[1], (r() - .5) * box[2]); A.push(r() * TAU, .4 + r() * .6); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aR', new T.Float32BufferAttribute(A, 2));
  const u = {uT: {value: 0}, uS: {value: size}, uA: {value: 1}, uC: {value: lin(col)}, map: {value: X.glowTex}, uB: {value: V(...box)}}, m = new T.Points(g, new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: u, vertexShader: 'attribute vec2 aR;uniform float uT,uS;uniform vec3 uB;varying float vA;void main(){vec3 p=position;p+=vec3(sin(uT*.11+aR.x*3.)*.05,mod(uT*.012*aR.y+aR.x,1.)-.5,cos(uT*.09+aR.x*5.)*.05)*uB*vec3(1.,.5,1.);vA=aR.y*(.55+.45*sin(uT*.9*aR.y+aR.x*7.));vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=uS*aR.y*1000./-q.z;}', fragmentShader: 'uniform sampler2D map;uniform vec3 uC;uniform float uA;varying float vA;void main(){float a=texture2D(map,gl_PointCoord).a*1.7;gl_FragColor=vec4(uC*a*vA*uA,1.);}'})); m.frustumCulled = false; m.u = u; if (parent) parent.add(m); return m; };
X.rays = (parent, o = {}) => { const g = group(parent), n = o.n || 4, L = o.len || 190, r = rng(o.sd || 2), c = X.canvas(64, 256), q = c.getContext('2d'), im = q.createImageData(64, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) { const u = (x / 63 - .5) * 2, v = y / 255, a = Math.pow(max(0, 1 - u * u), 2) * Math.pow(1 - v, 1.3) * ss(0, .06, v + .03); im.data.set([255, 255, 255, 255 * a], (y * 64 + x) * 4); } q.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.encoding = T.LinearEncoding; g.ms = [];
  for (let i = 0; i < n; i++) { const w = (o.w || 26) * (.6 + r()), ge = new T.PlaneGeometry(1, L); ge.translate(0, -L / 2, 0); const p = ge.attributes.position; for (let k = 0; k < p.count; k++) p.setX(k, p.getX(k) * (p.getY(k) < -L * .5 ? w * 2.6 : w * .5)); const m = new T.Mesh(ge, new T.MeshBasicMaterial({map: t, color: lin(o.col || '#FFD696'), transparent: true, opacity: .1, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false})); m.rotation.z = (o.a || .5) + (i - n / 2) * .1 + r() * .05; m.userData = {ph: r() * 9, z: m.rotation.z}; g.add(m); g.ms.push(m); }
  g.set = (t, a) => g.ms.forEach((m, i) => { m.material.opacity = a * (.6 + .4 * sin(t * .35 + m.userData.ph)); m.rotation.z = m.userData.z + sin(t * .13 + m.userData.ph) * .02; m.visible = a > .002; }); return g; };
})();
