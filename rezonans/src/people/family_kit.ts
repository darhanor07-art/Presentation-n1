// Small things the three family painters share: outlined limbs, soft joins, big hands, shoes.
import type { PersonSpec, V2 } from '../types';
import { EYE, SKIN as FACE_SKIN } from './face';
import { G, INK, LINE, SHADE, curve, ellipse, hand, line, paint, rounded, tubeFill, tubeInk, tubeShade, type Tube } from './body';
import type { ArmGeom } from './outfits';

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

export function limb(g: G, t: Tube, col: string, shade: number, ink = LINE - 0.8, shadeCol = SHADE) {
  tubeInk(g, t, ink);
  tubeFill(g, t, col);
  tubeShade(g, t, shade, shadeCol);
}
/** near the shoulder the arm melts into the body: its outline inside the torso disappears */
export function melt(g: G, torso: Path2D, geo: ArmGeom, col: string, r = 23, grow = 13) {
  const t = geo.tube;
  g.save();
  g.clip(torso);
  g.clip(ellipse(t.pts[0][0], t.pts[0][1] - 4, r, r));
  tubeFill(g, t, col, 0, 0.45, grow);
  g.restore();
}
export function bigHand(g: G, at: V2, dir: number, shape: Parameters<typeof hand>[4], side: -1 | 1, shade: number, k: number) {
  g.save(); g.translate(at[0], at[1]); g.scale(k, k);
  hand(g, 0, 0, dir, shape, side, shade);
  g.restore();
}
/** a shoe seen from the side, toe toward +x; (x, y) = the ankle, the sole 12 below it */
export function sideShoe(g: G, x: number, y: number, rot: number, col: string, sole: string, k: number, shade: number, ink = 4.8) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(k, k);
  paint(g, rounded([[-17, -5], [33, -5], [32, -13], [-16, -13]], 4), sole, 0, undefined, ink * 0.8);
  paint(g, rounded([[-15, -7], [-13, 11], [8, 11], [13, 3], [33, -1], [33, -8]], 8), col, shade, () => {
    line(g, [[10, -8], [12, 2]], 2, 'rgba(255,255,255,0.25)');
  }, ink);
  line(g, [[-2, 6], [8, 3]], 2.2, INK); line(g, [[1, 9], [7, 1]], 2.2, INK);
  g.restore();
}

/** The open eyes of a child and of a kind man: round and bright. Painted over the shared kit's half-lidded eyes (from FaceStyle.beard,
 *  in feature coordinates); closed, arched and wide eyes of the kit stay as they are. `lid` 0..1 lowers the upper lid. */
export function roundEyes(g: G, s: PersonSpec, at: V2, rx: number, ry: number, lid = 0) {
  const lk = s.face.look ?? [0, 0], blink = clamp(s.face.blink ?? 0);
  const lx = clamp(lk[0], -1, 1), ly = clamp(lk[1], -1, 1);
  for (const side of [-1, 1]) {
    const x = side * at[0], y = at[1];
    g.fillStyle = FACE_SKIN; g.fill(ellipse(x, y + 1, rx + 9, ry + 8));
    if (blink > 0.7) { curve(g, [x - rx - 1, y], [x, y + 8], [x + rx + 1, y], 4.8, EYE); continue; }
    const h = ry * (1 - blink * 0.8), cx = x + lx * 3.5, cy = y - ly * 3.5;
    g.save();
    const c = new Path2D(); c.rect(x - 30, y - ry - 3 + (lid + blink * 0.3) * ry * 1.6, 60, 60); g.clip(c);
    g.fillStyle = EYE; g.fill(ellipse(cx, cy, rx, h));
    g.fillStyle = '#fff'; g.fill(ellipse(cx - rx * 0.32, cy - h * 0.36, rx * 0.34, rx * 0.36)); g.fill(ellipse(cx + rx * 0.36, cy + h * 0.38, rx * 0.17, rx * 0.17));
    g.restore();
    if (lid > 0) line(g, [[x - rx - 2, y - ry - 2 + lid * ry * 1.6], [x + rx + 2, y - ry - 2 + lid * ry * 1.6]], 4, EYE);
  }
}
