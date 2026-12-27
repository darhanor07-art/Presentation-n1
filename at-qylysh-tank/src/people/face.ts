// The face kit everybody shares: head shape, ears, eyes, brows, nose, mouths and every expression. Painted around the head centre
// (x right, y DOWN, card units). A person = this kit with a FaceStyle, plus his own hair, hat and beard. Flat paint, warm near-black ink, one soft shade.
import type { FaceName, PersonSpec } from '../types';

export type G = CanvasRenderingContext2D;
export type P = [number, number];

export const INK = '#160C0E', SKIN = '#F9E6D2', SHADE = '#E5C8C2';
export const EYE = '#1A0E10', MOUTH = '#6A1F2A', TONGUE = '#E46F74', NOSE = '#C4856F';
export const OUT = 7.5;                                   // head contour, units

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** how one person's face differs from the hero's */
export interface FaceStyle {
  path?: (turn: number) => Path2D;      // the shape of the head (default facePath)
  brow?: string; browW?: number; arch?: number;     // colour, thickness and curve of the brows
  eye?: number; eyeX?: number; eyeY?: number;   // eye size, wider set, lower set (children: 1.2, 0, 4)
  cheek?: number;                       // extra rosy cheeks 0..1
  noEars?: boolean;                     // ears hidden by hair or a hat
  mole?: boolean;
  level?: boolean;                      // 'calm' and 'shut' with a perfectly straight mouth
  /** painted on the skin before the features: stubble, shadows under the eyes, freckles, a graze */
  skin?: (g: G) => void;
  /** over eyes and mouth, under the hair: a moustache, a beard, whiskers. It slides across the face with the turn; `mouth` says which mouth is below */
  beard?: (g: G, face: FaceName) => void;
  /** hair, hat and anything else in front of the face; the canvas is NOT shifted by the turn: use turn yourself */
  front?: (g: G) => void;
}

// ------------------------------------------------------------------ head shape and ears
/** the hero's rounded square; the default head shape */
export function facePath(turn: number): Path2D {
  const p = new Path2D(), t = turn * 5;
  p.moveTo(0, -69);
  p.bezierCurveTo(44, -69, 72, -46, 73 + t * 0.3, -12);
  p.bezierCurveTo(74 + t * 0.4, 8, 77 + t, 24, 75 + t, 40);
  p.bezierCurveTo(73 + t, 59, 60 + t, 71, 38 + t * 1.3, 76);
  p.bezierCurveTo(24 + t * 1.8, 79.5, 12 + t * 2, 80, 0 + t * 2, 80);
  p.bezierCurveTo(-12 + t * 2, 80, -24 + t * 1.8, 79.5, -38 + t * 1.3, 76);
  p.bezierCurveTo(-60 + t, 71, -73 + t, 59, -75 + t, 40);
  p.bezierCurveTo(-77 + t, 24, -74 + t * 0.4, 8, -73 + t * 0.3, -12);
  p.bezierCurveTo(-72, -46, -44, -69, 0, -69);
  p.closePath();
  return p;
}
export function ear(g: G, side: 1 | -1, turn: number, k = 1) {
  const far = Math.max(0, turn * side), near = Math.max(0, -turn * side);
  if (far > 0.85) return;
  g.save();
  g.translate(side * (78 - near * 17 - far * 20), 11);
  g.scale(side * (1 - far * 0.4) * k, k);
  const p = new Path2D();
  p.moveTo(-6, -17);
  p.bezierCurveTo(8, -26, 19, -14, 16, 1);
  p.bezierCurveTo(14, 13, 8, 23, -1, 20);
  p.bezierCurveTo(-8, 17, -9, -10, -6, -17);
  g.strokeStyle = INK; g.lineWidth = 11; g.stroke(p);
  g.fillStyle = '#F5DAC6'; g.fill(p);
  g.strokeStyle = NOSE; g.lineWidth = 3.6;
  g.beginPath(); g.moveTo(1, -10); g.bezierCurveTo(11, -13, 12, 1, 5, 7); g.quadraticCurveTo(2, 10, 4, 12); g.stroke();
  g.restore();
}
export function faceShade(g: G, face: Path2D, side: 1 | -1) {
  g.save();
  g.clip(face);
  const m = g.getTransform(), px = Math.hypot(m.a, m.b);
  const p = new Path2D();
  p.rect(-105, -95, 210, 200);
  const inner = new Path2D();
  inner.addPath(face, new DOMMatrix([0.985, 0, 0, 0.97, -13 * side, -9]));
  p.addPath(inner);
  g.filter = `blur(${(3.2 * px).toFixed(2)}px)`;
  g.fillStyle = SHADE; g.fill(p, 'evenodd');
  g.restore();
}

export function cheek(g: G, x: number, y: number, r: number, a: number) {
  g.save();
  g.translate(x, y); g.scale(1, 0.68);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
  gr.addColorStop(0, `rgba(242,128,122,${a})`); gr.addColorStop(0.55, `rgba(242,128,122,${a * 0.6})`); gr.addColorStop(1, 'rgba(242,128,122,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  g.restore();
}

// ------------------------------------------------------------------ features
type EyeKind = 'open' | 'oval' | 'arc' | 'shut' | 'squeeze' | 'round' | 'wide';
type MouthKind = FaceName;
interface Look {
  eye: EyeKind; lid?: number; size?: number; look?: P; low?: number;   // lid 0..1, low = cheek pushing the lower lid up
  by?: number; in?: number; arch?: number;                             // brows: lower(+)/raise(-), inner end up(+), arch
  blush?: number;
}
const FACES: Partial<Record<FaceName, Look>> = {
  calm: { eye: 'open', lid: 0.02, by: -3, arch: 2.5 },
  smile: { eye: 'open', lid: 0.02, low: 0.5, by: -4.5, arch: 3, blush: 0.14 },
  grin: { eye: 'open', lid: 0.04, low: 0.45, by: -4, arch: 2, blush: 0.08 },
  laugh: { eye: 'arc', by: -7, arch: 3, blush: 0.12 },
  joy: { eye: 'oval', size: 1.12, by: -9, arch: 4, blush: 0.1 },
  sigh: { eye: 'open', lid: 0.45, look: [0, -0.9], by: -3, in: 9 },
  tired: { eye: 'open', lid: 0.55, look: [0, -0.2], by: 2, in: 3 },
  notbad: { eye: 'open', lid: 0.22, look: [0.85, 0.85], by: -9, arch: 2 },
  scrunch: { eye: 'squeeze', by: 4, in: -5 },
  proud: { eye: 'arc', by: -5, arch: 1, blush: 0.08 },
  focus: { eye: 'open', lid: 0.2, by: 4, in: -6 },
  startled: { eye: 'round', by: -13, arch: 5 },
  sleepy: { eye: 'open', lid: 0.72, low: 0.3, by: -2, in: 2, blush: 0.04 },
  yawn: { eye: 'shut', by: -8, in: 5, arch: 2 },
  hopeful: { eye: 'oval', size: 1, look: [0, 0.3], by: -7, in: 12 },
  effort: { eye: 'squeeze', by: 5, in: -8, blush: 0.15 },
  think: { eye: 'open', lid: 0.08, look: [-0.7, 1], by: -4, in: -1 },
  pant: { eye: 'open', lid: 0.28, by: -8, in: 10, blush: 0.18 },
  panic: { eye: 'round', size: 1.18, by: -14, in: 13, arch: 2 },
  angry: { eye: 'open', lid: 0.3, by: 7, in: -13, blush: 0.55 },
  stunned: { eye: 'round', size: 1.06, by: -3, in: 5, arch: 1 },
  content: { eye: 'shut', by: -6, arch: 3, blush: 0.14 },
  shout: { eye: 'oval', size: 1, look: [0, 0.25], by: -8, in: 5, arch: 2, blush: 0.08 },
  wonder: { eye: 'oval', size: 1.22, look: [0, 0.6], by: -12, arch: 5, blush: 0.12 },
  grim: { eye: 'open', lid: 0.24, by: 4.5, in: -6 },
  dread: { eye: 'wide', by: -9, in: 12, arch: 1.5 },
  resolve: { eye: 'open', lid: 0.14, by: 4.5, in: -9 },
  sorrow: { eye: 'open', lid: 0.34, look: [0, -0.4], by: -3, in: 14 },
  cry: { eye: 'open', lid: 0.12, by: 6, in: -13, arch: 1, blush: 0.2 },
  tender: { eye: 'open', lid: 0.34, low: 0.3, look: [0, -0.25], by: -5, in: 5, arch: 3, blush: 0.08 },
  shut: { eye: 'shut', by: -3, in: 3, arch: 2.5 },
};
const EYE_Y = -1.5, EYE_X = 31;

export function stroke(g: G, col: string, w: number, draw: () => void) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); draw(); g.stroke(); }

function brow(g: G, side: 1 | -1, f: Look, extra: number, name: FaceName, st: FaceStyle) {
  const col = st.brow ?? '#231413', wk = st.browW ?? 1;
  const one = name === 'think' && side === 1 ? -6 : 0;
  const y = -20 + (f.by ?? 0) * 0.85 - extra + one, inner = f.in ?? 0, arch = (f.arch ?? 0) * 0.8 * (st.arch ?? 1);
  g.save(); g.translate(side * EYE_X, y); g.scale(side, wk);      // x: -18 inner .. +19 outer
  const yi = 1.4 - inner * 0.8, yo = -0.4 + inner * 0.2;
  g.beginPath();
  g.moveTo(-18, yi - 4);
  g.bezierCurveTo(-7, yi - 5.6 - arch, 7, yo - 5.8 - arch, 20, yo - 1);
  g.quadraticCurveTo(21.5, yo + 1.8, 17, yo + 2);
  g.bezierCurveTo(6, yo + 2.2 - arch * 0.7, -6, yi + 3.6 - arch * 0.7, -16, yi + 5);
  g.quadraticCurveTo(-21, yi + 3.4, -18, yi - 4);
  g.fillStyle = col; g.fill();
  g.strokeStyle = col; g.lineWidth = 1.8; g.stroke();
  g.restore();
}

export const dot = (g: G, col: string, x: number, y: number, r: number) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };

function eye(g: G, side: 1 | -1, f: Look, blink: number, look: P, st: FaceStyle, name: FaceName) {
  const K = st.eye ?? 1;
  g.save(); g.translate(side * (EYE_X + (st.eyeX ?? 0)), EYE_Y + (st.eyeY ?? 0)); g.scale(side * K, K);      // local x+ = outer corner
  const sz = f.size ?? 1, lx = look[0] * side, ly = -look[1];
  const shutLine = () => stroke(g, EYE, 4.8, () => { g.moveTo(-10.5, 0); g.quadraticCurveTo(0, 5, 10.5, 0); });
  if (f.eye === 'arc') {
    stroke(g, EYE, 5.4, () => { g.moveTo(-11, 3); g.quadraticCurveTo(0, -10, 11, 3); });
  } else if (f.eye === 'shut') {
    stroke(g, EYE, 5, () => { g.moveTo(-11, -1); g.quadraticCurveTo(0, 7, 11, -1); });
  } else if (f.eye === 'wide') {
    if (blink > 0.85) shutLine();
    else {
      const k = 1 - blink;
      const al = new Path2D(); al.moveTo(-12.5, 0.5); al.bezierCurveTo(-9, -13 * k, 9, -13 * k, 12.5, -0.5); al.bezierCurveTo(9, 12.5 * k, -9, 12.5 * k, -12.5, 0.5);
      g.fillStyle = '#FFFDF9'; g.fill(al);
      g.save(); g.clip(al); dot(g, EYE, lx * 4, ly * 3 + 0.4, 7.4); g.restore();
      dot(g, '#fff', lx * 4 - 2.6 * side, ly * 3 - 2.6, 2.2); dot(g, '#fff', lx * 4 + 2.4 * side, ly * 3 + 3, 1);
      g.strokeStyle = EYE; g.lineWidth = 1.8; g.stroke(al);
      stroke(g, EYE, 4.6, () => { g.moveTo(-13.2, 0.2); g.bezierCurveTo(-9, -13.6 * k, 9, -13.6 * k, 13.2, -1.2); });
      stroke(g, NOSE, 2.2, () => { g.moveTo(-8, -15); g.quadraticCurveTo(0, -18.5, 10, -15); });
    }
  } else if (f.eye === 'squeeze') {
    stroke(g, EYE, 6.2, () => { g.moveTo(-12, 3); g.quadraticCurveTo(-1, -5, 12, 0); });
    stroke(g, NOSE, 3, () => { g.moveTo(-9, -9); g.quadraticCurveTo(1, -13, 11, -10); g.moveTo(-8, 9); g.quadraticCurveTo(1, 12, 10, 9); });
  } else if (f.eye === 'round') {
    if (blink > 0.6) shutLine();
    else {
      g.beginPath(); g.ellipse(0, 0, 12 * sz, 12.5 * sz * (1 - blink * 0.7), 0, 0, Math.PI * 2);
      g.fillStyle = '#FFFFFF'; g.fill(); g.strokeStyle = EYE; g.lineWidth = 4.2; g.stroke();
      dot(g, EYE, lx * 4, ly * 4, name === 'panic' ? 3.4 : name === 'stunned' ? 3.7 : 4.4);
      dot(g, '#fff', lx * 4 - 1.5 * side, ly * 4 - 1.6, 1.4);
    }
  } else if (f.eye === 'oval') {
    if (blink > 0.9) shutLine();
    else {
      const k = 1 - blink;
      g.fillStyle = EYE; g.beginPath(); g.ellipse(lx * 2, ly * 2, 7.6 * sz, 10 * sz * k, 0, 0, Math.PI * 2); g.fill();
      if (k > 0.45) dot(g, '#fff', lx * 2 - 2.6 * side, ly * 2 - 3.6 * sz * k, 2.6);
    }
  } else {
    const k = clamp((f.lid ?? 0) + (1 - (f.lid ?? 0)) * blink), low = f.low ?? 0;
    if (k > 0.93) shutLine();
    else {
      // a flat-topped half oval under a straight lid line
      const top = -5.5, depth = 14.2 - low * 6, lid = top + k * depth * 0.82;
      const al = new Path2D();
      const bow = low > 0.25 ? 4.5 : 0;                      // smiling eyes: the lid line arches
      al.moveTo(-11, top); al.quadraticCurveTo(0, top - bow, 11, top);
      al.bezierCurveTo(11, top + depth * 1.32, -11, top + depth * 1.32, -11, top);
      const glance = Math.abs(look[0]) + Math.abs(look[1]) > 0.45;
      g.save();
      g.beginPath(); g.moveTo(-20, lid); g.lineTo(-11, lid); g.quadraticCurveTo(0, lid - bow, 11, lid); g.lineTo(20, lid); g.lineTo(20, 30); g.lineTo(-20, 30); g.closePath(); g.clip();
      if (glance) {
        g.fillStyle = '#FFFFFF'; g.fill(al);
        g.save(); g.clip(al); dot(g, EYE, lx * 5, lid + 4 + ly * 2.5, 6.6); g.restore();
        g.strokeStyle = EYE; g.lineWidth = 2; g.stroke(al);
      } else { g.fillStyle = EYE; g.fill(al); g.strokeStyle = EYE; g.lineWidth = 1.6; g.stroke(al); }
      dot(g, '#fff', (glance ? lx * 5 : 0) - 3 * side, lid + 3.4, k > 0.5 ? 1.7 : 2.3);
      g.restore();
      stroke(g, EYE, 3.8, () => { g.moveTo(-11.8, lid + (bow ? 0.4 : 0)); g.quadraticCurveTo(0, lid - bow - 0.3, 11.8, lid - 0.6); });
      if (low > 0.25) stroke(g, NOSE, 2.8, () => { g.moveTo(-9, top + depth + 4.5); g.quadraticCurveTo(0, top + depth + 0.5, 10, top + depth + 3); });   // the cheek pushing up
      else if (k > 0.4) stroke(g, NOSE, 2.2, () => { g.moveTo(-7, 12); g.quadraticCurveTo(0, 14, 8, 11); });
    }
  }
  g.restore();
}

function nose(g: G, name: FaceName) {
  stroke(g, NOSE, 4, () => { g.moveTo(2, 15); g.bezierCurveTo(4, 21, 10, 25, 6, 28); g.quadraticCurveTo(2, 30.5, -4, 28.5); });
  if (name === 'scrunch' || name === 'effort') {
    stroke(g, NOSE, 2.8, () => { g.moveTo(-9, 7); g.quadraticCurveTo(-4, 11, -8, 15); g.moveTo(-5, 1); g.quadraticCurveTo(0, -1, 5, 1); });
  }
}

function open(g: G, p: Path2D, opts: { teeth?: number; tongue?: P }) {
  g.strokeStyle = INK; g.lineWidth = 8.5; g.stroke(p);
  g.fillStyle = MOUTH; g.fill(p);
  g.save(); g.clip(p);
  if (opts.tongue) { g.fillStyle = TONGUE; g.beginPath(); g.ellipse(0, opts.tongue[1], opts.tongue[0], opts.tongue[0] * 0.55, 0, 0, Math.PI * 2); g.fill(); }
  if (opts.teeth !== undefined) { g.fillStyle = '#FFFDF8'; g.beginPath(); g.moveTo(-50, -30); g.lineTo(50, -30); g.lineTo(50, opts.teeth); g.quadraticCurveTo(0, opts.teeth + 4, -50, opts.teeth); g.closePath(); g.fill(); }
  g.restore();
}

function mouth(g: G, name: MouthKind) {
  g.save(); g.translate(0, 49);
  switch (name) {
    case 'calm':
      stroke(g, INK, 4.6, () => { g.moveTo(-17, -0.5); g.bezierCurveTo(-7, 3, 7, 3, 17, -1); });
      break;
    case 'smile':
      stroke(g, INK, 5, () => { g.moveTo(-25, -4); g.bezierCurveTo(-13, 11, 13, 11, 26, -6); });
      break;
    case 'grin': {
      const p = new Path2D(); p.moveTo(-28, -5); p.quadraticCurveTo(0, 0, 28, -6); p.bezierCurveTo(22, 21, -22, 21, -28, -5); p.closePath();
      open(g, p, { teeth: 4.5, tongue: [15, 17] });
      break;
    }
    case 'laugh': {
      const p = new Path2D(); p.moveTo(-30, -8); p.quadraticCurveTo(0, -2, 30, -8); p.bezierCurveTo(28, 31, -28, 31, -30, -8); p.closePath();
      open(g, p, { teeth: 2, tongue: [20, 21] });
      break;
    }
    case 'joy': {
      const p = new Path2D(); p.moveTo(-31, -6); p.bezierCurveTo(-12, -1, 12, -1, 31, -6); p.bezierCurveTo(23, 23, -23, 23, -31, -6); p.closePath();
      open(g, p, { teeth: 3.5, tongue: [18, 18] });
      break;
    }
    case 'sigh': {
      const p = new Path2D(); p.ellipse(13, 2, 7, 5.5, -0.25, 0, Math.PI * 2);
      open(g, p, {});
      stroke(g, INK, 3.6, () => { g.moveTo(-10, 2); g.quadraticCurveTo(-2, -1, 5, 1); });
      stroke(g, '#A99AA6', 3.2, () => { g.moveTo(28, 3); g.quadraticCurveTo(36, 1, 42, 5); g.moveTo(26, 11); g.quadraticCurveTo(32, 12, 36, 17); });
      break;
    }
    case 'tired':
      stroke(g, INK, 4.6, () => { g.moveTo(-17, 4); g.bezierCurveTo(-8, -2, 4, 4, 17, 2); });
      break;
    case 'notbad':
      stroke(g, INK, 5.2, () => { g.moveTo(-25, 5); g.bezierCurveTo(-17, -6, -8, -3, 0, -2); g.bezierCurveTo(8, -3, 17, -6, 25, 5); });
      stroke(g, INK, 3, () => { g.moveTo(-28, 3); g.lineTo(-23, 8); g.moveTo(28, 3); g.lineTo(23, 8); });
      stroke(g, NOSE, 3.4, () => { g.moveTo(-12, 15); g.quadraticCurveTo(0, 8, 12, 15); });
      break;
    case 'scrunch':
      stroke(g, INK, 5.6, () => { g.moveTo(-23, 2); g.bezierCurveTo(-14, -6, -6, 2, 0, -1); g.bezierCurveTo(6, 2, 14, -6, 23, 2); });
      stroke(g, NOSE, 3, () => { g.moveTo(-28, -4); g.quadraticCurveTo(-31, 2, -27, 8); g.moveTo(28, -4); g.quadraticCurveTo(31, 2, 27, 8); g.moveTo(-10, 13); g.quadraticCurveTo(0, 9, 10, 13); });
      break;
    case 'proud':
      stroke(g, INK, 4.8, () => { g.moveTo(-19, 0); g.bezierCurveTo(-8, 7, 10, 7, 22, -6); });
      stroke(g, NOSE, 2.8, () => { g.moveTo(23, -12); g.quadraticCurveTo(28, -8, 27, -2); });
      break;
    case 'focus':
      stroke(g, INK, 5, () => { g.moveTo(-10, 2); g.quadraticCurveTo(2, -1, 13, 2); });
      break;
    case 'startled': {
      const p = new Path2D(); p.ellipse(0, 4, 7.5, 9, 0, 0, Math.PI * 2); open(g, p, {});
      break;
    }
    case 'sleepy':
      stroke(g, INK, 4.6, () => { g.moveTo(-17, -1); g.bezierCurveTo(-7, 6, 8, 6, 18, -3); });
      break;
    case 'yawn': {
      const p = new Path2D(); p.ellipse(-1, 3, 15, 18, 0, 0, Math.PI * 2);
      open(g, p, { teeth: -9, tongue: [13, 20] });
      break;
    }
    case 'hopeful':
      stroke(g, INK, 4.6, () => { g.moveTo(-14, -1); g.bezierCurveTo(-6, 7, 6, 7, 14, -1); });
      break;
    case 'effort': {
      const p = new Path2D(); p.moveTo(-26, -4); p.quadraticCurveTo(0, -8, 26, -4); p.quadraticCurveTo(30, 5, 23, 11); p.quadraticCurveTo(0, 8, -23, 11); p.quadraticCurveTo(-30, 5, -26, -4); p.closePath();
      g.strokeStyle = INK; g.lineWidth = 9; g.stroke(p); g.fillStyle = '#FFFDF8'; g.fill(p);
      stroke(g, INK, 2.6, () => { g.moveTo(-26, 3); g.quadraticCurveTo(0, 0, 26, 3); for (const x of [-13, 0, 13]) { g.moveTo(x, -5); g.lineTo(x, 9); } });
      break;
    }
    case 'think':
      stroke(g, INK, 4.8, () => { g.moveTo(-1, 3); g.bezierCurveTo(7, 0, 14, 2, 22, -4); });
      stroke(g, NOSE, 2.8, () => { g.moveTo(26, -7); g.quadraticCurveTo(29, -3, 27, 2); });
      break;
    case 'panic': {
      const p = new Path2D(); p.moveTo(-20, 2); p.bezierCurveTo(-14, -9, 14, -9, 20, 2); p.bezierCurveTo(23, 19, 12, 23, 0, 20); p.bezierCurveTo(-12, 23, -23, 19, -20, 2); p.closePath();
      open(g, p, { teeth: -1.5, tongue: [13, 21] });
      break;
    }
    case 'angry':
      stroke(g, INK, 5.4, () => { g.moveTo(-17, 6); g.bezierCurveTo(-10, -5, 10, -5, 17, 6); });
      stroke(g, NOSE, 3, () => { g.moveTo(-10, 14); g.quadraticCurveTo(0, 9, 10, 14); });
      break;
    case 'stunned': {
      const p = new Path2D(); p.moveTo(-9, 1); p.quadraticCurveTo(0, -4, 10, 1); p.quadraticCurveTo(8, 9, 0, 8.5); p.quadraticCurveTo(-8, 9, -9, 1); p.closePath();
      open(g, p, {});
      break;
    }
    case 'content':
      stroke(g, INK, 5, () => { g.moveTo(-23, -3); g.bezierCurveTo(-12, 9, 12, 9, 24, -5); });
      stroke(g, NOSE, 2.8, () => { g.moveTo(26, -11); g.quadraticCurveTo(31, -7, 29, -1); g.moveTo(-26, -9); g.quadraticCurveTo(-31, -5, -28, 1); });
      break;
    case 'shout': {
      const p = new Path2D(); p.ellipse(0, 6, 17, 19, 0, 0, Math.PI * 2);
      open(g, p, { teeth: -5, tongue: [14, 23] });
      break;
    }
    case 'wonder': {
      const p = new Path2D(); p.ellipse(0, 3, 9, 8, 0, 0, Math.PI * 2);
      open(g, p, { tongue: [7, 11] });
      break;
    }
    case 'pant': {
      const p = new Path2D(); p.moveTo(-14, -3); p.quadraticCurveTo(0, -7, 14, -3); p.bezierCurveTo(20, 18, -20, 18, -14, -3); p.closePath();
      open(g, p, {});
      const t = new Path2D(); t.moveTo(-9, 7); t.quadraticCurveTo(0, 3, 9, 7); t.bezierCurveTo(12, 23, -12, 23, -9, 7); t.closePath();
      g.strokeStyle = INK; g.lineWidth = 5; g.stroke(t); g.fillStyle = TONGUE; g.fill(t);
      stroke(g, '#C9535E', 2.4, () => { g.moveTo(0, 8); g.lineTo(0, 16); });
      break;
    }
    case 'grim':
      stroke(g, INK, 5, () => { g.moveTo(-17, 4); g.bezierCurveTo(-10, -1, 9, -1.5, 18, 3); });
      stroke(g, NOSE, 2.8, () => { g.moveTo(-9, 11); g.quadraticCurveTo(0, 7.5, 9, 11); g.moveTo(22, -1); g.quadraticCurveTo(24, 3, 22, 8); });
      break;
    case 'dread':
      stroke(g, INK, 4.4, () => { g.moveTo(-12, 3); g.bezierCurveTo(-5, 0, 5, 0, 12, 3); });
      stroke(g, NOSE, 2.4, () => { g.moveTo(-6, 11); g.quadraticCurveTo(0, 9, 6, 11); });
      break;
    case 'resolve':
      stroke(g, INK, 5.2, () => { g.moveTo(-16, 2); g.bezierCurveTo(-6, -0.5, 7, -0.5, 17, 1); });
      stroke(g, NOSE, 2.6, () => { g.moveTo(-8, 10); g.quadraticCurveTo(0, 8, 8, 10); });
      break;
    case 'sorrow':
      stroke(g, INK, 4.4, () => { g.moveTo(-13, 6); g.bezierCurveTo(-7, -1, 6, -1, 13, 5); });
      stroke(g, NOSE, 2.4, () => { g.moveTo(-7, 13); g.quadraticCurveTo(0, 10, 7, 13); });
      break;
    case 'cry': {
      const p = new Path2D(); p.moveTo(-23, -8); p.quadraticCurveTo(0, -13, 23, -8); p.bezierCurveTo(27, 12, 15, 27, 0, 27); p.bezierCurveTo(-15, 27, -27, 12, -23, -8); p.closePath();
      open(g, p, { teeth: -2, tongue: [15, 25] });
      stroke(g, NOSE, 2.8, () => { g.moveTo(-30, -14); g.quadraticCurveTo(-34, -4, -30, 6); g.moveTo(30, -14); g.quadraticCurveTo(34, -4, 30, 6); });
      break;
    }
    case 'tender':
      stroke(g, INK, 4.6, () => { g.moveTo(-16, -1.5); g.bezierCurveTo(-8, 5.5, 8, 5.5, 16, -2); });
      break;
    case 'shut':
      stroke(g, INK, 4.4, () => { g.moveTo(-14, 1); g.bezierCurveTo(-6, 3.5, 6, 3.5, 14, 0.5); });
      break;
  }
  g.restore();
}
export function drop(g: G, x: number, y: number, k: number) {
  g.save(); g.translate(x, y); g.scale(k, k); g.rotate(0.18);
  const p = new Path2D(); p.moveTo(0, -16); p.bezierCurveTo(3, -8, 10, 0, 9, 6); p.bezierCurveTo(8, 17, -8, 17, -9, 6); p.bezierCurveTo(-10, 0, -3, -8, 0, -16); p.closePath();
  g.strokeStyle = INK; g.lineWidth = 7; g.stroke(p); g.fillStyle = '#A9DCF5'; g.fill(p);
  stroke(g, '#FFFFFF', 3, () => { g.moveTo(-4, 4); g.quadraticCurveTo(-4, 9, 0, 10); });
  g.restore();
}

/** head, ears, skin, features, then st.beard and st.front, brows last (they carry the expression) */
export function drawFace(g: G, s: PersonSpec, st: FaceStyle = {}): void {
  const turn = clamp(s.pose?.turn ?? 0, -1, 1), side = s.shade ?? 1;
  const want: FaceName = s.face?.name ?? 'calm', name: FaceName = FACES[want] ? want : 'calm', f = FACES[name]!;
  const blink = clamp(s.face?.blink ?? 0), extra = s.face?.brow ?? 0;
  const lk = s.face?.look ?? [0, 0];
  const base = f.look ?? [0, 0];
  const look: P = [clamp(base[0] + lk[0], -1, 1), clamp(base[1] + lk[1], -1, 1)];
  const blush = (f.blush ?? 0) + (s.face?.blush ?? 0) * 0.5 + (st.cheek ?? 0);

  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  const onFace = (e: 1 | -1) => -turn * e > 0.3;
  if (!st.noEars) for (const e of [-1, 1] as const) if (!onFace(e)) ear(g, e, turn);

  const face = (st.path ?? facePath)(turn);
  g.strokeStyle = INK; g.lineWidth = OUT * 2;
  g.stroke(face);
  g.save(); g.translate(0, 3); g.lineWidth = OUT * 1.7; g.stroke(face); g.restore();   // heavier underneath
  g.fillStyle = SKIN; g.fill(face);
  faceShade(g, face, side);

  g.save(); g.clip(face);
  const fx = turn * 24, sx = 1 - 0.13 * Math.abs(turn);
  const happy = name === 'tender' || name === 'smile' || name === 'grin' || name === 'laugh' || name === 'joy' || name === 'proud' || name === 'content';
  for (const e of [-1, 1]) cheek(g, fx + e * 50 * sx, 31 + (happy ? -3 : 0), 20, clamp(0.17 + blush * 0.4, 0, 0.55));
  if (st.skin) { g.save(); g.translate(fx, 0); g.scale(sx, 1); st.skin(g); g.restore(); }
  g.restore();

  if (!st.noEars) for (const e of [-1, 1] as const) if (onFace(e)) ear(g, e, turn);

  // features slide across the face with the turn
  g.save();
  g.translate(fx, name === 'proud' ? -4 : name === 'sigh' || name === 'tired' || name === 'sorrow' ? 2 : 0);
  g.scale(sx, 1);
  eye(g, -1, f, blink, look, st, name); eye(g, 1, f, blink, look, st, name);
  g.save(); g.translate(turn * 3, 0); nose(g, name); g.restore();
  if (st.level && (name === 'calm' || name === 'shut')) stroke(g, INK, 4.6, () => { g.moveTo(-14, 49.5); g.lineTo(14, 49.5); });
  else mouth(g, name);
  if (st.mole) { g.fillStyle = '#4A2A24'; g.beginPath(); g.arc(38, 51, 2.8, 0, Math.PI * 2); g.fill(); }
  st.beard?.(g, name);
  g.restore();

  st.front?.(g);

  // brows sit over any stray lock: they carry the expression
  g.save(); g.translate(fx, 0); g.scale(sx, 1);
  brow(g, -1, f, extra, name, st); brow(g, 1, f, extra, name, st);
  g.restore();

  const sweat = clamp(s.sweat ?? 0);
  if (sweat > 0.02) {
    drop(g, 66 + turn * 6, -22 + sweat * 12, 0.4 + 0.22 * sweat);
    if (sweat > 0.5) drop(g, -68 + turn * 6, -6 + sweat * 8, (sweat - 0.5) * 0.7 + 0.2);
  }
  g.restore();
}
