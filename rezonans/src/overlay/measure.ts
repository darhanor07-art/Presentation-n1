// `measure`: a thin dimension line that draws itself from the top down, its value beside the middle (or `lab` of the way down).
import { CREAM, Cap, Env, INK, exit, font, ink, measure, outCubic, prog } from './util';
import { fobAmp } from './fob';

export function drawMeasure(env: Env, c: Cap) {
  const { g, k, f, proj } = env;
  const ex = exit(f, c.f1);
  if (!ex) return;
  let a: [number, number], b: [number, number], side = 1, off = 0;
  if (c.at0) {
    const p = proj.point(c.at0), q = proj.point(c.at1!);
    if (!p || !q) return;
    a = p; b = q; side = c.side ?? 1; off = 46;
  } else {
    a = [c.x!, Math.max(8, c.y0!)]; b = [c.x!, c.y1!];
    off = 70;
    // beside a swinging fob the line stands clear of its widest reach
    const fob = env.caps.find((q) => q.kind === 'fob' && q.x === c.x);
    if (fob) off = Math.max(off, Math.round(fob.size! * 0.34 + fob.len! * Math.sin(fobAmp(1e4)) + 34));
  }
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
  if (d < 4) return;
  // the normal: +x for a line that runs down
  const nx = (dy / d) * side, ny = (-dx / d) * side;
  const p0 = [a[0] + nx * off, a[1] + ny * off], p1 = [b[0] + nx * off, b[1] + ny * off];
  const u = outCubic(prog(f, c.f0, 16)), ux = dx / d, uy = dy / d;
  g.globalAlpha *= ex.a;
  g.translate(0, ex.dy);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const path = () => {
    g.beginPath();
    g.moveTo(p0[0], p0[1]); g.lineTo(p0[0] + dx * u, p0[1] + dy * u);
    // ticks, arrow heads and faint witness strokes toward the measured points
    for (const [pt, s, at, src] of [[p0, 1, 0, a], [p1, -1, 0.98, b]] as const) {
      if (u < at) continue;
      g.moveTo(pt[0] - nx * 15, pt[1] - ny * 15); g.lineTo(pt[0] + nx * 15, pt[1] + ny * 15);
      g.moveTo(pt[0] + (ux * 19 - nx * 8) * s, pt[1] + (uy * 19 - ny * 8) * s); g.lineTo(pt[0], pt[1]); g.lineTo(pt[0] + (ux * 19 + nx * 8) * s, pt[1] + (uy * 19 + ny * 8) * s);
      if (c.at0) { g.moveTo(src[0] + nx * 8, src[1] + ny * 8); g.lineTo(pt[0] - nx * 15, pt[1] - ny * 15); }
    }
  };
  g.save();
  g.shadowColor = 'rgba(22,10,36,.8)'; g.shadowBlur = 8 * k;
  path(); g.strokeStyle = INK; g.lineWidth = 7.5; g.stroke();
  g.restore();
  path(); g.strokeStyle = CREAM; g.lineWidth = 3.2; g.stroke();
  const t = outCubic(prog(f, c.f0 + 10, 10));
  if (t <= 0) return;
  const size = 58, fnt = font('Inter', 800, size), w = measure(fnt, c.text!);
  const v = c.lab ?? 0.5, mx = p0[0] + (p1[0] - p0[0]) * v + nx * 26, my = p0[1] + (p1[1] - p0[1]) * v + ny * 26;
  g.globalAlpha *= t; g.font = fnt;
  ink(g, k, c.text!, (nx >= 0 ? mx : mx - w) + (1 - t) * -14 * Math.sign(nx || 1), my + size * 0.36, CREAM, size);
}
