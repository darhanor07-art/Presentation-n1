// The smaller pieces: `beat` (a round timer), `label`, `gain`, `counter`, `freq`.
import { AMBER, CREAM, Cap, Env, G, INK, MARGIN, bloom, clamp, exit, font, ink, inkSprite, lerp, loopPh, measure, metrics, mod, outBack, outCubic, prog, put, roundRect, scrim, smooth, twinkle } from './util';

// ---------------------------------------------------------------- beat
export function drawBeat(env: Env, c: Cap) {
  const { g, k, f } = env;
  const r = c.r!, P = c.period!, first = c.first!, last = first + P * (c.count! - 1);
  const a = smooth(0, 14, f - c.f0) * (1 - smooth(last + 20, last + 40, f));
  if (a <= 0.003) return;
  g.globalAlpha *= a;
  g.translate(c.x!, c.y!);
  const since = f >= first && f <= last + 40 ? (f >= last ? f - last : mod(f - first, P)) : 99;
  const flash = since < 18 ? (1 - since / 18) ** 2 : 0;
  // 0 just after a beat .. 1 on the next one
  let u = f >= last ? 1 : mod(f - first, P) / P;
  if (since === 0) u = 1;
  const pop = 1 + 0.07 * flash + (1 - outBack(prog(f, c.f0, 14))) * -0.12;
  g.scale(pop, pop);
  bloom(g, 0, 0, r * 1.75, r * 1.75, '24,12,44', 0.6, false);
  bloom(g, 0, 0, r * 2.1, r * 2.1, '255,165,40', 0.6 * flash);
  g.lineCap = 'round';
  const arc = (col: string, w: number, a0: number, a1: number) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, a0, a1); g.stroke(); };
  arc(INK, 30, 0, 7);
  arc('rgba(255,244,224,.22)', 15, 0, 7);
  const top = -Math.PI / 2, end = top + 2 * Math.PI * u;
  if (u > 0.002) {
    g.save(); g.shadowColor = 'rgba(255,170,40,.9)'; g.shadowBlur = (14 + 30 * flash) * k;
    arc(flash > 0 ? '#FFD66B' : AMBER, 18 + 6 * flash, top, end);
    g.restore();
    arc('rgba(255,248,214,.75)', 5, top, end);
    if (u < 0.999) twinkle(g, Math.cos(end) * r, Math.sin(end) * r, 18, 1);
  }
  // twelve o'clock: the mark to be reached
  g.fillStyle = CREAM; g.strokeStyle = INK; g.lineWidth = 5;
  g.beginPath(); g.moveTo(0, -r - 12); g.lineTo(-13, -r - 34); g.lineTo(13, -r - 34); g.closePath(); g.stroke(); g.fill();
  if (since < 24) {
    const t = outCubic(since / 24);
    g.save(); g.globalCompositeOperation = 'lighter';
    g.strokeStyle = `rgba(255,196,80,${(1 - since / 24) * 0.85})`; g.lineWidth = 3 + 9 * (1 - t);
    g.beginPath(); g.arc(0, 0, r + 16 + 110 * t, 0, 7); g.stroke();
    g.restore();
  }
  const size = r * 0.52, fnt = font('Inter', 800, size);
  g.font = fnt;
  ink(g, k, c.text!, -measure(fnt, c.text!) / 2, size * 0.36, flash > 0.2 ? '#FFD66B' : CREAM, size);
}

// ---------------------------------------------------------------- label
interface Run { t: string; fnt: string; x: number; w: number; flash: boolean }
function runs(text: string, size: number, weight: number, flash: boolean): { list: Run[]; w: number } {
  const parts: { t: string; it: boolean; flash: boolean }[] = [];
  const num = flash ? /\d+(?:[.,]\d+)?\s*\S*$/.exec(text) : null;
  const body = num ? text.slice(0, num.index) : text;
  body.split('*').forEach((t, i) => t && parts.push({ t, it: i % 2 === 1, flash: false }));
  if (num) parts.push({ t: num[0], it: false, flash: true });
  let x = 0;
  const list = parts.map((p) => {
    const fnt = p.it ? font('Stix', 600, size * 1.12, true) : font('Inter', weight, size);
    const r = { t: p.t, fnt, x, w: measure(fnt, p.t), flash: p.flash };
    x += r.w;
    return r;
  });
  return { list, w: x };
}

export function drawLabel(env: Env, c: Cap) {
  const { g, k, f, proj } = env;
  const ex = exit(f, c.f1);
  if (!ex) return;
  let x = c.x!, y = c.y!;
  if (c.at) {
    const p = proj.point(c.at);
    if (!p) return;
    [x, y] = p;
  }
  const big = c.style === 'gray' || c.style === 'amber', pill = c.style === 'pill';
  const weight = big ? 900 : 800;
  let size = c.size!;
  let R = runs(c.text!, size, weight, c.flash !== undefined);
  const padX = pill ? size * 0.52 : 0;
  const align = c.align ?? 'l';
  const room = align === 'c' ? 2 * (Math.min(x, 1920 - x) - MARGIN) : align === 'r' ? x - MARGIN : 1920 - MARGIN - x;
  if (R.w + padX * 2 > room && !c.at) { size = Math.floor((size * room) / (R.w + padX * 2)); R = runs(c.text!, size, weight, c.flash !== undefined); }
  const w = R.w + padX * 2;
  let left = align === 'c' ? x - w / 2 : align === 'r' ? x - w : x;
  left = clamp(left, MARGIN, 1920 - MARGIN - w);
  const u = c.f0 < 0 ? 1 : prog(f, c.f0, 12);
  g.globalAlpha *= Math.min(1, u * 1.5) * ex.a;
  const rise = (1 - outCubic(u)) * 22 + ex.dy;
  const s = c.f0 < 0 ? 1 : lerp(0.9, 1, outBack(u));
  g.translate(left + w / 2, y + rise); g.scale(s, s); g.translate(-w / 2, 0);

  const ft = c.flash === undefined ? -1 : f - c.flash;
  if (pill) {
    const h = size * 1.55;
    g.save();
    g.shadowColor = 'rgba(14,6,30,.6)'; g.shadowBlur = 26 * k; g.shadowOffsetY = 8 * k;
    g.fillStyle = 'rgba(42,23,71,.86)'; roundRect(g, 0, -h / 2, w, h, h / 2); g.fill();
    g.restore();
    g.strokeStyle = AMBER; g.lineWidth = 4; roundRect(g, 0, -h / 2, w, h, h / 2); g.stroke();
    g.strokeStyle = 'rgba(255,214,140,.25)'; g.lineWidth = 2; roundRect(g, 7, -h / 2 + 7, w - 14, h - 14, h / 2); g.stroke();
  } else scrim(env, 0, -size * 0.6, w, size * 1.2, (big ? 0.4 : 0.45) * Math.min(1, u * 1.5) * ex.a);
  const base = size * 0.355;
  const col = c.style === 'gray' ? '#B4C0E0' : c.style === 'amber' ? AMBER : CREAM;
  for (const r of R.list) {
    g.save();
    g.font = r.fnt;
    let fill = col, glow: string | undefined = c.style === 'amber' ? 'rgba(255,160,40,.7)' : undefined;
    if (r.flash && ft >= 0) {
      const hit = ft < 18 ? Math.sin((Math.PI * ft) / 18) : 0;
      fill = ft < 2 ? '#FFD98A' : AMBER;
      bloom(g, padX + r.x + r.w / 2, 0, r.w * 0.95, size * 1.3, '255,160,40', 0.75 * hit + 0.12 * smooth(0, 10, ft));
      g.translate(padX + r.x + r.w / 2, 0); g.scale(1 + 0.11 * hit, 1 + 0.11 * hit); g.translate(-(padX + r.x + r.w / 2), 0);
      glow = 'rgba(255,160,40,.8)';
    }
    if (pill) {
      g.shadowColor = 'rgba(14,6,30,.6)'; g.shadowBlur = 6 * k; g.shadowOffsetY = 3 * k; g.fillStyle = fill; g.fillText(r.t, padX + r.x, base);
    } else ink(g, k, r.t, padX + r.x, base, fill, size, { glow, line: size * (big ? 0.15 : 0.12) });
    g.restore();
  }
}

// ---------------------------------------------------------------- gain: ten small pushes, a hundred times the energy
export function drawGain(env: Env, c: Cap) {
  const { g, k, f } = env;
  const ex = exit(f, c.f1);
  if (!ex) return;
  const t = f - c.f0, x = c.x!, y = c.y!;
  let size = c.size!;
  const words = (s: number) => {
    const a = font('Inter', 900, s), big = font('Oswald', 700, s * 1.75);
    const w1 = measure(a, '10 толчков'), arrow = s * 1.5, w2 = measure(a, 'энергия'), gap = s * 0.3, w3 = measure(big, '×100');
    return { a, big, w1, arrow, w2, w3, gap, w: w1 + arrow + w2 + gap * 1.2 + w3 };
  };
  let W = words(size);
  if (W.w > 1000) { size = (size * 1000) / W.w; W = words(size); }
  g.globalAlpha *= ex.a;
  g.translate(0, ex.dy);
  const R = 30, step = (W.w - R * 2) / 9;
  scrim(env, x, y - R, W.w, 240, 0.42 * prog(t, 0, 20) * ex.a);
  const breathe = loopPh(env);
  // ten marks fill with gold one after another, each a push: the ring behind each grows with it
  for (let i = 0; i < 10; i++) {
    const cx = x + R + i * step, inU = smooth(0, 1, prog(t, i * 1.2, 10)), hit = t - 8 - i * 6;
    if (inU <= 0) continue;
    const full = outBack(prog(hit, 0, 8), 2.4);
    const r = R * (0.72 + (0.28 * i) / 9) * inU;
    g.fillStyle = 'rgba(36,20,60,.8)'; g.strokeStyle = INK; g.lineWidth = 8;
    g.beginPath(); g.arc(cx, y, r, 0, 7); g.stroke(); g.fill();
    g.strokeStyle = 'rgba(255,230,190,.8)'; g.lineWidth = 3; g.stroke();
    if (hit < 0) continue;
    // a quiet shimmer runs along the row in the loop
    const d = f >= env.A ? mod(breathe * 1.0 - i * 0.03, 1) : 1;
    const glint = d < 0.12 ? Math.sin((Math.PI * d) / 0.12) : 0;
    bloom(g, cx, y, r * 2.4, r * 2.4, '255,170,40', (hit < 14 ? 0.8 * (1 - hit / 14) : 0) + 0.14 + 0.2 * glint);
    const gr = g.createRadialGradient(cx - r * 0.35, y - r * 0.4, 1, cx, y, r * 1.1);
    gr.addColorStop(0, '#FFF0B8'); gr.addColorStop(0.45, AMBER); gr.addColorStop(1, '#C9761A');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, y, r * full * 0.86, 0, 7); g.fill();
    if (hit < 10) twinkle(g, cx + r * 0.7, y - r * 0.8, 22 * (1 - hit / 10), 1 - hit / 10);
  }
  // the sentence
  const base = y + 84 + size * 1.2;
  const say = (s: string, fnt: string, sx: number, col: string, u: number, sz: number) => {
    if (u <= 0) return;
    g.save(); g.globalAlpha *= u; g.font = fnt; ink(g, k, s, sx, base + (1 - u) * 18, col, sz); g.restore();
  };
  say('10 толчков', W.a, x, CREAM, outCubic(prog(t, 66, 12)), size);
  const au = smooth(0, 1, prog(t, 78, 14));
  if (au > 0) {
    const x0 = x + W.w1 + size * 0.28, x1 = x + W.w1 + W.arrow - size * 0.28, yy = base - size * 0.34, tip = lerp(x0, x1, au), h = size * 0.24;
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [col, lw] of [[INK, size * 0.24], [CREAM, size * 0.11]] as const) {
      g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(x0, yy); g.lineTo(tip, yy);
      if (au > 0.4) { const s = clamp((au - 0.4) / 0.6); g.moveTo(tip - h * s, yy - h * s); g.lineTo(tip, yy); g.lineTo(tip - h * s, yy + h * s); }
      g.stroke();
    }
  }
  say('энергия', W.a, x + W.w1 + W.arrow, CREAM, outCubic(prog(t, 90, 12)), size);
  const u = prog(t, 108, 18);
  if (u > 0) {
    const bs = size * 1.75, sx = x + W.w - W.w3, grow = lerp(0.2, 1, outBack(u, 2.2)), mx = sx + W.w3 / 2, my = base - bs * 0.4;
    bloom(g, mx, my, W.w3 * 0.95, bs * 0.85, '255,160,40', smooth(0, 1, u) * (0.34 + 0.05 * Math.sin(2 * Math.PI * breathe)) + 0.35 * Math.sin(Math.PI * prog(t, 110, 30)));
    g.save(); g.translate(mx, my); g.scale(grow, grow); g.translate(-mx, -my); g.globalAlpha *= Math.min(1, u * 3); g.font = W.big;
    const gr = g.createLinearGradient(0, base - bs * 0.85, 0, base);
    gr.addColorStop(0, '#FFE28A'); gr.addColorStop(0.55, AMBER); gr.addColorStop(1, '#F08A1E');
    ink(g, k, '×100', sx, base, gr, bs, { line: bs * 0.09 });
    g.restore();
  }
}

// ---------------------------------------------------------------- counter: «день 1», the number on a rolling drum
export function drawCounter(env: Env, c: Cap) {
  const { g, k, f } = env;
  const ex = exit(f, c.f1);
  if (!ex) return;
  const keys = c.keys!, size = c.size!;
  let v = keys[0][1], landed = keys[0][0], rolling = false;
  for (let i = 1; i < keys.length; i++) {
    const [kf, n] = keys[i], prev = keys[i - 1][1];
    const dur = Math.min(kf - keys[i - 1][0] - 8, Math.round(12 + Math.sqrt(n - prev) * 4));
    if (f >= kf) { v = n; landed = kf; }
    else if (f > kf - dur) {
      const u = (f - (kf - dur)) / dur;
      v = lerp(prev, n, n - prev === 1 ? smooth(0, 1, u) : u * u * (3 - 2 * u)); rolling = true;
      break;
    }
  }
  const x = c.x!, y = c.y!;
  const word = font('Oswald', 700, size), num = font('Oswald', 700, size * 1.3);
  const cap = metrics(num, '0').actualBoundingBoxAscent, base = y + cap / 2;
  const ww = measure(word, c.text!), dw = Math.max(...[...'0123456789'].map((d) => measure(num, d)));
  const u0 = outCubic(prog(f, c.f0, 14));
  g.globalAlpha *= u0 * ex.a;
  g.translate(0, ex.dy + (1 - u0) * -26);
  const nx = x + ww + size * 0.34;
  scrim(env, x, base - cap, ww + size * 0.34 + dw * 2.4, cap, 0.5 * u0 * ex.a);
  g.font = word;
  ink(g, k, c.text!, x, base, CREAM, size, { line: size * 0.085 });
  const t = f - landed, hit = t >= 0 && t < 20 && !rolling ? Math.sin((Math.PI * t) / 20) : 0;
  bloom(g, nx + dw * 0.9, y, dw * 2.2, cap * 1.15, '255,160,40', 0.16 + 0.34 * hit + 0.03 * Math.sin(2 * Math.PI * loopPh(env)));
  const h = cap * 1.34, lo = Math.floor(v + 1e-6), frac = clamp(v - lo);
  const digits = String(Math.max(lo, lo + (frac > 0.001 ? 1 : 0))).length;
  g.save();
  // the window of the drum: what is above or below it has turned away
  g.beginPath(); g.rect(nx - 40, base - cap - size * 0.2, dw * digits + 80, cap + size * 0.4); g.clip();
  const pop = 1 + 0.08 * hit;
  const nw = [...String(lo)].reduce((s, d) => s + measure(num, d), 0);
  g.translate(nx + nw / 2, y); g.scale(pop, pop); g.translate(-(nx + nw / 2), -y);
  g.font = num;
  const face = (n: number, off: number) => {
    const a = 1 - Math.min(1, Math.abs(off) * 0.85);
    if (a <= 0.02) return;
    g.save(); g.globalAlpha *= a;
    g.translate(0, base - cap / 2 + off * h); g.scale(1, 1 - Math.min(0.5, Math.abs(off) * 0.45)); g.translate(0, -(base - cap / 2));
    ink(g, k, String(n), nx, base, AMBER, size * 1.3, { line: size * 0.1 });
    g.restore();
  };
  face(lo, -frac);
  if (frac > 0.001) face(lo + 1, 1 - frac);
  g.restore();
  if (hit > 0) for (let i = 0; i < 3; i++) twinkle(g, nx + nw * [1.12, -0.04, 0.9][i], base - cap * [1.05, 0.1, -0.08][i], 20 * hit, hit);
}

// ---------------------------------------------------------------- freq: a tag beside a world point
const TAG = 42;
interface Tag { x: number; y: number; dx: number; dy: number; reach: number; w: number }
const tagBox = (t: Tag) => {
  const ex0 = t.x + t.dx * t.reach * 0.8, ey = t.y + t.dy * t.reach;
  const x0 = t.dx > 0 ? ex0 : ex0 - t.w - 14;
  return { x0, x1: x0 + t.w + 14, y0: t.dy < 0 ? ey - TAG - 18 : ey, y1: t.dy < 0 ? ey : ey + TAG + 14, ex0, ey };
};
/** places the tags in the order they appear; a later one takes another side or a longer leader rather than cover an earlier one */
function placeTags(env: Env): (Tag | null)[] {
  const done: Tag[] = [];
  return env.caps.filter((c) => c.kind === 'freq').map((c, n) => {
    const p = env.proj.point(c.at!);
    if (!p) return null;
    const [x, y] = p, w = measure(font('Inter', 800, TAG), c.text!);
    const sx = x + 80 + w < 1920 - MARGIN ? 1 : -1, sy = y - 90 > MARGIN + TAG ? -1 : 1;
    const first = 64 + (n % 2) * 26;
    let best: Tag | null = null, bad = Infinity;
    for (const reach of [first, first + 62, first + 124]) for (const [dx, dy] of [[sx, sy], [-sx, sy], [sx, -sy], [-sx, -sy]]) {
      const t: Tag = { x, y, dx, dy, reach, w };
      const b = tagBox(t);
      let over = 0;
      for (const o of done) {
        const q = tagBox(o);
        over += Math.max(0, Math.min(b.x1, q.x1) - Math.max(b.x0, q.x0) + 16) * Math.max(0, Math.min(b.y1, q.y1) - Math.max(b.y0, q.y0) + 10);
        // nor over another tag's dot
        if (o.x > b.x0 - 14 && o.x < b.x1 + 14 && o.y > b.y0 - 14 && o.y < b.y1 + 14) over += 4000;
      }
      over += (Math.max(0, MARGIN - b.x0) + Math.max(0, b.x1 - 1920 + MARGIN) + Math.max(0, MARGIN - b.y0) + Math.max(0, b.y1 - 1080 + MARGIN)) * 200;
      if (over < bad) { bad = over; best = t; }
    }
    done.push(best!);
    return best;
  });
}

export function drawFreq(env: Env, c: Cap, n: number) {
  const { g, k, f } = env;
  const ex = exit(f, c.f1);
  if (!ex) return;
  const T = placeTags(env)[n];
  if (!T) return;
  const { x, y, dx, dy, w } = T, col = c.col ?? CREAM;
  const size = TAG, fnt = font('Inter', 800, size);
  const { ex0, ey } = tagBox(T);
  g.globalAlpha *= ex.a;
  const u = outCubic(prog(f, c.f0, 14));
  const ping = f - c.f0;
  if (ping < 24) { g.save(); g.strokeStyle = col; g.lineWidth = 3; g.globalAlpha *= 1 - ping / 24; g.beginPath(); g.arc(x, y, 9 + ping * 1.8, 0, 7); g.stroke(); g.restore(); }
  bloom(g, x, y, 26, 26, '255,255,255', 0.25 + 0.08 * Math.sin(2 * Math.PI * (loopPh(env) * 4 + n / 4)));
  g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 5;
  g.beginPath(); g.arc(x, y, 8 * Math.min(1, u * 2), 0, 7); g.stroke(); g.fill();
  const l1 = clamp(u * 1.6), l2 = clamp(u * 1.6 - 0.8) / 0.8;
  const tx = dx > 0 ? ex0 + 10 : ex0 - 10 - w;
  g.lineCap = 'round'; g.lineJoin = 'round';
  const sx = x + dx * 9, sy = y + dy * 11;
  for (const [sc, lw] of [[INK, 7], [col, 3]] as const) {
    g.strokeStyle = sc; g.lineWidth = lw;
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(lerp(sx, ex0, l1), lerp(sy, ey, l1));
    if (l2 > 0) g.lineTo(ex0 + dx * (w + 14) * Math.min(1, l2), ey);
    g.stroke();
  }
  const a = smooth(0.4, 1, u);
  if (a <= 0) return;
  g.globalAlpha *= a;
  const ty = dy < 0 ? ey - 16 : ey + size + 6;
  bloom(g, tx + w / 2, ty - size * 0.34, w * 0.85, size * 1.2, '16,8,34', 0.75, false);
  g.font = fnt;
  ink(g, k, c.text!, tx, ty, col, size, { line: 7 });
}
