// Things in his hands, and the teal duffel. Painted around the hand centre (card units, y up); the fingers go on top afterwards.
import type { Held, HeroSpec, Pose, V2 } from '../types';
import { torsoPoint } from './pose';
import { G, INK, curve, ellipse, line, paint, path, rounded } from './body';

const TEAL = '#1E8C8A', MUSTARD = '#E8A33C', CREAM = '#FFF4E0';

/** `side` -1 = viewer's left hand. rot is added to the thing's natural angle, k scales it */
export function drawHeld(g: G, it: Held, x: number, y: number, side: -1 | 1, shade: number, rot = 0, k = 1) {
  g.save();
  g.translate(x, y); g.rotate(rot); g.scale(k, k);
  const inw = -side;           // toward the middle of the body
  if (it === 'book') {
    g.translate(inw * 27, 12);
    paint(g, rounded([[-42, 24], [0, 19], [42, 24], [40, -22], [0, -28], [-40, -22]], 4), '#A9402F', shade, undefined, 5);
    for (const s of [-1, 1]) {
      const pg = path(p => { p.moveTo(0, 17); p.quadraticCurveTo(s * 18, 27, s * 37, 22); p.lineTo(s * 36, -18); p.quadraticCurveTo(s * 18, -14, 0, -23); p.closePath(); });
      paint(g, pg, CREAM, 0, () => { for (let j = 0; j < 5; j++) line(g, [[s * 7, 11 - j * 6.6], [s * (j === 4 ? 20 : 30), 13 - j * 6.4]], 2, '#A99C8C'); }, 2.6);
    }
    line(g, [[0, 17], [0, -23]], 2.6);
    line(g, [[3, -22], [5, -34]], 3.4, MUSTARD);
  } else if (it === 'dryer') {
    // cord first, down and away
    const drop = Math.min(150, Math.max(30, y - 16));
    for (const [w, c] of [[7, INK], [3.6, '#3B3440']] as [number, string][]) {
      g.beginPath(); g.moveTo(0, -20); g.bezierCurveTo(-inw * 2, -50, -inw * 34, -drop * 0.45, -inw * 14, -drop);
      g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.stroke();
    }
    g.scale(inw, 1);             // the nozzle looks inward, at the hair
    paint(g, rounded([[-9, 16], [9, 16], [7, -20], [-8, -20]], 5), '#D8604A', shade, () => { line(g, [[-10, -13], [10, -13]], 3, '#A8402F'); }, 4.6);
    paint(g, rounded([[24, 34], [40, 36], [40, 12], [24, 14]], 3), '#2E2A36', shade, () => { for (const yy of [19, 25, 31]) line(g, [[34, yy], [42, yy]], 2, '#6B6478'); }, 4.6);
    paint(g, rounded([[-22, 38], [28, 36], [28, 12], [-22, 10]], 12), '#EE765C', shade, () => {
      curve(g, [-16, 33], [2, 36], [20, 32], 3.4, '#FFAE98');
      line(g, [[21, 8], [21, 40]], 4, '#FBE3D6');
    }, 5);
    paint(g, ellipse(-11, 24, 8, 8), '#C9503C', 0, () => { for (const yy of [20, 24, 28]) line(g, [[-20, yy], [-2, yy]], 1.8, '#7E2B1F'); }, 2.6);
    paint(g, rounded([[7, 4], [12, 4], [12, -6], [7, -6]], 2), '#FBE3D6', 0, undefined, 2);
  } else if (it === 'comb') {
    g.translate(inw * 4, 12);
    paint(g, path(p => {
      p.moveTo(-21, 8); p.lineTo(21, 8); p.lineTo(21, -8);
      for (let i = 0; i < 10; i++) { const xx = 21 - i * 4.2; p.lineTo(xx - 1.8, -8); p.lineTo(xx - 2.2, 0); p.lineTo(xx - 3.6, 0); p.lineTo(xx - 4.2, -8); }
      p.closePath();
    }), '#C77F3A', shade, () => { line(g, [[-17, 4.5], [17, 4.5]], 2, '#F2C181'); }, 3.6);
  } else if (it === 'phone') {
    g.translate(inw * 1, 10);
    paint(g, rounded([[-10, 21], [10, 21], [10, -19], [-10, -19]], 4), '#2B2F42', shade, () => { line(g, [[-6, -14], [-6, 17]], 2, '#4A5070'); }, 4.4);
    paint(g, rounded([[-7, 18], [1, 18], [1, 8], [-7, 8]], 2.5), '#161826', 0, undefined, 1.6);
    g.fillStyle = '#8FB7E8'; g.fill(ellipse(-3, 15, 2, 2)); g.fill(ellipse(-3, 11, 2, 2));
  } else if (it === 'tablet') {
    g.translate(inw * 20, 10);
    paint(g, rounded([[-34, 24], [34, 24], [34, -23], [-34, -23]], 7), '#8C95AE', shade, () => {
      line(g, [[-30, 20], [30, 20]], 2, '#C3CADB');
      paint(g, rounded([[0, 9], [8, 0], [0, -9], [-8, 0]], 1), '#B8BFD2', 0, undefined, 1.6);
    }, 5);
    g.fillStyle = INK; g.fill(ellipse(-26, 16, 3.4, 3.4));
  } else if (it === 'notebook') {
    g.translate(inw * 10, 14);
    paint(g, rounded([[-34, 22], [34, 22], [34, -20], [-34, -20]], 5), '#1E6E78', shade, undefined, 4.8);
    for (const s of [-1, 1]) {
      paint(g, rounded([[s * 1, 18], [s * 30, 19], [s * 30, -16], [s * 1, -18]], 2), '#FFFBF0', 0, () => {
        for (let j = 0; j < 4; j++) line(g, [[s * 5, 10 - j * 7], [s * 26, 10.5 - j * 7]], 1.5, '#8FA6C9');
        if (s < 0) for (let j = 0; j < 3; j++) curve(g, [-26, 12 - j * 7], [-16, 15 - j * 7], [-8 - j * 3, 11.5 - j * 7], 1.8, '#2F3E78');
      }, 2.4);
    }
    line(g, [[0, 19], [0, -19]], 2.4);
  } else if (it === 'pen') {
    g.rotate(side * -0.55); g.translate(0, 6);
    paint(g, rounded([[-3.4, 20], [3.4, 20], [3.4, -12], [-3.4, -12]], 2.6), '#2F3E78', shade, () => { line(g, [[-4, 13], [4, 13]], 2.4, MUSTARD); }, 3.4);
    paint(g, path(p => { p.moveTo(-3, -12); p.lineTo(3, -12); p.lineTo(0, -21); p.closePath(); }), '#D9DEE6', 0, undefined, 2.6);
    line(g, [[3.4, 18], [3.4, 4]], 2, '#D9DEE6');
  } else if (it === 'pillow') {
    g.scale(0.82, 1.16);                 // about 95 wide and 85 high
    const p = path(q => {
      q.moveTo(-50, 36); q.quadraticCurveTo(0, 26, 50, 36); q.quadraticCurveTo(60, 32, 56, 22); q.quadraticCurveTo(48, 0, 58, -28); q.quadraticCurveTo(60, -40, 48, -36);
      q.quadraticCurveTo(0, -26, -48, -36); q.quadraticCurveTo(-60, -40, -58, -28); q.quadraticCurveTo(-48, 0, -56, 22); q.quadraticCurveTo(-60, 32, -50, 36); q.closePath();
    });
    paint(g, p, '#FFFCF4', shade, () => {
      for (const xx of [-34, -24, 24, 34]) curve(g, [xx, 40], [xx * 0.82, 0], [xx, -40], Math.abs(xx) > 30 ? 6 : 2.6, TEAL);
      curve(g, [-14, 12], [-4, 4], [10, 9], 2.4, '#D9C6A4'); curve(g, [-44, -22], [-32, -18], [-24, -24], 2.2, '#D9C6A4'); curve(g, [30, 22], [38, 18], [46, 24], 2.2, '#D9C6A4');
    }, 6);
  } else if (it === 'boot') {
    g.translate(0, -10);
    paint(g, rounded([[-12, 22], [12, 22], [13, 0], [28, -8], [29, -22], [-14, -22]], 8), '#D79A52', shade, () => {
      line(g, [[-16, 14], [16, 14]], 2, '#8F5B2A', [4, 3]);
      for (const yy of [8, 0, -6]) { line(g, [[4, yy + 3], [13, yy - 2]], 2.2, '#4A2A1C'); line(g, [[4, yy - 2], [13, yy + 3]], 2.2, '#4A2A1C'); }
    }, 5);
    paint(g, rounded([[-15, -16], [30, -16], [30, -26], [-15, -26]], 4), '#4A3128', shade, () => { for (let i = -12; i < 30; i += 7) line(g, [[i, -26], [i, -22]], 2); }, 4.6);
    paint(g, rounded([[-14, 27], [14, 27], [14, 19], [-14, 19]], 3), '#8F5B2A', 0, undefined, 3.4);
  } else if (it === 'ball') {
    g.translate(inw * 8, 24);
    const c = ellipse(0, 0, 25, 25);
    paint(g, c, '#FBF7EE', shade, () => {
      const penta = (px: number, py: number, r: number, a0: number) => {
        const q = path(p => { for (let i = 0; i < 5; i++) { const a = a0 + (i * Math.PI * 2) / 5; if (i) p.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); else p.moveTo(px + Math.cos(a) * r, py + Math.sin(a) * r); } p.closePath(); });
        g.fillStyle = '#241A22'; g.fill(q);
      };
      penta(1, 1, 9.5, Math.PI / 2);
      for (let i = 0; i < 5; i++) {
        const a = Math.PI / 2 + (i * Math.PI * 2) / 5;
        line(g, [[1 + Math.cos(a) * 9, 1 + Math.sin(a) * 9], [1 + Math.cos(a) * 18, 1 + Math.sin(a) * 18]], 2, '#6B5F68');
        penta(1 + Math.cos(a) * 26, 1 + Math.sin(a) * 26, 9, a + Math.PI);
      }
    }, 5.6, 10);
  } else {
    // the plug with its cable
    const drop = Math.min(120, Math.max(30, y - 14));
    for (const [w, c] of [[7, INK], [3.6, '#E9ECF2']] as [number, string][]) {
      g.beginPath(); g.moveTo(0, -8); g.bezierCurveTo(inw * 2, -36, -inw * 30, -drop * 0.5, -inw * 10, -drop);
      g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.stroke();
    }
    g.rotate(side * -0.5); g.translate(0, 10);
    for (const xx of [-4, 4]) { line(g, [[xx, 8], [xx, 20]], 6, INK); line(g, [[xx, 8], [xx, 19]], 2.6, '#D9DEE6'); }
    paint(g, rounded([[-10, 12], [10, 12], [8, -14], [-8, -14]], 5), '#F4F6FA', shade, () => { line(g, [[-10, 5], [10, 5]], 2, '#B9BFCC'); }, 4);
  }
  g.restore();
}

// ---------------------------------------------------------------- the duffel
/** 0 = hanging at the hip, 1 = held open in front with both hands (when both hands are at its mouth) */
function held(p: Pose): number {
  const near = (h: V2, x: number) => Math.min(1, Math.max(0, (28 - Math.hypot(h[0] - x, h[1] - 82)) / 20));
  return Math.min(near(p.armL.hand, -39), near(p.armR.hand, 39));
}
function bagPlace(p: Pose): { c: V2; a: number; k: number } {
  const k = held(p), hang = torsoPoint(p, 57, 10);
  return { c: [hang[0] * (1 - k), hang[1] * (1 - k) + 60 * k], a: (0.09 - p.lean * 0.6) * (1 - k), k };
}
const strap = (g: G, a: V2, c: V2, b: V2) => {
  curve(g, a, c, b, 15, INK); curve(g, a, c, b, 8.4, MUSTARD); curve(g, a, c, b, 1.4, '#9B661C', [3, 3]);
};
/** the part of the strap that passes behind the shoulder */
export function drawStrapBehind(g: G, s: HeroSpec) {
  if (!s.bag) return;
  const { k } = bagPlace(s.pose);
  if (k > 0.5) return;
  strap(g, torsoPoint(s.pose, 40, 104), torsoPoint(s.pose, 70, 86), torsoPoint(s.pose, 68, 30));
}
export function drawBag(g: G, s: HeroSpec) {
  if (!s.bag) return;
  const p = s.pose, sh = s.shade!, messy = s.bag === 'messy';
  const { c, a, k } = bagPlace(p);
  if (k <= 0.5) strap(g, torsoPoint(p, 40, 103), torsoPoint(p, 20, 70), [c[0] - 28 * Math.cos(a), c[1] - 28 * Math.sin(a) + 18]);
  g.save();
  g.translate(c[0], c[1]); g.rotate(a);
  if (messy || k > 0) {
    // the mouth gapes: dark inside, things spilling over the edge
    paint(g, ellipse(0, 24, 42, 14 + 6 * k), '#123F42', 0, undefined, 5.4);
    paint(g, rounded([[-32, 24], [-12, 40], [8, 28], [-6, 20]], 8), '#F4E3BE', sh, () => { line(g, [[-30, 30], [6, 36]], 4, '#1E7F7C'); }, 4);
    paint(g, rounded([[2, 24], [18, 36], [34, 27], [26, 18]], 7), '#7A5538', sh, undefined, 4);
  }
  const body = path(q => {
    const top = messy || k > 0 ? 22 : 30;
    q.moveTo(-42, top); q.quadraticCurveTo(0, messy || k > 0 ? 12 : 36, 42, top);
    q.bezierCurveTo(58, top - 6, 60, -26, 44, -30); q.quadraticCurveTo(0, -36, -44, -30); q.bezierCurveTo(-60, -26, -58, top - 6, -42, top); q.closePath();
  });
  paint(g, body, TEAL, sh, () => {
    for (let y = -34; y < 40; y += 5) line(g, [[-62, y], [62, y + 2]], 1, 'rgba(10,50,54,0.18)');
    for (const xx of [-28, 28]) { line(g, [[xx, -40], [xx, 40]], 10, MUSTARD); for (const e of [-6, 6]) line(g, [[xx + e, -40], [xx + e, 40]], 1.6, '#0F5553'); line(g, [[xx, -40], [xx, 40]], 1.3, '#9B661C', [3, 3]); }
    curve(g, [-58, -18], [0, -25], [58, -18], 2.6, '#14615F');
    curve(g, [-46, 8], [-44, -8], [-52, -16], 2.2, '#14615F'); curve(g, [46, 8], [44, -8], [52, -16], 2.2, '#14615F');
  }, 6.6, 15);
  // leather patch with a small ornament
  paint(g, rounded([[-12, 8], [12, 8], [12, -13], [-12, -13]], 4), '#9C5A32', sh, () => {
    paint(g, rounded([[0, 4], [6.5, -2.5], [0, -9], [-6.5, -2.5]], 0.5), MUSTARD, 0, undefined, 0);
    for (const e of [-1, 1]) curve(g, [e * 6, -2.5], [e * 11, 6], [e * 7.5, 1], 1.6, CREAM);
  }, 2.8);
  if (messy) {
    paint(g, rounded([[24, 22], [44, 24], [60, -4], [62, -34], [46, -36], [45, -8]], 8), '#DB6A50', sh, () => { line(g, [[44, -28], [66, -26]], 2.2, '#FBC0A8', [3, 3]); }, 5);
    paint(g, rounded([[-44, 22], [-26, 20], [-34, -10], [-54, -8]], 6), '#FFF1D8', sh, () => { line(g, [[-60, 0], [-24, -4]], 5, '#1E7F7C'); }, 4.6);
    for (let i = 0; i < 4; i++) line(g, [[-51 + i * 5, -9 - i * 0.5], [-52 + i * 5, -15 - i * 0.5]], 2.6, '#FFF1D8');
  } else if (k <= 0) {
    curve(g, [-40, 25], [0, 38], [40, 25], 5, INK); curve(g, [-39, 25], [0, 38], [39, 25], 2, '#D9DEE6', [2.2, 2]);
    paint(g, rounded([[30, 26], [36, 27], [38, 15], [32, 15]], 2), MUSTARD, 0, undefined, 2.4);
  }
  if (!messy && k <= 0) { curve(g, [-30, 28], [0, 58], [28, 29], 12, INK); curve(g, [-30, 28], [0, 58], [28, 29], 6.4, MUSTARD); }
  g.restore();
}
