/* =====================================================================
   2D АДАМДАР — кітап иллюстрациясындай салынған буынды қағаз бейнелер (бүйір көрініс)
   Қаңқа: жамбас, омыртқа, бас, екі қол, екі аяқ (кері кинематика). Қалып (pose) — сантиметрмен.
   Сурет: тері, шаш, көз, қас, сақал, саусақ; шапан, жейде, оюлы жиек, белбеу, тақия, кимешек, етік, мәсі;
   әр бөліктің көлеңкесі, жарық жиегі, қатпары бар. Бейне 3D әлемде камераға қарап тұратын карточкаға басылады.
   ===================================================================== */
(() => {
const X = NZ, T = THREE, {clamp, lerp, ss, D2R, PI, TAU, rng} = X;
const {cos, sin, hypot, atan2, abs, min, max, sqrt, floor} = Math;
const B = {shin: 39, thigh: 41, tor: 51, neck: 16.5, up: 27, fore: 24.5};   // буын ұзындықтары, см (ересек адам 178 см)

/* ---------------------------------------------------------------- қалыптар
   hip: жамбас · tor: арқа бұрышы (90 = тік) · cur: арқаның иілуі · head: бас осінің бұрышы · hN/hF: жақын/алыс білезік
   al: қолдың қысқаруы · aN/aF: тобық · fN/fF: табан бұрышы · ht: қол пішіні · ha/hw: қол басының абсолют бұрышы және үлесі · eye: көз ашықтығы */
const P = X.POSE = {
  stand: {hip: [0, 87], tor: 90.5, cur: -4, head: 88, hN: [1, 86], hF: [7, 86], al: 1, aN: [-3, 8], aF: [5, 8], fN: 0, fF: 0, ht: 'relax', ha: -80, hw: .5, eye: 1},
  qiyam: {hip: [0, 87], tor: 90.5, cur: -4, head: 79, hN: [3, 105], hF: [8, 107], al: .9, af: .6, aN: [-2, 8], aF: [5, 8], fN: 0, fF: 0, ht: 'grip', ha: 4, hw: 1, eye: .34},
  takbir: {hip: [0, 87], tor: 91.5, cur: -4, head: 86, hN: [.5, 146], hF: [6, 146], al: .84, aN: [-2, 8], aF: [5, 8], fN: 0, fF: 0, ht: 'flat', ha: 94, hw: 1, eye: .5},
  ruku: {hip: [-15, 86], tor: 3, cur: 5, head: -3, hN: [7, 57], hF: [11, 57], al: 1, aN: [-2, 8], aF: [5, 8], fN: 0, fF: 0, ht: 'grip', ha: -78, hw: 1, eye: .3},
  sujud: {hip: [25, 47.5], tor: -21.5, cur: -17, head: -35, hN: [61, 4.6], hF: [70, 4.6], al: .74, aN: [-3, 17], aF: [2, 17], fN: -62, fF: -62, ht: 'flat', ha: -4, hw: 1, eye: .06},
  jalsa: {hip: [3, 29], tor: 90, cur: -5, head: 78, hN: [27, 27], hF: [31, 27], al: 1, aN: [-2, 10], aF: [-5, 11], fN: -28, fF: -28, ht: 'flat', ha: -14, hw: 1, eye: .3},
  dua: {hip: [3, 29], tor: 91, cur: -5, head: 76, hN: [24, 64], hF: [29, 65], al: .95, aN: [-2, 10], aF: [-5, 11], fN: -28, fF: -28, ht: 'palm', ha: 34, hw: 1, eye: .3},
  duaS: {hip: [0, 87], tor: 91.5, cur: -4, head: 86, hN: [22, 123], hF: [27, 124], al: .95, aN: [-2, 8], aF: [5, 8], fN: 0, fF: 0, ht: 'palm', ha: 34, hw: 1, eye: .4},
  reach: {hip: [-4, 84], tor: 74, cur: -14, head: 64, hN: [37, 94], hF: [41, 94], al: 1, aN: [-8, 8], aF: [8, 8], fN: 0, fF: 0, ht: 'palm', ha: -4, hw: .8, eye: .5},
  face: {hip: [-3, 86], tor: 82, cur: -10, head: 62, hN: [15, 130], hF: [19, 131], al: .92, aN: [-8, 8], aF: [8, 8], fN: 0, fF: 0, ht: 'flat', ha: 72, hw: 1, eye: 0},
  rubArm: {hip: [-3, 86], tor: 82, cur: -10, head: 62, hN: [19, 106], hF: [34, 105], al: .95, aN: [-8, 8], aF: [8, 8], fN: 0, fF: 0, ht: 'grip', ha: -12, hw: .8, eye: .4},
  wipeHead: {hip: [-3, 86], tor: 84, cur: -8, head: 76, hN: [8, 163], hF: [13, 164], al: 1, aN: [-8, 8], aF: [8, 8], fN: 0, fF: 0, ht: 'flat', ha: 128, hw: 1, eye: .2},
  squat: {hip: [-6, 34], tor: 66, cur: -18, head: 42, hN: [22, 21], hF: [20, 18], al: 1, aN: [0, 8], aF: [14, 8], fN: 0, fF: 0, ht: 'grip', ha: -60, hw: .8, eye: .4},
  load: {hip: [-4, 82], tor: 60, cur: -20, head: 58, hN: [12, 122], hF: [16, 122], al: .9, aN: [-6, 8], aF: [8, 8], fN: 0, fF: 0, ht: 'grip', ha: 120, hw: .7, eye: .5},
  point: {hip: [0, 87], tor: 91, cur: -3, head: 92, hN: [43, 139], hF: [6, 86], al: 1, aN: [-4, 8], aF: [6, 8], fN: 0, fF: 0, ht: 'flat', ha: 20, hw: .6, eye: 1},
  sit: {hip: [-4, 46], tor: 88, cur: -7, head: 78, hN: [25, 55], hF: [29, 55], al: 1, aN: [36, 8], aF: [41, 8], fN: 0, fF: 0, ht: 'flat', ha: -10, hw: .9, eye: .6},
  kneelPlant: {hip: [-10, 40], tor: 58, cur: -18, head: 42, hN: [26, 17], hF: [31, 17], al: 1, aN: [-22, 15], aF: [18, 8], fN: -62, fF: 0, ht: 'grip', ha: -50, hw: .8, eye: .5},
  foot: {hip: [-9, 83], tor: 40, cur: -24, head: 30, hN: [25, 47], hF: [31, 45], al: 1, aN: [-10, 8], aF: [29, 34], fN: 0, fF: 0, ht: 'grip', ha: -66, hw: .7, eye: .4},
  carry: {hip: [-2, 85], tor: 84, cur: -8, head: 82, hN: [20, 84], hF: [25, 84], al: 1, aN: [-3, 8], aF: [7, 8], fN: 0, fF: 0, ht: 'grip', ha: 20, hw: .6, eye: .8},
  hail: {hip: [0, 87], tor: 91, cur: -3, head: 90, hN: [30, 118], hF: [5, 84], al: 1, aN: [-4, 8], aF: [6, 8], fN: 0, fF: 0, ht: 'palm', ha: 40, hw: .7, eye: 1},
  give: {hip: [0, 87], tor: 88, cur: -6, head: 82, hN: [34, 102], hF: [38, 103], al: 1, aN: [-4, 8], aF: [7, 8], fN: 0, fF: 0, ht: 'palm', ha: 8, hw: .8, eye: .9},
  old: {hip: [-3, 83], tor: 78, cur: -20, head: 78, hN: [27, 88], hF: [6, 80], al: 1, aN: [-5, 8], aF: [5, 8], fN: 0, fF: 0, ht: 'grip', ha: -70, hw: .6, eye: .6},
};
const mixP = X.mixP = (a, b, t) => { const o = {}; for (const k in a) { const p = a[k], q = b[k] ?? (k === 'af' ? b.al : p); o[k] = typeof p === 'string' ? (t < .5 ? p : q) : Array.isArray(p) ? [lerp(p[0], q[0], t), lerp(p[1], q[1], t)] : lerp(p, q, t); } if (b.sw !== undefined && a.sw === undefined) o.sw = b.sw * t; if (b.af !== undefined && a.af === undefined) o.af = lerp(a.al ?? 1, b.af, t); return o; };
// жүру: ph — фаза (0..1), st — қадам ұзындығы, base — жоғарғы дене қалпы
X.walk = (ph, st = 33, base = P.stand, lift = 9) => {
  const foot = q => { q = ((q % 1) + 1) % 1; if (q < .58) { const u = q / .58, h = ss(.66, 1, u); return [lerp(st, -st, u), 8 + h * 5.5, u < .14 ? lerp(16, 0, u / .14) : -34 * h]; }
    const u = (q - .58) / .42, e = u * u * (3 - 2 * u); return [lerp(-st, st, e), lerp(13.5, 8, u) + sin(PI * u) * lift * (1 - u * .3), lerp(-34, 16, ss(0, .8, u))]; };
  const a = foot(ph), b = foot(ph + .5), bob = cos(ph * TAU * 2) * 1.5, sw = sin(ph * TAU + .2), o = mixP(base, base, 0);
  o.hip = [base.hip[0] + 1, base.hip[1] - 2.2 + bob]; o.aN = [a[0], a[1]]; o.aF = [b[0], b[1]]; o.fN = a[2]; o.fF = b[2]; o.tor = base.tor - 3.2; o.head = base.head + 1.5 - bob * .5; o.sw = -sw;
  if (base === P.stand) { o.hN = [3 - cos(ph * TAU) * 22, 87 + abs(cos(ph * TAU)) * 4]; o.hF = [5 + cos(ph * TAU) * 22, 87 + abs(cos(ph * TAU)) * 4]; o.hw = .2; } else { o.hN = [base.hN[0], base.hN[1] + bob]; o.hF = [base.hF[0], base.hF[1] + bob]; } return o; };
// кілт кадрлар: [[t, қалып, қозғалыс ұзақтығы], …]
X.track = (keys, t, e = X.E.ioS) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const [t0, a] = keys[i - 1], [t1, b, mv] = keys[i], d = mv || (t1 - t0); return mixP(a, b, e(clamp((t - (t1 - d)) / d))); } return keys[keys.length - 1][1]; };
const RK = [[0, P.qiyam], [2.6, P.qiyam], [4.2, P.ruku, 1.5], [6.0, P.ruku], [7.3, P.stand, 1.2], [8.1, P.stand], [10.2, P.sujud, 1.9], [12.4, P.sujud], [13.6, P.jalsa, 1.1], [14.6, P.jalsa], [15.6, P.sujud, 1.0], [17.6, P.sujud], [19.8, P.qiyam, 2.0]];
X.RAKAT = 19.8; X.rakat = t => X.track(RK, ((t % 19.8) + 19.8) % 19.8);

/* ---------------------------------------------------------------- түс пен сызық */
const _sh = new Map(), hx = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const shade = X.shade = (h, k, to = '#14202B') => { const key = h + k.toFixed(2) + to; let v = _sh.get(key); if (!v) { const a = hx(h), b = hx(to); v = '#' + a.map((c, i) => Math.round(lerp(c, b[i], k)).toString(16).padStart(2, '0')).join(''); _sh.set(key, v); } return v; };
const lite = (h, k) => shade(h, k, '#FFF6DE'), warmDk = (h, k) => shade(h, k, '#4A1F2E');
const INK = '#1E1C22';
const grP = (p, r) => [p[0], max(p[1], r - .9), r];
const hull = X.hull = cs => { const p = []; for (const [x, y, r] of cs) { const n = r > 9 ? 26 : 16; for (let i = 0; i < n; i++) { const a = i / n * TAU; p.push([x + cos(a) * r, y + sin(a) * r]); } }
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), L = [], U = [];
  for (const q of p) { while (L.length > 1 && cr(L[L.length - 2], L[L.length - 1], q) <= 0) L.pop(); L.push(q); } for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (U.length > 1 && cr(U[U.length - 2], U[U.length - 1], q) <= 0) U.pop(); U.push(q); }
  L.pop(); U.pop(); return L.concat(U); };
const ik = (S, Tt, a, b, sgn) => { let dx = Tt[0] - S[0], dy = Tt[1] - S[1], d = hypot(dx, dy) || 1e-3; const m = (a + b) * .999; if (d > m) { dx *= m / d; dy *= m / d; d = m; } const lo = abs(a - b) * 1.02 + .01; if (d < lo) { const k = lo / d; dx *= k; dy *= k; d = lo; }
  const q = (a * a - b * b + d * d) / (2 * d), h = sqrt(max(0, a * a - q * q)), ux = dx / d, uy = dy / d; return [[S[0] + ux * q - uy * h * sgn, S[1] + uy * q + ux * h * sgn], [S[0] + dx, S[1] + dy]]; };
const pol = (a, r) => [cos(a * D2R) * r, sin(a * D2R) * r], add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mid = (a, b, t = .5) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)], dirOf = (a, b) => { const d = sub(b, a), l = hypot(...d) || 1; return [d[0] / l, d[1] / l]; }, angOf = (a, b) => atan2(b[1] - a[1], b[0] - a[0]) / D2R;
// Catmull–Rom: нүктелерден тегіс қисық
const spl = (p, closed = true, n = 5) => { const o = [], N = p.length, at = i => closed ? p[(i + N) % N] : p[clamp(i, 0, N - 1)]; for (let i = 0; i < (closed ? N : N - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push([.5 * (2 * b[0] + (c[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 + (3 * b[0] - a[0] - 3 * c[0] + d[0]) * t3), .5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 + (3 * b[1] - a[1] - 3 * c[1] + d[1]) * t3)]); } } if (!closed) o.push([...p[N - 1]]); return o; };
// аяқ-қол: A→B→C сынығы, буында жұмсақ иіледі, радиустар тізімі бойымен өзгереді
function limb(A, Bp, C, rad, o = {}) { const k1 = min(hypot(...sub(Bp, A)) * .42, 13), k2 = min(hypot(...sub(C, Bp)) * .42, 13), d1 = dirOf(Bp, A), d2 = dirOf(Bp, C), b1 = [Bp[0] + d1[0] * k1, Bp[1] + d1[1] * k1], b2 = [Bp[0] + d2[0] * k2, Bp[1] + d2[1] * k2], c = [];
  for (let i = 0; i < 6; i++) c.push(mid(A, b1, i / 6)); for (let i = 0; i <= 8; i++) { const t = i / 8, u = 1 - t; c.push([u * u * b1[0] + 2 * u * t * Bp[0] + t * t * b2[0], u * u * b1[1] + 2 * u * t * Bp[1] + t * t * b2[1]]); } for (let i = 1; i <= 6; i++) c.push(mid(b2, C, i / 6));
  let L = 0; const s = [0]; for (let i = 1; i < c.length; i++) s.push(L += hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1])); const R = t => { const q = clamp(t) * (rad.length - 1), i = min(rad.length - 2, floor(q)), f = q - i; return lerp(rad[i], rad[i + 1], f * f * (3 - 2 * f)); };
  const lf = [], rt = [], fr = []; for (let i = 0; i < c.length; i++) { const d = dirOf(c[max(0, i - 1)], c[min(c.length - 1, i + 1)]), r = R(s[i] / L), n = [-d[1], d[0]]; let a = [c[i][0] + n[0] * r, c[i][1] + n[1] * r], b = [c[i][0] - n[0] * r, c[i][1] - n[1] * r]; if (o.gr) { a[1] = max(a[1], .9); b[1] = max(b[1], .9); } lf.push(a); rt.push(b); fr.push([c[i], d, r, s[i] / L]); }
  const cap = (i, sg) => { const [p, d, r] = fr[i], a0 = atan2(d[1], d[0]), o2 = []; for (let k = 1; k < 8; k++) { const a = a0 + sg * PI / 2 - PI * k / 8; o2.push([p[0] + cos(a) * r, max(o.gr ? .9 : -99, p[1] + sin(a) * r)]); } return o2; };
  const poly = [...lf, ...(o.flat ? [] : cap(c.length - 1, 1)), ...rt.slice().reverse(), ...cap(0, -1).map(q => q)]; poly.fr = fr; poly.at = t => { const x = clamp(t) * L; let i = 1; while (i < s.length - 1 && s[i] < x) i++; const f = (x - s[i - 1]) / ((s[i] - s[i - 1]) || 1); return [mid(fr[i - 1][0], fr[i][0], f), fr[i][1], R(t)]; }; return poly; }
// шеңберлі қақпақтың бағыты: басы — артқа қарай
// контур бағытын бірдей ету: біріккен пішіндерде саңылау қалмайды
const ori = q => { let a = 0; for (let i = 0, n = q.length; i < n; i++) { const b = q[(i + 1) % n]; a += q[i][0] * b[1] - b[0] * q[i][1]; } return a < 0 ? q.slice().reverse() : q; };
/* ---------------------------------------------------------------- салу құралдары */
const path = (g, q, close = true) => { q.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (close) g.closePath(); };
// ұшы жіңішкеретін сия сызығы
const tap = (g, pts, w, col = INK, a = 1, mode = 0) => { const c = spl(pts, false, 6), n = c.length, l = [], r = []; for (let i = 0; i < n; i++) { const d = dirOf(c[max(0, i - 1)], c[min(n - 1, i + 1)]), t = i / (n - 1), q = w * .5 * (mode === 1 ? 1 - t * .92 : mode === 2 ? .3 + .7 * t : Math.pow(sin(PI * clamp(t * .92 + .04)), .65)); l.push([c[i][0] - d[1] * q, c[i][1] + d[0] * q]); r.push([c[i][0] + d[1] * q, c[i][1] - d[0] * q]); } g.globalAlpha = a; g.fillStyle = col; g.beginPath(); path(g, l.concat(r.reverse())); g.fill(); g.globalAlpha = 1; };
// бөлік: сия жиек → негізгі түс → көлеңке → жарық жиек → ішкі бөлшектер
function part(g, shs, col, o = {}, inner) { const list = (Array.isArray(shs[0][0]) ? shs : [shs]).map(ori); g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); list.forEach(q => path(g, q)); g.strokeStyle = o.ink || INK; g.lineWidth = o.w ?? 2.5; if (g.lineWidth && o.w !== 0) g.stroke(); g.fillStyle = col; g.fill();
  g.save(); g.clip(); const sh = o.sh ?? .2, d = o.d ?? 3, all = (dx, dy, c) => { g.fillStyle = c; g.beginPath(); list.forEach(q => path(g, q.map(p => [p[0] + dx, p[1] + dy]))); g.fill(); };
  if (sh) { g.fillStyle = o.shc || warmDk(col, sh); g.fillRect(-120, -20, 280, 240); all(d * .8, d * .95, col); if (o.hi !== 0) { g.lineWidth = o.hw ?? 2.6; g.strokeStyle = lite(col, o.hi ?? .26); g.beginPath(); list.forEach(q => path(g, q)); g.save(); g.clip(); g.stroke(); g.restore(); g.fillStyle = col; const k = o.hk ?? 1.1; g.beginPath(); list.forEach(q => path(g, q.map(p => [p[0] - k * .9, p[1] - k]))); g.save(); g.clip(); g.fillStyle = o.shc || warmDk(col, sh); g.fillRect(-120, -20, 280, 240); all(d * .8, d * .95, col); g.restore(); } }
  if (inner) inner(); g.restore(); }
// қисық бойымен оюлы жиек
const MOT = {
  horn: (g, s, c) => { g.strokeStyle = g.fillStyle = c; g.lineWidth = s * .15; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(0, -s * .5); g.bezierCurveTo(k * s * .06, s * .02, k * s * .22, s * .5, k * s * .44, s * .34); g.bezierCurveTo(k * s * .62, s * .2, k * s * .5, -s * .14, k * s * .33, -s * .04); g.bezierCurveTo(k * s * .24, s * .02, k * s * .3, s * .16, k * s * .38, s * .1); g.stroke(); } g.beginPath(); g.arc(0, s * .36, s * .09, 0, TAU); g.fill(); },
  dia: (g, s, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, s * .42); g.lineTo(s * .3, 0); g.lineTo(0, -s * .42); g.lineTo(-s * .3, 0); g.fill(); },
  dot: (g, s, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, s * .2, 0, TAU); g.fill(); },
  wave: (g, s, c) => { g.strokeStyle = c; g.lineWidth = s * .17; g.beginPath(); g.moveTo(-s * .5, -s * .25); g.quadraticCurveTo(0, s * .75, s * .5, -s * .25); g.stroke(); },
};
function band(g, c, w, bg, fg, mot = 'horn', o = {}) { g.lineCap = 'butt'; g.lineJoin = 'round'; const st = (ww, cc) => { g.beginPath(); path(g, c, false); g.lineWidth = ww; g.strokeStyle = cc; g.stroke(); }; st(w + 1.1, shade(bg, .5)); st(w, fg); st(w - 1.15, bg); let L = 0; const s = [0]; for (let i = 1; i < c.length; i++) s.push(L += hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1])); const gap = (o.gap || 1.06) * w, n = floor(L / gap);
  for (let k = 0; k < n; k++) { const x = (k + .5) * L / n; let i = 1; while (i < s.length - 1 && s[i] < x) i++; const f = (x - s[i - 1]) / ((s[i] - s[i - 1]) || 1), p = mid(c[i - 1], c[i], f), a = atan2(c[i][1] - c[i - 1][1], c[i][0] - c[i - 1][0]); g.save(); g.translate(p[0], p[1]); g.rotate(a + (o.flip ? PI : 0)); g.lineCap = 'round'; MOT[o.alt && k % 2 ? o.alt : mot](g, w * .78, fg); g.restore(); } g.lineCap = 'round'; }

/* ---------------------------------------------------------------- киім үлгілері */
const TQ = {c: '#F7EFDC', b: '#1B7068', o: '#E6B54A'};
const ST = X.STYLE = {
  hero: {skin: '#EFC39A', hair: '#33231C', shirt: '#F8F1E2', coat: '#1F837A', trimB: '#14564F', trim: '#F0C25A', pants: '#4A5563', shoe: '#6B4029', hat: TQ, len: .78},
  dull: {skin: '#E0B592', hair: '#33231C', shirt: '#D9D2C2', coat: '#8C8F86', trimB: '#62665E', trim: '#B9B49E', pants: '#5B5E62', shoe: '#5E4A3C', hat: {c: '#C9C6B8', b: '#6E7268', o: '#A9A795'}, len: .78},
  boy: {skin: '#F5CBA4', hair: '#33231C', shirt: '#F8F1E2', coat: '#26978C', trimB: '#15605A', trim: '#F4C95D', pants: '#5B6675', shoe: '#7A4A2E', hat: TQ, len: .7, kid: 1},
  man: {skin: '#E3B188', hair: '#3A302C', shirt: '#F3EAD8', coat: '#1B7068', trimB: '#114A44', trim: '#E9B950', pants: '#3E4854', shoe: '#573522', hat: TQ, len: .96, beard: '#6A5F58', bl: 2, gray: 1},
  elder: {skin: '#E8BA93', hair: '#EFEBE2', shirt: '#F3EAD8', coat: '#175F58', trimB: '#0F423D', trim: '#E4B44C', pants: '#4A4640', shoe: '#4A2E20', hat: TQ, len: 1.3, beard: '#F6F2E8', bl: 9, belt: 1, old: 1, robe: 1},
  a1: {skin: '#EBBE95', hair: '#2B1F1A', shirt: '#F6ECD9', coat: '#C4643C', trimB: '#7E3A22', trim: '#F6D58A', pants: '#3E4B57', shoe: '#3F2A20', hat: {c: '#33524A', b: '#21382F', o: '#E6B54A'}, len: .74},
  a2: {skin: '#D9A67C', hair: '#1E1815', shirt: '#FBF6EA', coat: '#E6D6B2', trimB: '#8A5A3A', trim: '#F2D08A', pants: '#6B5A48', shoe: '#4A3022', hat: {c: '#8A3B34', b: '#5E241F', o: '#F2D08A'}, len: .9, beard: '#2B211C', bl: 2},
  a3: {skin: '#F3CBA4', hair: '#4A3526', shirt: '#FFFFFF', coat: '#3E659C', trimB: '#27426B', trim: '#DCE7F2', pants: '#2F3A48', shoe: '#2A211C', hat: {c: '#F7EFDC', b: '#3E659C', o: '#F4E3B4'}, len: .7},
  a4: {skin: '#E4B891', hair: '#A39C90', shirt: '#F6ECD9', coat: '#8C4560', trimB: '#5A2A3E', trim: '#F2D08A', pants: '#3B3038', shoe: '#33241E', hat: {c: '#F2E3C0', b: '#8C4560', o: '#F4D78E'}, len: 1.2, beard: '#C9C3B5', bl: 5, robe: 1, belt: 1, old: .6},
  a5: {skin: '#C98F66', hair: '#1A1513', shirt: '#F8F1E2', coat: '#D8A33A', trimB: '#8A5A1E', trim: '#FFF0C0', pants: '#4D4038', shoe: '#33241E', hat: {c: '#24463C', b: '#17302A', o: '#F2D08A'}, len: .76, beard: '#1E1815', bl: 0},
  rich: {skin: '#EFC6A0', hair: '#3A2C25', shirt: '#FFF7E6', coat: '#7E2947', trimB: '#4A1329', trim: '#FFD45E', pants: '#2E1E26', shoe: '#2A1518', hat: {c: '#5E1B36', b: '#3E0F22', o: '#FFD45E', fur: '#4A3226'}, len: 1.24, beard: '#4A382E', bl: 3, robe: 1, belt: 2, belly: 1},
  lead: {skin: '#E6BA92', hair: '#4A4440', shirt: '#FFFFFF', coat: '#27354E', trimB: '#27354E', trim: '#27354E', pants: '#232F45', shoe: '#14161C', suit: '#A8323A', len: .34, noHat: 1, low: 1, plain: 1},
  work: {skin: '#CF976C', hair: '#2B211C', shirt: '#4E6A86', coat: '#E58330', trimB: '#E58330', trim: '#E58330', pants: '#40546A', shoe: '#5A3A24', helmet: '#F6BC35', vest: 1, len: .3, plain: 1},
  poor: {skin: '#C98F66', hair: '#3A2C25', shirt: '#CBBE9F', coat: '#9C8765', trimB: '#7A684A', trim: '#B8A47C', pants: '#7C6C55', shoe: '#6B5238', hat: {c: '#A39272', b: '#7A684A', o: '#BBA880'}, len: .86, patch: 1, beard: '#4A3C32', bl: 1},
  tailor: {skin: '#EBBE95', hair: '#6B5A48', shirt: '#FFFFFF', coat: '#5C8A63', trimB: '#3A5E42', trim: '#F2D9A0', pants: '#40352C', shoe: '#33241E', hat: {c: '#F7EFDC', b: '#5C8A63', o: '#F2D08A'}, len: .6, tape: 1, beard: '#8C7A62', bl: 1},
  seller: {skin: '#D9A67C', hair: '#1E1815', shirt: '#FFF7E6', coat: '#B8473A', trimB: '#7A2A22', trim: '#F7D98A', pants: '#3A3A44', shoe: '#33241E', hat: {c: '#F7EFDC', b: '#B8473A', o: '#F4D78E'}, len: .6, apron: '#F4E8CC', beard: '#2B211C', bl: 1},
  woman: {skin: '#F5CDA9', hair: '#33231C', dress: '#F1E3E6', coat: '#7A4C8C', trimB: '#4E2C5E', trim: '#F4CF7C', shoe: '#5A3545', scarf: '#FBF2E0', scarfB: '#C98AA0', fem: 1, len: .5},
  woman2: {skin: '#E8BC92', hair: '#2B211C', dress: '#DDEBE6', coat: '#26707C', trimB: '#174A53', trim: '#F2D08A', shoe: '#2F3A42', scarf: '#EDB59A', scarfB: '#B8644A', fem: 1, len: .5},
  granny: {skin: '#E8BE98', hair: '#DAD3C6', dress: '#EADFC9', coat: '#8A3F36', trimB: '#5A221C', trim: '#F2D08A', shoe: '#40281F', scarf: '#FFFBF0', scarfB: '#B8473A', fem: 1, kime: 1, old: 1, len: .62},
};

/* ---------------------------------------------------------------- бас: бүйір бет-әлпет */
const FACE = [[10, 13], [13, 8.6], [12.7, 5], [14.3, 2], [16.5, -1.2], [15.4, -3.1], [12.9, -3.9], [13.7, -5.5], [12.6, -6.6], [13.1, -7.9], [11.5, -9.6], [11.9, -12], [9, -14.5], [4, -13.2], [-1.5, -9.8], [-5.5, -9.5], [-11, -6], [-14, 0], [-13.8, 8], [-8, 14.6], [2, 16]];
const FACEK = [[10.5, 13], [13.6, 8.6], [13.2, 4.2], [14.0, 1.4], [15.6, -.9], [14.4, -2.6], [12.9, -3.5], [13.5, -5.0], [12.5, -6.0], [12.8, -7.2], [11.2, -8.9], [10.9, -10.8], [7.4, -12.9], [2.4, -11.9], [-2.5, -9], [-6.5, -8.6], [-12, -5], [-14.8, 1], [-14.2, 9], [-8, 15.4], [2, 17]];
function head(g, H, s, po, fx) { const M = a => a.map(([x, y]) => H(x, y)), S = (a, c = true, n) => spl(M(a), c, n), kid = s.kid, sk = s.skin, line = warmDk(sk, .55), eye = clamp((po.eye ?? 1) * (fx.blink ?? 1));
  const old = s.old || 0;
  if (!s.scarf) { part(g, S([[3, 11], [2.6, 4], [1.6, -1.5], [-.6, -3], [-3, -1], [-5, -5.4], [-7.4, -9.4], [-11, -8.6], [-14.2, -3], [-15.2, 4], [-14, 12], [-4, 16]]), s.hair, {sh: .25, d: 2.4, hi: .18}); }
  part(g, S(kid ? FACEK : FACE), sk, {sh: .17, d: 2.6, hi: .3, hw: 2}, () => {
    // ұрттың қызылы, мойын көлеңкесі
    const ck = H(6.6, -4.2), cg = g.createRadialGradient(ck[0], ck[1], 0, ck[0], ck[1], 6.4); cg.addColorStop(0, `rgba(226,96,78,${kid ? .42 : .3})`); cg.addColorStop(1, 'rgba(226,96,78,0)'); g.fillStyle = cg; g.beginPath(); g.arc(ck[0], ck[1], 6.4, 0, TAU); g.fill();
    const ns = H(14.6, -2.4), ng = g.createRadialGradient(ns[0], ns[1], 0, ns[0], ns[1], 3.4); ng.addColorStop(0, 'rgba(214,90,70,.34)'); ng.addColorStop(1, 'rgba(214,90,70,0)'); g.fillStyle = ng; g.beginPath(); g.arc(ns[0], ns[1], 3.4, 0, TAU); g.fill();
    if (!s.scarf) { g.fillStyle = s.hair; g.beginPath(); path(g, S([[-16, 14], [4.6, 14], [4.2, 8], [3, 3.4], [2.2, -2.2], [.6, -3.6], [-.4, .5], [-3, 3.6], [-6, 1], [-6.2, -5], [-8, -11], [-17, -8]])); g.fill(); tap(g, M([[-9, 9], [-11.4, 2], [-10.4, -5]]), .9, lite(s.hair, .3), .7); tap(g, M([[2.4, 8], [1.6, 3], [1.5, -1]]), .7, lite(s.hair, .3), .6); } });
  // құлақ
  if (!s.scarf) part(g, S([[-4.6, 2.9], [-2, 4.4], [.5, 3], [.3, -.2], [-1.2, -3], [-2.8, -4.8], [-4.4, -3.6], [-5.2, -.4]]), sk, {w: 1.9, sh: .18, d: 1.4, hi: .25, hw: 1.2}, () => { tap(g, M([[-3.9, 1.4], [-2.2, 2.8], [-.9, 1.6], [-1.6, -.2], [-2.4, -2.2]]), .95, line); });
  if (!X.NOFACE) {
  // көз
  const ex = 8.5, ey = kid ? .9 : 1.5, er = kid ? 1.32 : 1.04, op = clamp(eye); { const R = 2.85 * er;
    if (op > .12) { g.save(); g.beginPath(); path(g, S([[ex - R * 1.02, ey - .3], [ex - R * .3, ey + R * .98 * min(1, op * 1.3)], [ex + R * .62, ey + R * .8 * min(1, op * 1.3)], [ex + R * .98, ey - .1], [ex + R * .4, ey - R * .62], [ex - R * .5, ey - R * .56]])); g.fillStyle = '#FFFDF6'; g.fill(); g.clip(); const gz = op < .6 ? -.9 : 0, ic = H(ex + R * .3, ey + .2 + gz); g.fillStyle = s.iris || '#4A2F1E'; g.beginPath(); g.arc(ic[0], ic[1], R * .72, 0, TAU); g.fill(); g.fillStyle = '#17110E'; g.beginPath(); g.arc(ic[0], ic[1], R * .42, 0, TAU); g.fill(); const hl = H(ex + R * .55, ey + .9 + gz); g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(hl[0], hl[1], R * .2, 0, TAU); g.fill(); g.restore(); tap(g, M([[ex - R * 1.25, ey - .5], [ex - R * .5, ey + R * .86 * min(1, op * 1.3)], [ex + R * .5, ey + R * .88 * min(1, op * 1.3)], [ex + R * 1.3, ey + .1]]), 1.55, INK, 1, 2); if (op < .6) tap(g, M([[ex - R * 1.05, ey + 1.1], [ex - R * .2, ey + R * 1.0], [ex + R * .8, ey + R * .7]]), .7, line, .8); }
    else { tap(g, M([[ex - R * 1.15, ey + .2], [ex - R * .2, ey - R * .5], [ex + R * 1.15, ey + .1]]), 1.5, INK); for (const q of [[-.5, -.35], [.15, -.45], [.75, -.2]]) tap(g, M([[ex + R * q[0], ey + R * q[1]], [ex + R * (q[0] + .12), ey + R * (q[1] - .55)]]), .7, INK); }
    if (s.fem && !old) for (const q of [[1.1, .2], [.7, .62]]) tap(g, M([[ex + R * q[0], ey + R * q[1] * op], [ex + R * (q[0] + .5), ey + R * (q[1] + .28) * max(op, .2)]]), .8, INK); }
  // қас, ауыз
  const bc = old ? s.hair : shade(s.hair, .2), by = ey + (kid ? 5.9 : 5.5) - (op < .6 ? .5 : 0); tap(g, M([[4.5, by - 1.5], [7.6, by + .7], [10.3, by + .7], [12.7, by - .5]]), old ? 2.3 : s.fem ? 1.2 : 1.75, bc, 1, 0);
  const sm = po.smile ?? .6; tap(g, M([[12.5, -6.5], [10.4, -6.9 - sm * .35], [8.4, -6.4 + sm * .9]]), 1.05, line); tap(g, M([[11.9, -9.5], [10.8, -9.4]]), .7, line, .6);
  tap(g, M([[14.7, -3.1], [13.5, -2.1], [13.9, -1]]), .75, line, .75);
  if (old) { tap(g, M([[4.2, 2.6], [2.6, 3.4]]), .6, line, .7); tap(g, M([[4.1, 1.2], [2.3, 1.1]]), .6, line, .7); tap(g, M([[9.6, -3.6], [8.4, -5.6], [8.6, -7.2]]), .7, line, .6); tap(g, M([[9.4, 9.3], [12.2, 9.0]]), .6, line, .55); }
  }
  // сақал
  if (s.beard) { const L = s.bl || 0, b = s.beard; part(g, S([[.9, 1.2], [2.2, -3.4], [5.2, -6.8], [8, -6.4], [10.2, -4.7], [13.2, -4.1], [14.3, -5.5], [13.2, -7], [13.5, -8.8], [13.6, -11.8], [12.3, -14.6 - L * .85], [9.6, -16.3 - L * 1.3], [5.8, -15.4 - L * .85], [2.0, -12.6 - L * .3], [-.6, -8.4], [-.9, -3]]), b, {w: 1.9, sh: .2, d: 2.2, hi: .3, hw: 1.6, shc: shade(b, .22, '#5A5060')}, () => { const c = shade(b, .34, '#4A4048'); for (const [x0, y0, x1, y1] of [[2, -5, 4.6, -12], [4.6, -7.6, 7, -14.4], [7.6, -8, 9.4, -16], [10.4, -9.6, 11.2, -15.4], [12.2, -9.2, 12.6, -13.6]]) tap(g, M([[x0, y0], [(x0 + x1) / 2 + .5, (y0 + y1) / 2 - L * .3], [x1, y1 - L * .8]]), .85, c, .75, 1); });
    if (!X.NOFACE) tap(g, M([[12.9, -6.7], [11.4, -7.3], [9.8, -6.9]]), 1.3, warmDk(sk, .6)); tap(g, M([[13.6, -4.5], [10.8, -4.8], [8.6, -6.6]]), .7, shade(b, .4, '#4A4048'), .7); }
  // бас киім
  const ht = s.hat; if (ht && !s.scarf && !s.noHat) { const lo = [[13.5, 10.9], [9.4, 9.3], [2.6, 7.9], [-5, 6.7], [-12, 6], [-16, 6.4]], top = [[-16.6, 11], [-14.6, 17.4], [-8, 21.6], [0, 23], [7.4, 21.8], [11.8, 17.8], [13.6, 13.8]];
    part(g, S([...lo, ...top]), ht.c, {sh: .17, d: 2.6, hi: .5, hw: 2}, () => { for (const x of [-9, -2, 5, 10.5]) tap(g, M([[x * .32 - .6, 22.6], [x * .82, 18.6], [x, 13.6]]), .7, shade(ht.c, .35), .6); for (const [x, y, a] of [[-11.8, 15, .5], [-5.8, 17.2, .18], [.9, 18, -.02], [7, 17.2, -.34]]) { const p = H(x, y); g.save(); g.translate(...p); g.rotate((po.head - 90) * D2R + a); MOT.horn(g, 5.2, ht.b); g.restore(); }
      band(g, spl(M(lo.map(([x, y]) => [x * 1.05, y + 2.5])), false), 5, ht.b, ht.o, 'horn', {alt: 'dia', gap: .92}); });
    if (ht.fur) { part(g, S([[15.6, 6.4], [9, 4.2], [0, 3.4], [-9, 3.4], [-16.8, 4.6], [-17.4, 9.4], [-9, 10.2], [2, 10.4], [12, 11], [16.4, 10.4]]), ht.fur, {sh: .3, d: 2, hi: .25}, () => { for (let i = 0; i < 15; i++) tap(g, M([[-16 + i * 2.2, 5 + (i % 3) * 1.4], [-15.2 + i * 2.2, 7 + (i % 3) * 1.1]]), .9, lite(ht.fur, .35), .8); }); } const bt = H(-.5, 23.3); g.beginPath(); g.arc(bt[0], bt[1], 1.5, 0, TAU); g.fillStyle = ht.o; g.fill(); g.lineWidth = 1; g.strokeStyle = INK; g.stroke(); }
  if (s.noHat) part(g, S([[13.2, 9.6], [9.4, 8.6], [5, 9.6], [3.6, 6], [2, 2], [-4, 5], [-8, 2], [-14.8, 2], [-16.4, 9], [-12.6, 16.6], [-3, 20], [7, 19.2], [13, 15.4]]), s.hair, {sh: .25, d: 2.4, hi: .24}, () => { for (const k of [0, 1, 2, 3]) tap(g, M([[12 - k * 3.2, 12.4 + k * .8], [3 - k * 3, 17 - k * .5], [-7 - k * 1.6, 13 - k * 2]]), .9, lite(s.hair, .28), .7); });
  if (s.helmet) { part(g, S([[16.6, 8.2], [11, 6.8], [0, 6], [-11, 5.6], [-15.6, 6.4], [-15.8, 11], [-12.6, 17.6], [-3, 21.6], [6, 20.8], [12, 16.6], [14, 11.6], [20.6, 9.6], [21, 8.2]]), s.helmet, {sh: .22, d: 2.8, hi: .6}, () => { band(g, spl(M([[21, 9.4], [8, 8.2], [-4, 7.4], [-17, 7.6]]), false), 2, shade(s.helmet, .2), shade(s.helmet, .2), 'dot'); tap(g, M([[-5, 21], [0, 15], [1, 9.4]]), 1.6, lite(s.helmet, .5), .8); tap(g, M([[2, 21], [6, 15.4], [7, 9.6]]), 1.2, shade(s.helmet, .25), .8); }); }
}
/* орамал: басты, мойынды, иықты жабады */
function scarf(g, H, s, nk, md, t2, po) { const M = a => a.map(([x, y]) => H(x, y)), S = (a, c = true) => spl(M(a), c), f = pol(t2 - 90, 1), u = pol(t2, 1), N = (x, y) => [nk[0] + f[0] * x + u[0] * y, nk[1] + f[1] * x + u[1] * y], c = s.scarf, ln = shade(c, .3, '#7A4A52'), k = s.kime ? 1 : 0;
  const drape = spl([H(10.4, -9), N(10.6, -1.5), N(13.6, k ? -13 : -8), N(12, k ? -29 : -14.5), N(2, k ? -33 : -17), N(-9, k ? -30 : -14), N(-14, k ? -15 : -7.5), N(-11.5, 1), H(-13.6, -6), H(-4, -2)], true);
  part(g, drape, c, {sh: .15, d: 3, hi: .5}, () => { for (const q of [[[7, -1], [4, -7], [6, -13]], [[3, 1], [-2, -6], [-3, -14]], [[-3, 2], [-8, -4], [-10, -10]]]) tap(g, q.map(p => N(p[0], p[1] * (1 + k))), 1.3, ln, .6); if (k) band(g, spl([N(13.2, -24), N(7, -28), N(0, -29), N(-8, -26.5), N(-13.6, -20)], false), 3.6, s.scarfB, '#F2D08A', 'horn', {flip: 1}); else band(g, spl([N(12.6, -11.4), N(5, -14.4), N(-4, -14), N(-13, -8.6)], false), 1.8, s.scarfB, lite(s.scarfB, .5), 'dot'); });
  const hood = S([[13.4, 12.4], [9.4, 11.2], [5, 7.6], [3.2, 2], [3.4, -4.6], [6, -10.6], [9.8, -13.4], [7.6, -15.8], [0, -15.4], [-8, -12.6], [-14, -5], [-16.4, 4], [-13.8, 13.8], [-5, 19.6], [5, 19.6], [11.8, 16.4]]);
  part(g, hood, c, {sh: .15, d: 3, hi: .5}, () => { tap(g, M([[9.4, 16], [2, 15], [-6, 9], [-10, -1]]), 1.3, ln, .65); tap(g, M([[3, 11], [-2, 7], [-5, 0], [-5, -9]]), 1.2, ln, .6); tap(g, M([[2.6, -8], [-1, -11.6], [-6, -11.8]]), 1.3, ln, .6); if (k) band(g, S([[13.6, 13.6], [9, 12.4], [4, 8.4], [2, 2], [2.2, -5], [5, -11.6], [9, -14.6]], false), 2.5, s.scarfB, '#F2D08A', 'dia'); else band(g, S([[13.6, 13.4], [9, 12.2], [4.2, 8.2], [2.3, 2], [2.5, -4.8], [5.2, -11.2], [8.8, -14.2]], false), 1.5, s.scarfB, lite(s.scarfB, .5), 'dot'); });
  if (k) part(g, S([[13.8, 13.2], [6, 14], [-4, 12.8], [-15.4, 6.6], [-16.6, 11], [-12, 19.4], [-3, 23.6], [7, 22.6], [13.6, 18]]), c, {sh: .13, d: 2.6, hi: .5}, () => { for (const q of [[[12, 16], [2, 17.4], [-10, 12.6]], [[10, 19.4], [1, 20.6], [-11, 16.4]]]) tap(g, M(q), 1.2, ln, .6); }); }

/* ---------------------------------------------------------------- қол басы: білезік нүктесі, бұрышы, түрі */
function hand(g, w, a, s, type, far) { const c = cos(a * D2R), n = sin(a * D2R), sk = far ? warmDk(s.skin, .16) : s.skin, ln = warmDk(s.skin, .55), L = (x, y) => [w[0] + x * c - y * n, w[1] + x * n + y * c], S = (q, cl = true) => spl(q.map(p => L(...p)), cl), sgn = type === 'palm' ? 1 : -1, o = {w: 2, sh: .17, d: 1.6, hi: .3, hw: 1.3};
  if (type === 'relax') { part(g, S([[-3, 3.1], [2, 3.9], [7, 3.7], [11, 2.6], [14.4, .4], [14.6, -2.2], [11.6, -4], [6, -4.1], [0, -3.3], [-3, -2.8]]), sk, o, () => { tap(g, [L(8, 1.4), L(11.4, .9), L(14, -.6)], .8, ln, .8); tap(g, [L(7.6, -1), L(11, -1.3), L(13.6, -2)], .8, ln, .8); }); part(g, S([[1, 2.2], [3.4, 4.6], [7.4, 5.2], [10, 3.8], [9.6, 2.1], [6.6, 2.2], [3.4, .6]]), sk, {...o, w: 1.7}); }
  else if (type === 'grip') { part(g, S([[-3, 3.2], [2, 4.6], [7, 4.6], [9.6, 2.4], [9.8, -1.6], [8, -4.6], [3, -4.8], [-3, -3]]), sk, o, () => { for (const y of [1.9, -.3, -2.5]) tap(g, [L(4.4, y + .3), L(7, y + .2), L(9.6, y - .2)], .8, ln, .85); }); part(g, S([[.6, 2.4], [3.2, 5], [7.4, 4.8], [8.4, 3], [6, 2], [3, 1]]), sk, {...o, w: 1.6}); }
  else { const m = sgn; part(g, S([[-3, 3], [3, 3.1 + (m > 0 ? -.6 : .2)], [8, 2.3], [13.4, 1.3 + m * .9], [17.2, .3 + m * 1.9], [17.8, -.9 + m * 1.7], [13, -1.1 + m * .5], [8, -1.9], [2, -3], [-3, -2.9]]), sk, o, () => { tap(g, [L(8.4, .9), L(13, .5 + m * .6), L(16.8, m * 1.6)], .7, ln, .7); }); part(g, S(m > 0 ? [[2, .8], [5.4, 3.6], [9.4, 5.6], [10.8, 4.4], [8.4, 2], [5, -.8]] : [[2, .2], [5, -2.6], [9.2, -3.2], [10.6, -1.8], [8, -.4], [4.6, 1.6]]), sk, {...o, w: 1.6}); } }

/* ---------------------------------------------------------------- аяқ киім: етік / мәсі; башпай буыны бүгіледі */
function shoe(g, a, f, s, far, masi, kn) { const col = far ? shade(masi ? '#3A3038' : s.shoe, .22) : masi ? '#3A3038' : s.shoe, c = cos(f * D2R), n = sin(f * D2R), te = f < 0 ? -f * .96 : min(0, 0), tc = cos(te * D2R), ts = sin(te * D2R), L = (x, y) => { if (x > 9.5) { const X0 = x - 9.5, Y0 = y + 6.6; x = 9.5 + X0 * tc - Y0 * ts; y = -6.6 + X0 * ts + Y0 * tc; } return [a[0] + x * c - y * n, max(.2, a[1] + x * n + y * c)]; }, S = (q, cl = true) => spl(q.map(p => L(...p)), cl);
  const sd = dirOf(a, kn), up = (t, o) => [a[0] + sd[0] * t + sd[1] * o, a[1] + sd[1] * t - sd[0] * o], hgt = masi ? 9 : s.fem ? 4 : s.low ? 5 : 15;
  const sh = spl([up(hgt, -7), up(5, -6.8), L(-7, -2.4), L(-7.4, -7.2), L(-1, -7.7), L(4, masi ? -7.7 : -6.6), L(9.5, -7.7), L(15, -7.8), L(20, -7.5), L(20.9, -5), L(18, -2.6), L(13, -.6), L(8, 1.9), up(6, 6.6), up(hgt, 7)], true, 4);
  part(g, sh, col, {w: 2.3, sh: .3, d: 2.4, hi: .34, hw: 2}, () => { if (!masi) { g.beginPath(); path(g, [L(-9, -6.2), L(2, -6.1), L(9.5, -6.2), L(22, -6), L(22, -9), L(-9, -9)]); g.fillStyle = shade(col, .55); g.fill(); } tap(g, [L(9, 1), L(10.4, -1.6), L(9.6, -4)], .9, shade(col, .5), .8); tap(g, [L(13.4, -1.4), L(16.6, -2.6), L(18.6, -4.4)], 1.1, lite(col, .55), .7); if (hgt > 8 && (masi || !s.plain)) band(g, [up(hgt - 2, -9), up(hgt - 1.6, 0), up(hgt - 2, 9)], 2.6, shade(col, .35), masi ? '#8C7A62' : '#E0AC48', 'dia'); tap(g, [up(6, 3), up(3, 1), L(3, -1.4)], .8, shade(col, .45), .7); }); }

/* ---------------------------------------------------------------- бір кадр салу
   g: контекст (см, y жоғары), po: қалып, s: киім, fx: {spots, cane, pray, blink, edge, glow, ghost} */
function drawPerson(g, po, s, fx = {}) {
  const hip = po.hip, t1 = po.tor - po.cur * .5, t2 = po.tor + po.cur * .5, md = add(hip, pol(t1, B.tor * .5)), nk = add(md, pol(t2, B.tor * .5)), hs = s.kid ? 1.2 : s.fem ? .98 : 1.02, hd = add(nk, pol(po.head, B.neck * (s.kid ? 1.12 : 1))), al = po.al ?? 1, sh0 = mid(md, nk, .76), sway = (po.sw || 0) * 3.2;
  const [kN, aN] = ik(hip, po.aN, B.thigh, B.shin, 1), [kF, aF] = ik(hip, po.aF, B.thigh, B.shin, 1), shN = add(sh0, pol(t2 - 90, -2)), shF = add(sh0, pol(t2 - 90, 3)), [eN, hN] = ik(shN, po.hN, B.up * al, B.fore * (po.af ?? al), -1), [eF, hF] = ik(shF, po.hF, B.up * al, B.fore * (po.af ?? al), -1);
  const fd = pol(po.head - 90, hs), ud = pol(po.head, hs), H = (x, y) => [hd[0] + fd[0] * x + ud[0] * y, hd[1] + fd[1] * x + ud[1] * y], ang = (e, h) => { const a = angOf(e, h), w = po.hw ?? 0; let d = (po.ha ?? 0) - a; d = ((d + 540) % 360) - 180; return a + d * w; }, hw = s.fem ? .86 : 1;
  // тұлға контуры: омыртқа бойымен алды-арты
  const sp = t => { const a = 1 - t; return [a * a * hip[0] + 2 * a * t * (2 * md[0] - (hip[0] + nk[0]) / 2) + t * t * nk[0], a * a * hip[1] + 2 * a * t * (2 * md[1] - (hip[1] + nk[1]) / 2) + t * t * nk[1]]; }, off = (t, o) => { const p = sp(t), d = dirOf(sp(max(0, t - .02)), sp(min(1, t + .02))); return [p[0] + d[1] * o, p[1] - d[0] * o]; };
  const be = s.belly ? 5 : s.kid ? 1.4 : 0, SS = [0, .16, .34, .54, .74, .9, 1.02], bk = [10.5, 13.8, 12.2, 12.8, 14.2, 12.4, 6.6].map(v => v * hw), fr = [10.5, 13.2, 13, 13.6, 14, 10.4, 6].map((v, i) => (v + [be * .8, be, be, be * .7, be * .2, 0, 0][i]) * hw);
  const torso = spl([...SS.map((t, i) => off(t, -bk[i])), ...SS.map((t, i) => off(t, fr[i])).reverse()], true, 4);
  const low = ss(62, 42, po.hip[1]), robe = s.len > 1, len = robe ? lerp(s.len, 1.5, low) : s.len, hemP = (k, a) => robe ? mid(k, a, (len - 1) * 1.55) : mid(hip, k, len), wr = s.fem ? 13 : 12.6 + be * .3, h0 = [hip[0] + pol(t1 - 90, 1)[0] * be * .5, hip[1], 14.8 * hw + be * .5], hN1 = hemP(kN, aN), hF1 = hemP(kF, aF); hN1[0] -= sway * .5; hF1[0] -= sway * .5;
  const cutH = (poly, c, d, o) => { const r = [], f = p => (p[0] - c[0]) * d[0] + (p[1] - c[1]) * d[1] - o; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b); if (fa <= 0) r.push(a); if ((fa < 0) !== (fb < 0)) r.push(mid(a, b, fa / (fa - fb))); } return r.length > 2 ? r : poly; };
  const hemO = (ln, w) => w * (ln > 1 ? .5 : .46);
  const skirtOf = (ln, w) => { const q = (k, a) => ln > 1 ? mid(k, a, (ln - 1) * 1.55) : mid(hip, k, ln), a = q(kN, aN), b = q(kF, aF); const A = [a[0] - sway, a[1]], C = [b[0] - sway, b[1]], c = mid(A, C), d = dirOf(ln > 1 ? mid(kN, kF) : hip, c), h = ln > 1 ? hull([h0, grP(kN, w - 2), grP(kF, w - 2), grP(A, w + 1.6), grP(C, w + 1.6)]) : hull([h0, grP(A, w + 1), grP(C, w + 1)]); const no = ln > 1 && (hip[0] - c[0]) * d[0] + (hip[1] - c[1]) * d[1] > hemO(ln, w) - 4; return [no ? h : cutH(h, c, d, hemO(ln, w))]; };
  const skirt = skirtOf(len, wr), dress = s.fem ? skirtOf(1.55, 15) : null;
  const legR = [11.8, 11, 9.4, 9, 8.6, 7.4, 7], legN = limb(hip, kN, aN, legR, {gr: 1}), legF = limb(hip, kF, aF, legR, {gr: 1}), aR = (s.fem ? [7.4, 7.2, 6.2, 5.8, 6, 6.4] : [8.9, 8.3, 7.1, 6.6, 6.5, 6.9]), armN = limb(shN, eN, mid(eN, hN, .97), aR, {flat: 1}), armF = limb(shF, eF, mid(eF, hF, .97), aR.map(v => v * .95), {flat: 1});
  const masi = fx.pray ?? (po.fN < -20 && po.hip[1] < 60), cane = fx.cane ? (fx.cane === true ? [hN[0] + 7, 0] : fx.cane) : null, hdA = ang(eN, hN), hdAF = ang(eF, hF);
  const headHull = hull([[...H(0, 2), 15.4 * hs], [...H(6, -6), 8 * hs], ...(s.scarf ? [] : s.noHat ? [[...H(-1, 6), 15 * hs]] : [[...H(-.5, 8), 15.2 * hs]])]), footH = (a, f) => hull([[a[0], a[1] - .5, 7.2], [a[0] + cos(f * D2R) * 15 + 2, max(3.1, a[1] + sin(f * D2R) * 15 - 5), 3.2]]), hL = {grip: 5.4, relax: 11.4, flat: 14.4, palm: 14.4}[po.ht] || 10, hndH = (h, a) => hull([[h[0], h[1], 4.4], [...add(h, pol(a, hL)), po.ht === 'grip' ? 4.6 : 3.2]]);
  g.lineJoin = 'round'; g.lineCap = 'round';
  // 1) қағаздан қиылған ақ жиек
  if (fx.edge !== 0) { const all = [torso, ...skirt, ...(dress || []), legN, legF, armN, armF, headHull, footH(aN, po.fN), footH(aF, po.fF), hndH(hN, hdA), hndH(hF, hdAF), hull([[...nk, 8], [...hd, 9]])]; if (s.beard && s.bl > 4) all.push(hull([[...H(9, -18 - s.bl), 3], [...H(8, -8), 8]])); if (s.scarf) all.push(hull([[...nk, s.kime ? 15 : 12], [...md, s.kime ? 15 : 10]])); if (cane) all.push(hull([[...add(hN, pol(hdA + 90, 5)), 2.4], [cane[0], cane[1] + 1.6, 2]])); g.beginPath(); all.forEach(q => path(g, ori(q))); g.strokeStyle = fx.glow ? '#FFEBB8' : '#FFF9EA'; g.lineWidth = (fx.edge ?? 1) * 5.4; g.stroke(); g.fillStyle = g.strokeStyle; g.fill(); }
  const coat = s.coat, dk = warmDk(coat, .24), pan = s.pants || s.dress, sl = s.vest ? s.shirt : coat, slF = shade(warmDk(sl, .2), .08);
  // алыс қол, алыс аяқ
  const cuff = (arm, c, far) => { if (s.suit || s.vest) return; const [p, d, r] = arm.at(.94), n = [-d[1], d[0]]; band(g, [[p[0] + n[0] * (r + 2), p[1] + n[1] * (r + 2)], p, [p[0] - n[0] * (r + 2), p[1] - n[1] * (r + 2)]], 4.2, far ? shade(s.trimB, .2) : s.trimB, far ? shade(s.trim, .25) : s.trim, 'horn', {gap: .9}); };
  const foldsArm = (arm, e, A, C, c) => { const i1 = dirOf(e, A), i2 = dirOf(e, C), bi = [(i1[0] + i2[0]), (i1[1] + i2[1])], l = hypot(...bi), dk2 = shade(c, .42); if (l > .25) { const u = [bi[0] / l, bi[1] / l], q = k => add(e, [u[0] * k, u[1] * k]); tap(g, [q(7.5), add(q(3), [i1[0] * 2, i1[1] * 2]), add(q(-1), [i1[0] * 5, i1[1] * 5])], 1.3, dk2, .8, 1); tap(g, [q(7.5), add(q(3.4), [i2[0] * 1.6, i2[1] * 1.6]), add(q(.6), [i2[0] * 5, i2[1] * 5])], 1.15, dk2, .75, 1); } const [p, d, r] = arm.at(.2); tap(g, [[p[0] - d[1] * -r * .9, p[1] + d[0] * -r * .9], add(p, [d[0] * 3, d[1] * 3]), add(p, [d[0] * 9 + d[1] * 2, d[1] * 9 - d[0] * 2])], 1.1, dk2, .55, 1); };
  hand(g, hF, hdAF, s, po.ht, 1); part(g, armF, slF, {sh: .2, d: 2.2, hi: .1}, () => { cuff(armF, slF, 1); foldsArm(armF, eF, shF, hF, slF); });
  const legDraw = (leg, a, f, k, far) => { const c = far ? shade(warmDk(pan, .16), .18) : pan; if (!s.fem) part(g, leg, c, {sh: .24, d: 3, hi: .2}, () => { const q = shade(c, .42), b = dirOf(k, hip), e = dirOf(k, a); tap(g, [add(k, [-8, 1]), add(k, [-2, 0]), add(k, [4, 2])], 1.2, q, abs(b[0] * e[1] - b[1] * e[0]) * 1.1, 1); tap(g, [add(mid(k, a, .5), [-5, 2]), add(mid(k, a, .75), [0, 0]), add(mid(k, a, .95), [3, 1])], 1.1, q, .6); tap(g, [add(mid(hip, k, .6), [6, 0]), add(mid(hip, k, .8), [5, 0]), add(k, [5, 3])], 1, lite(c, .3), .6); }); shoe(g, a, f, s, far, masi, k); };
  legDraw(legF, aF, po.fF, kF, 1); legDraw(legN, aN, po.fN, kN, 0);
  // көйлек (әйел)
  const hemBand = (sk, ln, w, hgt, bg, fg, mot, o2) => { const ln0 = ln === 1.42 ? 1.55 : ln, q = (k, a) => ln0 > 1 ? mid(k, a, (ln0 - 1) * 1.55) : mid(hip, k, ln0), a = q(kN, aN), b = q(kF, aF), base = ln > 1 ? mid(kN, kF) : hip, c = mid(a, b), d = dirOf(base, c), n = [-d[1], d[0]], R = 44, o = hemO(ln === 1.42 ? 1.55 : ln, w) - hgt * .62 - (ln === 1.42 ? 6.6 : 0) - (o2 && o2.up || 0), lq = ln; const P0 = k => { const wv = 0; return [c[0] - sway + d[0] * (o + wv) + n[0] * k * R, c[1] + d[1] * (o + wv) + n[1] * k * R]; }, cv = []; for (let i = -10; i <= 10; i++) cv.push(P0(-i / 10)); band(g, cv, hgt, bg, fg, mot, o2); return {c, d, n, o}; };
  const folds = (ln, w, col, k = 1) => { const q = (kk, a) => ln > 1 ? mid(kk, a, (ln - 1) * 1.55) : mid(hip, kk, ln), c = mid(q(kN, aN), q(kF, aF)), d = dirOf(hip, c), n = [-d[1], d[0]], L = hypot(...sub(c, hip)) + w * .6, dk2 = shade(col, .4); for (const [o, a, z] of [[6.5, .16, .95], [-1, .3, .98], [-7.5, .2, .9]]) { const P0 = t => [hip[0] + d[0] * L * t + n[0] * (o + sin(t * 3 + o) * 1.4) - sway * t, hip[1] + d[1] * L * t + n[1] * (o + sin(t * 3 + o) * 1.4)]; tap(g, [P0(a), P0((a + z) / 2), P0(z)], 1.5 * k, dk2, .5, 2); } tap(g, [add(hip, [n[0] * -4 + d[0] * 8, n[1] * -4 + d[1] * 8]), add(hip, [n[0] * -4.6 + d[0] * L * .5, n[1] * -4.6 + d[1] * L * .5]), add(hip, [n[0] * -3.4 + d[0] * L * .86, n[1] * -3.4 + d[1] * L * .86])], 1.3, lite(col, .35), .5); };
  if (s.fem) part(g, [...dress, torso], s.dress, {sh: .17, d: 3.2, hi: .4}, () => { folds(1.55, 15, s.dress, 1.1); hemBand(dress, 1.55, 15, 6, s.coat, s.trim, 'horn', {alt: 'dia'}); hemBand(dress, 1.42, 15, 1.5, lite(s.coat, .3), lite(s.coat, .3), 'dot'); });
  // жейде (алдынан көрінеді) — шапан
  if (!s.fem && !robe) part(g, torso, s.shirt, {sh: .14, d: 2.6, hi: .5}, () => { const ed = [1, .9, .74, .54, .34, .16, 0].map(t => off(t, lerp(5, 12.4 + be, clamp((1 - t) * 2.2)) - 1.6)); if (s.suit) { part(g, spl([off(.97, 4.6), off(.9, 8.6), off(.62, 12.4), off(.54, 9), off(.86, 5)], true), s.suit, {w: 1, sh: .2, d: 1.4}); } else { band(g, spl(ed, false), 2.6, lite(s.trimB, .1), s.trim, 'dia'); } });
  const openF = robe ? 1.02 : lerp(s.suit ? .74 : .66, 1.02, ss(62, 24, po.tor)), edge = SS.map((t, i) => off(t, fr[i] * (i > 4 ? lerp(openF, .9, (i - 4) / 2) : openF) + (robe ? .7 : 0))), body = spl([...SS.map((t, i) => off(t, -bk[i] - .9)), ...edge.slice().reverse()], true, 4);
  const skC = robe ? skirt : (() => { const q = skirtOf(len, wr); return q; })();
  part(g, [...skC, body], coat, {sh: .2, d: 3.4, hi: .24, hw: 3}, () => {
    folds(len, wr, coat); const sf = pol(t2, 1), dk2 = shade(coat, .42); tap(g, [off(.86, -11), off(.72, -8), off(.5, -8.4)], 1.4, dk2, .6, 1); tap(g, [off(.3, -11), off(.26, -4), off(.3, 3)], 1.2, dk2, .5, 1); tap(g, [off(.16, -12.4), off(.15, -6), off(.2, 0)], 1.1, dk2, .45, 1);
    const plain = s.suit || s.vest; if (!plain) { hemBand(skirt, len, wr, 5.4, s.trimB, s.trim, 'horn', {alt: 'dia'}); hemBand(skirt, len, wr, 1, s.trim, s.trim, 'dot', {up: 7}); }
    if (!plain) { const i0 = hemP(kF, aF), dn = [edge[0], mid(edge[0], [hip[0] + (robe ? 13 : 9), i0[1]], .5), [lerp(hip[0], i0[0], .96) + (robe ? 11.6 : 9), i0[1] - 14]]; const fl = spl([...edge.slice(0, 6).reverse(), ...(po.hip[1] > 60 && po.tor > 40 ? dn.slice(1) : [])], false); band(g, fl, robe ? 5 : 4.6, s.trimB, s.trim, 'horn', {gap: 1.0, flip: 1}); }
    if (s.suit) { part(g, spl([off(1, 2), off(.92, 7), off(.6, 9.4), off(.56, 5.4), off(.8, 1)], true), lite(coat, .1), {w: 1.2, sh: .2, d: 1.6}); const b = off(.4, 7.4); g.fillStyle = '#10151E'; g.beginPath(); g.arc(b[0], b[1], 1, 0, TAU); g.fill(); part(g, spl([off(.68, -1), off(.69, 4), off(.63, 4.2), off(.62, -.8)], true), '#FFFFFF', {w: .8, sh: 0}); }
    if (s.vest) { for (const t of [.2, .56]) band(g, [off(t, -18), off(t, 0), off(t, 18)], 4.4, '#FFF2B0', '#FFFBE0', 'dot'); const v = off(.94, 2); tap(g, [off(.98, -4), off(.6, -6), off(.1, -6)], 3, '#FFF2B0', 1); }
    if (s.apron) { part(g, [spl([off(.62, 1), off(.64, 16), off(.3, 22), off(.02, 24), add(hemP(kF, aF), [20, -12]), add(hemP(kN, aN), [-1, -13.4]), off(.02, -1), off(.3, 0)], true)], s.apron, {w: 1.5, sh: .14, d: 2}, () => { tap(g, [off(.1, 4), add(hip, [8, -16]), add(hemP(kN, aN), [7, -10])], 1.1, shade(s.apron, .3), .6); }); band(g, [off(.28, -15), off(.28, 0), off(.28, 20)], 2, shade(s.apron, .14), shade(s.apron, .3), 'dot'); }
    if (s.patch) for (const [c, r] of [[add(mid(hip, hemP(kN, aN), .55), [-1, 0]), 0], [off(.5, -4), .5]]) { g.save(); g.translate(...c); g.rotate(r); g.fillStyle = r ? '#A8683E' : '#C7A15E'; g.fillRect(-5.4, -5.4, 10.8, 10.8); g.strokeStyle = '#4A3526'; g.lineWidth = .8; g.setLineDash([1.9, 1.6]); g.strokeRect(-4.6, -4.6, 9.2, 9.2); g.setLineDash([]); g.restore(); }
    if (s.belt) { const t = .27, bb = s.belt > 1; band(g, [off(t, -18), off(t, 0), off(t, 20 + be)], bb ? 6.4 : 5.4, bb ? '#5A3A1E' : '#7A4A26', '#F4CC66', 'dia', {gap: 1.2}); } });
  if (s.belt) { const c = off(.27, fr[2] - 3.4), a = (t1 - 90) * D2R; g.save(); g.translate(...c); g.rotate(a); g.fillStyle = '#F6D070'; g.strokeStyle = INK; g.lineWidth = 1.1; g.beginPath(); g.rect(-3.4, -4, 6.8, 8); g.fill(); g.stroke(); g.fillStyle = '#B8473A'; g.beginPath(); g.arc(0, 0, 1.7, 0, TAU); g.fill(); g.stroke(); g.restore(); }
  // мойын, жаға, бас
  if (!s.scarf) { part(g, limb(add(nk, pol(t2, -3)), mid(nk, H(-3.4, -8), .5), H(-3.4, -6), [6.2, 5.9, 6, 6.2]), warmDk(s.skin, .14), {sh: .16, d: 2, hi: 0});
    const cN = (x, y) => { const f = pol(t2 - 90, 1), u = pol(t2, 1); return [nk[0] + f[0] * x + u[0] * y, nk[1] + f[1] * x + u[1] * y]; }; if (s.suit) part(g, spl([cN(-8, -1), cN(0, .6), cN(6.8, -2.6), cN(9.4, -6.4), cN(3, -6), cN(-7.6, -5)], true), '#FFFFFF', {w: 1.8, sh: .12, d: 1.6}); else part(g, spl([cN(-8.6, 1.2), cN(-2, -.6), cN(5, -2), cN(8.2, -4), cN(8.4, -7.4), cN(1, -6.6), cN(-8.8, -4)], true), robe ? s.trimB : s.shirt, {w: 2, sh: .14, d: 1.6, hi: .3}, () => band(g, [cN(-10, -1.4), cN(-2, -3.4), cN(4, -4.4), cN(10, -6.6)], robe ? 3.4 : 2.2, s.trimB, s.trim, robe ? 'horn' : 'dia')); }
  if (s.scarf) { const keep = {...s}; part(g, spl((FACE).map(([x, y]) => H(x, y)), true), s.skin, {w: 0, sh: 0}); head(g, H, keep, po, fx); scarf(g, H, s, nk, md, t2, po); } else head(g, H, s, po, fx);
  if (s.tape) { const f = pol(t2 - 90, 1), u = pol(t2, 1), N = (x, y) => [nk[0] + f[0] * x + u[0] * y, nk[1] + f[1] * x + u[1] * y]; for (const q of [[N(-4, -2), N(3, -4.6), N(8.4, -12), N(8, -30)]]) band(g, spl(q, false), 2.6, '#F8D95A', '#8A6A1E', 'dot', {gap: .8}); }
  // асатаяқ
  if (cane) { const a = add(hN, pol(hdA, 5)), top = add(a, [1.5, 8.5]); g.lineCap = 'round'; for (const [w, c] of [[6, INK], [3.6, '#9A6538'], [1.1, '#D9A26A']]) { g.beginPath(); g.moveTo(top[0] - 7.4, top[1] - 1); g.quadraticCurveTo(top[0] - 3, top[1] + 4.4, top[0], top[1] - 1); g.lineTo(cane[0], cane[1] + 1.6); g.lineWidth = w; g.strokeStyle = c; g.stroke(); } }
  // жақын қол
  hand(g, hN, hdA, s, po.ht, 0); part(g, armN, sl, {sh: .22, d: 2.8, hi: .3, hw: 2.4}, () => { foldsArm(armN, eN, shN, hN, sl); cuff(armN, sl, 0); if (s.suit) { const [p, d, r] = armN.at(.97), n = [-d[1], d[0]]; band(g, [[p[0] + n[0] * 9, p[1] + n[1] * 9], [p[0] - n[0] * 9, p[1] - n[1] * 9]], 2, '#FFFFFF', '#FFFFFF', 'dot'); } if (s.patch) { const [p] = armN.at(.5); g.fillStyle = '#C7A15E'; g.beginPath(); g.arc(p[0], p[1], 4.4, 0, TAU); g.fill(); g.strokeStyle = '#4A3526'; g.lineWidth = .8; g.setLineDash([1.7, 1.5]); g.beginPath(); g.arc(p[0], p[1], 3.6, 0, TAU); g.stroke(); g.setLineDash([]); } });
  // күнә дақтары: бет, қол, аяқ, тұлға — fx.spots: {f, h, l, b} 0..1
  if (fx.spots) { const sp2 = fx.spots, blot = (c, r, a, sd) => { if (a <= .01) return; const R = rng(floor(sd * 977) + 3); g.globalAlpha = clamp(a * 1.4) * .94; g.fillStyle = '#231E2A'; const q = [], n = 13; for (let i = 0; i < n; i++) { const t = i / n * TAU, rr = r * (.25 + .75 * a) * (.72 + R() * .55); q.push([c[0] + cos(t) * rr, c[1] + sin(t) * rr * .86]); } g.beginPath(); path(g, spl(q, true, 4)); g.fill(); for (let i = 0; i < 4; i++) { const t = R() * TAU, d = r * (1.2 + R() * .7); g.beginPath(); g.arc(c[0] + cos(t) * d, c[1] + sin(t) * d, r * .16 * (.4 + R()) * a + .2, 0, TAU); g.fill(); } g.globalAlpha = 1; };
    blot(H(4, -3), 4.2, sp2.f ?? 0, .3); blot(H(9, 9), 3, sp2.f ?? 0, .7); blot(add(hN, pol(hdA, 6)), 3.6, sp2.h ?? 0, .9); blot(mid(eN, hN, .5), 5, sp2.h ?? 0, .22); blot(mid(shN, eN, .5), 4, sp2.h ?? 0, .41); blot(add(aN, [7, -2]), 4.4, sp2.l ?? 0, .5); blot(mid(kN, aN, .5), 5, sp2.l ?? 0, .29); blot(off(.55, -3), 7, sp2.b ?? 0, .13); blot(add(hip, [3, -14]), 6.4, sp2.b ?? 0, .66); blot(off(.2, 4), 4.6, sp2.b ?? 0, .82); }
  return {hip, nk, hd, hN, hF, aN, aF, kN, sh: shN, md, H, top: H(0, 22), hdA};
}
X.drawPerson = drawPerson; X.PK = {part, band, tap, spl, limb, MOT, path};

/* ---------------------------------------------------------------- карточка: канвас → 3D */
const REG = X.REG = {x0: -92, y0: -10, w: 220, h: 220};   // см
const grainP = (() => { const c = X.canvas(256, 256), g = c.getContext('2d'), r = rng(17), d = g.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = r() < .5 ? 0 : 255, a = Math.pow(r(), 2.4) * 30; d.data.set([v, v, v, a], i * 4); } g.putImageData(d, 0, 0); g.lineWidth = 1; for (let i = 0; i < 240; i++) { const x = r() * 256, y = r() * 256, a = r() * TAU, l = 4 + r() * 12; g.strokeStyle = r() < .5 ? 'rgba(255,255,255,.10)' : 'rgba(40,20,20,.08)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * l, y + sin(a) * l); g.stroke(); } return c; })();
const cardMat = X.cardMat = (tex, o = {}) => { const m = new T.ShaderMaterial({side: T.DoubleSide, transparent: false, uniforms: {...X.CARD, map: {value: tex}, uK: {value: 1}, uAdd: {value: new T.Vector3()}, uCut: {value: o.cut ?? .5}, uA: {value: 1}, uClip: {value: new T.Vector4(-1, 2, -1, 0)}},
  vertexShader: `varying vec2 vUv;varying float vZ;varying vec3 vW;
#include <common>
void main(){vUv=uv;vec4 p=vec4(position,1.);
#ifdef USE_INSTANCING
p=instanceMatrix*p;
#endif
p=modelMatrix*p;vW=p.xyz;p=viewMatrix*p;vZ=-p.z;gl_Position=projectionMatrix*p;}`,
  fragmentShader: `varying vec2 vUv;varying float vZ;varying vec3 vW;uniform sampler2D map;uniform vec3 uTint,uFogC,uAdd,uTints[5];uniform vec2 uFogR;uniform float uK,uCut,uSpread,uStepW,uA;uniform vec4 uClip;
vec3 dt(float x){float k=clamp(x/uStepW-.5,0.,3.999);int i=int(floor(k));float f=smoothstep(.34,.66,fract(k));vec3 a=uTints[0],b=uTints[1];if(i==1){a=uTints[1];b=uTints[2];}else if(i==2){a=uTints[2];b=uTints[3];}else if(i==3){a=uTints[3];b=uTints[4];}return mix(a,b,f);}
void main(){if(vUv.y<uClip.x||vUv.y>uClip.y)discard;vec4 s=texture2D(map,vUv);if(s.a<.02)discard;vec3 c=s.rgb/max(s.a,.001);c=pow(c,vec3(2.2));float a=smoothstep(uCut-.28,uCut+.28,s.a)*uA;if(a<.03)discard;
c=c*mix(uTint,dt(vW.x)*uTint,uSpread)*uK+uAdd+vec3(1.9,1.35,.6)*smoothstep(.045,0.,abs(vUv.y-uClip.z))*uClip.w;c=mix(c,uFogC,smoothstep(uFogR.x,uFogR.y,vZ)*.9);gl_FragColor=vec4(c,a);}`}); m.alphaToCoverage = true; if (o.fade) { m.transparent = true; m.alphaToCoverage = false; } return m; };
const PG = new T.PlaneGeometry(REG.w / 100, REG.h / 100); PG.translate((REG.x0 + REG.w / 2) / 100, (REG.y0 + REG.h / 2) / 100, 0);
let SID = 0; const TQZ = 24;   // суреттік қозғалыс жиілігі: секундына 24 кадр (қағаз анимация ырғағы, жеңіл)
class Figure {
  constructor(style, res = 1024) { this.s = typeof style === 'string' ? ST[style] : style; const c = this.c = X.canvas(res, res); this.g = c.getContext('2d'); this.k = res / REG.w; this.res = res; this.pat = this.g.createPattern(grainP, 'repeat');
    const t = this.tex = new T.CanvasTexture(c); t.premultiplyAlpha = true; t.encoding = T.LinearEncoding; t.anisotropy = 8; this.mat = cardMat(t); this.dep = new T.MeshBasicMaterial({map: t, alphaTest: .5, colorWrite: false, depthWrite: false, side: T.DoubleSide}); this.key = null; }
  draw(po, fx = {}) { const g = this.g, k = this.k, R = this.res; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, R, R); g.setTransform(k, 0, 0, -k, -REG.x0 * k, (REG.y0 + REG.h) * k); if (fx.pre) fx.pre(g); this.j = drawPerson(g, po, this.s, fx); if (fx.post) fx.post(g, this.j);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = this.pat; g.fillRect(0, 0, R, R); const q = g.createLinearGradient(R * .62, R * .1, R * .3, R); q.addColorStop(0, 'rgba(255,244,214,.10)'); q.addColorStop(.5, 'rgba(255,244,214,0)'); q.addColorStop(1, 'rgba(38,20,44,.20)'); g.fillStyle = q; g.fillRect(0, 0, R, R); if (fx.wash) { g.fillStyle = fx.wash; g.fillRect(0, 0, R, R); } g.globalCompositeOperation = 'source-over'; this.tex.needsUpdate = true; return this; }
  // уақытқа тәуелді сурет: f(tq) → [қалып, fx]; бір кадрда екі рет салынбайды
  play(t, f, id = '') { const tq = Math.round(t * TQZ) / TQZ, key = id + tq; if (key === this.key) return this; this.key = key; const r = f(tq); return Array.isArray(r) ? this.draw(r[0], r[1]) : this.draw(r); }
}
// фигуралар қоры: бір мезгілде экранда болатын бейнелер ғана канвас ұстайды
const POOL = {}; const noMat = new T.MeshBasicMaterial({visible: false});
X.figTake = (style, res) => { const l = POOL[res] = POOL[res] || []; const f = l.pop() || new Figure(style, res); f.s = typeof style === 'string' ? ST[style] : style; f.key = null; f.mat.uniforms.uK.value = 1; f.mat.uniforms.uAdd.value.set(0, 0, 0); f.mat.uniforms.uClip.value.set(-1, 2, -1, 0); f.mat.uniforms.uA.value = 1; return f; };
X.figGive = f => (POOL[f.res] = POOL[f.res] || []).push(f);
// Person — 3D-дағы карточка: pos, face (+1 оңға, −1 солға), k — масштаб; share — басқа адамның суретін бірге пайдалану (жамағат)
class Person {
  constructor(parent, style, o = {}) { this.style = typeof style === 'string' ? ST[style] : style; const s = this.style; this.res = o.res || 1024; this.share = o.share || null; this.fig = null; this.k = (o.k || 1) * (s.kid ? .66 : s.fem ? .95 : 1); this.g = X.group(parent); this.m = new T.Mesh(PG, noMat); this.g.add(this.m);
    this.sh = new T.Mesh(PG, noMat); this.sh.castShadow = true; if (o.shadow !== false) this.g.add(this.sh); this.face = o.face || 1; this.g.userData.person = this; this.up = 1; this.id = SID++; this.ph = o.ph ?? (this.id * .37) % 1; if (o.yaw !== undefined) this.yaw = o.yaw; if (o.p) this.at(...o.p); }
  on() { if (this.fig) return this; if (this.share) { this.share.on(); this.fig = this.share.fig; } else this.fig = X.figTake(this.style, this.res); this.m.material = this.fig.mat; this.sh.material = this.fig.dep; return this; }
  off() { if (!this.fig) return; if (!this.share) X.figGive(this.fig); this.fig = null; this.m.material = this.sh.material = noMat; }
  at(x, y, z, face) { this.g.position.set(x, y, z); if (face) this.face = face; return this; }
  show(v) { this.g.visible = v; return this; }
  draw(po, fx) { this.on().fig.draw(po, fx); return this; }
  // f(t) → қалып немесе [қалып, fx]; көз жыпылықтауы өзі қосылады
  play(t, f) { if (this.share) return this; const ph = this.ph; this.on().fig.play(t, q => { const r = f(q), a = Array.isArray(r) ? r : [r, {}], b = ((q + ph * 5 + 50) % 3.7) < .13 ? 0 : 1; return [a[0], {blink: b, ...(a[1] || {})}]; }); return this; }
  aim(cam, sun) { const w = this.g.getWorldPosition(new T.Vector3()), a = this.yaw ?? Math.atan2(cam.position.x - w.x, cam.position.z - w.z), k = this.k; this.m.rotation.y = a; this.m.scale.set(k * this.face, k * this.up, k);
    const dx = sun.position.x - sun.target.position.x, dz = sun.position.z - sun.target.position.z; let b = Math.atan2(dx, dz); if (abs(((b - a + PI * 3) % TAU) - PI) > PI / 2) b += PI; this.sh.rotation.y = b; this.sh.scale.set(k * this.face, k * this.up, k); }
  // дене нүктесінің әлемдегі орны: j — буын аты немесе [x, y] см
  w(j) { const p = typeof j === 'string' ? this.fig.j[j] : j, a = this.m.rotation.y, x = p[0] / 100 * this.k * this.face; const q = this.g.getWorldPosition(new T.Vector3()); return q.add(X.V(Math.cos(a) * x, p[1] / 100 * this.k * this.up, -Math.sin(a) * x)); }
}
// Cut — адамдармен бір мәнерде салынған қағаз зат не жануар. reg: [x0, y0, ені, биіктігі] см; draw(g, t) — см бірлігінде, y жоғары
class Cut {
  constructor(parent, reg, px, draw, o = {}) { const [x0, y0, w, h] = reg, c = X.canvas(w * px, h * px); this.reg = reg; this.px = px; this.c = c; this.ctx = c.getContext('2d'); this.pat = this.ctx.createPattern(grainP, 'repeat'); this.f = draw; const t = this.tex = new T.CanvasTexture(c); t.premultiplyAlpha = true; t.encoding = T.LinearEncoding; t.anisotropy = 8;
    this.mat = cardMat(t); this.dep = new T.MeshBasicMaterial({map: t, alphaTest: .5, colorWrite: false, depthWrite: false, side: T.DoubleSide}); const ge = new T.PlaneGeometry(w / 100, h / 100); ge.translate((x0 + w / 2) / 100, (y0 + h / 2) / 100, 0); this.g = X.group(parent); this.m = new T.Mesh(ge, this.mat); this.m.rotation.order = 'YXZ'; this.g.add(this.m); this.sh = new T.Mesh(ge, this.dep); this.sh.castShadow = true; this.sh.rotation.order = 'YXZ'; if (o.shadow !== false) this.g.add(this.sh);
    this.k = o.k || 1; this.face = o.face || 1; this.up = 1; this.roll = 0; this.yaw = o.yaw; this.g.userData.person = this; this.key = null; this.play(0); if (o.p) this.at(...o.p); }
  on() { return this; } off() {} at(x, y, z, face) { this.g.position.set(x, y, z); if (face) this.face = face; return this; } show(v) { this.g.visible = v; return this; }
  play(t, fps = 15) { const q = Math.round(t * fps) / fps; if (q === this.key) return this; this.key = q; const g = this.ctx, {width: W, height: H} = this.c, [x0, y0, w, h] = this.reg, k = this.px; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.setTransform(k, 0, 0, -k, -x0 * k, (y0 + h) * k); g.lineJoin = g.lineCap = 'round'; this.j = this.f(g, q) || {}; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 1; g.fillStyle = this.pat; g.fillRect(0, 0, W, H); const l = g.createLinearGradient(W * .62, 0, W * .3, H); l.addColorStop(0, 'rgba(255,244,214,.10)'); l.addColorStop(.5, 'rgba(255,244,214,0)'); l.addColorStop(1, 'rgba(38,20,44,.20)'); g.fillStyle = l; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; this.tex.needsUpdate = true; return this; }
  aim(cam, sun) { Person.prototype.aim.call(this, cam, sun); this.m.rotation.z = this.roll; this.sh.rotation.z = this.roll; }
  w(p) { return Person.prototype.w.call({fig: {j: {}}, k: this.k, face: this.face, up: this.up, m: this.m, g: this.g}, p); }
}
// ақ қағаз жиек: барлық контурдың сыртынан
X.rim = (g, L, w = 5.4, c = '#FFF9EA') => { g.beginPath(); L.forEach(q => path(g, ori(q))); g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.stroke(); g.fill(); };
X.Figure = Figure; X.Person = Person; X.Cut = Cut; X.ori = ori; X.warmDk = warmDk; X.lite = lite; X.INK = INK;
X.aimAll = root => root.traverseVisible(o => { if (o.userData.person) o.userData.person.aim(X.cam, X.sun); });
})();
