// The furniture: chips, the section tab, the paper note, the tick column and the checklist sheet.
import { AMBER, CREAM, INK, TEAL, Env, G, capHeight, exit, font, hash, inOut, measure, outCubic, prog, put, roundRect, scrim, sprite, textSprite } from './util';
import type { Cap } from './index';

export function drawChips(env: Env, c: Cap) {
  const { f, k } = env;
  const ex = exit(f, c.f1, 3);
  if (f < c.f0 || !ex) return;
  const size = c.size!, fnt = font('Inter', 800, size), h = Math.round(size * 1.66), step = c.step ?? 5, gap = 20;
  const items = c.items!;
  const widths = items.map((t) => Math.ceil(measure(fnt, t) + size * 1.1 + (c.num ? h - size * 0.2 : 0)));
  let x = c.x!, y = c.y!;
  const at = items.map((_, i) => {
    const p = { x: c.align === 'c' ? c.x! - widths[i] / 2 : x, y };
    if (c.col) y += h + gap; else x += widths[i] + gap;
    return p;
  });
  items.forEach((t, i) => {
    const u = outCubic(prog(f, c.f0 + i * step, 7));
    if (u <= 0) return;
    scrim(env, [{ x: at[i].x, y: at[i].y - h / 2, w: widths[i], h }], 0.34 * u * ex.a, 0, ex.dy);
    const w = widths[i];
    const sp = sprite(`chip ${size} ${c.num ? i : ''} ${t}`, k, w + 60, h + 60, 30, 30, (g) => {
      g.shadowColor = 'rgba(20,8,36,.55)'; g.shadowBlur = 16 * k; g.shadowOffsetY = 7 * k;
      g.fillStyle = 'rgba(27,18,34,.82)'; roundRect(g, 0, 0, w, h, h / 2); g.fill();
      g.shadowColor = 'transparent';
      g.strokeStyle = AMBER; g.lineWidth = 3; roundRect(g, 1.5, 1.5, w - 3, h - 3, h / 2); g.stroke();
      let tx = size * 0.55;
      if (c.num) {
        const r = h / 2 - 10;
        g.fillStyle = AMBER; g.beginPath(); g.arc(h / 2, h / 2, r, 0, 7); g.fill();
        const nf = font('Oswald', 700, Math.round(size * 0.86));
        g.font = nf; g.fillStyle = INK; g.textAlign = 'center';
        g.fillText(String(i + 1), h / 2, h / 2 + capHeight(nf) / 2);
        g.textAlign = 'left';
        tx = h + size * 0.3;
      }
      g.font = fnt; g.fillStyle = CREAM;
      g.fillText(t, tx, h / 2 + capHeight(fnt) / 2);
    });
    put(env, sp, at[i].x - 60 * (1 - u), at[i].y - h / 2 + ex.dy, { a: Math.min(1, u * 1.3) * ex.a, blur: Math.max(7 * (1 - u), ex.blur) });
  });
}

const SECTION: Record<string, number> = { s05: 0, s06: 1, s07: 2, s08: 3, s09: 4 };
export function headRect(name: string) {
  const w = 30 + measure(font('Oswald', 700, 66), name) + 34 + 5 * 26 + 24;
  return { x: 70, y: 48, w, h: 104 };
}
export function drawHead(env: Env, c: Cap, seg: string) {
  const { f, k } = env;
  const ex = exit(f, c.f1);
  if (f < c.f0 || !ex) return;
  const fnt = font('Oswald', 700, 66), tw = measure(fnt, c.text!), { w, h } = headRect(c.text!);
  const u = outCubic(prog(f, c.f0, 8)), cur = SECTION[seg] ?? 0;
  const sp = sprite(`head ${cur} ${c.text}`, k, w + 80, h + 80, 40, 40, (g) => {
    g.shadowColor = 'rgba(20,8,36,.6)'; g.shadowBlur = 22 * k; g.shadowOffsetY = 8 * k;
    g.fillStyle = 'rgba(27,18,34,.9)'; roundRect(g, 0, 0, w, h, 16); g.fill();
    g.shadowColor = 'transparent';
    g.save(); roundRect(g, 0, 0, w, h, 16); g.clip(); g.fillStyle = AMBER; g.fillRect(0, 0, 13, h); g.restore();
    g.font = fnt; g.fillStyle = CREAM; g.fillText(c.text!, 40, h / 2 + capHeight(fnt) / 2);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = i === cur ? AMBER : 'rgba(255,244,224,.3)';
      g.beginPath(); g.arc(30 + tw + 46 + i * 26, h / 2, i === cur ? 9 : 6, 0, 7); g.fill();
    }
  });
  put(env, sp, 70 - (w + 90) * (1 - u), (c.y ?? 100) - h / 2 + ex.dy, { a: ex.a, blur: Math.max(9 * (1 - u), ex.blur) });
}

function paper(g: G, w: number, h: number, seed: number) {
  g.fillStyle = CREAM; g.fill();
  g.save(); g.clip();
  for (let i = 0; i < (w * h) / 700; i++) {
    g.fillStyle = hash(i, seed) > 0.5 ? 'rgba(150,110,60,.09)' : 'rgba(255,255,255,.55)';
    g.fillRect(hash(i, seed + 1) * w, hash(i, seed + 2) * h, 1 + hash(i, seed + 3) * 5, 1.2);
  }
  g.restore();
}

function bed(g: G, s: number) {
  g.strokeStyle = INK; g.lineWidth = s * 0.09; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(0, -s * 0.42); g.lineTo(0, s * 0.42);                       // headboard and its leg
  g.moveTo(0, s * 0.18); g.lineTo(s * 1.3, s * 0.18);                  // frame
  g.moveTo(s * 1.3, s * 0.42); g.lineTo(s * 1.3, -s * 0.02);
  g.quadraticCurveTo(s * 1.3, -s * 0.18, s * 1.12, -s * 0.18);         // blanket
  g.lineTo(s * 0.62, -s * 0.18); g.lineTo(s * 0.62, s * 0.18);
  g.stroke();
  roundRect(g, s * 0.14, -s * 0.16, s * 0.34, s * 0.22, s * 0.09); g.stroke();   // pillow
}

// The other icons of the note: the bed's line style, in the same box (x 0 .. 1.3 s, y about -0.5 .. 0.5 s).
function washer(g: G, s: number) {
  g.strokeStyle = INK; g.lineWidth = s * 0.09; g.lineCap = 'round'; g.lineJoin = 'round';
  roundRect(g, s * 0.18, -s * 0.51, s * 0.94, s * 1.02, s * 0.12); g.stroke();
  g.beginPath(); g.moveTo(s * 0.18, -s * 0.23); g.lineTo(s * 1.12, -s * 0.23); g.stroke();      // drawer line
  g.beginPath(); g.moveTo(s * 0.33, -s * 0.37); g.lineTo(s * 0.57, -s * 0.37); g.stroke();      // drawer grip
  g.beginPath(); g.arc(s * 0.92, -s * 0.37, s * 0.065, 0, 7); g.fillStyle = INK; g.fill();      // knob
  g.beginPath(); g.arc(s * 0.65, s * 0.14, s * 0.25, 0, 7); g.stroke();                         // round door
  g.lineWidth = s * 0.06;
  g.beginPath(); g.moveTo(s * 0.47, s * 0.16); g.quadraticCurveTo(s * 0.56, s * 0.07, s * 0.65, s * 0.16); g.quadraticCurveTo(s * 0.74, s * 0.25, s * 0.83, s * 0.16); g.stroke();
}

function football(g: G, s: number) {
  const cx = s * 0.65, R = s * 0.5, r = s * 0.19;
  const at = (i: number, d: number) => [cx + d * Math.sin((i * Math.PI * 2) / 5), -d * Math.cos((i * Math.PI * 2) / 5)] as const;
  g.strokeStyle = INK; g.fillStyle = INK; g.lineCap = 'round'; g.lineJoin = 'round';
  g.lineWidth = s * 0.09;
  g.beginPath(); g.arc(cx, 0, R, 0, 7); g.stroke();
  g.beginPath();
  for (let i = 0; i < 5; i++) { const [x, y] = at(i, r); i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.closePath(); g.fill();
  g.lineWidth = s * 0.065;
  g.beginPath();
  for (let i = 0; i < 5; i++) { g.moveTo(...at(i, r)); g.lineTo(...at(i, R * 0.72)); }        // seams ...
  g.stroke();
  for (let i = 0; i < 5; i++) {                                                               // ... each to a patch that the rim cuts off
    const q = (i * Math.PI * 2) / 5 - Math.PI / 2;
    g.beginPath(); g.moveTo(...at(i, R * 0.64)); g.arc(cx, 0, R, q - 0.33, q + 0.33); g.closePath(); g.fill();
  }
}

function plug(g: G, s: number) {
  g.strokeStyle = INK; g.lineWidth = s * 0.09; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(s * 0.5, -s * 0.5); g.lineTo(s * 0.5, -s * 0.24);                                  // two pins
  g.moveTo(s * 0.8, -s * 0.5); g.lineTo(s * 0.8, -s * 0.24);
  g.stroke();
  g.beginPath();                                                                             // body
  g.moveTo(s * 0.32, -s * 0.24); g.lineTo(s * 0.98, -s * 0.24); g.lineTo(s * 0.98, -s * 0.06);
  g.bezierCurveTo(s * 0.98, s * 0.32, s * 0.32, s * 0.32, s * 0.32, -s * 0.06);
  g.closePath(); g.fillStyle = INK; g.fill(); g.stroke();
  g.beginPath();                                                                             // short curved cable
  g.moveTo(s * 0.65, s * 0.24);
  g.bezierCurveTo(s * 0.65, s * 0.56, s * 0.95, s * 0.52, s * 1.16, s * 0.36);
  g.stroke();
}

const ICONS: Record<string, (g: G, s: number) => void> = { bed, washer, ball: football, plug };

export function noteRect(c: Cap) {
  const size = c.size!, w = measure(font('Inter', 800, size), c.text!) + size * 3.6, h = size * 2;
  return { x: c.align === 'c' ? c.x! - w / 2 : c.align === 'r' ? c.x! - w : c.x!, y: c.y! - h / 2, w, h };
}
export function drawNote(env: Env, c: Cap) {
  const { f, k } = env;
  const ex = exit(f, c.f1);
  if (f < c.f0 || !ex) return;
  const size = c.size!, fnt = font('Inter', 800, size), r = noteRect(c), u = outCubic(prog(f, c.f0, 8));
  const icon = c.icon && ICONS[c.icon] ? c.icon : 'bed';
  scrim(env, [r], 0.36 * u * ex.a, 0, 50 * (1 - u) + ex.dy);
  const sp = sprite(`note ${size} ${icon} ${c.text}`, k, r.w + 60, r.h + 60, 30, 30, (g) => {
    g.shadowColor = 'rgba(20,8,36,.5)'; g.shadowBlur = 18 * k; g.shadowOffsetY = 8 * k;
    g.fillStyle = CREAM; roundRect(g, 0, 0, r.w, r.h, 12); g.fill();
    g.shadowColor = 'transparent';
    roundRect(g, 0, 0, r.w, r.h, 12); paper(g, r.w, r.h, 5);
    g.save(); g.translate(size * 0.7, r.h / 2); ICONS[icon](g, size); g.restore();
    g.font = fnt; g.fillStyle = INK; g.fillText(c.text!, size * 2.75, r.h / 2 + capHeight(fnt) / 2);
  });
  put(env, sp, r.x, r.y + 50 * (1 - u) + ex.dy, { a: Math.min(1, u * 1.4) * ex.a, blur: Math.max(6 * (1 - u), ex.blur) });
}

function check(g: G, x: number, y: number, s: number, u: number, col: string, lw: number) {
  if (u <= 0) return;
  const a = Math.min(1, u / 0.38), b = Math.max(0, (u - 0.38) / 0.62);
  g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(x - s * 0.42, y);
  g.lineTo(x - s * 0.42 + s * 0.3 * a, y + s * 0.3 * a);
  if (b > 0) g.lineTo(x - s * 0.12 + s * 0.6 * b, y + s * 0.3 - s * 0.74 * b);
  g.stroke();
}

export function drawTicks(env: Env, c: Cap) {
  const { g, f, k } = env;
  const ex = exit(f, c.f1);
  if (f < c.f0 || !ex) return;
  const size = c.size!, fnt = font('Inter', 800, size), rowH = size * 1.6, step = c.step ?? 6, cap = capHeight(fnt);
  const widest = Math.max(...c.items!.map((t) => measure(fnt, t)));
  scrim(env, [{ x: c.x!, y: c.y! - rowH / 2, w: widest + size * 1.5, h: rowH * c.items!.length }], 0.58 * prog(f, c.f0, 8) * ex.a, 0, ex.dy);
  c.items!.forEach((t, i) => {
    const t0 = c.f0 + i * step, u = outCubic(prog(f, t0, 5));
    if (u <= 0) return;
    const y = c.y! + i * rowH + ex.dy;
    g.save(); g.globalAlpha = ex.a;
    g.shadowColor = 'rgba(27,18,34,.8)'; g.shadowBlur = 8 * k; g.shadowOffsetY = 3 * k;
    check(g, c.x! + size * 0.44, y, size * 0.95, prog(f, t0 + 1, 4), AMBER, size * 0.17);
    g.restore();
    put(env, textSprite(k, t, fnt, size, CREAM), c.x! + size * 1.4 - 26 * (1 - u), y + cap / 2, { a: u * ex.a, blur: Math.max(6 * (1 - u), ex.blur) });
  });
}

// The picture people photograph.
const COLUMNS = [[0], [1, 2], [3, 4]];
function sheetLayout(c: Cap) {
  const W = c.w!, H = c.h!, secs = c.sections!;
  const PAD = 48, headH = 86, secGap = 30, titleH = 168;
  const rows = Math.max(...COLUMNS.map((col) => col.reduce((a, s) => a + secs[s].items.length, 0)));
  const rowH = Math.min(62, (H - titleH - 34 - 2 * headH - secGap) / rows);
  let size = 40;
  let widths: number[] = [];
  for (; size > 34; size--) {
    widths = COLUMNS.map((col) => Math.max(...col.flatMap((s) => [measure(font('Oswald', 700, 46), secs[s].title), ...secs[s].items.map((t) => measure(font('Inter', 600, size), t) + size * 1.45)])));
    if (widths.reduce((a, b) => a + b, 0) <= W - 2 * PAD - 2 * 34) break;
  }
  if (size === 34) widths = COLUMNS.map((col) => Math.max(...col.flatMap((s) => secs[s].items.map((t) => measure(font('Inter', 600, 34), t) + 34 * 1.45))));
  const gap = (W - 2 * PAD - widths.reduce((a, b) => a + b, 0)) / 2;
  const heads: { t: string; x: number; y: number; w: number }[] = [];
  const items: { t: string; x: number; y: number }[] = [];
  let x = PAD;
  COLUMNS.forEach((col, ci) => {
    let y = titleH;
    for (const s of col) {
      heads.push({ t: secs[s].title, x, y, w: widths[ci] });
      y += headH;
      for (const t of secs[s].items) { items.push({ t, x, y }); y += rowH; }
      y += secGap;
    }
    x += widths[ci] + gap;
  });
  return { W, H, PAD, size, heads, items };
}

export function drawChecklist(env: Env, c: Cap) {
  const { g, f, k } = env;
  const ex = exit(f, c.f1);
  if (f < c.f0 || !ex) return;
  // `blank`: the sheet alone (the PDF draws its own, editable list on it)
  const L = c.blank ? { W: c.w!, H: c.h!, size: 0, heads: [], items: [] } : sheetLayout(c), { W, H, size } = L;
  const u = outCubic(prog(f, c.f0, 10));
  const dy = (1080 - c.y! + 40) * (1 - u) + ex.dy;
  scrim(env, [{ x: c.x!, y: c.y!, w: W, h: H }], 0.5 * u * ex.a, 0, dy);
  const sheet = sprite(`sheet ${W}x${H} ${size}`, k, W + 100, H + 100, 50, 50, (s) => {
    s.shadowColor = 'rgba(20,8,36,.55)'; s.shadowBlur = 34 * k; s.shadowOffsetY = 14 * k;
    s.fillStyle = CREAM; roundRect(s, 0, 0, W, H, 28); s.fill();
    s.shadowColor = 'transparent';
    roundRect(s, 0, 0, W, H, 28); paper(s, W, H, 11);
    s.save(); roundRect(s, 0, 0, W, H, 28); s.clip();
    s.strokeStyle = 'rgba(90,70,150,.085)'; s.lineWidth = 1.5;
    s.beginPath();
    for (let x = 40; x < W; x += 40) { s.moveTo(x, 0); s.lineTo(x, H); }
    for (let y = 40; y < H; y += 40) { s.moveTo(0, y); s.lineTo(W, y); }
    s.stroke(); s.restore();
    const tf = font('Oswald', 700, 76);
    s.font = tf; s.fillStyle = INK; s.textAlign = 'center';
    if (!c.blank) s.fillText('Өзіңмен бірге ал', W / 2, 108);
    s.textAlign = 'left';
    for (const h of L.heads) {
      const hf = font('Oswald', 700, 46);
      s.font = hf; s.fillStyle = INK; s.fillText(h.t, h.x, h.y + 46);
      s.fillStyle = AMBER; roundRect(s, h.x, h.y + 60, h.w, 7, 3.5); s.fill();
    }
    const itf = font('Inter', 600, size), cap = capHeight(itf), b = size * 0.82;
    for (const it of L.items) {
      s.strokeStyle = INK; s.lineWidth = 3; roundRect(s, it.x + 2, it.y + 10 - b / 2 + 2, b, b, 7); s.stroke();
      s.font = itf; s.fillStyle = INK; s.fillText(it.t, it.x + size * 1.45, it.y + 12 + cap / 2);
    }
  });
  put(env, sheet, c.x!, c.y! + dy, { a: ex.a, blur: Math.max(5 * (1 - u), ex.blur) });
  const b = size * 0.82, step = c.step ?? 4;
  g.save(); g.globalAlpha = ex.a;
  L.items.forEach((it, i) => {
    const v = prog(f, c.f0 + 6 + i * step, 4);
    if (v <= 0) return;
    check(g, c.x! + it.x + 2 + b * 0.52, c.y! + dy + it.y + 10 + 1, b * 1.08, inOut(v), TEAL, 6.5);
  });
  g.restore();
}
