/* Мысықтарды canvas-та салу: «noodle» мүшелері, қалың жылы-қара контур, лиловая көлеңке, бет жинағы.
   Барлық өлшемдер R=80 (1x) бойынша берілген, u = R/80 арқылы масштабталады. Өз кодымыз. */

export const OUT = '#160C0E';
export const LILAC = '#E2D3DB';
export const CW = 512, CH = 640;           // бір поза-текстураның өлшемі (px)
const R = 100, U = R / 80;                 // бас радиусы және масштаб
export const HX = CW / 2, HY0 = 262;       // бас центрі (қозғалмаған кезде)

export const CATS = [
  { id: 'batyr', name: 'Батыр мысық', fur: '#F2A65A', dark: '#D9843A', belly: '#FBE0BC', shape: 'bean', cloth: '#2F6FA8' },
  { id: 'kushti', name: 'Күшті мысық', fur: '#FCF9F4', dark: '#DDD3CC', belly: '#FFFFFF', shape: 'squircle', cloth: '#E24A4A' },
  { id: 'sanqoi', name: 'Сәнқой мысық', fur: '#B9BCC9', dark: '#8E92A6', belly: '#DADCE6', shape: 'egg', cloth: '#2B2B36' },
  { id: 'merekelik', name: 'Мерекелік мысық', fur: '#D9B38C', dark: '#9C7650', belly: '#F0DCC0', shape: 'bean', cloth: '#2F9E6F' },
];
const SHAPES = { bean: [1.12, 0.9, 2.35], squircle: [1.0, 0.94, 2.8], egg: [0.96, 1.0, 2.1] };

const sg = (v) => (v < 0 ? -1 : 1);
const mix = (a, b, t) => { const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

function headPath(cx, cy, shape, p2 = new Path2D()) {
  const [rx, ry, n] = SHAPES[shape];
  const N = 64;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    let x = rx * R * sg(c) * Math.pow(Math.abs(c), 2 / n), y = ry * R * sg(s) * Math.pow(Math.abs(s), 2 / n);
    if (shape === 'bean') { if (y > 0) x *= 1 - 0.07 * (y / (ry * R)); y *= y > 0 ? 1.0 : 0.95; }   // жақ тарылады, төбесі сәл жалпақ
    if (i === 0) p2.moveTo(cx + x, cy + y); else p2.lineTo(cx + x, cy + y);
  }
  p2.closePath();
  return p2;
}

/** қалың контур: сәл ығысқан 0.85w және толық w */
function heavy(g, path, w) {
  g.strokeStyle = OUT; g.lineJoin = 'round'; g.lineCap = 'round';
  g.save(); g.translate(1.2 * U, 2.8 * U); g.lineWidth = w * 0.85; g.stroke(path); g.restore();
  g.lineWidth = w; g.stroke(path);
}

/** кеуде мен бас үшін: noodle-мүше (контур + түс) */
function noodle(g, pts, w, col, ow = 8.5 * U) {
  const p = new Path2D(); p.moveTo(pts[0][0], pts[0][1]);
  if (pts.length === 3) p.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]); else p.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = OUT; g.lineWidth = w + ow * 2; g.stroke(p);
  g.strokeStyle = col; g.lineWidth = w; g.stroke(p);
  g.restore();
}
function paw(g, x, y, r = 0.2 * R) {
  g.fillStyle = '#2A1A1E'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.strokeStyle = OUT; g.lineWidth = 4 * U; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.28, 0, 7); g.fill();
}

/* ───── бет ───── */
const eyeDark = (g, x, y, w, h, shut) => {            // жалпақ төбелі жарты-сопақ
  if (shut >= 1) { g.strokeStyle = OUT; g.lineWidth = 4.5 * U; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - w, y + 2 * U); g.lineTo(x + w, y + 2 * U); g.stroke(); return; }
  const hh = h * (shut >= 0.5 ? 0.4 : 1);
  g.fillStyle = OUT; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x + w, y); g.bezierCurveTo(x + w, y + hh * 0.7, x + w * 0.5, y + hh, x, y + hh); g.bezierCurveTo(x - w * 0.5, y + hh, x - w, y + hh * 0.7, x - w, y); g.fill();
  if (shut < 0.5) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x - w * 0.35, y + hh * 0.35, 2.4 * U, 0, 7); g.fill(); }
};
function brow(g, x, y, len, tilt = 0, arch = 3) {        // 2.2 → 11.6 → 2.2 тар.
  const N = 14, top = [], bot = [];
  for (let i = 0; i <= N; i++) {
    const k = i / N, th = 1.1 + 5.8 * Math.sin(k * Math.PI), px = x - len / 2 + len * k, cy = y - Math.sin(k * Math.PI) * arch * U + (k - 0.5) * tilt * U;
    top.push([px, cy - th * U * 0.5]); bot.push([px, cy + th * U * 0.5]);
  }
  g.fillStyle = OUT; g.beginPath(); top.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); bot.reverse().forEach((p) => g.lineTo(p[0], p[1])); g.closePath(); g.fill();
}
function mouthLeaf(g, x, y, open, k = 1) {
  const w = 14 * U * 1.32 * k;
  g.lineJoin = 'round'; g.lineCap = 'round';
  if (open) {
    g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y - 5 * U * 1.32, x + w, y); g.quadraticCurveTo(x + w * 0.7, y + 26 * U, x, y + 26 * U); g.quadraticCurveTo(x - w * 0.7, y + 26 * U, x - w, y); g.closePath();
    g.fillStyle = '#6A1E2C'; g.fill();
    g.save(); g.clip(); g.fillStyle = '#E0708A'; g.beginPath(); g.ellipse(x, y + 26 * U, w * 0.55, 11 * U, 0, 0, 7); g.fill(); g.restore();
    g.strokeStyle = OUT; g.lineWidth = 4 * U; g.stroke();
  } else {
    g.strokeStyle = OUT; g.lineWidth = 4.2 * U;
    g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * 0.5, y + 9 * U * 1.32, x, y + 1 * U); g.quadraticCurveTo(x + w * 0.5, y + 9 * U * 1.32, x + w, y); g.stroke();
  }
}
function face(g, c, hx, hy, face, shut, look) {
  const fx = hx + look * 4 * U, ey = hy - 11 * U, ex = 24 * U * 1.12;
  // мұрын
  g.fillStyle = '#E88A9A'; g.beginPath(); g.moveTo(fx - 6 * U, hy + 7 * U); g.lineTo(fx + 6 * U, hy + 7 * U); g.lineTo(fx, hy + 14 * U); g.closePath(); g.fill(); g.strokeStyle = OUT; g.lineWidth = 2.6 * U; g.lineJoin = 'round'; g.stroke();
  const L = fx - ex, Rr = fx + ex;
  const glasses = c.id === 'sanqoi';
  if (!glasses) {
    if (face === 'default' || face === 'think') {
      brow(g, L, ey - 15 * U, 42 * U * 0.8, 3, 3); brow(g, Rr, ey - 15 * U - (face === 'think' ? 5 * U : 0), 42 * U * 0.8, -3, 3);
      eyeDark(g, L, ey, 12.4 * U, 16.5 * U, shut); eyeDark(g, Rr, ey, 12.4 * U, 16.5 * U, shut);
    } else if (face === 'happy') {
      [L, Rr].forEach((x) => {
        if (shut >= 0.5) { eyeDark(g, x, ey + 6 * U, 10.2 * U, 12 * U, 1); return; }
        g.fillStyle = OUT; g.beginPath(); g.ellipse(x, ey + 5 * U, 10.2 * U, 13.6 * U, 0, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 3.5 * U, ey - 0.5 * U, 2.6 * U * 1.3, 0, 7); g.fill();
      });
      brow(g, L, ey - 17 * U, 30 * U, 0, 5); brow(g, Rr, ey - 17 * U, 30 * U, 0, 5);
    } else if (face === 'shock') {
      [L, Rr].forEach((x) => {
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x, ey + 2 * U, 19.5 * U * 0.8, 0, 7); g.fill();
        g.strokeStyle = OUT; g.lineWidth = 4.5 * U; g.stroke();
        g.fillStyle = OUT; g.beginPath(); g.arc(x + look * 2 * U, ey + 2 * U, 5.6 * U, 0, 7); g.fill();
      });
      brow(g, L, ey - 32 * U, 30 * U, -4, 4); brow(g, Rr, ey - 32 * U, 30 * U, 4, 4);
    } else if (face === 'laugh') {
      g.strokeStyle = OUT; g.lineWidth = 7.5 * U * 0.8; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(L - 9 * U, ey - 6 * U); g.lineTo(L + 7 * U, ey + 3 * U); g.lineTo(L - 9 * U, ey + 12 * U); g.stroke();
      g.beginPath(); g.moveTo(Rr + 9 * U, ey - 6 * U); g.lineTo(Rr - 7 * U, ey + 3 * U); g.lineTo(Rr + 9 * U, ey + 12 * U); g.stroke();
    } else if (face === 'wink') {
      brow(g, L, ey - 15 * U, 34 * U, 3, 3); eyeDark(g, L, ey, 12.4 * U, 16.5 * U, 0);
      g.strokeStyle = OUT; g.lineWidth = 5 * U; g.lineCap = 'round'; g.beginPath(); g.arc(Rr, ey + 6 * U, 10 * U, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    }
  } else {   // сәнқой: қара көзілдірік (қабақ пен ауыз көрінеді)
    const lens = (x, w) => { g.fillStyle = '#0E0C12'; g.beginPath(); g.roundRect(x - w, ey - 12 * U, w * 2, 26 * U, 9 * U); g.fill(); g.strokeStyle = OUT; g.lineWidth = 4 * U; g.stroke(); g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.moveTo(x - w * 0.6, ey - 8 * U); g.lineTo(x - w * 0.1, ey - 8 * U); g.lineTo(x - w * 0.55, ey + 2 * U); g.closePath(); g.fill(); };
    lens(L, 20 * U); lens(Rr, 20 * U);
    g.strokeStyle = OUT; g.lineWidth = 5 * U; g.beginPath(); g.moveTo(L + 20 * U, ey - 4 * U); g.lineTo(Rr - 20 * U, ey - 4 * U); g.stroke();
    if (face === 'shock') { brow(g, L, ey - 24 * U, 30 * U, -4, 4); brow(g, Rr, ey - 24 * U, 30 * U, 4, 4); }
  }
  // ауыз
  const my = hy + 24 * U;
  if (face === 'think') {
    g.strokeStyle = OUT; g.lineWidth = 4 * U; g.lineCap = 'round'; g.beginPath();
    for (let i = 0; i <= 16; i++) { const k = i / 16, x = fx - 17 * U + 34 * U * k, y = my + 4 * U + Math.sin(k * Math.PI * 3) * 3.4 * U; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  } else if (face === 'shock') {
    g.fillStyle = '#6A1E2C'; g.beginPath(); g.ellipse(fx, my + 8 * U, 8 * U, 11 * U, 0, 0, 7); g.fill(); g.strokeStyle = OUT; g.lineWidth = 3.6 * U; g.stroke();
  } else if (face === 'happy' || face === 'laugh') mouthLeaf(g, fx, my - 2 * U, true, face === 'laugh' ? 1.15 : 0.95);
  else mouthLeaf(g, fx, my, false, 0.8);
  // мұрт
  g.strokeStyle = OUT; g.lineWidth = 2.6 * U; g.lineCap = 'round';
  for (const s of [-1, 1]) for (const k of [-1, 0, 1]) { g.beginPath(); g.moveTo(fx + s * 30 * U, hy + 12 * U + k * 5 * U); g.quadraticCurveTo(fx + s * 56 * U, hy + 8 * U + k * 11 * U, fx + s * 78 * U, hy + 6 * U + k * 16 * U); g.stroke(); }
}

/* ───── киім / қолдағы зат ───── */
function hatBatyr(g, hx, hy, tilt) {   // ақ қалпақ
  g.save(); g.translate(hx, hy - 82 * U); g.rotate(tilt);
  const p = new Path2D(); p.moveTo(-50 * U, 10 * U); p.bezierCurveTo(-52 * U, -34 * U, -26 * U, -62 * U, 0, -64 * U); p.bezierCurveTo(26 * U, -62 * U, 52 * U, -34 * U, 50 * U, 10 * U); p.closePath();
  g.fillStyle = '#FBF8F0'; g.fill(p); heavy(g, p, 7 * U);
  g.save(); g.clip(p); g.fillStyle = 'rgba(214,200,200,.55)'; g.beginPath(); g.ellipse(34 * U, -10 * U, 30 * U, 70 * U, 0, 0, 7); g.fill(); g.restore();
  const band = new Path2D(); band.moveTo(-52 * U, 12 * U); band.lineTo(52 * U, 12 * U); band.lineTo(50 * U, -6 * U); band.lineTo(-50 * U, -6 * U); band.closePath();
  g.fillStyle = '#26324F'; g.fill(band); heavy(g, band, 5 * U);
  g.fillStyle = '#F2C14E'; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 14 * U, 1 * U); g.lineTo(i * 14 * U + 6 * U, 6 * U); g.lineTo(i * 14 * U, 11 * U); g.lineTo(i * 14 * U - 6 * U, 6 * U); g.closePath(); g.fill(); }
  g.restore();
}
function hatSanta(g, hx, hy, tilt) {
  g.save(); g.translate(hx - 8 * U, hy - 76 * U); g.rotate(tilt - 0.1);
  const p = new Path2D(); p.moveTo(-56 * U, 6 * U); p.bezierCurveTo(-50 * U, -40 * U, -10 * U, -70 * U, 46 * U, -52 * U); p.bezierCurveTo(66 * U, -40 * U, 62 * U, -4 * U, 58 * U, 6 * U); p.closePath();
  g.fillStyle = '#D93A3A'; g.fill(p); heavy(g, p, 7 * U);
  g.save(); g.clip(p); g.fillStyle = 'rgba(120,20,60,.28)'; g.beginPath(); g.ellipse(52 * U, -10 * U, 26 * U, 60 * U, 0, 0, 7); g.fill(); g.restore();
  const br = new Path2D(); br.roundRect(-62 * U, -8 * U, 126 * U, 24 * U, 12 * U); g.fillStyle = '#FFFDF8'; g.fill(br); heavy(g, br, 6 * U);
  const pom = new Path2D(); pom.arc(54 * U, -58 * U, 15 * U, 0, 7); g.fillStyle = '#FFFDF8'; g.fill(pom); heavy(g, pom, 6 * U);
  g.restore();
}
function band(g, hx, hy, shape) {      // қызыл маңдай таңғыш
  g.save(); g.clip(headPath(hx, hy, shape));
  g.fillStyle = '#D93A3A'; g.fillRect(hx - 140, hy - 66 * U, 280, 22 * U);
  g.strokeStyle = OUT; g.lineWidth = 4 * U; g.strokeRect(hx - 140, hy - 66 * U, 280, 22 * U);
  g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(hx - 140, hy - 62 * U, 280, 4 * U);
  g.restore();
}
function bowl(g, x, y) {
  const puff = (px, py, r) => { g.fillStyle = '#E3A34A'; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); g.strokeStyle = OUT; g.lineWidth = 3.4 * U; g.stroke(); g.fillStyle = 'rgba(255,230,160,.6)'; g.beginPath(); g.arc(px - r * 0.3, py - r * 0.35, r * 0.3, 0, 7); g.fill(); };
  puff(x - 22 * U, y - 16 * U, 15 * U); puff(x + 18 * U, y - 18 * U, 16 * U); puff(x - 2 * U, y - 30 * U, 16 * U);
  const b = new Path2D(); b.moveTo(x - 46 * U, y - 8 * U); b.quadraticCurveTo(x - 40 * U, y + 30 * U, x, y + 32 * U); b.quadraticCurveTo(x + 40 * U, y + 30 * U, x + 46 * U, y - 8 * U); b.closePath();
  g.fillStyle = '#2F6FA8'; g.fill(b); heavy(g, b, 6 * U);
  g.fillStyle = '#F4EBD6'; g.beginPath(); g.moveTo(x - 36 * U, y + 6 * U); g.lineTo(x + 36 * U, y + 6 * U); g.lineTo(x + 30 * U, y + 14 * U); g.lineTo(x - 30 * U, y + 14 * U); g.fill();
}
function dumbbell(g, x, y, ang) {
  g.save(); g.translate(x, y); g.rotate(ang);
  g.strokeStyle = OUT; g.lineWidth = 9 * U; g.lineCap = 'round'; g.beginPath(); g.moveTo(-34 * U, 0); g.lineTo(34 * U, 0); g.stroke();
  g.strokeStyle = '#9AA0AE'; g.lineWidth = 4 * U; g.beginPath(); g.moveTo(-34 * U, 0); g.lineTo(34 * U, 0); g.stroke();
  for (const s of [-1, 1]) for (const [dx, h, w] of [[34, 40, 16], [48, 28, 12]]) {
    const p = new Path2D(); p.roundRect(s * dx * U - w * U / 2, -h * U / 2, w * U, h * U, 4 * U); g.fillStyle = '#3B3F4C'; g.fill(p); heavy(g, p, 4.5 * U);
  }
  g.restore();
}
function gift(g, x, y) {
  const p = new Path2D(); p.roundRect(x - 40 * U, y - 34 * U, 80 * U, 68 * U, 6 * U);
  g.fillStyle = '#2F9E6F'; g.fill(p); heavy(g, p, 6 * U);
  g.save(); g.clip(p); g.fillStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x - 30 * U + i * 15 * U, y - 12 * U + (i % 2) * 22 * U, 4 * U, 0, 7); g.fill(); } g.restore();
  g.fillStyle = '#F2C14E'; g.fillRect(x - 6 * U, y - 34 * U, 12 * U, 68 * U); g.fillRect(x - 40 * U, y - 6 * U, 80 * U, 12 * U);
  g.strokeStyle = OUT; g.lineWidth = 3 * U; g.strokeRect(x - 6 * U, y - 34 * U, 12 * U, 68 * U);
  for (const s of [-1, 1]) { const b = new Path2D(); b.moveTo(x, y - 34 * U); b.bezierCurveTo(x + s * 30 * U, y - 70 * U, x + s * 40 * U, y - 36 * U, x, y - 34 * U); g.fillStyle = '#F2C14E'; g.fill(b); heavy(g, b, 4.5 * U); }
}
function lens(g, x, y) {         // ұлғайтқыш әйнек: ұстағыш + сақина + шыны
  g.save(); g.translate(x, y);
  g.strokeStyle = OUT; g.lineWidth = 15 * U; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 6 * U); g.lineTo(-8 * U, -30 * U); g.stroke();
  g.strokeStyle = '#7a4b2a'; g.lineWidth = 8 * U; g.beginPath(); g.moveTo(0, 6 * U); g.lineTo(-8 * U, -30 * U); g.stroke();
  const cx = -12 * U, cy = -62 * U, r = 31 * U;
  g.fillStyle = 'rgba(190,225,255,.55)'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(cx - r * 0.35, cy - r * 0.35, r * 0.28, r * 0.14, -0.7, 0, 7); g.fill();
  g.strokeStyle = OUT; g.lineWidth = 12 * U; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
  g.strokeStyle = '#E2B04A'; g.lineWidth = 5 * U; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
  g.restore();
}
function chain(g, x, y) {
  g.strokeStyle = OUT; g.lineWidth = 8 * U; g.beginPath(); g.moveTo(x - 36 * U, y - 6 * U); g.quadraticCurveTo(x, y + 44 * U, x + 36 * U, y - 6 * U); g.stroke();
  g.strokeStyle = '#F2C14E'; g.lineWidth = 4 * U; g.setLineDash([6 * U, 3 * U]); g.beginPath(); g.moveTo(x - 36 * U, y - 6 * U); g.quadraticCurveTo(x, y + 44 * U, x + 36 * U, y - 6 * U); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#F2C14E'; g.beginPath(); g.arc(x, y + 24 * U, 8 * U, 0, 7); g.fill(); g.strokeStyle = OUT; g.lineWidth = 3 * U; g.stroke();
}

/* ───── негізгі сурет ─────
   spec: {cat, face, shut (0|.5|1), pose:{…}, side (көлеңке жағы: +1 оң, −1 сол)}
   pose: ax/ay — сол/оң қол ұшы (бас центріне қатысты, R бірлігінде), tilt (рад), lean (px), lg — аяқ ашылуы, bob, tail (рад), prop */
export function paintCat(g, spec) {
  const c = spec.cat, P = spec.pose, side = spec.side ?? 1;
  g.clearRect(0, 0, CW, CH);
  const lean = (P.lean || 0) * U, bob = (P.bob || 0) * U;
  const hx = HX + lean, hy = HY0 + bob;
  const bx = HX + lean * 0.4, by = hy + 122 * U;           // дене центрі
  const fur = c.fur, shade = mix(c.fur, LILAC, 0.55);
  const muscle = c.id === 'kushti';
  g.lineJoin = 'round'; g.lineCap = 'round';
  // құйрық
  const ta = P.tail || 0;
  noodle(g, [[bx - side * 10 * U, by + 56 * U], [bx - side * 90 * U, by + 66 * U], [bx - side * (100 + ta * 30) * U, by - 10 * U - ta * 40 * U], [bx - side * (60 + ta * 24) * U, by - 50 * U - ta * 50 * U]], 20 * U, c.id === 'merekelik' ? c.dark : fur);
  if (c.id === 'merekelik') { g.strokeStyle = c.dark; }
  // аяқтар
  const lg = (P.lg ?? 1) * 22 * U;
  for (const s of [-1, 1]) {
    noodle(g, [[bx + s * 26 * U, by + 70 * U], [bx + s * (30 * U + lg * 0.3), by + 92 * U], [bx + s * (34 * U + lg * 0.5), by + 104 * U]], 26 * U, fur);
    g.fillStyle = '#2A1A1E'; g.beginPath(); g.ellipse(bx + s * (36 * U + lg * 0.5) + s * 6 * U, by + 110 * U, 25 * U, 15 * U, 0, 0, 7); g.fill(); g.strokeStyle = OUT; g.lineWidth = 4 * U; g.stroke();
  }
  // дене (нарроу, мойынсыз)
  const bw = muscle ? 62 : 54;
  const body = new Path2D(); body.roundRect(bx - bw * U, by - 62 * U, bw * 2 * U, 150 * U, 44 * U);
  g.fillStyle = fur; g.fill(body);
  g.save(); g.clip(body);
  g.fillStyle = c.belly; g.beginPath(); g.ellipse(bx, by + 28 * U, 30 * U, 52 * U, 0, 0, 7); g.fill();
  if (c.id === 'merekelik') { g.fillStyle = c.dark; for (let i = 0; i < 4; i++) { g.save(); g.translate(bx - side * 54 * U, by - 30 * U + i * 24 * U); g.rotate(0.3 * side); g.fillRect(0, 0, 40 * U, 8 * U); g.restore(); } }
  if (c.id === 'sanqoi') { g.fillStyle = c.cloth; g.fillRect(bx - bw * U, by + 8 * U, bw * 2 * U, 90 * U); }
  g.globalCompositeOperation = 'multiply';
  const gr = g.createLinearGradient(bx - side * bw * U, 0, bx + side * bw * U, 0);   // көлеңкелі жақ — side
  gr.addColorStop(0, 'rgb(255,255,255)'); gr.addColorStop(0.45, 'rgb(255,255,255)'); gr.addColorStop(1, 'rgb(168,172,180)');
  const g2 = g.createLinearGradient(bx - bw * U, 0, bx + bw * U, 0);
  if (side > 0) { g2.addColorStop(0, '#fff'); g2.addColorStop(0.45, '#fff'); g2.addColorStop(1, 'rgb(168,172,180)'); } else { g2.addColorStop(0, 'rgb(168,172,180)'); g2.addColorStop(0.55, '#fff'); g2.addColorStop(1, '#fff'); }
  g.fillStyle = g2; g.fillRect(bx - 120, by - 80 * U, 240, 300 * U);
  g.restore();
  heavy(g, body, 8.5 * U);
  if (c.id === 'sanqoi') chain(g, bx, by - 52 * U);
  // қолдар (noodle, иық → қол ұшы; elbow bow ≈ 20 px at r=80)
  const sh = [[bx - 44 * U, by - 36 * U], [bx + 44 * U, by - 36 * U]];
  const hands = [[hx + P.ax[0] * R, hy + P.ax[1] * R], [hx + P.ay[0] * R, hy + P.ay[1] * R]];
  const armW = (muscle ? 30 : 20) * U;
  const arms = [];
  for (let i = 0; i < 2; i++) {
    const s = sh[i], h = hands[i], mx = (s[0] + h[0]) / 2, my = (s[1] + h[1]) / 2, dx = h[0] - s[0], dy = h[1] - s[1], L = Math.hypot(dx, dy) || 1;
    const bow = 20 * U * (i ? 1 : -1) * 1.0; arms.push({ s, h, c: [mx - dy / L * bow, my + dx / L * bow] });
  }
  const drawArm = (a) => {
    noodle(g, [a.s, a.c, a.h], armW, fur);
    if (muscle) { const mx = a.c[0], my = a.c[1]; g.fillStyle = fur; g.beginPath(); g.arc(mx, my, 20 * U, 0, 7); g.fill(); g.strokeStyle = OUT; g.lineWidth = 5 * U; g.stroke(); g.fillStyle = fur; g.beginPath(); g.arc(mx, my, 17 * U, 0, 7); g.fill(); }
  };
  // қолдағы зат аралық
  const frontProp = P.prop;
  // құлақтар
  const ear = (s) => {
    const p = new Path2D(); p.moveTo(hx + s * 22 * U, hy - 62 * U); p.quadraticCurveTo(hx + s * 58 * U, hy - 118 * U, hx + s * 86 * U, hy - 100 * U); p.quadraticCurveTo(hx + s * 100 * U, hy - 62 * U, hx + s * 90 * U, hy - 20 * U); p.closePath();
    g.fillStyle = fur; g.fill(p); heavy(g, p, 8 * U);
    const q = new Path2D(); q.moveTo(hx + s * 40 * U, hy - 66 * U); q.quadraticCurveTo(hx + s * 62 * U, hy - 98 * U, hx + s * 80 * U, hy - 88 * U); q.quadraticCurveTo(hx + s * 86 * U, hy - 64 * U, hx + s * 80 * U, hy - 40 * U); q.closePath();
    g.fillStyle = '#F2A3B0'; g.fill(q);
  };
  ear(-1); ear(1);
  // бас
  const hp = headPath(hx, hy, c.shape);
  g.save(); g.clip(hp);
  g.fillStyle = mix(fur, LILAC, 0.6); g.fill(hp);                              // лиловая негіз
  g.save(); g.filter = 'blur(' + Math.round(9 * U) + 'px)'; g.translate(-side * 0.36 * R, -0.2 * R); g.fillStyle = fur; g.fill(hp); g.restore();   // жарық жаққа ығысқан түс
  const rg = g.createRadialGradient(hx, hy, 0.78 * R, hx, hy, 1.32 * R); rg.addColorStop(0, 'rgba(214,200,200,0)'); rg.addColorStop(1, 'rgba(214,200,200,0.6)');
  g.fillStyle = rg; g.fillRect(0, 0, CW, CH);
  if (c.id === 'merekelik') { g.fillStyle = c.dark; for (const k of [-1, 0, 1]) { g.save(); g.translate(hx + k * 24 * U, hy - 70 * U); g.rotate(k * 0.18); g.beginPath(); g.moveTo(-5 * U, 0); g.lineTo(5 * U, 0); g.lineTo(0, 28 * U); g.fill(); g.restore(); } }
  g.restore();
  heavy(g, hp, 8 * U);
  if (muscle) band(g, hx, hy, c.shape);
  // бет
  face(g, c, hx, hy, spec.face || 'default', spec.shut || 0, P.look || 0);
  // аяқ-қол сыртқы қабат: қолдар денеден кейін, бас алдында емес
  arms.forEach(drawArm);
  // қолдағы заттар
  if (frontProp === 'bowl') bowl(g, (hands[0][0] + hands[1][0]) / 2, (hands[0][1] + hands[1][1]) / 2 + 6 * U);
  if (frontProp === 'gift') gift(g, (hands[0][0] + hands[1][0]) / 2, (hands[0][1] + hands[1][1]) / 2 - 6 * U);
  if (frontProp === 'lens') lens(g, hands[1][0], hands[1][1]);
  if (frontProp === 'dumb') dumbbell(g, hands[1][0], hands[1][1], -0.25);
  hands.forEach((h) => paw(g, h[0], h[1]));
  // бас киім
  const tl = P.tilt || 0;
  if (c.id === 'batyr') hatBatyr(g, hx, hy, tl);
  if (c.id === 'merekelik') hatSanta(g, hx, hy, tl);
  // көмекші: тер тамшысы
  if (spec.sweat) { const sx = hx + 0.85 * R, sy = hy - 0.5 * R + (spec.sweat * 18); g.fillStyle = '#9FD8FF'; g.beginPath(); g.moveTo(sx, sy - 22 * U); g.quadraticCurveTo(sx + 16 * U, sy + 2 * U, sx, sy + 12 * U); g.quadraticCurveTo(sx - 16 * U, sy + 2 * U, sx, sy - 22 * U); g.fill(); g.strokeStyle = OUT; g.lineWidth = 3.4 * U; g.stroke(); }
}
export const HEAD_R = R;
export const FEET_Y = HY0 + (122 + 110 + 15) * U;   // табан деңгейі (canvas px)
