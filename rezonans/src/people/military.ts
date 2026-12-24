// French line soldiers of 1850 as a storybook remembers them: SOLDIER (s.v 0..3), OFFICER, SURVIVOR (soldier 0 after the river).
// Coat and legs in card units (y UP); the heads are in military_head.ts.
import type { PersonSpec, Pose, V2 } from '../types';
import { G, INK, SHADE, SKIN, Tube, along, cuff, curve, ellipse, hand, inkOf, line, mix, paint, path, ring, rounded, shadeOf, tubeFill, tubeInk, tubeOf, tubeShade } from './body';
import { type Kind, headBack, headBehind, headFront } from './military_head';
import { armGeom, type ArmGeom } from './outfits';
import { HIP_Y, elbowOf, hipJoint, kneeOf, torsoPoint } from './pose';
import type { Side, Wear } from './wear';

interface Cloth { coat: string; dark: string; light: string; trousers: string }
const CLOTH: Record<Kind, Cloth> = {
  soldier: { coat: '#5E6E8C', dark: '#3D4A66', light: '#8393B0', trousers: '#A8322F' },
  officer: { coat: '#2B3862', dark: '#171F3F', light: '#4C5D92', trousers: '#A8322F' },
  survivor: { coat: '#394662', dark: '#222B43', light: '#8FA6CC', trousers: '#6E222B' },
};
const BELT = '#F4F0E6', BRASS = '#EDB93E', RED = '#C9352F', YELLOW = '#F4C531', LEATHER = '#231C24', PACK = '#8E5E38', ROLL = '#9C9DAA';

// ------------------------------------------------------------------ frames
function torsoFrame(g: G, p: Pose) {
  g.translate(p.hip[0], HIP_Y + p.hip[1]);
  g.rotate(-p.lean);
  g.scale(1 + 0.1 * p.sq, 1 - 0.18 * p.sq);
}
const inTorso = (g: G, s: PersonSpec, f: () => void) => { g.save(); torsoFrame(g, s.pose); f(); g.restore(); };
const BODY = path(p => {
  p.moveTo(-29, 108);
  p.bezierCurveTo(-46, 103, -55, 94, -55, 80);
  p.bezierCurveTo(-57, 62, -54, 40, -49, 20);
  p.lineTo(-50, 0);
  p.quadraticCurveTo(0, -9, 50, 0);
  p.lineTo(49, 20);
  p.bezierCurveTo(54, 40, 57, 62, 55, 80);
  p.bezierCurveTo(55, 94, 46, 103, 29, 108);
  p.closePath();
});
/** soaked through: the shoulders hang */
const WET_BODY = path(p => {
  p.moveTo(-25, 108);
  p.bezierCurveTo(-36, 99, -55, 90, -57, 70);
  p.bezierCurveTo(-58, 52, -54, 36, -49, 20);
  p.lineTo(-51, 0);
  p.quadraticCurveTo(0, -10, 51, 0);
  p.lineTo(49, 20);
  p.bezierCurveTo(54, 36, 58, 52, 57, 68);
  p.bezierCurveTo(55, 88, 37, 99, 25, 108);
  p.closePath();
});
function torsoWorld(p: Pose, shape = BODY): Path2D {
  const m = new DOMMatrix().translate(p.hip[0], HIP_Y + p.hip[1]).rotate((-p.lean * 180) / Math.PI).scale(1 + 0.1 * p.sq, 1 - 0.18 * p.sq);
  const q = new Path2D(); q.addPath(shape, m); return q;
}
const button = (g: G, x: number, y: number, r = 4.6) => {
  paint(g, ellipse(x, y, r, r), BRASS, 0, undefined, 2.2);
  g.fillStyle = '#FFF0BC'; g.fill(ellipse(x - r * 0.28, y + r * 0.3, r * 0.34, r * 0.34));
};
function strap(g: G, a: V2, c: V2, b: V2, w: number, col: string) {
  curve(g, a, c, b, w + 5, INK); curve(g, a, c, b, w, col);
}

// ------------------------------------------------------------------ legs and feet
function pelvis(g: G, s: PersonSpec, kind: Kind) {
  const p = s.pose, x = p.hip[0], y = HIP_Y + p.hip[1];
  paint(g, rounded([[x - 37, y + 14], [x + 37, y + 14], [x + 36, y - 9], [x + 8, y - 16], [x - 8, y - 16], [x - 36, y - 9]], 9), CLOTH[kind].trousers, 0, undefined, 6);
}
function leg(g: G, s: PersonSpec, side: Side, kind: Kind) {
  const p = s.pose, l = side === 'L' ? p.legL : p.legR, hip = hipJoint(p, side), knee = kneeOf(p, side), k = side === 'L' ? -1 : 1;
  const d = Math.hypot(l.foot[0] - knee[0], l.foot[1] - knee[1]) || 1;
  const t = tubeOf(hip, knee, mix(l.foot, knee, Math.min(0.5, 7 / d)), 33, 26);
  tubeInk(g, t, 5.8); tubeFill(g, t, CLOTH[kind].trousers); tubeShade(g, t, s.shade!);
  // outer seam and knee crease
  const a = along(t, 0.3).p, b = along(t, 0.62).p, c = along(t, 0.92).p;
  curve(g, [a[0] + k * 9, a[1]], [b[0] + k * 9, b[1]], [c[0] + k * 7, c[1]], 2, '#711A1E');
  ring(g, t, 0.55, 2.2, 'rgba(22,12,14,0.35)', 0.6);
}
/** black shoe under a white gaiter (the river has turned it grey) */
function boot(g: G, s: PersonSpec, side: Side, kind: Kind) {
  const l = side === 'L' ? s.pose.legL : s.pose.legR, k = side === 'L' ? -1 : 1, sh = s.shade! * k;
  g.save(); g.translate(l.foot[0], l.foot[1]); g.rotate(l.rot ?? 0); g.scale(k, 1);
  paint(g, rounded([[-15, -12], [-14, 3], [8, 6], [21, 0], [25, -6], [24, -12]], 7), '#2A232C', sh, () => curve(g, [2, 0], [15, 1], [20, -5], 2.4, '#7A6E88'), 4.6);
  const gait = rounded([[-13, -5], [-14, 16], [13, 16], [13, 2], [17, -5], [2, -3]], 4);
  paint(g, gait, kind === 'survivor' ? '#9FA3B4' : '#F1EDE3', sh, () => { line(g, [[-15, 11], [15, 11]], 2, 'rgba(60,40,70,0.35)'); }, 4);
  for (const y of [7, 1]) g.fillStyle = '#4A3E48', g.fill(ellipse(7, y, 2.1, 2.1));
  g.restore();
}

// ------------------------------------------------------------------ skirts and torso
/** the coat's skirts: hung from the waist, pushed about by the thighs */
function skirtPoints(p: Pose, hang: number) {
  const hx = p.hip[0], hy = HIP_Y + p.hip[1];
  const corner = (side: Side): V2 => {
    const k = side === 'L' ? -1 : 1, kn = kneeOf(p, side);
    const x = hx + k * Math.max(60, Math.min(98, k * (kn[0] - hx) + 28));
    const y = Math.max(hy - 33 - hang, Math.min(hy - 18, kn[1] + 9 - hang));
    return [x, y];
  };
  const L = corner('L'), R = corner('R');
  return { L, R, C: [(L[0] + R[0]) / 2 * 0.35 + hx * 0.65, Math.min(L[1], R[1]) - 4] as V2, a: torsoPoint(p, -49, 18), b: torsoPoint(p, 49, 18) };
}
function skirts(g: G, s: PersonSpec, kind: Kind) {
  const p = s.pose, c = CLOTH[kind], wet = kind === 'survivor', back = s.view === 'back', sh = s.shade!;
  const { L, R, C, a, b } = skirtPoints(p, wet ? 4 : 0);
  const shape = path(o => {
    o.moveTo(a[0], a[1]); o.lineTo(b[0], b[1]);
    o.quadraticCurveTo(mix(b, R, 0.55)[0] + (wet ? 0 : 5), mix(b, R, 0.55)[1], R[0], R[1]);
    o.quadraticCurveTo(mix(R, C, 0.5)[0], mix(R, C, 0.5)[1] - 4, C[0], C[1]);
    o.quadraticCurveTo(mix(L, C, 0.5)[0], mix(L, C, 0.5)[1] - 4, L[0], L[1]);
    o.quadraticCurveTo(mix(a, L, 0.55)[0] - (wet ? 0 : 5), mix(a, L, 0.55)[1], a[0], a[1]);
    o.closePath();
  });
  const top = torsoPoint(p, back ? 0 : p.turn * 9, 12);
  paint(g, shape, c.coat, sh, () => {
    for (const k of [-1, 1]) {
      const e = k < 0 ? L : R, m = mix(e, C, 0.4);
      curve(g, [top[0] + k * 27, top[1] - 5], [mix(top, m, 0.5)[0] + k * 8, mix(top, m, 0.5)[1]], [m[0], m[1] - 8], 3, c.dark);
      // the skirt's corner, turned back and buttoned
      if (!back && !wet) {
        const q = mix(e, C, 0.3);
        paint(g, path(o => { o.moveTo(e[0] - k * 2, e[1] + 17); o.lineTo(q[0], q[1] - 6); o.lineTo(e[0] + k * 8, e[1] - 8); o.closePath(); }), c.light, 0, undefined, 2.4);
      }
    }
    if (wet) for (const [x, len] of [[-38, 22], [-20, 12], [24, 28], [42, 14]]) curve(g, [top[0] + x, C[1] + len + 10], [top[0] + x - 2, C[1] + len / 2], [top[0] + x, C[1] + 6], 2.6, c.light);
  }, 5.4);
  if (back) {
    // the back vent and its two buttons
    line(g, [mix(top, C, 0.1), [C[0], C[1] + 4]], 3.4);
    for (const k of [-1, 1]) button(g, top[0] + k * 17, top[1] - 11);
  } else {
    // the front closes to the hem
    curve(g, top, [mix(top, C, 0.6)[0] + 2, mix(top, C, 0.6)[1]], [C[0] + 4, C[1] + 1], 3.6);
  }
}
/** the stand-up collar with its yellow patches */
function collar(g: G, kind: Kind, turn: number, sh: number) {
  const c = CLOTH[kind], dx = turn * 11;
  for (const k of [-1, 1]) {
    const w = rounded([[dx + k * 2, 76], [k * 34, 90], [k * 36, 114], [dx + k * 4, 96]], 5);
    paint(g, w, c.coat, k === sh ? sh : 0, undefined, 4.4, 6);
    const patch = rounded([[dx + k * 6, 80], [k * 29, 91], [k * 30, 100], [dx + k * 7, 92]], 2.5);
    paint(g, patch, kind === 'officer' ? BRASS : YELLOW, 0, undefined, 2.2);
  }
}
function torso(g: G, s: PersonSpec, kind: Kind) {
  const p = s.pose, c = CLOTH[kind], back = s.view === 'back', sh = s.shade!, dx = p.turn * 11;
  skirts(g, s, kind);
  inTorso(g, s, () => {
    if (kind === 'survivor') return wetTorso(g, s);
    paint(g, BODY, c.coat, sh, () => {
      for (const k of [-1, 1]) { curve(g, [k * 54, 62], [k * 44, 55], [k * 36, 57], 2.8, c.dark); curve(g, [k * 50, 30], [k * 41, 27], [k * 37, 31], 2.8, c.dark); }
      if (back) { curve(g, [-30, 100], [-20, 60], [-13, 16], 2.6, c.dark); curve(g, [30, 100], [20, 60], [13, 16], 2.6, c.dark); }
      else line(g, [[dx, 96], [dx * 0.8, -12]], 3, c.dark);
    });
    if (!back) {
      for (const y of [68, 53, 38, 25]) for (const k of [-1, 1]) button(g, dx + k * (13 + (y - 25) * 0.17), y);
      // crossbelts from the shoulders to the opposite hip
      for (const k of kind === 'officer' ? [1] : [-1, 1]) strap(g, [k * 43, 97], [k * 27 + dx, 52], [-k * 37 + dx * 0.4, 14], 9.5, BELT);
      paint(g, rounded([[dx * 0.8 - 8, 57], [dx * 0.8 + 8, 57], [dx * 0.8 + 8, 42], [dx * 0.8 - 8, 42]], 3), BRASS, 0, undefined, 2.6);
    }
    // waist belt
    const belt = path(o => { o.moveTo(-50, 20); o.quadraticCurveTo(0, 13, 50, 20); o.lineTo(50, 7); o.quadraticCurveTo(0, -1, -50, 7); o.closePath(); });
    paint(g, belt, kind === 'officer' ? LEATHER : BELT, sh, undefined, 3.6, 7);
    if (!back) {
      paint(g, rounded([[dx * 0.8 - 11, 19], [dx * 0.8 + 11, 19], [dx * 0.8 + 11, 2], [dx * 0.8 - 11, 2]], 3), BRASS, 0, () => line(g, [[dx * 0.8 - 5, 10], [dx * 0.8 + 5, 10]], 2.4, '#8A6212'), 3);
      collar(g, kind, p.turn, sh);
    } else {
      for (const k of kind === 'officer' ? [-1] : [-1, 1]) strap(g, [k * 43, 97], [k * 22, 60], [-k * 37, 14], 9.5, BELT);
      if (kind === 'soldier') {
        // the cartridge box
        const box = rounded([[-34, 12], [34, 12], [33, -20], [-33, -20]], 8);
        paint(g, box, LEATHER, sh, () => { curve(g, [-36, 1], [0, -9], [36, 1], 2.6, '#6A5A70'); curve(g, [-28, 8], [-18, 10], [-4, 9], 2.6, '#8A7C92'); }, 4.6);
        button(g, 0, -11, 4);
      }
      paint(g, rounded([[-31, 116], [31, 116], [36, 96], [-36, 96]], 8), c.coat, sh, () => curve(g, [-32, 108], [0, 102], [32, 108], 3, kind === 'officer' ? BRASS : YELLOW), 4.6, 6);
    }
    if (kind === 'officer') officerBelts(g, back);
  });
}
/** the officer's sword belt: the scabbard hangs at his left (the viewer's left from behind, right from the front) */
function officerBelts(g: G, back: boolean) {
  const k = back ? -1 : 1;
  strap(g, [k * 14, 8], [k * 30, 0], [k * 46, -6], 6, LEATHER);
  strap(g, [k * 36, 8], [k * 48, 2], [k * 58, -10], 6, LEATHER);
  const sc = path(o => { o.moveTo(k * 46, 6); o.quadraticCurveTo(k * 70, -34, k * 86, -68); o.lineTo(k * 77, -71); o.quadraticCurveTo(k * 58, -36, k * 36, -1); o.closePath(); });
  paint(g, sc, LEATHER, 0, () => curve(g, [k * 46, 0], [k * 64, -30], [k * 78, -64], 2.4, '#6E6284'), 4);
  paint(g, ellipse(k * 82, -71, 6, 4, -k * 0.5), BRASS, 0, undefined, 2.6);
  // the hilt
  paint(g, rounded([[k * 36, 8], [k * 48, 12], [k * 34, 32], [k * 25, 27]], 3), '#3A2A30', 0, undefined, 3);
  curve(g, [k * 46, 11], [k * 52, 30], [k * 31, 31], 7.4, INK); curve(g, [k * 46, 11], [k * 52, 30], [k * 31, 31], 3.6, BRASS);
  button(g, k * 29, 32, 4.2);
}
function wetTorso(g: G, s: PersonSpec) {
  const p = s.pose, c = CLOTH.survivor, back = s.view === 'back', sh = s.shade!, dx = p.turn * 11, ph = s.hair?.ph ?? 0;
  paint(g, WET_BODY, c.coat, sh, () => {
    // heavy folds of soaked cloth and the light on them
    for (const [a, m, b] of [[[-52, 66], [-34, 46], [-36, 16]], [[50, 60], [34, 40], [40, 10]], [[-24, 30], [-14, 14], [-18, -2]], [[30, 74], [22, 54], [26, 32]]] as V2[][]) curve(g, a, m, b, 5.4, c.dark);
    for (const [a, m, b] of [[[-47, 68], [-30, 50], [-31, 24]], [[45, 66], [31, 48], [34, 22]], [[-20, 34], [-10, 20], [-13, 6]], [[36, 90], [46, 82], [49, 70]], [[-49, 86], [-42, 96], [-32, 100]]] as V2[][]) curve(g, a, m, b, 2.8, c.light);
    if (!back) line(g, [[dx, 40], [dx * 0.8, -12]], 3.4, c.dark);
  });
  // the bare throat
  paint(g, rounded([[dx * 0.6 - 19, 134], [dx * 0.6 + 19, 134], [dx * 0.6 + 22, 92], [dx * 0.6 - 22, 92]], 9), '#E4DDE6', sh, undefined, 4.6, 8);
  if (!back) {
    for (const [x, y] of [[-15, 22], [16, 22], [-14, 6], [15, 6]]) button(g, dx + x, y);
    // the open collar: throat, soaked shirt, lapels fallen apart
    const shirt = path(o => { o.moveTo(-34, 110); o.quadraticCurveTo(dx - 18, 70, dx + 2, 26); o.quadraticCurveTo(dx + 20, 68, 34, 110); o.closePath(); });
    paint(g, shirt, '#C6CBDD', sh, () => {
      curve(g, [dx - 20, 92], [dx - 6, 72], [dx - 2, 52], 2.4, '#8E96B4'); curve(g, [dx + 22, 96], [dx + 10, 78], [dx + 10, 62], 2.4, '#8E96B4');
      g.fillStyle = '#E6DCE4'; g.fill(path(o => { o.moveTo(-24, 118); o.lineTo(dx * 0.7, 62); o.lineTo(24, 118); o.closePath(); }));
      line(g, [[-24, 110], [dx * 0.7, 62], [24, 110]], 3, INK);
    }, 4);
    for (const k of [-1, 1]) {
      const lap = path(o => { o.moveTo(k * 27, 108); o.lineTo(k * 47, 90); o.lineTo(k * 34, 80); o.lineTo(k * 42, 70); o.quadraticCurveTo(k * 26, 46, dx + k * 3, 26); o.quadraticCurveTo(dx + k * 20, 68, k * 27, 108); o.closePath(); });
      paint(g, lap, '#465376', k === sh ? sh : 0, () => { curve(g, [k * 38, 86], [k * 27, 64], [dx + k * 8, 36], 2.6, c.light); curve(g, [k * 30, 100], [k * 22, 76], [dx + k * 6, 46], 1.8, c.dark); }, 4.4, 7);
      // the stand-up collar, unhooked and sagging, its patch dulled by the water
      const wing = path(o => { o.moveTo(k * 17, 108); o.quadraticCurveTo(k * 30, 114, k * 40, 108); o.quadraticCurveTo(k * 50, 96, k * 51, 80); o.quadraticCurveTo(k * 38, 80, k * 28, 74); o.quadraticCurveTo(k * 26, 92, k * 17, 108); o.closePath(); });
      paint(g, wing, c.coat, k === sh ? sh : 0, () => curve(g, [k * 22, 104], [k * 38, 108], [k * 46, 90], 2, c.light), 4.6, 6);
      const patch = path(o => { o.moveTo(k * 29, 80); o.quadraticCurveTo(k * 37, 84, k * 46, 84); o.quadraticCurveTo(k * 45, 92, k * 41, 98); o.quadraticCurveTo(k * 34, 93, k * 28, 93); o.closePath(); });
      paint(g, patch, '#C99E36', 0, () => curve(g, [k * 31, 85], [k * 38, 88], [k * 44, 88], 1.6, '#8A6A22'), 2.4);
      curve(g, [k * 26, 72], [k * 36, 76], [k * 50, 75], 1.8, c.light);
    }
    // one strap left, torn: it hangs loose with frayed threads
    const end: V2 = [dx + 8 + Math.sin(ph) * 2.5, 12];
    strap(g, [-42, 99], [-34, 56], [end[0] - 6, 30], 10, '#BFC0CB');
    strap(g, [end[0] - 6, 30], [end[0] + 3, 22], end, 9, '#BFC0CB');
    for (const [ex, ey] of [[-7, -9], [0, -12], [6, -7]]) curve(g, [end[0] + ex * 0.4, end[1]], [end[0] + ex, end[1] - 3], [end[0] + ex, end[1] + ey], 2.2, '#D6D7E0');
    curve(g, [-38, 88], [-33, 72], [-29, 58], 2, '#8E8F9E');
  } else {
    paint(g, rounded([[-31, 114], [31, 114], [36, 96], [-36, 96]], 8), c.coat, sh, undefined, 4.6, 6);
    strap(g, [-42, 97], [-10, 56], [18, 26], 10, '#BFC0CB');
  }
}

// ------------------------------------------------------------------ sleeves, epaulettes
function sleeve(g: G, s: PersonSpec, side: Side, geo: ArmGeom, root: boolean, kind: Kind) {
  const c = CLOTH[kind], sh = s.shade!, k = side === 'L' ? -1 : 1, wet = kind === 'survivor';
  const t: Tube = wet ? { ...tubeOf([geo.tube.pts[0][0] - k * 4, geo.tube.pts[0][1] - 16], elbowOf(s.pose, side), geo.wrist, 29, 26) } : { ...geo.tube, w0: 32, w1: 23.5 };
  if (wet && root) {
    // hanging shoulders: the top of the sleeve runs into the body, no round pad over the collar
    const inner = path(o => o.rect(-44, 24, 88, 130)), m = new DOMMatrix().translate(s.pose.hip[0], HIP_Y + s.pose.hip[1]).rotate((-s.pose.lean * 180) / Math.PI);
    const keep = path(o => o.rect(-400, -100, 800, 700)); keep.addPath(inner, m);
    g.save(); g.clip(keep, 'evenodd');
  }
  tubeInk(g, t); tubeFill(g, t, c.coat); tubeShade(g, t, sh);
  if (wet && root) g.restore();
  if (root && !wet) {
    g.save();
    g.clip(torsoWorld(s.pose));
    g.clip(ellipse(t.pts[0][0], t.pts[0][1] - 4, 23, 23));
    tubeFill(g, t, c.coat, 0, 0.45, 13);
    g.restore();
    curve(g, torsoPoint(s.pose, k * 41, 93), torsoPoint(s.pose, k * 31, 77), torsoPoint(s.pose, k * 39, 60), 2.8, c.dark);
  }
  if (root && wet) {
    curve(g, torsoPoint(s.pose, k * 45, 66), torsoPoint(s.pose, k * 42, 52), torsoPoint(s.pose, k * 46, 34), 2.8, c.dark);
  }
  ring(g, t, 0.5, 2.6, c.dark, 0.75); ring(g, t, 0.57, 2.4, c.dark, 0.5);
  if (wet) {
    const a = along(t, 0.18).p, b = along(t, 0.4).p;
    curve(g, [a[0] - 6 * k, a[1]], [a[0] - 4 * k, b[1]], b, 2.8, c.light);
  }
  const end = along(t, 1);
  cuff(g, end.p, end.a, wet ? 27 : 26, wet ? 11 : 14, c.dark, sh, 'rgba(0,0,0,0)');
  const at = (d: number): V2 => [end.p[0] - Math.cos(end.a) * d, end.p[1] - Math.sin(end.a) * d], nx = -Math.sin(end.a) * 11, ny = Math.cos(end.a) * 11;
  const q = at(wet ? 11 : 14);
  line(g, [[q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny]], 3, kind === 'officer' ? BRASS : wet ? '#8E3438' : RED);
  if (!wet) button(g, at(6)[0] + nx * 0.4, at(6)[1] + ny * 0.4, 3);
}
function epaulettes(g: G, s: PersonSpec, kind: Kind) {
  const p = s.pose, gold = kind === 'officer', col = gold ? BRASS : RED, sh = s.shade!;
  for (const k of [-1, 1]) {
    const hand_ = k < 0 ? p.armL.hand : p.armR.hand;
    const at = torsoPoint(p, k * 47, 91), up = Math.max(0, Math.min(1, (hand_[1] - at[1] + 30) / 100));
    g.save(); g.translate(at[0], at[1]); g.rotate(-p.lean + k * (up * 0.55 - 0.3)); g.scale(k, 1);
    // fringe first: it hangs from the outer rim
    const n = gold ? 8 : 6;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), x = 2 + u * 19, y = -7 - Math.sin(u * 2.6) * 1.5 + u * 3, len = gold ? 17 : 12;
      line(g, [[x, y], [x + 2 + u * 3, y - len]], 7.4, INK);
    }
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), x = 2 + u * 19, y = -7 - Math.sin(u * 2.6) * 1.5 + u * 3, len = gold ? 17 : 12;
      line(g, [[x, y], [x + 2 + u * 3, y - len]], 3.8, gold ? (i % 2 ? '#F7D568' : '#D89E28') : i % 2 ? '#E04A40' : '#B22A28');
    }
    paint(g, rounded([[-17, 6], [8, 9], [24, 3], [22, -8], [4, -9], [-17, -4]], 7), col, k * sh > 0 ? 1 : 0, () => curve(g, [-12, 2], [6, 6], [19, -1], 3, gold ? '#FFF0BC' : '#F07A68'), 4, 6);
    button(g, -11, 1, 3.2);
    g.restore();
  }
}

function wetEpaulettes(g: G, s: PersonSpec) {
  const p = s.pose, ph = s.hair?.ph ?? 0;
  const pad = () => {
    for (let i = 0; i < 7; i++) {
      const u = i / 6, x = -1 + u * 22, y = -7 + u * 2, len = 14 - Math.abs(u - 0.5) * 5;
      line(g, [[x, y], [x + 1 + u * 2, y - len]], 6.4, INK); line(g, [[x, y], [x + 1 + u * 2, y - len]], 3, i % 2 ? '#97303A' : '#6C1C27');
    }
    paint(g, rounded([[-17, 6], [8, 9], [24, 3], [22, -8], [4, -9], [-17, -4]], 7), '#852732', 0, () => curve(g, [-12, 2], [6, 6], [19, -1], 2.4, '#C07880'), 4, 6);
  };
  // viewer's left: still buttoned on, sodden
  const a = torsoPoint(p, -53, 76);
  g.save(); g.translate(a[0], a[1]); g.rotate(-p.lean + 0.62); g.scale(-0.76, 0.76); pad(); button(g, -11, 1, 3.6); g.restore();
  // viewer's right: torn half off, dangling from its button, threads where it was sewn
  const b = torsoPoint(p, 50, 77);
  for (const [dx, dy, ex, ey] of [[5, 1, 13, 5], [9, -3, 18, -4], [3, 3, 7, 10]]) curve(g, [b[0] + dx, b[1] + dy], [b[0] + ex, b[1] + dy], [b[0] + ex, b[1] + ey - 5], 1.6, '#C9CCDA');
  g.save(); g.translate(b[0] + 3, b[1] - 1); g.rotate(-1.3 + Math.sin(ph) * 0.05); g.scale(0.76, 0.76); g.translate(19, 0); pad(); g.restore();
  button(g, b[0] + 3, b[1], 3.8);
}

// ------------------------------------------------------------------ pack, musket, sabre, gloves
/** front view: only the grey roll shows, behind the shoulders */
function rollBehind(g: G, s: PersonSpec) {
  inTorso(g, s, () => {
    const roll = rounded([[-92, 136], [92, 136], [92, 108], [-92, 108]], 13);
    paint(g, roll, ROLL, s.shade!, () => { for (const x of [-72, 72]) line(g, [[x, 140], [x, 104]], 8, PACK); line(g, [[-94, 122], [94, 122]], 2, '#74758A'); }, 5);
    for (const k of [-1, 1]) curve(g, [k * 86, 131], [k * 79, 122], [k * 86, 113], 2.6, '#5E5F74');
  });
}
function packBack(g: G, s: PersonSpec) {
  const sh = s.shade!;
  inTorso(g, s, () => {
    const pack = rounded([[-41, 72], [41, 72], [43, 19], [-43, 19]], 11);
    paint(g, pack, PACK, sh, () => {
      g.fillStyle = '#A8754A'; g.fill(rounded([[-46, 82], [46, 82], [44, 46], [-44, 46]], 9));
      curve(g, [-44, 47], [0, 39], [44, 47], 3.4, '#4E3020');
      for (const [x, y] of [[-30, 33], [-12, 28], [12, 35], [27, 27]]) curve(g, [x, y], [x + 3, y - 4], [x + 6, y - 1], 2.2, '#6E462A');     // the hairy hide
    }, 5.6);
    for (const k of [-1, 1]) { strap(g, [k * 22, 72], [k * 22, 54], [k * 22, 40], 6, BELT); button(g, k * 22, 38, 3.6); }
    const roll = rounded([[-66, 92], [66, 92], [66, 68], [-66, 68]], 11);
    paint(g, roll, ROLL, sh, () => { line(g, [[-70, 80], [70, 80]], 2, '#74758A'); for (const x of [-31, 31]) line(g, [[x, 98], [x, 62]], 7, '#5A3A26'); }, 5);
    for (const k of [-1, 1]) curve(g, [k * 61, 87], [k * 54, 80], [k * 61, 73], 2.6, '#5E5F74');
  });
}
/** how long a thing may be from (x, y) along (dx, dy) without leaving the card */
const room = (x: number, y: number, dx: number, dy: number, want: number) =>
  Math.min(want, dy > 0.01 ? (422 - y) / dy : 1e9, dy < -0.01 ? (y + 22) / -dy : 1e9, dx > 0.01 ? (202 - x) / dx : 1e9, dx < -0.01 ? (x + 202) / -dx : 1e9);
function musket(g: G, s: PersonSpec) {
  const a = s.pose.armR, [x, y] = a.hand;
  const ang = Math.atan2(1, 0.34), L = room(x, y, Math.cos(ang), Math.sin(ang), 312);
  g.save(); g.translate(x, y); g.rotate(ang - Math.PI / 2);
  // bayonet, barrel, stock
  const bay = path(o => { o.moveTo(2, L - 58); o.lineTo(5, L - 46); o.lineTo(3.4, L); o.lineTo(-1.5, L - 30); o.lineTo(-2, L - 58); o.closePath(); });
  paint(g, bay, '#E4EAF3', 0, () => line(g, [[1.6, L - 50], [2.8, L - 6]], 1.4, '#8D98AE'), 3);
  paint(g, rounded([[-4.4, 10], [4.4, 10], [3.8, L - 50], [-3.8, L - 50]], 2), '#8F99AC', 0, () => line(g, [[-1.4, 20], [-1.4, L - 54]], 2, '#D5DCE8'), 3.6);
  const stock = path(o => {
    o.moveTo(-6, L - 92); o.lineTo(6, L - 92); o.lineTo(7, 14); o.quadraticCurveTo(9, -16, 17, -40); o.quadraticCurveTo(3, -46, -9, -40); o.quadraticCurveTo(-4, -14, -7, 14); o.closePath();
  });
  paint(g, stock, '#8A5329', 0, () => { line(g, [[3.4, L - 96], [4, 20], [11, -38]], 3.4, '#5C3416'); line(g, [[-3, L - 100], [-3.4, 34]], 2, '#B9773F'); }, 4);
  for (const d of [L - 96, L * 0.52]) paint(g, rounded([[-7.6, d + 5], [7.6, d + 5], [7.6, d - 4], [-7.6, d - 4]], 2), BRASS, 0, undefined, 2.4);
  paint(g, rounded([[-6, 36], [7, 36], [8, 12], [-5, 12]], 3), '#C9CFDB', 0, undefined, 2.4);
  paint(g, rounded([[-10, -39], [17, -39], [17, -46], [-9, -45]], 2), BRASS, 0, undefined, 2.6);
  g.restore();
  hand(g, x, y, armGeom(s.pose, 'R').dir + (a.rot ?? 0), 'grip', 1, s.shade!, 'front');
}
function sabre(g: G, s: PersonSpec) {
  const a = s.pose.armR, [x, y] = a.hand, geo = armGeom(s.pose, 'R');
  const ang = y > 230 ? Math.PI / 2 - 0.1 : x > 110 ? geo.dir + 0.12 : Math.PI / 2 - 0.5;
  const L = room(x, y, Math.cos(ang), Math.sin(ang), 150);
  g.save(); g.translate(x, y); g.rotate(ang - Math.PI / 2);
  const blade = path(o => { o.moveTo(-4.5, 12); o.quadraticCurveTo(-13, L * 0.55, 5, L); o.quadraticCurveTo(5, L * 0.55, 5.5, 12); o.closePath(); });
  paint(g, blade, '#E6ECF5', 0, () => curve(g, [0, 16], [-5, L * 0.55], [2, L - 14], 2.2, '#8D98AE'), 3.8);
  paint(g, rounded([[-5, -14], [5, -14], [5, 10], [-5, 10]], 3), '#3A2A30', 0, undefined, 3);
  paint(g, rounded([[-13, 16], [14, 16], [14, 9], [-13, 9]], 3), BRASS, 0, undefined, 3);
  curve(g, [13, 12], [27, -4], [3, -17], 7.6, INK); curve(g, [13, 12], [27, -4], [3, -17], 3.8, BRASS);
  button(g, 0, -18, 5);
  g.restore();
}
/** the officer's white gloves, painted over the bare hands */
function gloves(g: G, s: PersonSpec) {
  const p = s.pose;
  for (const side of ['L', 'R'] as Side[]) {
    const a = side === 'L' ? p.armL : p.armR, k = side === 'L' ? -1 : 1;
    if (s.view === 'back' && Math.abs(a.hand[0] - p.hip[0]) < 46) continue;       // hidden by the body
    const dir = armGeom(p, side).dir + (a.rot ?? 0), shape = side === 'R' && s.gear === 'sabre' ? 'grip' : a.shape ?? 'rest';
    g.save(); g.translate(a.hand[0], a.hand[1]); g.rotate(dir);
    if (k > 0) g.scale(1, -1);
    const palm = shape === 'point' ? rounded([[-11, -10], [11, -11], [11, 13], [-11, 12]], 9) : rounded([[-11, -12.5], [14, -11.5], [14, 11.5], [-11, 12.5]], 10);
    const list = [palm, path(o => o.ellipse(2, -11.5, 8.5, 4.8, 0.25, 0, Math.PI * 2))];
    if (shape === 'point') list.push(rounded([[2, -11], [25, -10], [25, -2], [2, -2]], 4));
    for (const q of list) inkOf(g, q, 3.6);
    g.fillStyle = '#F8FAFF'; for (const q of list) g.fill(q);
    shadeOf(g, palm, s.shade! * k, 6, 'rgba(100,110,180,0.22)');
    for (const yy of [-1, 5]) curve(g, [13, yy], [8, yy + 1], [3, yy], 2, '#8A90AE');
    g.restore();
  }
}

// ------------------------------------------------------------------ the three wears
/** the cold has got into his hands too */
function chill(g: G, s: PersonSpec) {
  for (const a of [s.pose.armL, s.pose.armR]) {
    g.save(); g.clip(ellipse(a.hand[0], a.hand[1], 11, 10));
    g.fillStyle = 'rgba(128,150,215,0.20)'; g.fillRect(a.hand[0] - 14, a.hand[1] - 14, 28, 28);
    g.restore();
  }
}
function drips(g: G, s: PersonSpec) {
  const wet = s.wet ?? 1, ph = s.hair?.ph ?? 0;
  if (wet <= 0.02) return;
  const q = skirtPoints(s.pose, 4);
  const spots: V2[] = [[q.L[0] + 8, q.L[1] - 6], [q.R[0] - 10, q.R[1] - 6], [s.pose.armL.hand[0] - 2, s.pose.armL.hand[1] - 17], [s.pose.armR.hand[0] + 2, s.pose.armR.hand[1] - 17]];
  spots.forEach(([x, y], i) => {
    const u = (((ph / (Math.PI * 2) + i * 0.27) % 1) + 1) % 1;
    const yy = y - u * u * 34;
    g.save(); g.globalAlpha = Math.max(0, 1 - u * u * 1.4);
    g.fillStyle = '#D9EBFA'; g.fill(path(o => { o.moveTo(x, yy + 8); o.quadraticCurveTo(x + 5, yy - 2, x, yy - 3); o.quadraticCurveTo(x - 5, yy - 2, x, yy + 8); }));
    g.restore();
  });
}

function wear(kind: Kind): Wear {
  return {
    headBack: (g, s) => headBack(g, s, kind),
    head: (g, s) => headFront(g, s, kind),
    headBehind: (g, s) => headBehind(g, s, kind),
    behind: kind === 'soldier' ? rollBehind : undefined,
    pelvis: (g, s) => pelvis(g, s, kind),
    leg: (g, s, side) => leg(g, s, side, kind),
    foot: (g, s, side) => boot(g, s, side, kind),
    torso: (g, s) => torso(g, s, kind),
    sleeve: (g, s, side, geo, root) => sleeve(g, s, side, geo, root, kind),
    neck: (g, s) => {
      if (kind === 'survivor') { if (s.view !== 'back') wetEpaulettes(g, s); return; }
      epaulettes(g, s, kind);
      if (s.view === 'back' && kind === 'soldier') packBack(g, s);
    },
    top: (g, s) => {
      if (kind === 'survivor') { chill(g, s); drips(g, s); }
      if (kind === 'officer') { if (s.gear === 'sabre') sabre(g, s); gloves(g, s); }
      if (kind === 'soldier' && s.gear === 'musket') musket(g, s);
    },
  };
}
export const SOLDIER: Wear = wear('soldier'), OFFICER: Wear = wear('officer'), SURVIVOR: Wear = wear('survivor');
