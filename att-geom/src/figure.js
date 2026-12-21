// Чертёж на canvas: примитивы из content/figures.json, состояние элементов и анимация построения.
// Координаты фигуры (y вверх) → мир (px, y вниз) → экран (камера). Толщины и кегль — в экранных px.
import { clamp, ease, richRuns } from './util.js';

export const C = {
  ink: '#141416', aux: '#8D8D96', grid: '#ECECF0', gridMajor: '#DDDDE3', acc: '#FF4F00', accSoft: 'rgba(255,79,0,0.14)',
  paper: '#FFFFFF', soft1: 'rgba(20,20,22,0.06)', soft2: 'rgba(20,20,22,0.11)', muted: '#6E6E76',
};
const DUR = { seg: 0.55, poly: 0.9, arc: 0.45, circle: 0.9, ticks: 0.35, arrow: 0.5, fill: 0.45, dot: 0.25, lbl: 0.28 };
const FONT = 'Inter, "DejaVu Sans", sans-serif';

/* ── состояние элементов ── */
export class FigState {
  constructor(fig) { this.fig = fig; this.byName = new Map(); for (const e of fig.els) { this._idx(e.id, e); for (const g of e.g || []) this._idx(g, e); } this.reset(); }
  _idx(k, e) { if (!this.byName.has(k)) this.byName.set(k, []); this.byName.get(k).push(e); }
  reset() {
    this.st = new Map();
    for (const e of this.fig.els) this.st.set(e.id, { vis: false, t0: -1e9, hl0: -1e9, hl1: -1e9, found: false, fT: -1e9, lab: null, lT: -1e9 });
    for (const id of this.fig.base) this.show(id, -1e9);
  }
  els(name) { return this.byName.get(name) || []; }
  has(name) { return this.byName.has(name); }
  show(name, t) { for (const e of this.els(name)) { const s = this.st.get(e.id); if (!s.vis) { s.vis = true; s.t0 = t; } } }
  hide(name) { for (const e of this.els(name)) this.st.get(e.id).vis = false; }
  hl(name, t, until = 1e9) { for (const e of this.els(name)) { const s = this.st.get(e.id); if (!s.vis) { s.vis = true; s.t0 = t; } s.hl0 = t; s.hl1 = until; } }
  endHl(t) { for (const s of this.st.values()) if (s.hl1 > t && s.hl0 <= t) s.hl1 = t; }
  found(name, t) { for (const e of this.els(name)) { const s = this.st.get(e.id); if (!s.vis) { s.vis = true; s.t0 = t; } s.found = true; s.fT = t; } }
  label(name, text, t) {
    for (const e of this.els(name)) if (e.t === 'lbl') { const s = this.st.get(e.id); if (!s.vis) { s.vis = true; s.t0 = t; } s.lab = text; s.lT = t; }
  }
  /* одно действие из content: '+id' '-id' '*id' '~id' 'id=text'; t — время начала, stagger — сдвиг */
  act(a, t) {
    const eq = a.indexOf('=');
    if (eq > 0 && !/^[+\-*~]/.test(a)) { this.label(a.slice(0, eq), a.slice(eq + 1), t); return; }
    const op = a[0], name = a.slice(1);
    if (op === '+') this.show(name, t); else if (op === '-') this.hide(name); else if (op === '*') this.hl(name, t); else if (op === '~') this.found(name, t);
  }
  acts(list, t, stagger = 0.12) { let k = 0; for (const a of list || []) { const isShow = a[0] === '+' || a[0] === '*'; this.act(a, t + (isShow ? k++ * stagger : 0)); } }
}

/* ── размещение фигуры в мире ── */
export function placeFig(fig, rect) {
  const [x0, y0, x1, y1] = fig.view; const fw = x1 - x0, fh = y1 - y0;
  const k = Math.min(rect.w / fw, rect.h / fh);
  const ox = rect.x + (rect.w - fw * k) / 2, oy = rect.y + (rect.h - fh * k) / 2;
  return { k, wx: (fx) => ox + (fx - x0) * k, wy: (fy) => oy + (y1 - fy) * k, bbox: { x: ox, y: oy, w: fw * k, h: fh * k } };
}
export function elBBox(fig, place, els) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  const add = (p) => { const X = place.wx(p[0]), Y = place.wy(p[1]); a = Math.min(a, X); b = Math.min(b, Y); c = Math.max(c, X); d = Math.max(d, Y); };
  for (const e of els) {
    if (e.t === 'seg' || e.t === 'arrow') { add(e.a); add(e.b); }
    else if (e.t === 'poly' || e.t === 'fill') e.pts.forEach(add);
    else if (e.t === 'circle') { add([e.c[0] - e.r, e.c[1] - e.r]); add([e.c[0] + e.r, e.c[1] + e.r]); }
    else if (e.t === 'arc') { add([e.c[0] - e.r, e.c[1] - e.r]); add([e.c[0] + e.r, e.c[1] + e.r]); }
    else if (e.t === 'ticks') e.segs.forEach((s) => { add(s[0]); add(s[1]); });
    else if (e.t === 'lbl' || e.t === 'dot') add(e.at);
  }
  return a === Infinity ? null : { x: a, y: b, w: c - a, h: d - b };
}

/* ── отрисовка ── */
function pathLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
function partial(ctx, pts, p) {
  const total = pathLen(pts) * p; let acc = 0; ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc + l >= total) { const r = l ? (total - acc) / l : 0; ctx.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * r, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * r); return; }
    ctx.lineTo(pts[i][0], pts[i][1]); acc += l;
  }
}
const ROLE_W = { side: 4, median: 3.6, height: 3.6, bisector: 3.6, unk: 3.2, found: 4.4, aux: 2, mark: 2.6, box: 2.4, c1: 3.2, c2: 3.2, c3: 3.2, c4: 3.2, bis: 2.6, ang: 2.6, point: 2 };

function drawRich(ctx, text, x, y, px, weight, align) {
  const runs = richRuns(text); const sub = Math.round(px * 0.66);
  let w = 0; for (const r of runs) { ctx.font = `${weight} ${r.sub ? sub : px}px ${FONT}`; w += ctx.measureText(r.t).width; }
  let cx = align === 'l' ? x : align === 'r' ? x - w : x - w / 2;
  for (const r of runs) { ctx.font = `${weight} ${r.sub ? sub : px}px ${FONT}`; ctx.fillText(r.t, cx, r.sub ? y + px * 0.28 : y); cx += ctx.measureText(r.t).width; }
  return { x0: align === 'l' ? x : align === 'r' ? x - w : x - w / 2, w };
}

/**
 * fig — данные; state — FigState; place — placeFig(); cam — {x,y,s}; t — время; o — {lang, alpha, labelMin}
 */
export function drawFigure(ctx, fig, state, place, cam, t, o = {}) {
  const lang = o.lang || 'ru'; const A = o.alpha ?? 1;
  const S = (fx, fy) => [(place.wx(fx) - cam.x) * cam.s + 960, (place.wy(fy) - cam.y) * cam.s + 540];
  const scale = place.k * cam.s;                 // экранных px на единицу фигуры
  const far = cam.s < 0.22;                      // общий план листа: без подписей, тонкие линии
  const order = { fill: 0, poly: 1, seg: 1, circle: 1, arrow: 1, ticks: 2, arc: 2, dot: 3, lbl: 4 };
  const list = fig.els.filter((e) => state.st.get(e.id).vis).sort((a, b) => order[a.t] - order[b.t]);
  ctx.save(); ctx.globalAlpha = A; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.textBaseline = 'middle';
  for (const e of list) {
    const s = state.st.get(e.id);
    const dur = DUR[e.t] || 0.5; const p = ease.outCubic(clamp((t - s.t0) / dur)); if (p <= 0) continue;
    const hIn = clamp((t - s.hl0) / 0.22), hOut = clamp((t - s.hl1) / 0.35); const h = t >= s.hl0 ? hIn * (1 - hOut) : 0;
    const f = s.found ? clamp((t - s.fT) / 0.35) : 0;
    const col = h > 0.5 ? C.acc : (e.role === 'aux' || e.role === 'box') ? C.aux : C.ink;
    const w = far ? 1.3 : (ROLE_W[e.role] || 3) * (1 + 0.45 * h + 0.2 * f);
    if (far && (e.t === 'lbl' || e.t === 'dot')) continue;
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w;
    ctx.setLineDash(e.dash || e.role === 'unk' && e.t !== 'lbl' ? [w * 2.6, w * 2.2] : []);
    if (e.t === 'seg') { const a = S(...e.a), b = S(...e.b); ctx.beginPath(); partial(ctx, [a, b], p); ctx.stroke(); }
    else if (e.t === 'poly') { const pts = e.pts.map((q) => S(...q)); if (e.closed) pts.push(pts[0]); ctx.beginPath(); partial(ctx, pts, p); ctx.stroke(); }
    else if (e.t === 'arrow') { const a = S(...e.a), b = S(...e.b); ctx.beginPath(); partial(ctx, [a, b], p); ctx.stroke(); if (p > 0.85) { const hd = e.head.map((q) => S(...q)); ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(...hd[0]); ctx.lineTo(...hd[1]); ctx.lineTo(...hd[2]); ctx.closePath(); ctx.fill(); } }
    else if (e.t === 'circle') { const c = S(...e.c); ctx.beginPath(); ctx.arc(c[0], c[1], e.r * scale, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); ctx.stroke(); }
    else if (e.t === 'ticks') { ctx.setLineDash([]); const n = e.segs.length; e.segs.forEach((sg, i) => { const q = clamp(p * n - i); if (q <= 0) return; const a = S(...sg[0]), b = S(...sg[1]); ctx.beginPath(); partial(ctx, [a, b], q); ctx.stroke(); }); }
    else if (e.t === 'arc') {
      ctx.setLineDash([]); const c = S(...e.c);
      const R = Math.max(e.r * scale, 22), a0 = -e.a0, a1 = -(e.a0 + (e.a1 - e.a0) * p);
      if (h > 0.05 || e.role === 'unk') { ctx.save(); ctx.globalAlpha = A * (h > 0.05 ? 0.16 * h : 0.07); ctx.fillStyle = h > 0.05 ? C.acc : C.ink; ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.arc(c[0], c[1], R, a0, a1, true); ctx.closePath(); ctx.fill(); ctx.restore(); }
      for (let k = 0; k < (e.n || 1); k++) { ctx.beginPath(); ctx.arc(c[0], c[1], R * (1 - k * 0.16), a0, a1, true); ctx.stroke(); }
    }
    else if (e.t === 'fill') {
      const base = e.role === 'c1' ? C.soft1 : e.role === 'c2' ? C.soft2 : e.role === 'c3' ? C.soft1 : C.accSoft;
      ctx.save(); ctx.globalAlpha = A * p * (h > 0.05 ? 1 : e.role === 'hl' ? 0 : 1); ctx.fillStyle = h > 0.05 ? C.accSoft : base;
      const pts = e.pts.map((q) => S(...q)); ctx.beginPath(); ctx.moveTo(...pts[0]); pts.slice(1).forEach((q) => ctx.lineTo(...q)); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    else if (e.t === 'dot') { const c = S(...e.at); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(c[0], c[1], Math.max(6, e.r * scale) * (0.6 + 0.4 * p) * (1 + 0.3 * h), 0, Math.PI * 2); ctx.fill(); }
    else if (e.t === 'lbl') drawLabel(ctx, e, s, S, scale, t, h, f, lang, A, o);
  }
  ctx.restore();
}

function drawLabel(ctx, e, s, S, scale, t, h, f, lang, A, o) {
  let text = s.lab != null ? s.lab : (typeof e.s === 'object' ? (e.s[lang] || e.s.ru || e.s.kz) : e.s);
  if (text == null || text === '') return;
  const isText = e.role === 'formula' || e.role === 'text';
  const min = isText ? (o.textMin || 26) : (o.labelMin || 34), max = isText ? 92 : 60;
  const px = Math.round(clamp(e.fs * scale * (isText ? 1 : 1.08), min, max));
  const pop = ease.outBack(clamp((t - Math.max(s.t0, s.lT)) / 0.3)); const al = clamp((t - Math.max(s.t0, s.lT)) / 0.18);
  if (al <= 0) return;
  const [x, y] = S(...e.at);
  const weight = e.role === 'vertex' ? 700 : 600;
  const unknown = e.role === 'unk' && !s.found && (s.lab == null);
  ctx.save(); ctx.globalAlpha = A * al; ctx.setLineDash([]);
  ctx.translate(x, y); ctx.scale(0.65 + 0.35 * pop, 0.65 + 0.35 * pop);
  const align = e.align || 'c';
  // ширина для рамки
  const runs = richRuns(text); let w = 0; for (const r of runs) { ctx.font = `${weight} ${r.sub ? Math.round(px * 0.66) : px}px ${FONT}`; w += ctx.measureText(r.t).width; }
  const bx = align === 'l' ? -px * 0.28 : align === 'r' ? -w - px * 0.28 : -w / 2 - px * 0.28, bw = w + px * 0.56, by = -px * 0.62, bh = px * 1.24;
  if (s.found && f > 0) {           // найдено: инверсная плашка
    ctx.fillStyle = h > 0.5 ? C.acc : C.ink; ctx.globalAlpha = A * al * f; ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.fill(); ctx.globalAlpha = A * al;
    ctx.fillStyle = '#FFFFFF';
  } else if (unknown || (e.role === 'unk' && s.lab == null)) {   // неизвестное: пунктирная рамка
    ctx.strokeStyle = h > 0.5 ? C.acc : C.aux; ctx.lineWidth = 2.4; ctx.setLineDash([7, 6]); ctx.strokeRect(bx, by, bw, bh); ctx.setLineDash([]);
    ctx.fillStyle = h > 0.5 ? C.acc : C.ink;
  } else if (!isText && s.lab != null && s.lT > -1e8) {         // новое значение без «найдено»: светлая плашка
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.fill();
    ctx.fillStyle = h > 0.5 ? C.acc : C.ink;
  } else {
    if (!isText) { ctx.fillStyle = 'rgba(255,255,255,0.86)'; ctx.beginPath(); ctx.rect(bx + px * 0.12, by + px * 0.12, bw - px * 0.24, bh - px * 0.24); ctx.fill(); }
    ctx.fillStyle = h > 0.5 ? C.acc : C.ink;
  }
  ctx.textBaseline = 'middle';
  drawRich(ctx, text, 0, 0, px, weight, align);
  ctx.restore();
}

/* фон: лист в клетку (швейцарская сетка) */
export function drawGrid(ctx, cam, W = 1920, H = 1080) {
  ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W, H);
  const step = 48, major = step * 5;
  const wx0 = cam.x - 960 / cam.s, wy0 = cam.y - 540 / cam.s, wx1 = cam.x + 960 / cam.s, wy1 = cam.y + 540 / cam.s;
  const sp = step * cam.s;
  const lines = (stp, color, lw) => {
    if (stp * cam.s < 9) return;
    ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath();
    for (let x = Math.floor(wx0 / stp) * stp; x <= wx1; x += stp) { const X = Math.round((x - cam.x) * cam.s + 960) + 0.5; ctx.moveTo(X, 0); ctx.lineTo(X, H); }
    for (let y = Math.floor(wy0 / stp) * stp; y <= wy1; y += stp) { const Y = Math.round((y - cam.y) * cam.s + 540) + 0.5; ctx.moveTo(0, Y); ctx.lineTo(W, Y); }
    ctx.stroke();
  };
  lines(step, C.grid, 1); lines(major, C.gridMajor, sp > 30 ? 1.2 : 1);
}
