// `formula`: rows of textbook maths that write themselves, in light on the evening air when `glow`.
import { AMBER, CREAM, Cap, Env, G, INK, MARGIN, Row, Sprite, bloom, clamp, exit, hash, loopPh, mix, mod, outBack, outCubic, prog, scrim, smooth, sprite, put, twinkle } from './util';
import { Box, Prim, typeset } from './tex';

interface Laid { row: Row; box: Box; size: number; x: number; y: number; t0: number[]; dur: number[]; end: number; flash: number[] }

const layouts = new Map<string, Laid[]>();
function layout(c: Cap, id: string, caps: Cap[]): Laid[] {
  const key = `${id} ${c.f0} ${c.x} ${c.y}`;
  let out = layouts.get(key);
  if (out) return out;
  // pill labels of the same slide own the top corners: a formula that would run into them starts lower
  let bottom = -1e9;
  const pills = caps.filter((q) => q.kind === 'label' && q.style === 'pill');
  out = c.rows!.map((row, i) => {
    let size = row.size ?? c.size!;
    let box = typeset(row.tex, size);
    const room = c.align === 'c' ? 2 * (Math.min(c.x!, 1920 - c.x!) - MARGIN) : 1920 - MARGIN - c.x!;
    if (box.w > room) { size = Math.floor((size * room) / box.w); box = typeset(row.tex, size); }
    const x = c.align === 'c' ? c.x! - box.w / 2 : c.x!;
    // the next row moves down until nothing touches
    let y = Math.max(c.y! + i * c.row!, bottom + (row.pulse ? 78 : 36) + box.asc);
    for (const q of pills) {
      const w = q.text!.length * q.size! * 0.58 + q.size!, left = q.align === 'r' ? q.x! - w : q.x!;
      if (x < left + w && x + box.w > left && c.f0 < (q.f1 ?? 1e9)) y = Math.max(y, q.y! + q.size! * 0.78 + 34 + box.asc);
    }
    bottom = y + box.desc;
    // the writing: in order, each primitive by its weight; a radical's bar grows along with what it covers
    const total = box.prims.reduce((a, p) => a + p.weight, 0);
    const span = row.step === 'symbols' ? clamp(total * 5, 40, 50) : clamp(total * 2.6, 24, row.style === 'result' ? 28 : 46);
    const unit = (span - 6) / total;
    const t0: number[] = [], dur: number[] = [];
    let cur = row.f;
    box.prims.forEach((p, j) => {
      t0.push(cur);
      if (p.along) dur.push(box.prims.slice(j + 1, j + 1 + p.along).reduce((a, q) => a + q.weight, 0) * unit);
      else { dur.push(Math.max(3, p.weight * unit + 3)); cur += p.weight * unit; }
    });
    const flash: number[] = [];
    if (row.flash) {
      // the last place where these characters stand in a row
      const want = [...row.flash[1].replace(/ /g, '')];
      const chars = box.prims.map((p) => p.ch ?? '\0');
      for (let s = chars.length - want.length; s >= 0; s--) if (want.every((ch, j) => chars[s + j] === ch)) { want.forEach((_, j) => flash.push(s + j)); break; }
    }
    return { row, box, size, x, y, t0, dur, end: Math.ceil(Math.max(...t0.map((t, j) => t + dur[j]))), flash };
  });
  layouts.set(key, out);
  return out;
}

const trace = (g: G, p: Prim, stroke: boolean) => {
  if (p.ch) { g.font = p.font!; if (stroke) g.strokeText(p.ch, p.x, p.y); else g.fillText(p.ch, p.x, p.y); }
  else if (stroke) g.stroke(p.path!);
  else g.fill(p.path!);
};

interface Ink { p: Prim; u: number; col: string; s: number; cx: number; cy: number }
// draws one primitive, revealed from the left as far as it is written
function one(g: G, q: Ink, draw: () => void) {
  g.save();
  if (q.s !== 1) { g.translate(q.cx, q.cy); g.scale(q.s, q.s); g.translate(-q.cx, -q.cy); }
  if (q.u < 1) {
    const pad = 40;
    g.globalAlpha *= Math.min(1, q.u * 2.2);
    g.beginPath(); g.rect(q.p.x0 - pad, q.p.y0 - pad, pad + (q.p.x1 - q.p.x0 + (q.p.ch ? 8 : 0)) * q.u + (q.p.ch ? pad * 0.15 : 0), q.p.y1 - q.p.y0 + pad * 2); g.clip();
  }
  draw();
  g.restore();
}
/** halo, then every contour, then every fill, so that no letter's edge lies over its neighbour */
function paintRow(g: G, k: number, inks: Ink[], size: number, glow: boolean, result: boolean) {
  g.lineJoin = 'round'; g.lineCap = 'round';
  const line = Math.max(6, size * 0.085);
  if (glow || result) {
    // a gilded breath of light round the ink: it shows on a bright sky as well as on dark leaves
    for (const q of inks) one(g, q, () => {
      g.strokeStyle = result ? 'rgba(255,160,40,.5)' : 'rgba(255,214,110,.62)'; g.lineWidth = line + Math.max(7, size * 0.07);
      g.shadowColor = result ? 'rgba(255,140,20,1)' : 'rgba(255,190,60,1)'; g.shadowBlur = Math.max(22, size * 0.32) * k;
      trace(g, q.p, true);
    });
  }
  for (const q of inks) one(g, q, () => {
    g.strokeStyle = INK; g.lineWidth = line;
    if (!glow) { g.shadowColor = 'rgba(22,10,36,.8)'; g.shadowBlur = Math.max(10, size * 0.16) * k; g.shadowOffsetY = Math.max(3, size * 0.04) * k; }
    trace(g, q.p, true);
  });
  for (const q of inks) one(g, q, () => { g.fillStyle = q.col; trace(g, q.p, false); });
}

export function drawFormula(env: Env, c: Cap, id: string) {
  const { g, k, f, A, L } = env;
  const ex = exit(f, c.f1);
  if (!ex) return;
  const rows = layout(c, id, env.caps);
  const breathe = Math.sin(2 * Math.PI * loopPh(env) * Math.max(1, Math.round(L / 120)));
  g.globalAlpha *= ex.a;
  g.translate(0, ex.dy);

  // a soft dusk behind the writing, so that it reads against a bright sky
  for (const r of rows) {
    const a = smooth(0, 14, f - r.row.f + 4);
    if (a > 0) scrim(env, r.x, r.y - r.box.asc, r.box.w, r.box.asc + r.box.desc, (c.glow ? 0.4 : 0.26) * a * ex.a);
  }

  for (const r of rows) {
    const { row, box, size } = r;
    if (f < row.f) continue;
    const result = row.style === 'result';
    const cx = r.x + box.w / 2, cy = r.y + (box.desc - box.asc) / 2;

    // the pulse on which the hall acts: two frames up, about twelve down, peak exactly every `pulse` frames counted from A
    let beat = 0, since = 99;
    if (row.pulse) {
      const d = mod(f - A, row.pulse), peak = f - d, next = peak + row.pulse;
      if (d < 12 && peak >= r.end) { beat = (1 - d / 12) ** 2; since = d; }
      if (d > row.pulse - 2 && next >= r.end) beat = Math.max(beat, (d - (row.pulse - 2)) / 2);
    }

    // the result lands with a small push when its last sign is down
    let s = 1 + 0.06 * beat;
    if (result) {
      const t = f - r.end + 6;
      if (t > 0 && t < 14) s *= 1 + 0.09 * Math.sin((Math.PI * t) / 14) * (1 - t / 20);
      const a = smooth(-4, 8, t);
      bloom(g, cx, cy, box.w * 0.85 * (1 + 0.1 * beat), (box.asc + box.desc) * 1.05, '255,150,40', a * (0.2 + 0.03 * breathe + 0.26 * beat + (t < 20 && t > 0 ? 0.18 * Math.sin((Math.PI * t) / 20) : 0)));
    } else if (c.glow) bloom(g, cx, cy, box.w * 0.66, (box.asc + box.desc) * 0.9, '255,170,70', 0.1 * smooth(0, 30, f - row.f) * (1 + 0.14 * breathe));

    const flashAt = row.flash?.[0] ?? 1e9, ft = f - flashAt;
    const flashSet = new Set(r.flash);
    const fx = r.flash.length ? (box.prims[r.flash[0]].x0 + box.prims[r.flash[r.flash.length - 1]].x1) / 2 : 0;
    const fy = -size * 0.3;
    const inks: Ink[] = [];
    let writing = false;
    box.prims.forEach((p, j) => {
      const u = prog(f, r.t0[j], r.dur[j]);
      if (u <= 0) return;
      let col = result ? AMBER : CREAM, ps = 1, pcx = (p.x0 + p.x1) / 2, pcy = (p.y0 + p.y1) / 2;
      if (u < 1) writing = true;
      if (row.step === 'symbols') {
        // each sign lights amber for a moment as it lands
        const lit = 1 - smooth(r.dur[j] + 2, r.dur[j] + 16, f - r.t0[j]);
        if (lit > 0) { col = mix(col, AMBER, lit); ps = 1 + 0.1 * lit * Math.sin(Math.PI * prog(f, r.t0[j], r.dur[j] + 8)); if (!p.along) writing = true; }
      }
      if (ft >= 0 && flashSet.has(j)) {
        col = mix(col, AMBER, ft / 3);
        if (ft < 16) { ps = 1 + 0.11 * Math.sin((Math.PI * ft) / 16); pcx = fx; pcy = fy; writing = true; }
      }
      inks.push({ p, u, col, s: ps, cx: pcx, cy: pcy });
    });
    if (ft >= 0 && r.flash.length) bloom(g, r.x + fx, r.y + fy, size * 1.6, size * 0.95, '255,160,40', 0.5 * (ft < 4 ? ft / 4 : 1 - 0.6 * smooth(4, 30, ft)));

    const pad = 90, w = box.w + pad * 2, h = box.asc + box.desc + pad * 2;
    let sp: Sprite;
    const paint = (sg: G) => paintRow(sg, k, inks, size, !!c.glow, result);
    if (!writing && inks.length === box.prims.length) {
      sp = sprite(`row ${id} ${row.f} ${row.tex} ${size} ${ft >= 0}`, k, w, h, pad, pad + box.asc, paint);
    } else {
      const el = document.createElement('canvas');
      el.width = Math.ceil(w * k); el.height = Math.ceil(h * k);
      const sg = el.getContext('2d')!;
      sg.setTransform(k, 0, 0, k, pad * k, (pad + box.asc) * k);
      paint(sg);
      sp = { key: '', c: el, ax: pad, ay: pad + box.asc, w: el.width / k, h: el.height / k };
    }
    // scaled about the middle of the row
    const px = cx + (r.x - cx) * s, py = cy + (r.y - cy) * s;
    put(env, sp, px, py, { s });
    if (beat > 0) put(env, sp, px, py, { s, a: 0.34 * beat, add: true });

    // the ring of light opening from the pulse
    if (since < 12) {
      const u = outCubic(since / 12), a = (1 - since / 12) ** 1.4;
      const rx = box.w * 0.72 + 36 + 90 * u, ry = (box.asc + box.desc) * 0.72 + 16 + 48 * u;
      g.save(); g.globalCompositeOperation = 'lighter';
      g.strokeStyle = `rgba(255,196,80,${0.9 * a})`; g.lineWidth = 3 + 7 * (1 - u);
      g.shadowColor = 'rgba(255,160,40,.9)'; g.shadowBlur = 24 * k;
      g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.stroke();
      g.restore();
    }

    // sparks where the pen is
    if (c.glow || row.step === 'symbols') {
      for (let j = 0; j < box.prims.length; j++) {
        const p = box.prims[j];
        if (p.along) continue;
        for (let n = 0; n < (c.glow ? 5 : 2); n++) {
          const born = r.t0[j] + r.dur[j] * hash(j * 13 + n, 2), t = f - born, life = 10 + 10 * hash(j * 7 + n, 3);
          if (t < 0 || t > life) continue;
          const u = t / life;
          const sx = r.x + p.x0 + (p.x1 - p.x0) * clamp((born - r.t0[j]) / r.dur[j]) + (hash(j + n * 31, 4) - 0.5) * 2.6 * t;
          const sy = r.y + p.y0 + (p.y1 - p.y0) * hash(j + n * 17, 5) - 1.6 * t + 0.05 * t * t;
          twinkle(g, sx, sy, (c.glow ? 11 : 7) * (0.5 + hash(n, j)) * (1 - u), (1 - u) * 0.95);
        }
      }
    }
  }
}
