// The key fob of a door intercom: a blue drop-shaped tag on a split ring and a thin light thread. Drawn as vectors every
// frame, so that `fob` and the first picture of `fobGrow` are the same pixels.
import { Cap, Env, G, OUT, canvas, clamp, inOut, lerp, loopPh, mix, mod, prog, smooth } from './util';

export interface FobPose { px: number; len: number; theta: number; size: number; grow?: number }
const DEG = Math.PI / 180;

/** amplitude of the swing: livelier just after the drop, then the same for ever */
export const fobAmp = (t: number) => (4.2 + 1.8 * (1 - smooth(40, 220, t))) * DEG;

/** the swing at frame f of its slide; `rel` = frames from the loop's start (a turning point falls on every A + n * period) */
export function fobTheta(rel: number, t: number, period: number): number {
  return fobAmp(t) * Math.cos((2 * Math.PI * mod(rel, period)) / period) * smooth(10, 24, t);
}

/** pose of the `fob` caption at the first frame of its loop: what the next slide starts from */
export function fobAtLoopStart(c: { x: number; len: number; size: number; period?: number }): FobPose {
  return { px: c.x, len: c.len, size: c.size, theta: fobTheta(0, 1e4, c.period ?? 30) };
}

/** the drop: a sharp eyelet end at the top, a full round bottom; s = its height, centre at (0,0) */
function dropPath(g: G, s: number) {
  g.beginPath();
  g.moveTo(0, -0.5 * s);
  g.bezierCurveTo(0.14 * s, -0.5 * s, 0.17 * s, -0.33 * s, 0.24 * s, -0.17 * s);
  g.bezierCurveTo(0.31 * s, -0.02 * s, 0.34 * s, 0.06 * s, 0.34 * s, 0.16 * s);
  g.bezierCurveTo(0.34 * s, 0.35 * s, 0.19 * s, 0.5 * s, 0, 0.5 * s);
  g.bezierCurveTo(-0.19 * s, 0.5 * s, -0.34 * s, 0.35 * s, -0.34 * s, 0.16 * s);
  g.bezierCurveTo(-0.34 * s, 0.06 * s, -0.31 * s, -0.02 * s, -0.24 * s, -0.17 * s);
  g.bezierCurveTo(-0.17 * s, -0.33 * s, -0.14 * s, -0.5 * s, 0, -0.5 * s);
  g.closePath();
}

function tag(g: G, k: number, s: number) {
  const line = Math.max(4, s * 0.028);
  // soft shadow on the air behind it
  g.save();
  g.shadowColor = 'rgba(20,8,40,.55)'; g.shadowBlur = s * 0.14 * k; g.shadowOffsetX = s * 0.1 * k; g.shadowOffsetY = s * 0.13 * k;
  dropPath(g, s); g.fillStyle = '#2F6FB5'; g.fill();
  g.restore();
  g.save();
  dropPath(g, s); g.clip();
  const body = g.createRadialGradient(-0.12 * s, -0.05 * s, 0.02 * s, 0.02 * s, 0.1 * s, 0.56 * s);
  body.addColorStop(0, '#63A8EA'); body.addColorStop(0.45, '#2F6FB5'); body.addColorStop(1, '#1D4279');
  g.fillStyle = body; g.fillRect(-s, -s, 2 * s, 2 * s);
  // violet side shade, like the figures
  g.fillStyle = 'rgba(52,30,110,.4)';
  g.beginPath(); g.ellipse(0.36 * s, 0.14 * s, 0.17 * s, 0.46 * s, 0.16, 0, 7); g.fill();
  // warm light bounced up from below
  g.strokeStyle = 'rgba(150,210,255,.5)'; g.lineWidth = 0.028 * s; g.lineCap = 'round';
  g.beginPath(); g.arc(0, 0.16 * s, 0.29 * s, 0.25 * Math.PI, 0.72 * Math.PI); g.stroke();
  g.restore();
  // the round pressed centre
  const cy = 0.17 * s, r = 0.19 * s;
  const pit = g.createLinearGradient(-r, cy - r, r, cy + r);
  pit.addColorStop(0, '#1C4680'); pit.addColorStop(0.55, '#2C69AD'); pit.addColorStop(1, '#5A9BDD');
  g.fillStyle = pit; g.beginPath(); g.arc(0, cy, r, 0, 7); g.fill();
  g.lineWidth = 0.018 * s; g.strokeStyle = 'rgba(14,30,70,.75)';
  g.beginPath(); g.arc(0, cy, r, 0.8 * Math.PI, 1.75 * Math.PI); g.stroke();
  g.strokeStyle = 'rgba(175,218,255,.85)';
  g.beginPath(); g.arc(0, cy, r, -0.15 * Math.PI, 0.65 * Math.PI); g.stroke();
  // gloss
  g.fillStyle = 'rgba(255,255,255,.75)';
  g.beginPath(); g.ellipse(-0.205 * s, 0.03 * s, 0.038 * s, 0.11 * s, 0.42, 0, 7); g.fill();
  g.beginPath(); g.arc(-0.215 * s, 0.2 * s, 0.022 * s, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.4)';
  g.beginPath(); g.ellipse(-0.04 * s, cy - 0.09 * s, 0.07 * s, 0.026 * s, -0.4, 0, 7); g.fill();
  // contour
  g.lineWidth = line; g.strokeStyle = OUT; g.lineJoin = 'round';
  dropPath(g, s); g.stroke();
  // metal eyelet
  const ey = -0.335 * s;
  const metal = g.createLinearGradient(-0.07 * s, ey - 0.07 * s, 0.07 * s, ey + 0.07 * s);
  metal.addColorStop(0, '#FFFFFF'); metal.addColorStop(0.45, '#B9BFD0'); metal.addColorStop(1, '#6E6C88');
  g.fillStyle = metal; g.strokeStyle = OUT; g.lineWidth = line * 0.6;
  g.beginPath(); g.arc(0, ey, 0.072 * s, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#1A1030'; g.beginPath(); g.arc(0, ey, 0.032 * s, 0, 7); g.fill();
}

/** the small split ring through the eyelet; it is seen a little from the side */
function ring(g: G, s: number) {
  const cy = -0.455 * s, rx = 0.085 * s, ry = 0.122 * s;
  g.lineCap = 'round';
  const turn = (col: string, w: number, a0 = 0, a1 = 7, dy = 0) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(0, cy + dy, rx, ry, 0.08, a0, a1); g.stroke(); };
  turn(OUT, 0.052 * s);
  turn('#BFC4D6', 0.028 * s);
  turn('#FFFFFF', 0.011 * s, 2.7, 4.6);
  turn('#77738F', 0.011 * s, -0.2, 1.3, 0.008 * s);
}

export function drawFobAt(g: G, k: number, p: FobPose) {
  const { px, len, theta, size: s } = p, grow = p.grow ?? 0;
  g.save();
  g.translate(px, 0); g.rotate(-theta);
  // the thread, which on its way to the yard thickens into a rope
  const end = len - 0.57 * s, top = -40;
  if (end > top) {
    const w = lerp(2.4, 9, grow), col = mix('#F4EBDD', '#C9A36A', grow);
    g.lineCap = 'round';
    for (const [c, lw] of [['rgba(22,12,36,.6)', w + 2.6], [col, w]] as const) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(0, top); g.lineTo(0, end); g.stroke(); }
    if (grow > 0.05) {
      g.strokeStyle = `rgba(70,40,20,${0.6 * grow})`; g.lineWidth = 2;
      for (let y = end; y > top; y -= 13) { g.beginPath(); g.moveTo(-w / 2, y); g.lineTo(w / 2, y - 7); g.stroke(); }
    }
    // the knot on the ring
    g.fillStyle = OUT; g.beginPath(); g.ellipse(0, end + 0.008 * s, 0.026 * s, 0.038 * s, 0, 0, 7); g.fill();
    g.fillStyle = col; g.beginPath(); g.ellipse(0, end + 0.008 * s, 0.015 * s, 0.027 * s, 0, 0, 7); g.fill();
  }
  g.translate(0, len);
  tag(g, k, s);
  ring(g, s);
  g.restore();
}

export function drawFob(env: Env, c: Cap) {
  const { g, k, f } = env;
  const t = f - c.f0, period = c.period ?? 30, size = c.size!, len = c.len!;
  // falls from above, the thread takes the weight, gives once and recovers
  const fall = prog(t, 0, 13), after = t - 13;
  const l = lerp(-size, len, fall * fall) + (after > 0 ? 34 * Math.exp(-after / 7) * Math.sin(Math.min(after, 60) * 0.42) * (1 - smooth(30, 50, after)) : 0);
  drawFobAt(g, k, { px: c.x!, len: l, size, theta: fobTheta(f - env.A, t, period) });
}

export function drawFobGrow(env: Env, c: Cap) {
  const { g, k, f } = env;
  const t = prog(f, c.f0, c.f1! - c.f0), u = inOut(t);
  const a = 1 - smooth(0.6, 1, t);
  if (a <= 0.004) return;
  const start = fobAtLoopStart({ x: c.x!, len: c.len!, size: c.size! });
  const to = (c.to ? env.proj.point(c.to) : null) ?? [815, 560];
  const size = lerp(start.size, 400, u);
  const pose: FobPose = { px: lerp(start.px, to[0], u), len: lerp(start.len, to[1], u), size, theta: start.theta * (1 - clamp(u * 1.6)), grow: smooth(0, 0.7, u) };
  if (a >= 0.999) { drawFobAt(g, k, pose); return; }
  // faded as one picture, so that ring, eyelet and tag do not show through each other
  const [layer, lg] = canvas(g.canvas.width, g.canvas.height);
  lg.setTransform(g.getTransform());
  drawFobAt(lg, k, pose);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha *= a; g.drawImage(layer, 0, 0);
}
