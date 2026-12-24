// The soldiers' heads: four faces, their hair, the shako; the officer's plume; the survivor's wet face. Head space: origin at the head centre, y DOWN.
import type { FaceName, PersonSpec } from '../types';
import { INK, NOSE, OUT, SKIN, clamp, drawFace, ear, facePath, stroke, type FaceStyle, type G, type P } from './face';

export type Kind = 'soldier' | 'officer' | 'survivor';
export const lookOf = (s: PersonSpec) => (((Math.round(s.v ?? 0) % 4) + 4) % 4);
const HAIR: [string, string, string][] = [            // main, dark, glint
  ['#A8743F', '#734A26', '#DDB175'], ['#2E2120', '#160E0F', '#705248'], ['#C4632C', '#8C3D17', '#F0A362'], ['#A9A5AB', '#77737E', '#DDDAE0'],
];
const WET: [string, string, string] = ['#6E4A2D', '#47301F', '#D9C4A8'];
const SHAKO = '#2A2530', LEATHER = '#17131B', BRASS = '#E8B33C', BRASS_D = '#A87718';
const OFF_HAIR: [string, string, string] = ['#4A2F22', '#2A1913', '#8A6248'];

const shape = (d: (p: Path2D) => void) => { const p = new Path2D(); d(p); return p; };
function ink(g: G, p: Path2D, col: string, w = 4.2) { g.strokeStyle = INK; g.lineWidth = w * 2; g.stroke(p); g.fillStyle = col; g.fill(p); }
function inside(g: G, p: Path2D, f: () => void) { g.save(); g.clip(p); f(); g.restore(); }
const quad = (g: G, col: string, w: number, a: P, c: P, b: P) => stroke(g, col, w, () => { g.moveTo(a[0], a[1]); g.quadraticCurveTo(c[0], c[1], b[0], b[1]); });

// ------------------------------------------------------------------ head shapes
const WIDE: [number, number][] = [[0.99, 0.99], [1.035, 1], [0.965, 1.015], [1.015, 0.985]];
const pathFor = (v: number) => (turn: number) => { const q = new Path2D(); q.addPath(facePath(turn), new DOMMatrix().scale(WIDE[v][0], WIDE[v][1])); return q; };

// ------------------------------------------------------------------ hair
/** the tufts below the hat, in front of the ears */
function temples(g: G, col: [string, string, string], turn: number, ph: number) {
  for (const e of [-1, 1]) {
    const far = Math.max(0, turn * e);
    g.save(); g.translate(e * (-far * 9) + turn * 3, 0); g.scale(e, 1);
    const f = Math.sin(ph + e) * 1.4;
    const p = shape(q => {
      q.moveTo(48, -56); q.quadraticCurveTo(80, -52, 79, -24); q.quadraticCurveTo(82 + f, -10, 90 + f, -9);
      q.quadraticCurveTo(82, -1, 74, -6); q.quadraticCurveTo(76 + f, 5, 69 + f, 11); q.quadraticCurveTo(62, -4, 63, -20);
      q.quadraticCurveTo(59, -34, 46, -44); q.closePath();
    });
    ink(g, p, col[0], 3.6);
    quad(g, col[1], 2.6, [66, -38], [74, -22], [72, -10]);
    quad(g, col[2], 2.4, [62, -46], [73, -40], [74, -28]);
    g.restore();
  }
}
/** bare head: the mass behind the face */
function mass(g: G, col: [string, string, string], turn: number, wet = false) {
  const t = turn * 4;
  const p = shape(q => {
    if (wet) {
      q.moveTo(-72 + t, 44); q.quadraticCurveTo(-90 + t, 20, -84 + t, -24); q.bezierCurveTo(-84, -68, -48, -87, 2, -85);
      q.bezierCurveTo(50, -87, 85, -66, 84 + t, -22); q.quadraticCurveTo(89 + t, 18, 74 + t, 46); q.lineTo(66, 26); q.lineTo(-66, 26);
    } else {
      q.moveTo(-70, 20); q.quadraticCurveTo(-88, 2, -84, -26); q.quadraticCurveTo(-98, -46, -78, -56); q.quadraticCurveTo(-82, -84, -50, -82);
      q.quadraticCurveTo(-36, -104, -8, -92); q.quadraticCurveTo(20, -108, 40, -88); q.quadraticCurveTo(74, -90, 76, -60); q.quadraticCurveTo(98, -46, 84, -24);
      q.quadraticCurveTo(90, 2, 70, 20);
    }
    q.closePath();
  });
  ink(g, p, col[1], 4.6);
}
/** bare head: the hair over the forehead */
function fringe(g: G, col: [string, string, string], turn: number, ph: number) {
  g.save(); g.translate(turn * 7, 0);
  const f = Math.sin(ph) * 1.6;
  const p = shape(q => {
    q.moveTo(-73, -20); q.bezierCurveTo(-82, -62, -46, -84, 0, -82); q.bezierCurveTo(48, -86, 82, -60, 73, -18);
    q.quadraticCurveTo(66, -36, 56, -40); q.quadraticCurveTo(54, -30, 44 + f, -29); q.quadraticCurveTo(42, -42, 28, -48);
    q.quadraticCurveTo(18, -34, 2 + f, -35); q.quadraticCurveTo(10, -44, 6, -52); q.quadraticCurveTo(-14, -36, -34 + f, -38);
    q.quadraticCurveTo(-28, -44, -30, -50); q.quadraticCurveTo(-48, -36, -62, -38); q.quadraticCurveTo(-70, -32, -73, -20); q.closePath();
  });
  ink(g, p, col[0]);
  for (const [a, c, b] of [[[-52, -48], [-40, -68], [-12, -72]], [[-18, -50], [4, -66], [30, -66]], [[36, -48], [52, -52], [62, -40]]] as P[][]) quad(g, col[2], 3, a, c, b);
  quad(g, col[1], 2.6, [-6, -74], [20, -66], [28, -50]);
  g.restore();
}

// ------------------------------------------------------------------ the shako
/** head space; behind = seen from behind (no peak, no plate) */
export function shako(g: G, turn: number, shade: number, officer: boolean, behind: boolean) {
  const dx = turn * 7, t = turn * (behind ? -3 : 3);
  g.save(); g.translate(dx, 0);
  if (officer) {
    // the plume: white, red at the top
    const pl = shape(q => { q.moveTo(-8, -100); q.quadraticCurveTo(-26, -122, -18, -146); q.quadraticCurveTo(-14, -160, 3, -161); q.quadraticCurveTo(10, -155, 17, -156); q.quadraticCurveTo(19, -150, 28, -146); q.quadraticCurveTo(22, -138, 27, -130); q.quadraticCurveTo(18, -112, 9, -100); q.closePath(); });
    ink(g, pl, '#F7F4EE', 4);
    inside(g, pl, () => {
      g.fillStyle = '#C9302C'; g.beginPath(); g.moveTo(-40, -190); g.lineTo(44, -190); g.lineTo(44, -138); g.lineTo(18, -143); g.lineTo(8, -134); g.lineTo(-4, -144); g.lineTo(-40, -135); g.fill();
      quad(g, '#C7C2CC', 2.4, [-8, -122], [-14, -132], [-10, -142]); quad(g, '#C7C2CC', 2.4, [7, -122], [13, -132], [10, -140]);
    });
  }
  const H = officer ? -100 : -117;
  const body = shape(q => {
    q.moveTo(-63, -50); q.lineTo(-70 + t, H); q.quadraticCurveTo(t, H - 14, 70 + t, H); q.lineTo(63, -50);
    q.quadraticCurveTo(0, behind ? -42 : -62, -63, -50); q.closePath();
  });
  ink(g, body, SHAKO, 4.8);
  inside(g, body, () => {
    g.fillStyle = 'rgba(150,140,190,0.20)'; g.fillRect(shade > 0 ? -58 : 34, -135, 20, 95);       // sheen on the lit side
    g.fillStyle = 'rgba(0,0,0,0.30)'; g.fillRect(shade > 0 ? 44 : -74, -135, 30, 95);
    quad(g, officer ? BRASS : LEATHER, officer ? 8 : 9, [-72, H + 8], [t, H - 4], [72, H + 8]);
    quad(g, LEATHER, 10, [-66, -55], [0, behind ? -46 : -66], [66, -55]);
    if (behind) stroke(g, '#4A4352', 2.4, () => { g.moveTo(t * 0.5, -114); g.lineTo(0, -52); });
  });
  // the lid
  quad(g, '#5A5266', 3, [-64 + t, H], [t, H + 11], [64 + t, H]);
  if (!behind) {
    // chin chain looped up over the plate
    stroke(g, INK, 6.4, () => { g.moveTo(-64, -62); g.quadraticCurveTo(0, -30 - 26, 64, -62); });
    stroke(g, BRASS_D, 3.4, () => { g.setLineDash([5, 2.6]); g.moveTo(-64, -62); g.quadraticCurveTo(0, -56, 64, -62); });
    g.setLineDash([]);
    // the plate: a rayed diamond with a boss
    const pl = shape(q => { const T = officer ? 7 : 0; q.moveTo(dx * 0.4, -103 + T); q.quadraticCurveTo(dx * 0.4 + 8, -90, dx * 0.4 + 21, -84); q.quadraticCurveTo(dx * 0.4 + 9, -77, dx * 0.4, -65); q.quadraticCurveTo(dx * 0.4 - 9, -77, dx * 0.4 - 21, -84); q.quadraticCurveTo(dx * 0.4 - 8, -90, dx * 0.4, -103); });
    ink(g, pl, BRASS, 2.6);
    g.fillStyle = BRASS_D; g.beginPath(); g.arc(dx * 0.4, -83, 6, 0, 7); g.fill();
    g.fillStyle = '#FFE59A'; g.beginPath(); g.arc(dx * 0.4 - 1.8, -85, 2.6, 0, 7); g.fill();
    // the peak: black leather, ends above the brows
    const peak = shape(q => { q.moveTo(-63, -56); q.quadraticCurveTo(0, -68, 63, -56); q.quadraticCurveTo(66 + dx * 0.3, -50, 56, -47); q.quadraticCurveTo(dx, -52, -56, -47); q.quadraticCurveTo(-66 + dx * 0.3, -50, -63, -56); q.closePath(); });
    ink(g, peak, LEATHER, 3.6);
    quad(g, '#8E86A6', 2.8, [-44 * shade, -55], [-24 * shade, -59], [-4 * shade, -59]);
  }
  // cockade and pompon
  if (!officer) {
    const ball = shape(q => q.arc(t, -134, 13, 0, Math.PI * 2));
    ink(g, ball, '#D0342E', 3.8);
    g.fillStyle = '#F4776A'; g.beginPath(); g.arc(t - 4 * shade, -138, 4.4, 0, 7); g.fill();
    ink(g, shape(q => q.ellipse(t, -121, 8, 5, 0, 0, Math.PI * 2)), BRASS, 2.4);
  }
  g.restore();
}

// ------------------------------------------------------------------ the faces
function moustache(g: G, col: [string, string, string], face: FaceName, droop: number) {
  const open = face === 'panic' || face === 'shout' || face === 'startled' || face === 'yawn';
  const y = open ? -3 : 0;
  const p = shape(q => {
    q.moveTo(1, 33 + y); q.bezierCurveTo(14, 29 + y, 25, 36 + y, 29, 45 + y); q.quadraticCurveTo(33, 50 + y + droop * 0.6, 42, 47 + y + droop);
    q.bezierCurveTo(36, 58 + y + droop, 22, 54 + y, 13, 45 + y); q.quadraticCurveTo(7, 41 + y, 1, 42 + y);
    q.quadraticCurveTo(-5, 41 + y, -11, 45 + y); q.bezierCurveTo(-20, 54 + y, -34, 58 + y + droop, -40, 47 + y + droop);
    q.quadraticCurveTo(-31, 50 + y + droop * 0.6, -27, 45 + y); q.bezierCurveTo(-23, 36 + y, -12, 29 + y, 1, 33 + y); q.closePath();
  });
  ink(g, p, col[0], 3);
  quad(g, col[2], 2.4, [6, 35 + y], [18, 36 + y], [25, 46 + y]);
  quad(g, col[1], 2.4, [-4, 36 + y], [-18, 38 + y], [-24, 47 + y]);
}
function whiskers(g: G, col: [string, string, string]) {
  for (const e of [-1, 1]) {
    g.save(); g.scale(e, 1);
    const p = shape(q => {
      q.moveTo(69, -30); q.quadraticCurveTo(79, 0, 76, 34); q.quadraticCurveTo(74, 56, 50, 56); q.lineTo(57, 49); q.lineTo(49, 43); q.lineTo(61, 39);
      q.lineTo(60, 30); q.quadraticCurveTo(69, 28, 70, 12); q.closePath();
    });
    ink(g, p, col[0], 2.6);
    quad(g, col[2], 2.4, [70, 10], [72, 30], [60, 46]); quad(g, col[1], 2.4, [75, 16], [77, 36], [66, 50]);
    g.restore();
  }
}
const dots = (g: G, col: string, list: [number, number, number][]) => { g.fillStyle = col; for (const [x, y, r] of list) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };

function soft(g: G, x: number, y: number, rx: number, ry: number, rgb: string, a: number) {
  g.save(); g.translate(x, y); g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(0.55, `rgba(${rgb},${a * 0.7})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore();
}

function manStyle(v: number): FaceStyle {
  const col = HAIR[v];
  const st: FaceStyle = { path: pathFor(v) };
  if (v === 0) { st.brow = '#7A4E2A'; st.browW = 0.9; st.cheek = 0.1; st.eye = 1.06; }
  else if (v === 1) {
    st.brow = '#231413'; st.browW = 1.15;
    st.skin = (g) => { soft(g, 0, 66, 64, 26, '96,86,120', 0.22); };
    st.beard = (g, face) => moustache(g, col, face, 3);
  } else if (v === 2) {
    st.brow = '#9A461B'; st.browW = 0.95; st.cheek = 0.12;
    st.skin = (g) => dots(g, '#C9825E', [[-52, 22, 2.4], [-43, 17, 1.9], [-38, 27, 2.2], [-58, 31, 1.7], [-47, 32, 1.6], [52, 22, 2.4], [43, 17, 1.9], [38, 27, 2.2], [58, 31, 1.7], [47, 32, 1.6], [-10, 17, 1.6], [13, 15, 1.5]]);
    st.beard = (g) => whiskers(g, col);
  } else {
    st.brow = '#817C86'; st.browW = 1.5; st.eye = 0.92;
    st.skin = (g) => {
      for (const y of [-44, -35]) quad(g, 'rgba(176,112,104,0.55)', 2.6, [-22, y + 2], [0, y - 2], [22, y + 2]);
      for (const e of [-1, 1]) { quad(g, 'rgba(160,100,110,0.55)', 2.4, [e * 19, 14], [e * 30, 19], [e * 43, 13]); quad(g, 'rgba(176,112,104,0.55)', 2.4, [e * 24, 30], [e * 34, 37], [e * 35, 50]); }
    };
    st.beard = (g, face) => moustache(g, col, face, 9);
  }
  return st;
}

// ------------------------------------------------------------------ the survivor
// The film's own face, emptied: ring eyes with pinpoint pupils, a slack little mouth, lifted inner brows, water as light on the skin.
/** half closed and looking down: the one slow blink of the loop ('sigh' is the typed name for it) */
const isSad = (name: string) => name === 'sigh' || name === 'sad' || name === 'tired';

function hollowEyes(g: G, s: PersonSpec) {
  const sad = isSad(s.face?.name ?? ''), blink = clamp(s.face?.blink ?? 0), look = s.face?.look ?? [0, 0];
  for (const e of [-1, 1]) {
    const x = e * 31.5, y = e < 0 ? -0.5 : 0, r = e < 0 ? 12.6 : 12.2;
    soft(g, x, y + 5, 27, 23, '128,86,136', 0.3);
    soft(g, x + e * 2, y + 14, 18, 8, '118,72,132', 0.26);
    g.fillStyle = SKIN; g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill();        // the kit's eye goes under
    soft(g, x, y, 17, 17, '128,86,136', 0.14);
    const lid = Math.max(sad ? 0.55 : 0.2, blink);                              // heavy upper lids
    const ly = y - r + 2 * r * lid;
    if (lid > 0.9) {
      quad(g, INK, 4.4, [x - r, y + 2], [x, y + 8], [x + r, y + 2]);
    } else {
      const eye = shape(q => q.arc(x, y, r, 0, Math.PI * 2));
      const open = shape(q => { q.moveTo(x - r - 5, ly + 1); q.quadraticCurveTo(x, ly - 4, x + r + 5, ly + 1); q.lineTo(x + r + 5, y + r + 5); q.lineTo(x - r - 5, y + r + 5); q.closePath(); });
      g.save(); g.clip(open);
      g.fillStyle = '#FBF8F4'; g.fill(eye);
      inside(g, eye, () => {
        // straight through the viewer, a hair apart; one pupil is wider than the other
        const px = x + e * 1.4 + look[0] * 2, py = sad ? y + 6.5 : y + 0.6 - look[1] * 2;
        g.fillStyle = INK; g.beginPath(); g.arc(px, py, e < 0 ? 2.5 : 3.3, 0, 7); g.fill();
        soft(g, x, ly - 1, r + 4, 7, '120,90,140', 0.3);
        if (e < 0 && !sad) { g.fillStyle = 'rgba(190,186,200,0.8)'; g.beginPath(); g.arc(px - 3.6, py - 3, 1.1, 0, 7); g.fill(); }
      });
      g.strokeStyle = INK; g.lineWidth = 3.4; g.stroke(eye);
      g.restore();
      // the lid's own edge
      inside(g, shape(q => q.arc(x, y, r + 2, 0, Math.PI * 2)), () => quad(g, INK, 4.6, [x - r - 4, ly + 1], [x, ly - 4], [x + r + 4, ly + 1]));
    }
    quad(g, 'rgba(150,96,112,0.6)', 2, [x - 9, y + r + 6], [x + e, y + r + 10], [x + 10, y + r + 5]);
  }
}
/** slack and a little open, the corners down */
function slackMouth(g: G, s: PersonSpec) {
  g.fillStyle = SKIN; g.beginPath(); g.ellipse(0, 52, 17, 11.5, 0, 0, 7); g.fill();
  soft(g, 0, 53, 25, 17, '255,250,246', 0.45);
  const shut = isSad(s.face?.name ?? '');
  const p = shape(q => {
    q.moveTo(-11, 53.5); q.bezierCurveTo(-7, 47.5, 6, 47, 11, 52.8);
    if (shut) q.bezierCurveTo(5, 51.5, -5, 51.5, -11, 53.5); else q.bezierCurveTo(7, 56.5, -6, 57.5, -11, 53.5);
    q.closePath();
  });
  g.fillStyle = '#4A1C27'; g.fill(p); g.strokeStyle = INK; g.lineWidth = 3.2; g.stroke(p);
  quad(g, 'rgba(150,92,96,0.6)', 2.2, [-6, 63], [0, 61.5], [6, 62.8]);
}
/** brows lifted at the inner ends, his left one higher */
function griefBrows(g: G, s: PersonSpec) {
  const extra = s.face?.brow ?? 0;
  for (const e of [-1, 1]) {
    const up = (e > 0 ? -3.5 : 0) - extra;
    const p = shape(q => {
      q.moveTo(e * 15, -30 + up); q.bezierCurveTo(e * 24, -27.5 + up, e * 36, -23.5 + up * 0.4, e * 47, -18);
      q.quadraticCurveTo(e * 48, -16, e * 45, -16.2); q.bezierCurveTo(e * 34, -19.5 + up * 0.4, e * 23, -22.5 + up, e * 14, -24.5 + up);
      q.quadraticCurveTo(e * 11.5, -28.5 + up, e * 15, -30 + up); q.closePath();
    });
    g.fillStyle = '#5A3A26'; g.fill(p); g.strokeStyle = '#5A3A26'; g.lineWidth = 1.4; g.stroke(p);
  }
  // the knot between them
  quad(g, 'rgba(168,104,100,0.5)', 2, [-5, -26], [-3, -31], [-4, -36]);
}
const survivorStyle = (s: PersonSpec): FaceStyle => ({
  path: pathFor(0), brow: 'rgba(0,0,0,0)', eye: 0.55, cheek: -0.36,
  skin: (g) => {
    // alive, but chilled: the cold sits in the shadows
    soft(g, -62, 46, 30, 40, '128,138,188', 0.2); soft(g, 62, 46, 30, 40, '128,138,188', 0.24);
    soft(g, 0, 82, 64, 17, '128,138,188', 0.24);
    // a scrape of mud and a few specks
    soft(g, 56, 38, 21, 13, '128,92,62', 0.5); soft(g, 46, 33, 11, 8, '128,92,62', 0.4); soft(g, 64, 47, 10, 9, '128,92,62', 0.4);
    const scrape = shape(q => { q.moveTo(43, 32); q.quadraticCurveTo(52, 30, 57, 36); q.lineTo(68, 39); q.quadraticCurveTo(62, 42, 64, 48); q.quadraticCurveTo(55, 45, 54, 41); q.quadraticCurveTo(46, 40, 43, 32); q.closePath(); });
    g.fillStyle = 'rgba(112,78,54,0.36)'; g.fill(scrape);
    quad(g, 'rgba(150,70,60,0.35)', 1.4, [47, 33], [55, 36], [61, 42]); quad(g, 'rgba(96,66,46,0.6)', 1.6, [52, 45], [56, 47], [59, 51]);
    dots(g, 'rgba(108,78,54,0.8)', [[34, 46, 1.8], [50, 56, 1.2], [70, 28, 1.4], [-52, 44, 1.3], [-22, 70, 1.2]]);
  },
  beard: (g) => { hollowEyes(g, s); slackMouth(g, s); },
});

/** a heavy wet strand stuck to the skin: a tapered ribbon from a root to a point, with broken highlights */
function lock(g: G, a: P, c: P, b: P, w: number, glint = true) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = (-dy / L) * w / 2, ny = (dx / L) * w / 2;
  const p = shape(q => { q.moveTo(a[0] + nx, a[1] + ny); q.quadraticCurveTo(c[0] + nx, c[1] + ny, b[0], b[1]); q.quadraticCurveTo(c[0] - nx * 0.6, c[1] - ny * 0.6, a[0] - nx, a[1] - ny); q.closePath(); });
  g.strokeStyle = INK; g.lineWidth = 3.4; g.stroke(p); g.fillStyle = WET[0]; g.fill(p);
  if (glint) { g.setLineDash([7, 6, 3, 9]); quad(g, WET[2], 1.7, [a[0] + dx * 0.08, a[1] + dy * 0.08], c, [a[0] + dx * 0.7, a[1] + dy * 0.7]); g.setLineDash([]); }
}
const sway = (ph: number) => (i: number) => Math.sin(ph + i * 1.7) * 1.5;
/** the few ends that stick out behind the ears */
function behindEars(g: G, turn: number, ph: number) {
  const f = sway(ph);
  g.save(); g.translate(turn * 4, 0);
  for (const e of [-1, 1]) { lock(g, [e * 64, 0], [e * 82, 26], [e * (73 + e * f(e)), 48], 12, false); lock(g, [e * 62, 16], [e * 72, 40], [e * (58 + e * f(e + 2)), 56], 9, false); }
  g.restore();
}
function wetHair(g: G, turn: number, ph: number) {
  const f = sway(ph);
  g.save(); g.translate(turn * 7, 0);
  // flat on the skull: the head's own round outline
  const cap = shape(q => {
    q.moveTo(-75.5, -8); q.bezierCurveTo(-76, -50, -47, -75, 0, -75); q.bezierCurveTo(47, -75, 76, -50, 75.5, -8);
    q.lineTo(73, 17); q.quadraticCurveTo(66, 2, 65, -15); q.quadraticCurveTo(61, -40, 46, -49); q.quadraticCurveTo(30, -58, 16, -55);
    q.quadraticCurveTo(8, -60, 1, -54); q.quadraticCurveTo(-18, -59, -34, -53); q.quadraticCurveTo(-58, -44, -65, -18); q.quadraticCurveTo(-66, 2, -73, 17); q.closePath();
  });
  ink(g, cap, WET[0], 3.2);
  inside(g, cap, () => {
    for (const [a, c, b] of [[[20, -73], [-16, -70], [-44, -44]], [[22, -72], [2, -68], [-12, -54]], [[24, -72], [48, -68], [62, -34]], [[14, -74], [-44, -76], [-70, -18]], [[28, -73], [66, -62], [72, -6]], [[18, -72], [22, -62], [14, -52]]] as P[][]) quad(g, WET[1], 3, a, c, b);
    g.setLineDash([10, 8, 4, 11]);
    quad(g, WET[2], 2.4, [-58, -46], [-38, -68], [-6, -69]); quad(g, WET[2], 2, [32, -68], [54, -58], [66, -34]); quad(g, WET[2], 1.6, [-64, -24], [-56, -48], [-30, -62]);
    g.setLineDash([]);
  });
  // stuck to the forehead, apart from each other; two of them over one brow, nearly to the eye
  lock(g, [14, -66], [-13, -55], [-24 + f(0), -12], 12);
  lock(g, [0, -64], [-32, -56], [-40 + f(1), -15], 10);
  lock(g, [18, -66], [8, -50], [-4 + f(2), -34], 8);
  lock(g, [24, -64], [36, -52], [30 + f(3), -34], 9);
  lock(g, [44, -56], [64, -42], [52 + f(4), -26], 9);
  lock(g, [-40, -56], [-62, -42], [-54 + f(5), -20], 8);
  // down in front of the ears
  lock(g, [-66, -34], [-74, -8], [-66 + f(6), 17], 8.5);
  lock(g, [67, -34], [76, -10], [68 + f(7), 12], 8);
  // single hairs
  g.lineCap = 'round';
  quad(g, WET[1], 1.5, [10, -58], [-4, -34], [-13 + f(8), -26]); quad(g, WET[1], 1.4, [36, -54], [44, -38], [40 + f(9), -30]); quad(g, WET[1], 1.4, [-50, -46], [-66, -24], [-58 + f(10), -6]); quad(g, WET[1], 1.3, [-8, -62], [-22, -46], [-14 + f(11), -38]);
  g.restore();
}

/** a bead of water: light on the skin, no contour */
function bead(g: G, x: number, y: number, r: number, a = 1) {
  if (a <= 0.02) return;
  g.save(); g.globalAlpha *= a;
  const p = (dx: number, dy: number) => shape(q => { q.moveTo(x + dx, y + dy - r * 1.8); q.bezierCurveTo(x + dx + r * 0.3, y + dy - r, x + dx + r, y + dy - r * 0.6, x + dx + r, y + dy); q.arc(x + dx, y + dy, r, 0, Math.PI); q.bezierCurveTo(x + dx - r, y + dy - r * 0.6, x + dx - r * 0.3, y + dy - r, x + dx, y + dy - r * 1.8); q.closePath(); });
  g.fillStyle = 'rgba(88,112,164,0.45)'; g.fill(p(0.9, 1.1));
  g.fillStyle = '#D9EBFA'; g.fill(p(0, 0));
  g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(x - r * 0.3, y + r * 0.1, r * 0.34, 0, 7); g.fill();
  g.restore();
}
/** thin runs of light with a bead at the end, and beads that hang, fall and come again; periodic in ph */
function water(g: G, turn: number, ph: number, wet: number) {
  if (wet <= 0.02) return;
  const f = sway(ph), fx = turn * 24, t = ph / (Math.PI * 2), k = 0.55 + 0.45 * wet;
  const run = (a: P, c: P, b: P, off: number) => {
    const u = 0.5 - 0.5 * Math.cos((t + off) * Math.PI * 2), end: P = [b[0], b[1] + u * 3];
    quad(g, 'rgba(96,122,176,0.3)', 3, [a[0] + 0.8, a[1] + 0.8], [c[0] + 1, c[1] + 0.8], [end[0] + 0.9, end[1] + 0.8]);
    quad(g, 'rgba(228,242,255,0.9)', 1.7, a, c, end);
    bead(g, end[0], end[1], 3.1 * k);
  };
  const hang = (x: number, y: number, r: number, off: number, fall: number) => {
    const u = (((t + off) % 1) + 1) % 1, grow = Math.min(1, u / 0.7), d = Math.max(0, (u - 0.7) / 0.3);
    bead(g, x, y + d * d * fall, r * (0.6 + 0.4 * grow) * k, 1 - d * d);
    if (d > 0) bead(g, x, y - 1, r * 0.45 * k);
  };
  run([-64 + turn * 7, -18], [-55 + fx * 0.6, 4], [-60 + fx * 0.8, 27], 0);            // temple
  run([-45 + fx, 17], [-38 + fx, 36], [-43 + fx, 57], 0.4);                            // cheek
  run([61 + turn * 7, -16], [54 + fx * 0.6, -1], [59 + fx * 0.8, 19], 0.65);           // the other temple
  run([22 + fx, -44], [29 + fx, -33], [27 + fx, -27], 0.2);                            // forehead
  run([26 + fx, 55], [27 + fx, 65], [20 + fx, 72], 0.85);                              // to the chin
  hang(fx * 0.9 - 5, 87, 4.6, 0.55, 24);
  hang(fx * 0.9 + 12, 85, 3.2, 0.1, 20);
  hang(turn * 7 - 66 + f(6), 22, 3, 0.35, 20);
  hang(turn * 7 + 68 + f(7), 16, 2.6, 0.8, 16);
}

// ------------------------------------------------------------------ whole heads
export function headBack(g: G, s: PersonSpec, kind: Kind) {
  const turn = clamp(s.pose.turn, -1, 1);
  if (kind === 'survivor') behindEars(g, turn, s.hair?.ph ?? 0);
  else if (kind === 'soldier' && s.hat === false) mass(g, HAIR[lookOf(s)], turn);
}
export function headFront(g: G, s: PersonSpec, kind: Kind) {
  const v = kind === 'soldier' ? lookOf(s) : 0, turn = clamp(s.pose.turn, -1, 1), ph = s.hair?.ph ?? 0, sh = s.shade!;
  const hat = kind !== 'survivor' && s.hat !== false;
  if (kind === 'survivor') {
    const wet = s.wet ?? 1;
    // the kit paints his stunned face; eyes, mouth and brows are laid over it here (also for the quiet variation)
    const still: PersonSpec = { ...s, face: { ...s.face, name: 'stunned', brow: 0 } };
    drawFace(g, still, { ...survivorStyle(s), front: (q) => {
      const fx = turn * 24, sx = 1 - 0.13 * Math.abs(turn);
      // cold-reddened nose tip and ear rims
      soft(q, fx + turn * 3 + 5 * sx, 27, 11, 9, '226,104,92', 0.42);
      for (const e of [-1, 1]) if (turn * e < 0.7) soft(q, e * (87 - Math.max(0, -turn * e) * 17 - Math.max(0, turn * e) * 20), 8, 11, 19, '222,96,90', 0.22);
      wetHair(q, turn, ph);
      q.save(); q.translate(fx, 0); q.scale(sx, 1); griefBrows(q, s); q.restore();
      water(q, turn, ph, wet);
    } });
    return;
  }
  const st: FaceStyle = kind === 'officer' ? { brow: '#3A2418', browW: 1.1, beard: (q, face) => moustache(q, OFF_HAIR, face, 0) } : manStyle(v);
  const col = kind === 'officer' ? OFF_HAIR : HAIR[v];
  st.front = (q) => {
    temples(q, col, turn, ph);
    if (!hat) fringe(q, col, turn, ph);
    else {
      shako(q, turn, sh, kind === 'officer', false);
    }
  };
  drawFace(g, s, st);
  if ((s.wet ?? 0) > 0) water(g, turn, ph, s.wet!);
}
export function headBehind(g: G, s: PersonSpec, kind: Kind) {
  const v = kind === 'soldier' ? lookOf(s) : 0, turn = clamp(s.pose.turn, -1, 1), ph = s.hair?.ph ?? 0;
  const col = kind === 'officer' ? OFF_HAIR : kind === 'survivor' ? WET : HAIR[v];
  const hat = kind !== 'survivor' && s.hat !== false;
  const skull = pathFor(v)(-turn * 0.4);
  g.strokeStyle = INK; g.lineWidth = OUT * 2; g.stroke(skull); g.fillStyle = SKIN; g.fill(skull);
  inside(g, skull, () => { g.fillStyle = '#E8D3D6'; g.beginPath(); g.ellipse(turn * 4, 46, 66, 16, 0, 0, 7); g.fill(); });
  const f = Math.sin(ph) * 2;
  const hair = shape(q => {
    q.moveTo(-72, 22); q.bezierCurveTo(-88, -40, -62, -80, 0, -80); q.bezierCurveTo(62, -80, 88, -40, 72, 22);
    q.quadraticCurveTo(62, 36, 56 + f, 50); q.quadraticCurveTo(48, 42, 40, 42); q.quadraticCurveTo(34, 54, 22 + f, 60); q.quadraticCurveTo(18, 50, 8, 50);
    q.quadraticCurveTo(0, 62, -12 + f, 66); q.quadraticCurveTo(-14, 52, -26, 50); q.quadraticCurveTo(-34, 58, -44 + f, 58); q.quadraticCurveTo(-42, 46, -52, 42); q.quadraticCurveTo(-66, 36, -72, 22); q.closePath();
  });
  for (const e of [-1, 1] as const) ear(g, e, -turn * 0.4, 0.9);
  g.save(); if (kind === 'survivor') g.scale(0.9, 0.96);
  if (!hat && kind !== 'survivor') mass(g, col, turn);       // bare: the hair stands fuller than under a hat
  ink(g, hair, col[0], 4.4);
  inside(g, hair, () => {
    g.fillStyle = 'rgba(30,10,40,0.22)'; g.beginPath(); g.ellipse(s.shade! * 62, 0, 34, 90, 0, 0, 7); g.fill();
    for (const [a, c, b] of [[[8, -40], [-30, -10], [-44, 40]], [[10, -40], [-6, 6], [-12, 52]], [[14, -40], [30, 0], [22, 46]], [[18, -42], [56, -16], [56, 34]], [[2, -40], [-52, -26], [-66, 14]]] as P[][]) { quad(g, col[1], 3.6, a, c, b); }
    quad(g, col[2], 3, [-58, -6], [-52, 16], [-40, 30]); quad(g, col[2], 3, [28, 0], [34, 16], [30, 32]);
  });
  g.restore();
  if (kind === 'survivor') {
    // wet hair drawn into points down the nape, water at their ends
    for (const [x, y, w] of [[-52, 40, 8], [-28, 57, 9], [-10, 50, 6], [3, 67, 9], [31, 55, 8], [53, 41, 8]]) lock(g, [x * 0.7, 2], [x * 1.04, 30], [x + f, y], w, w > 8);
    if ((s.wet ?? 1) > 0.02) for (const [x, y, off] of [[2, 68, 0.2], [-24, 60, 0.65]]) {
      const u = (((ph / (Math.PI * 2) + off) % 1) + 1) % 1;
      bead(g, x + f, y + u * u * u * 20, 3.4, 1 - u * u * u);
    }
  }
  if (hat) shako(g, turn, s.shade!, kind === 'officer', true);
  else if (kind !== 'survivor') for (const [a, c, b] of [[[6, -56], [-32, -84], [-62, -48]], [[8, -56], [34, -86], [64, -52]], [[4, -52], [-6, -78], [20, -84]]] as P[][]) quad(g, col[2], 3, a, c, b);
}
