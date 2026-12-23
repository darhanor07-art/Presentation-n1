// Clothes: torso, hood and collars, sleeves and trouser legs with their painted detail.
import type { HeroSpec, Outfit, Pose, V2 } from '../types';
import { HIP_Y, elbowOf, hipJoint, kneeOf, shoulderAt, torsoPoint } from './pose';
import {
  G, INK, SHADE, SKIN, SKIN_SHADE, Tube, along, cuff, curve, ellipse, inkOf, line, mix, paint, path, ring, rounded,
  shadeOf, tubeFill, tubeInk, tubeOf, tubeShade,
} from './body';

const NAVY = '#2F3E78', BRICK = '#B5493C', CREAM = '#FFF1D6', TEAL = '#1E7F7C';
const HOOD_GREY = '#B8C0CE', COAT = '#2B3C70', TEE = '#DB6A50', SWEAT = '#26365F', KIT = '#45AEE6', GOLD = '#F2B531', PYJ = '#F4D3AE', THERMAL = '#A59A91', SHORTS = '#1F2A52';
export const PANTS: Record<Outfit, string> = { coat: '#7A5538', hoodie: '#7A5538', tee: '#7A5538', shirt: '#2C3042', kit: SHORTS, pyjama: PYJ };

// ---------------------------------------------------------------- melange knit
let melTile: HTMLCanvasElement | null = null;
function melange(g: G): CanvasPattern {
  if (!melTile) {
    melTile = document.createElement('canvas'); melTile.width = melTile.height = 128;
    const t = melTile.getContext('2d')!;
    t.fillStyle = HOOD_GREY; t.fillRect(0, 0, 128, 128);
    const cols = ['#A5AEBF', '#CBD2DD', '#98A1B4', '#D6DCE6'];
    for (let i = 0; i < 900; i++) {
      const h = (n: number) => { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
      t.fillStyle = cols[i % 4];
      t.fillRect(h(1) * 127, h(2) * 127, 1.6, 2.4 + h(3) * 3.4);
    }
  }
  const p = g.createPattern(melTile, 'repeat')!;
  p.setTransform(new DOMMatrix().scale(0.5, 0.5));
  return p;
}
const base = (g: G, o: Outfit): string | CanvasPattern =>
  o === 'hoodie' || o === 'coat' ? melange(g) : o === 'tee' ? TEE : o === 'shirt' ? SWEAT : o === 'kit' ? KIT : PYJ;

// ---------------------------------------------------------------- ornament and prints
/** a woven band along a line: ram's-horn hooks, diamonds and little crosses */
export function ornament(g: G, pts: V2[], wide: number) {
  line(g, pts, wide + 3.2, NAVY);
  line(g, pts, wide, CREAM);
  const k = wide / 12, step = 11.5 * k;
  let run = step * 0.55, n = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (run <= d) {
      const q = mix(a, b, run / d);
      g.save(); g.translate(q[0], q[1]); g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); g.scale(k, k);
      const m = n % 4;
      if (m === 0 || m === 2) {
        g.scale(1, m === 0 ? 1 : -1);
        g.strokeStyle = NAVY; g.lineWidth = 1.9; g.lineCap = 'round';
        g.beginPath();
        for (const s of [-1, 1]) { g.moveTo(0, -4.6); g.lineTo(0, 0); g.bezierCurveTo(s * 0.6, 4.6, s * 5.4, 5, s * 4.6, 1.2); g.quadraticCurveTo(s * 3.4, -0.8, s * 2.2, 1.2); }
        g.stroke();
      } else if (m === 1) {
        g.fillStyle = BRICK; g.beginPath(); g.moveTo(-4.4, 0); g.lineTo(0, 4.8); g.lineTo(4.4, 0); g.lineTo(0, -4.8); g.fill();
        g.fillStyle = CREAM; g.fillRect(-1.3, -1.3, 2.6, 2.6);
      } else {
        g.fillStyle = NAVY; g.fillRect(-1.1, -4, 2.2, 8); g.fillRect(-4, -1.1, 8, 2.2);
      }
      g.restore();
      run += step; n++;
    }
    run -= d;
  }
}
function moon(g: G, x: number, y: number, r: number) {
  g.fillStyle = TEAL; g.beginPath(); g.arc(x, y, r, Math.PI * 0.42, Math.PI * 1.58); g.quadraticCurveTo(x - r * 1.25, y, x + Math.cos(Math.PI * 0.42) * r, y + Math.sin(Math.PI * 0.42) * r); g.fill();
}
function star(g: G, x: number, y: number, r: number) {
  g.fillStyle = TEAL; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, k = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
  g.fill();
}
function printTube(g: G, t: Tube, from = 0.1) {
  let i = 0;
  for (let s = from * t.len; s < t.len - 10; s += 17, i++) {
    const q = along(t, s / t.len), off = (i % 2 ? 1 : -1) * q.w * 0.2;
    const x = q.p[0] - Math.sin(q.a) * off, y = q.p[1] + Math.cos(q.a) * off;
    if (i % 2) star(g, x, y, 4.2); else moon(g, x, y, 4.4);
  }
}

// ---------------------------------------------------------------- torso
/** the barrel of the body in its own frame: origin at the hips, y up */
function torsoShape(wide = 1): Path2D {
  return path(p => {
    const x = (v: number) => v * wide;
    p.moveTo(x(-30), 106);
    p.bezierCurveTo(x(-46), 102, x(-53), 93, x(-53), 80);
    p.bezierCurveTo(x(-54), 66, x(-59), 48, x(-58), 30);
    p.bezierCurveTo(x(-57.5), 18, x(-54), 7, x(-51), -4);
    p.quadraticCurveTo(0, -12, x(51), -4);
    p.bezierCurveTo(x(54), 7, x(57.5), 18, x(58), 30);
    p.bezierCurveTo(x(59), 48, x(54), 66, x(53), 80);
    p.bezierCurveTo(x(53), 93, x(46), 102, x(30), 106);
    p.closePath();
  });
}
function torsoFrame(g: G, p: Pose) {
  g.translate(p.hip[0], HIP_Y + p.hip[1]);
  g.rotate(-p.lean);
  g.scale(1 + 0.1 * p.sq, 1 - 0.18 * p.sq);
}
function torsoWorld(p: Pose, wide: number): Path2D {
  const m = new DOMMatrix().translate(p.hip[0], HIP_Y + p.hip[1]).rotate((-p.lean * 180) / Math.PI).scale(1 + 0.1 * p.sq, 1 - 0.18 * p.sq);
  const q = new Path2D(); q.addPath(torsoShape(wide), m); return q;
}
const wideOf = (o: Outfit) => (o === 'coat' ? 1.07 : 1);
const folds = (g: G, col: string, list: [V2, V2, V2][], w = 2.6) => { for (const [a, c, b] of list) curve(g, a, c, b, w, col); };
const creases = (g: G, col: string) => folds(g, col, [[[-52, 58], [-42, 52], [-34, 54]], [[52, 56], [44, 49], [36, 50]], [[-54, 16], [-46, 17], [-40, 23]], [[54, 14], [46, 15], [42, 20]]]);

function ribBand(g: G, col: string | CanvasPattern, y0: number, y1: number, half: number, shade: number, rib = 'rgba(22,12,14,0.26)') {
  paint(g, rounded([[-half, y1], [half, y1], [half - 2.5, y0], [-half + 2.5, y0]], 5), col, shade, () => {
    for (let x = -half + 4; x < half; x += 5.4) line(g, [[x, y0 - 2], [x, y1 + 2]], 1.7, rib);
  }, 4.4);
}
function hoodieFront(g: G, turn: number, shade: number, mel: CanvasPattern) {
  const dx = turn * 13;
  // kangaroo pocket
  const pocket = path(q => {
    q.moveTo(dx - 27, 37); q.lineTo(dx + 27, 37);
    q.quadraticCurveTo(dx + 31, 20, dx + 44, 13); q.lineTo(dx + 43, 2); q.quadraticCurveTo(dx, -1, dx - 43, 2); q.lineTo(dx - 44, 13);
    q.quadraticCurveTo(dx - 31, 20, dx - 27, 37); q.closePath();
  });
  paint(g, pocket, mel, shade, undefined, 2.6, 9);
  for (const s of [-1, 1]) curve(g, [dx + s * 24, 34], [dx + s * 29, 17], [dx + s * 40, 10], 1.5, '#6E7890', [3.5, 3]);
  line(g, [[dx - 23, 33.5], [dx + 23, 33.5]], 1.5, '#6E7890', [3.5, 3]);
}
function zip(g: G, dx: number, y0: number, y1: number, tape: string) {
  line(g, [[dx, y0], [dx, y1]], 7.5, INK);
  line(g, [[dx, y0], [dx, y1]], 4.4, tape);
  line(g, [[dx, y0], [dx, y1]], 2.6, '#E7ECF2', [2, 2.2]);
  paint(g, rounded([[dx - 3.2, y0 + 3], [dx + 3.2, y0 + 3], [dx + 2.6, y0 - 9], [dx - 2.6, y0 - 9]], 2), '#D9DEE6', 0, undefined, 2.2);
}
/** the hood's opening lying on the chest, with its ornament: the collar that covers the join with the head */
function hoodCollar(g: G, turn: number, shade: number, mel: CanvasPattern) {
  const dx = turn * 9;
  const q = path(p => {
    p.moveTo(-57, 102); p.bezierCurveTo(-52, 77, -24 + dx, 63, dx, 61); p.bezierCurveTo(24 + dx, 63, 52, 77, 57, 102);
    p.quadraticCurveTo(49, 112, 37, 110); p.bezierCurveTo(27, 93, 13 + dx, 87, dx, 87); p.bezierCurveTo(-13 + dx, 87, -27, 93, -37, 110);
    p.quadraticCurveTo(-49, 112, -57, 102); p.closePath();
  });
  paint(g, q, mel, shade, () => {
    const pts: V2[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, u = 1 - t;
      // the middle line of the roll
      const x = u * u * u * -49 + 3 * u * u * t * (-40) + 3 * u * t * t * (40) + t * t * t * 49 + dx * 3 * u * t * 1.33;
      const y = u * u * u * 105 + 3 * u * u * t * 62 + 3 * u * t * t * 62 + t * t * t * 105;
      pts.push([x, y]);
    }
    ornament(g, pts, 11);
  }, 5);
  curve(g, [dx - 14, 86], [dx, 83], [dx + 14, 86], 2.4, '#7C8599');
}
function digits10(g: G, x: number, y: number) {
  const one = rounded([[x - 17, y + 12], [x - 8, y + 16], [x - 5, y + 16], [x - 5, y - 15], [x - 12, y - 15], [x - 12, y + 7], [x - 17, y + 6]], 1.5);
  const zero = path(p => { p.ellipse(x + 10, y + 0.5, 11, 16, 0, 0, Math.PI * 2); p.ellipse(x + 10, y + 0.5, 4, 9, 0, 0, Math.PI * 2, true); });
  for (const p of [one, zero]) { inkOf(g, p, 2.6); g.fillStyle = GOLD; g.fill(p, 'nonzero'); }
}

export function drawTorso(g: G, s: HeroSpec) {
  const p = s.pose, o = s.outfit, sh = s.shade!, dx = p.turn * 13, back = s.view === 'back';
  g.save();
  torsoFrame(g, p);
  const body = torsoShape(wideOf(o));
  const mel = melange(g);
  if (o === 'coat') {
    paint(g, body, mel, 0);
    g.save(); g.clip(body);
    if (!back) { hoodieFront(g, p.turn, 0, mel); zip(g, dx, 62, 36, '#6E7890'); }
    g.restore();
    // the puffer jacket, open
    const panels = back ? [torsoShape(1.07)] : [
      path(q => { q.moveTo(dx - 13, 108); q.quadraticCurveTo(dx - 11, 50, dx - 21, -20); q.lineTo(-90, -20); q.lineTo(-90, 120); q.closePath(); }),
      path(q => { q.moveTo(dx + 13, 108); q.quadraticCurveTo(dx + 11, 50, dx + 21, -20); q.lineTo(90, -20); q.lineTo(90, 120); q.closePath(); }),
    ];
    for (const panel of panels) {
      g.save(); g.clip(body);
      g.fillStyle = COAT; g.fill(panel);
      g.clip(panel);
      for (const y of [8, 29, 50, 71, 90]) {
        curve(g, [-70, y + 3], [0, y - 7], [70, y + 3], 2.8, '#141B38');
        curve(g, [-70, y - 1.5], [0, y - 11.5], [70, y - 1.5], 3.2, '#4A62A6');
      }
      g.restore();
      if (!back) { g.save(); g.clip(body); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(panel); g.restore(); }
    }
    if (!back) for (const k of [-1, 1]) {
      line(g, [[dx + k * 17.5, 56], [dx + k * 21.5, -10]], 2.2, '#C9D2EC', [1.6, 2.4]);
      line(g, [[k * 37, 33], [k * 47, 13]], 3.4, INK); line(g, [[k * 37, 33], [k * 47, 13]], 1.4, '#8C9BD0', [2, 2]);
    }
    shadeOf(g, body, sh, 15);
    g.strokeStyle = INK; g.lineWidth = 3; g.stroke(body);
  } else if (o === 'hoodie') {
    paint(g, body, mel, sh, () => {
      creases(g, '#8A93A8');
      if (!back) { hoodieFront(g, p.turn, 0, mel); zip(g, dx, 62, 36, '#6E7890'); }
      else { curve(g, [-40, 66], [0, 52], [40, 66], 2, '#8A93A8'); line(g, [[0, 30], [0, -8]], 1.5, '#7C8599', [3.5, 3]); }
    });
    ribBand(g, mel, -11, 3, 51, sh);
  } else if (o === 'tee') {
    paint(g, body, TEE, sh, () => {
      creases(g, '#B24C38');
      folds(g, '#B24C38', [[[-30, 14], [-12, 8], [4, 12]], [[20, 22], [30, 18], [38, 20]]]);
      line(g, [[-60, 0], [60, 0]], 1.6, '#FBC0A8', [3.5, 3]);
      line(g, [[-46, 92], [-53, 76]], 1.8, '#B24C38'); line(g, [[46, 92], [53, 76]], 1.8, '#B24C38');
    });
    if (!back) {
      paint(g, path(q => { q.moveTo(-34, 110); q.quadraticCurveTo(dx * 0.6, 56, 34, 110); q.closePath(); }), SKIN, 0, undefined, 0);
      curve(g, [-34, 107], [dx * 0.6, 56], [34, 107], 11, INK); curve(g, [-33, 108], [dx * 0.6, 58], [33, 108], 6, '#B9503C');
    }
  } else if (o === 'shirt') {
    paint(g, path(q => { q.moveTo(-46, -1); q.lineTo(46, -1); q.quadraticCurveTo(42, -19, 14, -16); q.lineTo(dx, -9); q.lineTo(-14, -16); q.quadraticCurveTo(-42, -19, -46, -1); q.closePath(); }), '#FBFAF5', sh, undefined, 4.4);
    paint(g, body, SWEAT, sh, () => {
      creases(g, '#17213E');
      line(g, [[-36, 100], [-44, 66]], 2, '#4A5C94', [3, 3]); line(g, [[36, 100], [44, 66]], 2, '#4A5C94', [3, 3]);
    });
    ribBand(g, SWEAT, -9, 5, 51, sh, 'rgba(120,140,200,0.35)');
    if (!back) {
      curve(g, [-36, 105], [dx * 0.7, 52], [36, 105], 11, INK); curve(g, [-35, 106], [dx * 0.7, 54], [35, 106], 6.4, '#1B2849');
      for (const k of [-1, 1]) paint(g, rounded([[dx * 0.7 + k * 2, 82], [k * 28, 108], [k * 44, 92], [dx * 0.7 + k * 23, 59]], 3), '#FBFAF5', k === sh ? sh : 0, () => {
        line(g, [[k * 39, 91], [dx * 0.7 + k * 23, 64], [dx * 0.7 + k * 8, 79]], 1.3, '#B9BCC8', [3, 2.4]);
      }, 4, 6);
      paint(g, ellipse(dx * 0.7, 72, 3, 3), '#FBFAF5', 0, undefined, 2);
    } else paint(g, rounded([[-30, 106], [30, 106], [26, 90], [-26, 90]], 5), '#FBFAF5', 0, undefined, 4);
  } else if (o === 'kit') {
    paint(g, body, KIT, sh, () => {
      for (let x = -48; x < 60; x += 14) line(g, [[x, -20], [x, 110]], 4, 'rgba(255,255,255,0.09)');
      for (const k of [-1, 1]) { curve(g, [k * 46, 80], [k * 48, 40], [k * 50, -14], 6, GOLD); curve(g, [k * 39, 78], [k * 41, 40], [k * 43, -14], 2.2, GOLD); }
      folds(g, '#2C86BC', [[[-40, 18], [-26, 10], [-12, 14]], [[18, 12], [32, 9], [40, 16]]]);
      line(g, [[-60, 2], [60, 2]], 5, GOLD);
    });
    if (back) digits10(g, 0, 46);
    else {
      paint(g, path(q => { q.moveTo(-32, 110); q.lineTo(dx * 0.6, 66); q.lineTo(32, 110); q.closePath(); }), SKIN, 0, undefined, 0);
      line(g, [[-33, 108], [dx * 0.6, 65], [33, 108]], 11, INK); line(g, [[-33, 108], [dx * 0.6, 65], [33, 108]], 5.6, GOLD);
      digits10(g, dx, 34);
    }
  } else {
    paint(g, body, PYJ, sh, () => {
      const at: [number, number][] = [[-42, 72], [-24, 50], [-44, 30], [-22, 14], [-38, -2], [26, 64], [42, 44], [20, 30], [38, 14], [18, 2], [46, 74], [-12, 68], [44, -6]];
      at.forEach(([x, y], i) => (i % 2 ? star(g, x, y, 4.6) : moon(g, x, y, 5)));
      creases(g, '#D0A77F');
      line(g, [[-60, 1], [60, 1]], 2.4, TEAL);
    });
    if (!back) {
      paint(g, path(q => { q.moveTo(-32, 110); q.lineTo(dx * 0.6, 64); q.lineTo(32, 110); q.closePath(); }), SKIN, 0, undefined, 0);
      line(g, [[dx - 5, 62], [dx - 5, -6]], 2.2, TEAL); line(g, [[dx + 5, 60], [dx + 5, -7]], 2.2, TEAL);
      for (const y of [48, 29, 10]) { paint(g, ellipse(dx, y, 3.4, 3.4), CREAM, 0, undefined, 2.2); line(g, [[dx - 1.2, y], [dx + 1.2, y]], 1, TEAL); }
      for (const k of [-1, 1]) {
        const c = rounded([[dx * 0.6 + k * 1, 64], [k * 24, 108], [k * 44, 98], [dx * 0.6 + k * 30, 63], [dx * 0.6 + k * 13, 56]], 7);
        paint(g, c, '#FADFC0', k === sh ? sh : 0, undefined, 4, 6);
        line(g, [[k * 38, 95], [dx * 0.6 + k * 27, 66], [dx * 0.6 + k * 13, 60], [dx * 0.6 + k * 4, 66]], 1.8, TEAL);
      }
    }
  }
  g.restore();
  drawCollar(g, s);
}
/** the collar of hood and jacket: again over the tops of the sleeves */
export function drawCollar(g: G, s: HeroSpec) {
  const o = s.outfit, sh = s.shade!;
  if (s.view === 'back' || (o !== 'hoodie' && o !== 'coat')) return;
  g.save(); torsoFrame(g, s.pose);
  if (o === 'coat') for (const k of [-1, 1]) paint(g, rounded([[k * 36, 108], [k * 58, 97], [k * 60, 80], [k * 41, 82]], 8), COAT, k === sh ? sh : 0, undefined, 4.6, 6);
  hoodCollar(g, s.pose.turn, sh, melange(g));
  g.restore();
}

/** what lies behind the head: the hood */
export function drawHoodBehind(g: G, s: HeroSpec) {
  if (s.view === 'back' || (s.outfit !== 'hoodie' && s.outfit !== 'coat')) return;
  g.save(); torsoFrame(g, s.pose);
  const q = rounded([[-69, 96], [-58, 124], [0, 132], [58, 124], [69, 96], [40, 74], [-40, 74]], 22);
  paint(g, q, melange(g), s.shade!, () => {
    g.fillStyle = 'rgba(40,30,70,0.25)'; g.fill(ellipse(0, 112, 50, 20));
    curve(g, [-60, 92], [-62, 116], [-36, 124], 2, '#7C8599'); curve(g, [60, 92], [62, 116], [36, 124], 2, '#7C8599');
  });
  g.restore();
}
/** seen from behind: the hood hangs down the back, over the torso */
export function drawHoodBack(g: G, s: HeroSpec) {
  const o = s.outfit, sh = s.shade!;
  g.save(); torsoFrame(g, s.pose);
  if (o !== 'hoodie' && o !== 'coat') {
    // a collar that covers the join with the head
    const col = o === 'tee' ? TEE : o === 'shirt' ? '#FBFAF5' : o === 'kit' ? KIT : '#FADFC0';
    paint(g, rounded([[-36, 122], [36, 122], [44, 96], [-44, 96]], 11), col, sh, () => {
      curve(g, [-40, 112], [0, 104], [40, 112], o === 'kit' ? 6 : 3, o === 'kit' ? GOLD : o === 'pyjama' ? TEAL : 'rgba(22,12,14,0.3)');
    }, 5, 7);
    g.restore();
    return;
  }
  const q = path(p => { p.moveTo(-54, 110); p.quadraticCurveTo(-36, 125, 0, 123); p.quadraticCurveTo(36, 125, 54, 110); p.bezierCurveTo(56, 70, 24, 40, 0, 38); p.bezierCurveTo(-24, 40, -56, 70, -54, 110); p.closePath(); });
  paint(g, q, melange(g), sh, () => {
    const pts: V2[] = [];
    for (let i = 0; i <= 24; i++) { const t = i / 24, u = 1 - t; pts.push([u * u * u * -46 + 3 * u * u * t * -46 + 3 * u * t * t * 46 + t * t * t * 46, u * u * u * 112 + 3 * u * u * t * 40 + 3 * u * t * t * 40 + t * t * t * 112]); }
    ornament(g, pts, 11);
    line(g, [[0, 116], [0, 62]], 1.6, '#7C8599', [3.5, 3]);
  });
  g.restore();
}
/** round the neck: the towel, ends hanging; snow on the coat's shoulders */
export function drawNeckThings(g: G, s: HeroSpec) {
  const sh = s.shade!;
  g.save(); torsoFrame(g, s.pose);
  if (s.outfit === 'coat') {
    g.fillStyle = '#F4F8FF';
    for (const k of [-1, 1]) {
      const cap = path(q => { q.moveTo(k * 50, 94); q.quadraticCurveTo(k * 60, 89, k * 62, 72); q.quadraticCurveTo(k * 59, 77, k * 56, 75); q.quadraticCurveTo(k * 56, 82, k * 52, 82); q.quadraticCurveTo(k * 52, 89, k * 47, 90); q.closePath(); });
      g.fill(cap);
      for (const [x, y, r] of [[52, 70, 2], [61, 62, 2.2], [57, 56, 1.4], [46, 80, 1.6], [50, 61, 1.4]]) g.fill(ellipse(k * x, y, r, r));
    }
  }
  if (s.towel) {
    for (const k of [-1, 1]) {
      const end = path(q => { q.moveTo(k * 50, 94); q.quadraticCurveTo(k * 43, 62, k * 40, k < 0 ? 18 : 27); q.lineTo(k * 17, k < 0 ? 20 : 29); q.quadraticCurveTo(k * 19, 62, k * 22, 90); q.closePath(); });
      const y = k < 0 ? 19 : 28;
      paint(g, end, '#FFF1D8', sh, () => {
        for (const [dy, w, c] of [[10, 6, TEAL], [18, 2.4, TEAL]] as [number, number, string][]) line(g, [[k * 10, y + dy], [k * 55, y + dy - k * 1]], w, c);
        curve(g, [k * 34, 92], [k * 30, 66], [k * 32, 50], 1.8, '#D8C19A');
      }, 4.6, 7);
      for (let i = 0; i < 6; i++) line(g, [[k * (21.5 + i * 3.8), y - 1], [k * (21.5 + i * 3.8), y - 6]], 2.2, '#EBD7B0');
    }
    const band = path(q => { q.moveTo(-51, 97); q.bezierCurveTo(-32, 49, 32, 49, 51, 97); q.lineTo(36, 108); q.bezierCurveTo(18, 74, -18, 74, -36, 108); q.closePath(); });
    paint(g, band, '#FFF6E2', sh, () => { curve(g, [-42, 99], [0, 46], [42, 99], 1.8, '#D8C19A'); }, 4.4, 7);
  }
  g.restore();
}

// ---------------------------------------------------------------- arms
/** paints only what lies before fraction u of a tube (a flat hem instead of a round end) */
function flatEnd(g: G, t: Tube, u: number, draw: () => void) {
  const q = along(t, u);
  const clip = new Path2D();
  clip.addPath(path(p => p.rect(-400, -400, 800, 800)));
  const cut = new Path2D();
  cut.addPath(path(p => p.rect(0, -26, 60, 52)), new DOMMatrix().translate(q.p[0], q.p[1]).rotate((q.a * 180) / Math.PI));
  clip.addPath(cut);
  g.save(); g.clip(clip, 'evenodd'); draw(); g.restore();
}
export interface ArmGeom { wrist: V2; dir: number; tube: Tube }
export function armGeom(p: Pose, side: 'L' | 'R'): ArmGeom {
  const a = side === 'L' ? p.armL : p.armR, sh = shoulderAt(p, side), el = elbowOf(p, side);
  let dx = a.hand[0] - el[0], dy = a.hand[1] - el[1];
  if (Math.hypot(dx, dy) < 6) { dx = a.hand[0] - sh[0]; dy = a.hand[1] - sh[1]; }
  const dir = Math.atan2(dy, dx);
  const wrist: V2 = [a.hand[0] - Math.cos(dir) * 9, a.hand[1] - Math.sin(dir) * 9];
  return { wrist, dir, tube: tubeOf(sh, el, wrist, 29, 22.5) };
}
/**
 * The sleeve with its cuff. At the shoulder it melts into the body (with the seam and the collar over it); `root` = false leaves
 * the body and collar alone, for an arm painted a second time over the head or over a held pillow.
 */
export function drawSleeve(g: G, s: HeroSpec, side: 'L' | 'R', geo: ArmGeom, root = true) {
  const o = s.outfit, sh = s.shade!, t = geo.tube;
  const col = base(g, o), end = along(t, 1);
  const sleeveCol = o === 'coat' ? COAT : o === 'kit' ? THERMAL : col;
  const short = o === 'tee' ? 0.4 : o === 'kit' ? 0.42 : 1;
  const bare = o === 'tee';
  const arm = bare ? { ...t, w0: 23, w1: 19 } : o === 'coat' ? { ...t, w0: 32, w1: 25 } : o === 'kit' ? { ...t, w0: 25, w1: 21 } : t;
  const fillArm = () => {
    tubeFill(g, arm, bare ? SKIN : sleeveCol);
    if (o === 'pyjama') printTube(g, arm, 0.2);
  };
  tubeInk(g, arm);
  fillArm();
  tubeShade(g, arm, sh, bare ? SKIN_SHADE : SHADE);
  const top = { ...t, w0: 30, w1: 28 };
  if (short < 1) {
    flatEnd(g, top, short, () => {
      tubeInk(g, top, 4.6, 0, short);
      tubeFill(g, top, o === 'kit' ? KIT : TEE, 0, short);
      tubeShade(g, top, sh, SHADE, 0, short - 0.03);
    });
    ring(g, top, short, 4.6, INK, 1.08);
    ring(g, top, short - 0.07, o === 'kit' ? 5.4 : 2, o === 'kit' ? GOLD : '#FBC0A8', 0.9);
  }
  if (root) {
    // melt into the body: the outline inside the torso near the shoulder disappears
    g.save();
    g.clip(torsoWorld(s.pose, wideOf(o)));
    g.clip(ellipse(t.pts[0][0], t.pts[0][1] - 4, 23, 23));
    tubeFill(g, short < 1 ? top : arm, short < 1 ? (o === 'kit' ? KIT : TEE) : sleeveCol, 0, 0.45, 13);
    g.restore();

    // the seam of the set-in sleeve
    const k = side === 'L' ? -1 : 1, q = s.pose;
    const seamCol = o === 'hoodie' ? '#59617A' : o === 'coat' ? '#10162E' : o === 'tee' ? '#8E3526' : o === 'shirt' ? '#101830' : o === 'kit' ? '#1F6E9E' : '#B88F68';
    curve(g, torsoPoint(q, k * 40, 93), torsoPoint(q, k * 30, 78), torsoPoint(q, k * 39, 61), 2.8, seamCol);

    g.save();
    g.clip(ellipse(t.pts[0][0], t.pts[0][1] - 4, 25, 25));
    drawCollar(g, s);
    g.restore();
  }

  if (o === 'hoodie') {
    const pts: V2[] = [];
    for (let i = 0; i <= 14; i++) pts.push(along(t, 0.17 + (0.64 * i) / 14).p);
    ornament(g, pts, 10);
  } else if (o === 'coat') {
    for (let d = 26; d < arm.len - 14; d += 19) { ring(g, arm, d / arm.len, 2.8, '#141B38', 0.94); ring(g, arm, (d - 4) / arm.len, 2.6, '#4A62A6', 0.8); }
  } else if (o === 'shirt' || o === 'pyjama') {
    if (arm.len > 40) ring(g, arm, 0.52, 2, o === 'shirt' ? '#17213E' : '#D0A77F', 0.8);
  } else if (o === 'kit') {
    ring(g, arm, 0.7, 1.8, '#776D66', 0.85);
  }
  // cuffs
  if (o === 'hoodie') cuff(g, end.p, end.a, 23, 12, '#A9B2C3', sh);
  else if (o === 'coat') cuff(g, end.p, end.a, 24, 11, '#1B2750', sh, 'rgba(140,160,220,0.35)');
  else if (o === 'shirt') {
    cuff(g, end.p, end.a, 23, 13, SWEAT, sh, 'rgba(120,140,200,0.35)');
    cuff(g, [end.p[0] + Math.cos(end.a) * 3, end.p[1] + Math.sin(end.a) * 3], end.a, 21, 5, '#FBFAF5', sh, 'rgba(0,0,0,0)');
  } else if (o === 'kit') cuff(g, end.p, end.a, 21.5, 7, '#8B817A', sh);
  else if (o === 'pyjama') { cuff(g, end.p, end.a, 24, 9, '#FADFC0', sh, 'rgba(0,0,0,0)'); ring(g, arm, 1 - 9 / arm.len, 2.4, TEAL, 1); }
}

// ---------------------------------------------------------------- legs
const seamOf = (o: Outfit) => (o === 'shirt' ? '#555C78' : o === 'kit' ? '#46558E' : o === 'pyjama' ? '#1E7F7C' : '#B08560');
/** a thigh coming toward the lens (a chair, a lifted boot): only posed knees count, so a gait never does */
export const sitting = (p: Pose, side: 'L' | 'R') => !!(side === 'L' ? p.legL : p.legR).knee && kneeOf(p, side)[1] > HIP_Y + p.hip[1] - 23;

export function drawPelvis(g: G, s: HeroSpec) {
  const p = s.pose, x = p.hip[0], y = HIP_Y + p.hip[1], col = PANTS[s.outfit];
  paint(g, rounded([[x - 39, y + 14], [x + 39, y + 14], [x + 38, y - 9], [x + 8, y - 17], [x - 8, y - 17], [x - 38, y - 9]], 9), col, 0, undefined, 6);
}
export function drawLeg(g: G, s: HeroSpec, side: 'L' | 'R') {
  const p = s.pose, o = s.outfit, sh = s.shade!, k = side === 'L' ? -1 : 1;
  const leg = side === 'L' ? p.legL : p.legR, hip = hipJoint(p, side), knee = kneeOf(p, side), ankle = leg.foot, col = PANTS[o];
  const sit = sitting(p, side), feet = side === 'L' ? s.feetL : s.feetR;
  const sock = feet === 'sock' || feet === 'sockTorn' || feet === 'sockOrn';
  const gap = o === 'kit' ? 0 : sock ? 13 : feet === 'bare' ? 5 : 6;
  const d = Math.hypot(ankle[0] - knee[0], ankle[1] - knee[1]) || 1;
  const end: V2 = mix(ankle, knee, Math.min(0.6, gap / d));
  const parts: Tube[] = sit
    ? [tubeOf(hip, mix(hip, knee, 0.5), knee, 34, 39), tubeOf(knee, mix(knee, end, 0.5), end, 36, 27)]
    : [tubeOf(hip, knee, end, 34, 27.5)];

  if (o === 'kit') {
    // thermal leggings, long socks, then the shorts on top
    const all = parts;
    for (const t of all) { const u = { ...t, w0: t.w0 - 9, w1: t.w1 - 5 }; tubeInk(g, u); tubeFill(g, u, THERMAL); tubeShade(g, u, sh); }
    const low = all[all.length - 1], from = sit ? 0.4 : 0.8;
    const so = { ...low, w0: low.w0 - 8, w1: low.w1 - 3 };
    tubeInk(g, so, 4, from, 1); tubeFill(g, so, KIT, from, 1); tubeShade(g, so, sh, SHADE, from + 0.03, 1);
    for (const u of [from + 0.02, from + 0.08]) ring(g, so, u, 3.6, GOLD, 0.94);
    const top = sit ? { ...all[0], w0: 37, w1: 37 } : { ...all[0], w0: 37, w1: 31 };
    const to = sit ? 0.82 : 0.45;
    flatEnd(g, top, to, () => { tubeInk(g, top, 5, 0, to); tubeFill(g, top, col, 0, to); tubeShade(g, top, sh, SHADE, 0, to - 0.04); });
    ring(g, top, to, 4.6, INK, 1.08);
    ring(g, top, to - 0.08, 3.4, GOLD, 0.92);
    return;
  }
  for (let i = 0; i < parts.length; i++) {
    const t = parts[i];
    tubeInk(g, t, sit ? 5 : 5.8);
    tubeFill(g, t, col);
    tubeShade(g, t, sh);
    if (o === 'pyjama') printTube(g, t, 0.15);
  }
  const low = parts[parts.length - 1];
  // the side seam
  g.beginPath();
  for (let i = 0; i <= 10; i++) {
    const q = along(low, 0.14 + 0.72 * (i / 10));
    let nx = -Math.sin(q.a), ny = Math.cos(q.a); if (nx * k < 0) { nx = -nx; ny = -ny; }
    const x = q.p[0] + nx * q.w * 0.28, y = q.p[1] + ny * q.w * 0.28;
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  }
  g.strokeStyle = seamOf(o); g.lineWidth = 1.7; g.setLineDash([4, 3]); g.stroke(); g.setLineDash([]);
  // knee creases and the hem
  if (!sit) {
    const straight = Math.hypot(end[0] - hip[0], end[1] - hip[1]) / low.len;
    ring(g, low, 0.52, 2.2, 'rgba(22,12,14,0.35)', straight < 0.97 ? 0.8 : 0.45);
  } else curve(g, [knee[0] - 9, knee[1] - 14], [knee[0], knee[1] - 19], [knee[0] + 9, knee[1] - 14], 2.2, 'rgba(22,12,14,0.35)');
  if (o === 'pyjama') ring(g, low, 1 - 7 / low.len, 3, TEAL, 0.98);
  else ring(g, low, 1 - 7 / low.len, 2.4, 'rgba(22,12,14,0.45)', 0.94);
}
/** the top of the trousers again over the legs: one garment, with its fly and pockets */
export function drawWaist(g: G, s: HeroSpec) {
  const p = s.pose, o = s.outfit, x = p.hip[0], y = HIP_Y + p.hip[1], col = PANTS[o];
  g.fillStyle = col;
  g.fill(rounded([[x - 34, y + 14], [x + 34, y + 14], [x + 33, y - 9], [x + 3, y - 13], [x - 3, y - 13], [x - 33, y - 9]], 6));
  line(g, [[x, y - 6], [x, y - 20]], 3.2, INK);
  for (const k of [-1, 1]) curve(g, [x + k * 33, y - 1], [x + k * 24, y - 5], [x + k * 22, y - 15], 1.8, seamOf(o));
  if (o === 'kit') for (const k of [-1, 1]) line(g, [[x + k * 34, y + 4], [x + k * 36, y - 14]], 3.4, GOLD);
}
