// CITY KIT: the costumes of «Жан сезеді», hooked into draw.ts like the other kits (seakit.ts is the pattern to copy).
// One body plan, only costumes change. Outfits: 'hoodie' (witness), 'puffer' (caller), 'longcoat' (woman), 'oldcoat' (old man),
// 'police' (high-vis vest over a dark-blue jacket), 'medic' (teal jacket, white reflective stripes, red cross), 'robe' (the hooded
// figure), and the back view of any of them (the deceased). Hats: 'kzcap' (police service cap), 'zhood' (the deep hood with a
// void for a face), plus our own 'beanie' / 'cap' / long hair for the puffer, old coat and long coat. Props: 'notepad', 'pen',
// 'sheetFolded'. Spec flags painted here: fistR, handMouth, phoneEar, radio, lying (tremble/tremT live in draw.ts).
// Rules kept: inner details (seams, buttons, zips) are solid line colour or solid light colours, never semi-transparent grey;
// reflective tape is brighter than the cloth and is painted after the baked shade; shade across the width, dark edge at about x0.68.
// Lettering is vector (no font), so «ПОЛИЦИЯ» never turns into tofu boxes, whatever font is loaded when a card is first painted.
// References: general knowledge of KZ police and ambulance clothing (STORY.md section 10 flags the livery as not verified).
import type { CharSpec } from './draw';

type G = CanvasRenderingContext2D;
const OUTFITS = ['hoodie', 'puffer', 'longcoat', 'oldcoat', 'police', 'medic', 'robe'];
export const isCity = (s: CharSpec) => OUTFITS.includes(s.outfit as string);

// ---------------------------------------------------------------- colour and path helpers
const rgb = (h: string): [number, number, number] => { const n = parseInt(h.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const hex = (c: number[]) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const shade = (h: string, k: number) => hex(rgb(h).map((v) => v * k));
const mixHex = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
// an outline that is heavier at the bottom: the path stroked, then again a little lower-right (draw.ts heavyStroke)
const hv = (g: G, path: () => void, w: number) => { g.save(); g.translate(1.2, 2.8); path(); g.lineWidth = w * 0.85; g.stroke(); g.restore(); path(); g.lineWidth = w; g.stroke(); };
const line = (g: G, col: string, w: number, ...p: number[]) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
const quad = (g: G, col: string, w: number, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.stroke(); };
const stitch = (g: G, col: string, x0: number, y0: number, x1: number, y1: number, w = 1.3, d = 3.4) => { g.save(); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'butt'; g.setLineDash([d, d * 0.8]); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore(); };
const stitchQ = (g: G, col: string, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w = 1.3, d = 3.4) => { g.save(); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'butt'; g.setLineDash([d, d * 0.8]); g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.stroke(); g.restore(); };
// a button in solid line colour with two thread holes in the cloth colour
const button = (g: G, L: string, x: number, y: number, r: number, cloth: string) => { g.fillStyle = L; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = cloth; for (const d of [-r * 0.36, r * 0.36]) { g.beginPath(); g.arc(x + d, y, r * 0.2, 0, 7); g.fill(); } };
const mir = (x: number, k: number) => (k > 0 ? x : 256 - x); // mirror a body-space x about the centre line

// the baked body shade (draw.ts): multiply, white until ~45 %, rgb(168,172,180) at the right edge. For parts painted over the outline.
const SHD = 0.71;
const bakeBody = (g: G, s: CharSpec, path: () => void) => {
  const shx = SHD * (s.shadeSide ?? 1);
  g.save(); path(); g.clip();
  const sg = g.createLinearGradient(128 - 56 * shx, 250 - 64 * SHD, 128 + 56 * shx, 250 + 64 * SHD);
  sg.addColorStop(0, '#FFFFFF'); sg.addColorStop(0.45, '#FFFFFF'); sg.addColorStop(1, 'rgb(168,172,180)');
  g.globalCompositeOperation = 'multiply'; g.fillStyle = sg; g.fillRect(-100, -100, 460, 600); g.restore();
};
// the same shade for the long parts below the hip (a coat skirt, a robe): across the width only, matching the body's row at y 300
const bakeLow = (g: G, s: CharSpec, path: () => void, x0 = 64, x1 = 162) => {
  const sd = s.shadeSide ?? 1;
  g.save(); path(); g.clip();
  const sg = sd > 0 ? g.createLinearGradient(x0, 0, x1, 0) : g.createLinearGradient(256 - x0, 0, 256 - x1, 0);
  sg.addColorStop(0, '#FDFDFE'); sg.addColorStop(1, 'rgb(168,172,180)');
  g.globalCompositeOperation = 'multiply'; g.fillStyle = sg; g.fillRect(-100, 240, 460, 400); g.restore();
};

// ---------------------------------------------------------------- vector lettering: «ПОЛИЦИЯ»
// each glyph in a w x h box, as polylines/curves, drawn with round caps
const GLYPH: Record<string, (g: G, x: number, y: number, w: number, h: number) => void> = {
  'П': (g, x, y, w, h) => { g.moveTo(x, y + h); g.lineTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h); },
  'О': (g, x, y, w, h) => { g.moveTo(x + w, y + h / 2); g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); },
  'Л': (g, x, y, w, h) => { g.moveTo(x, y + h); g.quadraticCurveTo(x + w * 0.3, y + h * 0.15, x + w * 0.3, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h); },
  'И': (g, x, y, w, h) => { g.moveTo(x, y); g.lineTo(x, y + h); g.moveTo(x + w, y); g.lineTo(x + w, y + h); g.moveTo(x + w, y); g.lineTo(x, y + h); },
  'Ц': (g, x, y, w, h) => { g.moveTo(x, y); g.lineTo(x, y + h); g.lineTo(x + w, y + h); g.lineTo(x + w, y); g.moveTo(x + w, y + h); g.lineTo(x + w + w * 0.18, y + h + h * 0.22); },
  'Я': (g, x, y, w, h) => { g.moveTo(x + w, y + h); g.lineTo(x + w, y); g.lineTo(x + w * 0.35, y); g.quadraticCurveTo(x, y, x, y + h * 0.26); g.quadraticCurveTo(x, y + h * 0.52, x + w * 0.35, y + h * 0.52); g.lineTo(x + w, y + h * 0.52); g.moveTo(x + w * 0.4, y + h * 0.52); g.lineTo(x, y + h); },
};
const letters = (g: G, txt: string, cx: number, cy: number, w: number, h: number, gap: number, col: string, lw: number) => {
  const n = [...txt].length, total = n * w + (n - 1) * gap; let x = cx - total / 2;
  g.save(); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
  for (const ch of txt) { GLYPH[ch]?.(g, x, cy - h / 2, w, h); x += w + gap; }
  g.stroke(); g.restore();
};

// the rams-horn (қошқар мүйіз) motif: two mirrored spirals joined at the middle, w wide, centred on (cx, cy)
const ramHorn = (g: G, cx: number, cy: number, w: number, col: string, lw: number) => {
  g.save(); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const k of [-1, 1]) {
    g.beginPath();
    for (let i = 0; i <= 18; i++) { const u = i / 18, a = Math.PI * 0.15 + u * Math.PI * 2.25, r = w * 0.36 * (1 - u * 0.78); const x = cx + k * (w * 0.2 + Math.cos(a) * r), y = cy + Math.sin(a) * r * 0.92; if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
  }
  g.restore();
};

// reflective tape: brighter than the cloth, a thin grey edge top and bottom, a little shade to the right (still brighter than the vest)
const tape = (g: G, s: CharSpec, x0: number, x1: number, y: number, h: number, L: string) => {
  const sg = g.createLinearGradient(x0, 0, x1, 0); sg.addColorStop(0, '#F3F7F9'); sg.addColorStop(0.55, '#EAF0F3'); sg.addColorStop(1, '#C9D3D9');
  g.fillStyle = sg; g.fillRect(x0, y, x1 - x0, h);
  g.fillStyle = '#9FAAB2'; g.fillRect(x0, y, x1 - x0, 1.2); g.fillRect(x0, y + h - 1.2, x1 - x0, 1.2);
  g.fillStyle = '#FFFFFF'; g.fillRect(x0 + 2, y + 2.2, (x1 - x0) * 0.3, 1.2); // a glint
  void s; void L;
};

// ---------------------------------------------------------------- the body pass (inside the body clip, over the coat fill)
export function cityBody(g: G, s: CharSpec, L: string) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  switch (s.outfit) {
    case 'hoodie': return hoodieBody(g, s, L);
    case 'puffer': return pufferBody(g, s, L);
    case 'longcoat': return longcoatBody(g, s, L);
    case 'oldcoat': return oldcoatBody(g, s, L);
    case 'police': return policeBody(g, s, L);
    case 'medic': return medicBody(g, s, L);
    case 'robe': return robeBody(g, s, L);
  }
}

function hoodieBody(g: G, s: CharSpec, L: string) {
  const c = s.coat, dk = shade(c, 0.74), dk2 = shade(c, 0.58);
  // raglan seams from the collar to the armpits
  for (const k of [-1, 1]) quad(g, L, 2.4, mir(108, k), 197, mir(98, k), 212, mir(92, k), 234);
  // two drawstrings with metal aglets, coming out from under the hood roll
  for (const [x0, x1, y1] of [[119, 114, 240], [138, 143, 250]] as [number, number, number][]) {
    quad(g, L, 6.6, x0, 208, x0 - 4, 226, x1, y1); quad(g, '#F2EBDC', 3.4, x0, 208, x0 - 4, 226, x1, y1);
    g.fillStyle = '#C6CCD3'; g.strokeStyle = L; g.lineWidth = 1.8; g.beginPath(); g.roundRect(x1 - 2.8, y1 - 1, 5.6, 11.5, 2.4); g.fill(); g.stroke();
    g.fillStyle = '#F4F7FA'; g.fillRect(x1 - 1.3, y1 + 1, 1.4, 7);
  }
  // the kangaroo pocket: a wide pouch, its slanted sides are the hand openings; stitched round the top
  const pocket = () => { g.beginPath(); g.moveTo(98, 250); g.quadraticCurveTo(128, 245, 158, 250); g.lineTo(168, 289); g.lineTo(88, 289); g.closePath(); };
  g.fillStyle = shade(c, 0.94); pocket(); g.fill();
  g.strokeStyle = L; g.lineWidth = 2.8; pocket(); g.stroke();
  stitchQ(g, dk2, 103, 257, 128, 253, 153, 257, 1.5, 3.2);
  for (const k of [-1, 1]) line(g, L, 3, mir(101, k), 256, mir(108, k), 280); // the hand openings, dark inside
  // the ribbed hem band
  g.fillStyle = shade(c, 0.9); g.fillRect(60, 288, 140, 30);
  line(g, L, 2.8, 60, 288, 200, 288);
  g.lineCap = 'butt'; for (let x = 78; x < 184; x += 6) line(g, dk, 1.6, x, 291, x, 316); g.lineCap = 'round';
}

function pufferBody(g: G, s: CharSpec, L: string) {
  const c = s.coat, lt = shade(c, 1.4), dk = shade(c, 0.62);
  // horizontal quilt bands that bulge: a seam each, a lit crest above each seam, a darker pinched valley under it
  const ys = [205, 228, 251, 274];
  for (const y of ys) { g.fillStyle = dk; g.beginPath(); g.moveTo(58, y + 5); g.quadraticCurveTo(128, y + 18, 198, y + 5); g.lineTo(198, y + 13); g.quadraticCurveTo(128, y + 26, 58, y + 13); g.closePath(); g.fill(); }
  for (const y of ys.concat([297])) quad(g, lt, 4.4, 68, y - 8, 128, y - 14, 188, y - 8); // crest
  for (const y of ys) quad(g, L, 2.8, 60, y + 6, 128, y + 18, 196, y + 6);  // the baffle seam
  // the zip down the middle, teeth as short ticks
  line(g, L, 3.6, 128, 198, 128, 306);
  g.lineCap = 'butt'; for (let y = 202; y < 304; y += 5) line(g, '#B8BFC9', 1.5, 124.8, y, 131.2, y); g.lineCap = 'round';
  // two diagonal zipped hand pockets
  for (const k of [-1, 1]) { line(g, L, 3.2, mir(97, k), 258, mir(109, k), 290); line(g, '#B8BFC9', 1.3, mir(99.4, k), 260, mir(110, k), 288); }
  // the elastic hem band
  g.fillStyle = shade(c, 0.66); g.fillRect(60, 296, 140, 24); line(g, L, 2.8, 60, 296, 200, 296);
  g.lineCap = 'butt'; for (let x = 74; x < 190; x += 7) line(g, shade(c, 0.44), 1.5, x, 299, x, 318); g.lineCap = 'round';
}

function longcoatBody(g: G, s: CharSpec, L: string) {
  const c = s.coat, dk = shade(c, 0.8), dk2 = shade(c, 0.66), lt = shade(c, 1.1);
  // shoulder seams
  for (const k of [-1, 1]) quad(g, L, 2.3, mir(106, k), 194, mir(96, k), 208, mir(90, k), 232);
  // notch lapels, folded back from the neck
  for (const k of [-1, 1]) {
    g.fillStyle = lt; g.strokeStyle = L; g.lineWidth = 3; g.beginPath(); g.moveTo(mir(110, k), 190); g.lineTo(mir(128, k), 214); g.lineTo(mir(120, k), 246); g.lineTo(mir(101, k), 218); g.lineTo(mir(96, k), 206); g.closePath(); g.fill(); g.stroke();
    stitch(g, dk2, mir(112, k), 196, mir(104, k), 214, 1.2, 3);
  }
  // the belt at the waist, loops, a buckle with a prong
  g.fillStyle = dk; g.fillRect(60, 252, 140, 13); line(g, L, 2.6, 60, 252, 200, 252); line(g, L, 2.6, 60, 265, 200, 265);
  for (const x of [88, 168]) { g.fillStyle = dk2; g.strokeStyle = L; g.lineWidth = 2; g.beginPath(); g.roundRect(x - 3.5, 249.5, 7, 18, 1.5); g.fill(); g.stroke(); }
  g.fillStyle = '#D9B24A'; g.strokeStyle = L; g.lineWidth = 2.6; g.beginPath(); g.roundRect(117, 247.5, 22, 22, 3); g.fill(); g.stroke();
  g.fillStyle = dk; g.beginPath(); g.roundRect(122, 252.5, 12, 12, 1.5); g.fill(); line(g, L, 2.2, 128, 255, 128, 262);
  g.strokeStyle = '#F4E3A6'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(119.5, 250); g.lineTo(135, 250); g.stroke();
  // the front: a placket line and the buttons above the belt
  line(g, L, 2.4, 128, 214, 128, 247);
  for (const y of [226, 240]) { button(g, L, 123, y, 3.7, c); }
  button(g, L, 123, 283, 3.9, c);
}

function oldcoatBody(g: G, s: CharSpec, L: string) {
  const c = s.coat, dk = shade(c, 0.78), dk2 = shade(c, 0.6), lt = shade(c, 1.16);
  if (s.back) return;
  for (const k of [-1, 1]) quad(g, L, 2.3, mir(106, k), 194, mir(96, k), 208, mir(90, k), 234);
  // wide notch lapels, a darker wool, stitched
  for (const k of [-1, 1]) {
    g.fillStyle = dk; g.strokeStyle = L; g.lineWidth = 3.2; g.beginPath(); g.moveTo(mir(108, k), 190); g.lineTo(mir(128, k), 212); g.lineTo(mir(122, k), 262); g.lineTo(mir(98, k), 224); g.lineTo(mir(92, k), 208); g.closePath(); g.fill(); g.stroke();
    stitch(g, lt, mir(110, k), 197, mir(100, k), 218, 1.2, 3);
  }
  // the front closing: a placket line and four buttons in line colour
  line(g, L, 2.4, 128, 212, 128, 306);
  for (const y of [232, 252, 272, 292]) button(g, L, 120, y, 4, c);
  // flap pockets at the hips
  for (const k of [-1, 1]) {
    g.fillStyle = dk; g.strokeStyle = L; g.lineWidth = 2.6; g.beginPath(); g.roundRect(mir(k > 0 ? 143 : 143, k) - (k > 0 ? 0 : 24), 271, 24, 11, 2); g.fill(); g.stroke();
  }
  stitch(g, dk2, 147, 276, 162, 276, 1.2, 2.6); stitch(g, dk2, 94, 276, 109, 276, 1.2, 2.6);
}

function policeBody(g: G, s: CharSpec, L: string) {
  const vest = s.accent, vdk = shade(vest, 0.78), jk = s.coat;
  // the jacket's collar and a light-blue shirt with a black tie at the neck
  g.fillStyle = '#9CC4E8'; g.beginPath(); g.moveTo(113, 188); g.lineTo(143, 188); g.lineTo(128, 212); g.closePath(); g.fill();
  g.fillStyle = '#17151A'; g.beginPath(); g.moveTo(125, 196); g.lineTo(131, 196); g.lineTo(133, 216); g.lineTo(128, 222); g.lineTo(123, 216); g.closePath(); g.fill();
  // jacket seam at the shoulders
  for (const k of [-1, 1]) quad(g, '#3A4C7C', 1.6, mir(100, k), 192, mir(94, k), 206, mir(92, k), 224);
  // the vest: two panels with a V neck and shoulder straps, open at the sides so the jacket shows
  const vp = () => { g.beginPath(); g.moveTo(100, 188); g.lineTo(113, 188); g.lineTo(128, 214); g.lineTo(143, 188); g.lineTo(156, 188); g.lineTo(159, 298); g.lineTo(97, 298); g.closePath(); };
  g.fillStyle = vest; vp(); g.fill();
  g.strokeStyle = L; g.lineWidth = 2.8; vp(); g.stroke();
  line(g, L, 2.4, 128, 214, 128, 298); // the front closing
  stitch(g, vdk, 121, 218, 121, 296, 1.2, 3.2); stitch(g, vdk, 135, 218, 135, 296, 1.2, 3.2);
  // the vest hem band
  g.fillStyle = vdk; g.fillRect(97, 291, 62, 8); line(g, L, 2.2, 97, 291, 159, 291);
}

function medicBody(g: G, s: CharSpec, L: string) {
  const c = s.coat, dk = shade(c, 0.7), dk2 = shade(c, 0.54);
  for (const k of [-1, 1]) quad(g, L, 2.3, mir(106, k), 194, mir(96, k), 208, mir(90, k), 234);
  // the centre zip with a puller, a high collar
  line(g, L, 3.4, 128, 200, 128, 306);
  g.lineCap = 'butt'; for (let y = 204; y < 304; y += 5) line(g, '#BFE0E2', 1.4, 125, y, 131, y); g.lineCap = 'round';
  // zipped chest pocket, screen-left
  g.fillStyle = dk; g.strokeStyle = L; g.lineWidth = 2.4; g.beginPath(); g.roundRect(100, 214, 20, 15, 2.5); g.fill(); g.stroke();
  line(g, '#BFE0E2', 1.4, 103, 218, 117, 218);
  // hip pockets with slanted zips
  for (const k of [-1, 1]) { line(g, L, 3, mir(98, k), 270, mir(106, k), 296); line(g, '#BFE0E2', 1.2, mir(100, k), 271, mir(107, k), 294); }
  // the elastic hem
  g.fillStyle = dk; g.fillRect(60, 297, 140, 22); line(g, L, 2.6, 60, 297, 200, 297);
  g.lineCap = 'butt'; for (let x = 74; x < 190; x += 7) line(g, dk2, 1.4, x, 300, x, 318); g.lineCap = 'round';
}

function robeBody(g: G, s: CharSpec, L: string) {
  // long vertical folds in a violet a little lighter than the cloth, the deepest creases in line colour
  const c = s.coat, hi = mixHex(c, '#6A4C8C', 0.45);
  for (const [x0, x1] of [[108, 100], [128, 128], [148, 156]] as [number, number][]) quad(g, L, 3, x0, 206, (x0 + x1) / 2 - 3, 250, x1, 312);
  for (const [x0, x1] of [[117, 112], [139, 144]] as [number, number][]) quad(g, hi, 2.2, x0, 204, (x0 + x1) / 2 + 3, 252, x1, 312);
}

// ---------------------------------------------------------------- the back view (the deceased, or a figure seen from behind)
export function cityBack(g: G, s: CharSpec, L: string) {
  const c = s.coat, dk = shade(c, 0.7), lt = shade(c, 1.35);
  g.lineCap = 'round'; g.lineJoin = 'round';
  // the hem covers the trouser strip at the bottom of the torso
  g.fillStyle = s.outfit === 'hoodie' || s.outfit === 'puffer' || s.outfit === 'medic' ? shade(c, 0.86) : c; g.fillRect(60, 290, 140, 30);
  if (s.outfit === 'hoodie') { g.lineCap = 'butt'; for (let x = 78; x < 184; x += 6) line(g, shade(c, 0.74), 1.6, x, 293, x, 316); g.lineCap = 'round'; line(g, L, 2.8, 60, 290, 200, 290); }
  if (s.outfit === 'police') { // the vest's back: ПОЛИЦИЯ big across it
    const vp = () => { g.beginPath(); g.moveTo(100, 188); g.lineTo(156, 188); g.lineTo(159, 298); g.lineTo(97, 298); g.closePath(); };
    g.fillStyle = s.accent; vp(); g.fill(); g.strokeStyle = L; g.lineWidth = 2.8; vp(); g.stroke();
    return;
  }
  // a plain coat back: shoulder seams, a centre seam, a vent at the hem, a collar band at the neck
  for (const k of [-1, 1]) quad(g, L, 2.2, mir(104, k), 192, mir(96, k), 206, mir(92, k), 230);
  line(g, L, 2.4, 128, 196, 128, 300);
  line(g, L, 2.4, 128, 262, 128, 306); stitch(g, lt, 122, 264, 122, 300, 1.1, 3); stitch(g, lt, 134, 264, 134, 300, 1.1, 3);
  g.fillStyle = dk; g.strokeStyle = L; g.lineWidth = 2.6; g.beginPath(); g.moveTo(104, 190); g.quadraticCurveTo(128, 200, 152, 190); g.lineTo(148, 204); g.quadraticCurveTo(128, 212, 108, 204); g.closePath(); g.fill(); g.stroke();
}

// ---------------------------------------------------------------- under the body: long hair behind the shoulders (the long coat)
export function cityUnder(g: G, s: CharSpec, L: string) {
  if (s.outfit !== 'longcoat' || s.back) return;
  const hc = s.hairCol ?? '#1A1214', lt = mixHex(hc, '#7A5A62', 0.5);
  const hair = () => { g.beginPath(); g.moveTo(54, 104); g.bezierCurveTo(26, 150, 28, 232, 58, 272); g.quadraticCurveTo(76, 284, 98, 268); g.lineTo(158, 268); g.quadraticCurveTo(180, 284, 198, 272); g.bezierCurveTo(228, 232, 230, 150, 202, 104); g.closePath(); };
  g.fillStyle = hc; hair(); g.fill(); g.strokeStyle = L; hv(g, hair, 7);
  for (const k of [-1, 1]) { quad(g, lt, 2.4, mir(52, k), 140, mir(44, k), 200, mir(60, k), 258); quad(g, lt, 2, mir(66, k), 150, mir(60, k), 204, mir(72, k), 252); }
}

// ---------------------------------------------------------------- over the body: scarves, collars, coat skirts, the radio, tape, robe
export function cityOver(g: G, s: CharSpec, L: string, bodyPath: () => void) {
  switch (s.outfit) {
    case 'hoodie': return hoodieOver(g, s, L);
    case 'puffer': return pufferOver(g, s, L);
    case 'longcoat': return longcoatOver(g, s, L);
    case 'oldcoat': return oldcoatOver(g, s, L);
    case 'police': return policeOver(g, s, L, bodyPath);
    case 'medic': return medicOver(g, s, L, bodyPath);
    case 'robe': return robeOver(g, s, L);
  }
}

function hoodieOver(g: G, s: CharSpec, L: string) {
  if (s.back) { // from behind: the hood lies down the back, a rounded flap with its seam
    const c = s.coat, hd = () => { g.beginPath(); g.moveTo(88, 192); g.quadraticCurveTo(128, 178, 168, 192); g.quadraticCurveTo(176, 238, 128, 250); g.quadraticCurveTo(80, 238, 88, 192); g.closePath(); };
    g.fillStyle = shade(c, 0.9); hd(); g.fill(); bakeBody(g, s, hd); g.strokeStyle = L; hv(g, hd, 5); stitchQ(g, shade(c, 0.58), 100, 204, 128, 238, 156, 204, 1.3, 3);
    return;
  }
  const c = s.coat, dk2 = shade(c, 0.58);
  // the hood lying down behind the neck: a folded collar, a roll of cloth with creases and a stitched lower edge
  const ring = () => { g.beginPath(); g.ellipse(128, 199, 56, 18.5, 0, 0, Math.PI * 2); };
  g.fillStyle = shade(c, 0.88); ring(); g.fill(); bakeBody(g, s, ring);
  g.strokeStyle = L; hv(g, ring, 5.5);
  for (const k of [-1, 1]) { quad(g, dk2, 2.2, mir(100, k), 190, mir(97, k), 199, mir(100, k), 210); quad(g, dk2, 2.2, mir(88, k), 193, mir(85, k), 201, mir(89, k), 209); }
  stitchQ(g, dk2, 90, 212, 128, 218, 166, 212, 1.3, 3);
}

function pufferOver(g: G, s: CharSpec, L: string) {
  const c = s.coat, lt = shade(c, 1.4);
  // the high collar: a padded stand-up ring round the neck with a quilt seam and the zip running through
  const ring = () => { g.beginPath(); g.ellipse(128, 195, 49, 19, 0, 0, Math.PI * 2); };
  g.fillStyle = shade(c, 1.04); ring(); g.fill(); bakeBody(g, s, ring);
  g.strokeStyle = L; hv(g, ring, 5.5);
  quad(g, lt, 3.6, 86, 191, 128, 182, 170, 191);
  if (!s.back) { quad(g, L, 2.4, 80, 200, 128, 213, 176, 200); line(g, L, 3.4, 128, 196, 128, 214); g.fillStyle = '#C9CFD8'; g.strokeStyle = L; g.lineWidth = 1.8; g.beginPath(); g.roundRect(124.5, 203, 7, 11, 2.2); g.fill(); g.stroke(); }
}

// the long coat's skirt, below the hip: the same cloth as the body, continuing its flare, shaded across the width
function skirt(g: G, s: CharSpec, L: string, hem: number, flare: number, c: string) {
  const sk = () => { g.beginPath(); g.moveTo(84, 296); g.lineTo(72 - flare * 0.5, 312); g.lineTo(72 - flare, hem); g.quadraticCurveTo(128, hem + 14, 184 + flare, hem); g.lineTo(184 + flare * 0.5, 312); g.lineTo(172, 296); g.closePath(); };
  g.fillStyle = c; sk(); g.fill(); bakeLow(g, s, sk);
  // the outline: the sides and the hem only (the top is the body)
  g.strokeStyle = L; g.lineCap = 'round';
  const open = () => { g.beginPath(); g.moveTo(76, 300); g.lineTo(72 - flare * 0.5, 312); g.lineTo(72 - flare, hem); g.quadraticCurveTo(128, hem + 14, 184 + flare, hem); g.lineTo(184 + flare * 0.5, 312); g.lineTo(180, 300); };
  hv(g, open, 8);
}

function longcoatOver(g: G, s: CharSpec, L: string) {
  const c = s.coat, dk = shade(c, 0.8), dk2 = shade(c, 0.64);
  if (s.back) { skirt(g, s, L, 372, 12, c); return; }
  skirt(g, s, L, 372, 12, c);
  // folds, the placket down to the hem with two more buttons, a stitched hem, welted hip pockets
  for (const [x0, x1] of [[100, 94], [156, 164], [128, 128]] as [number, number][]) quad(g, dk, 2.2, x0, 322, (x0 + x1) / 2, 346, x1, 366);
  line(g, L, 2.4, 128, 296, 128, 366);
  for (const y of [318, 346]) button(g, L, 123, y, 3.9, c);
  stitchQ(g, dk2, 66, 364, 128, 377, 190, 364, 1.4, 3.4);
  for (const k of [-1, 1]) { line(g, L, 2.6, mir(94, k), 300, mir(104, k), 322); stitch(g, dk2, mir(97, k), 298, mir(107, k), 320, 1.1, 2.6); }
  // the red scarf wound at the neck with one tail; a white rams-horn (қошқар мүйіз) border along the tail and the front of the wound ring
  const red = s.accent, rdk = shade(red, 0.72), cream = '#F6EFE2';
  const tail = () => { g.beginPath(); g.moveTo(141, 202); g.lineTo(166, 206); g.lineTo(163, 276); g.lineTo(145, 281); g.closePath(); };
  g.fillStyle = red; tail(); g.fill(); bakeBody(g, s, tail);
  // fringe of the tail
  g.lineCap = 'butt'; for (let x = 146; x < 163; x += 3.6) line(g, red, 1.8, x, 279 - (x - 146) * 0.3, x, 288 - (x - 146) * 0.3); g.lineCap = 'round';
  g.strokeStyle = L; hv(g, tail, 4.4);
  g.save(); tail(); g.clip();
  g.fillStyle = cream; g.beginPath(); g.moveTo(143, 262); g.lineTo(165, 258); g.lineTo(164, 272); g.lineTo(144, 276); g.closePath(); g.fill();
  line(g, L, 1.3, 143, 262, 165, 258); line(g, L, 1.3, 144, 276, 164, 272);
  ramHorn(g, 154.5, 267.2, 13, red, 1.5);
  g.fillStyle = cream; for (const y of [220, 236]) { g.beginPath(); g.arc(154 + (y - 220) * 0.05, y, 2.3, 0, 7); g.fill(); }
  g.restore();
  const ring = () => { g.beginPath(); g.ellipse(128, 197, 52, 17, 0, 0, Math.PI * 2); };
  g.fillStyle = red; ring(); g.fill(); bakeBody(g, s, ring);
  g.strokeStyle = L; hv(g, ring, 5.5);
  // the wound folds and the cream border with horns along the front rim
  quad(g, rdk, 2.2, 82, 196, 128, 188, 174, 196);
  quad(g, cream, 3.2, 84, 202, 128, 214, 172, 202);
  for (const x of [100, 128, 156]) ramHorn(g, x, 207.5 + (Math.abs(x - 128) > 20 ? -2 : 0), 12, rdk, 1.4);
}

function oldcoatOver(g: G, s: CharSpec, L: string) {
  const c = s.coat, dk = shade(c, 0.78), dk2 = shade(c, 0.6);
  // the overcoat reaches mid-thigh: its skirt continues the body, a hem stitched, a back vent
  skirt(g, s, L, 342, 6, c);
  if (s.back) { line(g, L, 2.4, 128, 300, 128, 340); return; }
  line(g, L, 2.4, 128, 296, 128, 338);
  button(g, L, 120, 312, 4, c); button(g, L, 120, 330, 4, c);
  for (const k of [-1, 1]) { g.fillStyle = dk; g.strokeStyle = L; g.lineWidth = 2.6; g.beginPath(); g.roundRect(k > 0 ? 142 : 90, 306, 24, 11, 2); g.fill(); g.stroke(); }
  stitchQ(g, dk2, 80, 334, 128, 345, 176, 334, 1.4, 3.4);
  // the knitted scarf: a ring round the neck with ribs and two cream stripes, one long tail, one short, fringed
  const red = s.accent, rdk = shade(red, 0.66), cream = '#E8DCC0';
  const tail = (x0: number, x1: number, y1: number) => () => { g.beginPath(); g.moveTo(x0 - 11, 202); g.lineTo(x0 + 11, 204); g.lineTo(x1 + 10, y1); g.lineTo(x1 - 11, y1 + 1); g.closePath(); };
  for (const [x0, x1, y1, st] of [[110, 104, 272, 0], [144, 150, 252, 1]] as [number, number, number, number][]) {
    const t = tail(x0, x1, y1);
    g.fillStyle = red; t(); g.fill(); bakeBody(g, s, t);
    g.save(); t(); g.clip(); g.fillStyle = cream; for (const dy of [-16, -8]) { g.save(); g.translate(0, y1 + dy); g.fillRect(x1 - 14, 0, 28, 3.6); g.restore(); } g.restore();
    g.lineCap = 'butt'; for (let x = x1 - 9; x <= x1 + 9; x += 3.6) line(g, red, 1.8, x, y1 + 1, x - 0.5, y1 + 9); g.lineCap = 'round';
    g.strokeStyle = L; hv(g, t, 4.4);
    g.save(); t(); g.clip(); g.lineCap = 'butt'; for (let x = x1 - 8; x <= x1 + 8; x += 4.5) line(g, rdk, 1.4, x, 214, x - 0.5, y1 - 2); g.restore(); void st;
  }
  const ring = () => { g.beginPath(); g.ellipse(128, 197, 51, 17, 0, 0, Math.PI * 2); };
  g.fillStyle = red; ring(); g.fill(); bakeBody(g, s, ring);
  g.save(); ring(); g.clip(); g.lineCap = 'butt'; for (let x = 82; x <= 174; x += 4.4) line(g, rdk, 1.5, x, 184, x + (x - 128) * 0.06, 214); g.restore();
  g.save(); ring(); g.clip(); line(g, cream, 3.4, 78, 204, 178, 204); g.restore();
  g.strokeStyle = L; hv(g, ring, 5.5);
}

function policeOver(g: G, s: CharSpec, L: string, bodyPath: () => void) {
  const vest = s.accent;
  if (s.back) { // ПОЛИЦИЯ across the back, between the two bands
    g.save(); bodyPath(); g.clip(); tape(g, s, 94, 162, 222, 8, L); tape(g, s, 94, 162, 270, 8, L); g.restore();
    letters(g, 'ПОЛИЦИЯ', 128, 249, 7, 13, 1.7, L, 2.2);
    return;
  }
  // two silver reflective bands round the vest (painted after the shade, so they stay bright)
  g.save(); bodyPath(); g.clip();
  tape(g, s, 97, 159, 226, 8, L); tape(g, s, 97, 159, 266, 8, L);
  g.restore();
  // «ПОЛИЦИЯ» on the vest front between the bands, in line colour
  letters(g, 'ПОЛИЦИЯ', 128, 248, 5.4, 10, 1.4, L, 1.9);
  // the chest badge, screen-left: a small gold shield with a star
  g.fillStyle = '#E6BC44'; g.strokeStyle = L; g.lineWidth = 1.9; g.beginPath(); g.moveTo(104, 204); g.lineTo(118, 204); g.lineTo(118, 214); g.quadraticCurveTo(111, 224, 104, 214); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = L; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 1.7 : 3.9; g.lineTo(111 + Math.cos(a) * r, 211 + Math.sin(a) * r); } g.closePath(); g.fill();
  // the shoulder radio (P1): a black set with a grille, a red knob, a short aerial and a curly cord to the collar
  if (s.radio) {
    g.fillStyle = '#2B2D36'; g.strokeStyle = L; g.lineWidth = 2.6; g.beginPath(); g.roundRect(139, 197, 17, 27, 3.5); g.fill(); g.stroke();
    g.fillStyle = L; g.beginPath(); g.roundRect(142, 201, 11, 3.2, 1); g.roundRect(142, 207, 11, 3.2, 1); g.roundRect(142, 213, 11, 3.2, 1); g.fill();
    g.fillStyle = '#D6402F'; g.strokeStyle = L; g.lineWidth = 1.6; g.beginPath(); g.arc(150, 194.5, 3.3, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = L; g.lineWidth = 3; g.beginPath(); g.moveTo(143, 197); g.lineTo(141, 186); g.stroke();
    g.strokeStyle = L; g.lineWidth = 2; g.beginPath(); g.moveTo(139, 214); for (let i = 0; i < 5; i++) g.quadraticCurveTo(133 - i * 1.2, 218 + i * 3.4, 139, 220 + i * 3.4); g.stroke();
  }
  void vest;
}

function medicOver(g: G, s: CharSpec, L: string, bodyPath: () => void) {
  g.save(); bodyPath(); g.clip();
  tape(g, s, 60, 200, 240, 8, L); tape(g, s, 60, 200, 268, 8, L);
  g.restore();
  if (s.back) return;
  // the red-cross patch on the chest, screen-right: white square, red cross, a stitched edge
  g.fillStyle = '#F7F5EE'; g.strokeStyle = L; g.lineWidth = 2.4; g.beginPath(); g.roundRect(135, 212, 22, 22, 3.5); g.fill(); g.stroke();
  g.fillStyle = s.accent; g.beginPath(); g.rect(144, 216, 4.6, 14); g.rect(139.3, 220.7, 14, 4.6); g.fill();
  // the high collar
  const ring = () => { g.beginPath(); g.ellipse(128, 195, 44, 15, 0, 0, Math.PI * 2); };
  g.fillStyle = shade(s.coat, 0.84); ring(); g.fill(); bakeBody(g, s, ring); g.strokeStyle = L; hv(g, ring, 5.2);
  line(g, L, 3.2, 128, 196, 128, 208);
}

function robeOver(g: G, s: CharSpec, L: string) {
  const c = s.coat, hi = mixHex(c, '#6A4C8C', 0.45), mid = mixHex(c, '#6A4C8C', 0.22);
  // the robe from the waist to the ground, widening, long vertical folds; its hem is faded out by cityPost
  const rb = () => { g.beginPath(); g.moveTo(86, 236); g.lineTo(68, 330); g.lineTo(52, 440); g.quadraticCurveTo(128, 452, 204, 440); g.lineTo(188, 330); g.lineTo(170, 236); g.closePath(); };
  g.fillStyle = c; rb(); g.fill(); bakeLow(g, s, rb, 52, 180);
  g.strokeStyle = L; g.lineCap = 'round';
  const open = () => { g.beginPath(); g.moveTo(82, 250); g.lineTo(68, 330); g.lineTo(52, 440); g.moveTo(174, 250); g.lineTo(188, 330); g.lineTo(204, 440); };
  hv(g, open, 8);
  // folds: deep creases in line colour with a violet sheen beside each
  const folds: [number, number, number][] = [[100, 92, 440], [114, 108, 440], [128, 128, 440], [142, 150, 440], [156, 166, 440]];
  for (const [x0, x1, y1] of folds) { quad(g, L, 3.2, x0, 290, (x0 + x1) / 2 + (x0 < 128 ? -6 : 6), 370, x1, y1); quad(g, hi, 2.2, x0 + 4, 294, (x0 + x1) / 2 + (x0 < 128 ? -2 : 10), 370, x1 + 5, y1); }
  quad(g, mid, 2, 86, 300, 78, 370, 70, 436); quad(g, mid, 2, 172, 300, 180, 370, 188, 436);
}

// ---------------------------------------------------------------- legs: trousers and shoes over the noodle
export function cityLeg(g: G, s: CharSpec, P: number[], side: number, L: string) {
  const [px, py, c1x, c1y, c2x, c2y, fx, fy] = P;
  const B = (u: number): [number, number] => { const v = 1 - u; return [v * v * v * px + 3 * v * v * u * c1x + 3 * v * u * u * c2x + u * u * u * fx, v * v * v * py + 3 * v * v * u * c1y + 3 * v * u * u * c2y + u * u * u * fy]; };
  const seg = (u0: number, u1: number) => { g.beginPath(); for (let u = u0; u <= u1 + 0.001; u += 0.02) { const [x, y] = B(u); if (u === u0) g.moveTo(x, y); else g.lineTo(x, y); } };
  const tube = (u0: number, u1: number, col: string, wOut = 15.5, wIn = 9.2) => { g.lineCap = 'butt'; g.strokeStyle = L; g.lineWidth = wOut; seg(u0, u1); g.stroke(); g.strokeStyle = col; g.lineWidth = wIn; seg(u0, u1); g.stroke(); g.lineCap = 'round'; };
  const o = s.outfit, dir = side, sx = fx + 5 * dir;
  // a shoe: outline, an upper (a half-dome with a flat throat), a thick sole with its line, a toe cap, a lace glint
  const shoe = (col: string, sole: string, toeCap?: string, glint = '#FFFFFF') => {
    g.fillStyle = L; g.beginPath(); g.ellipse(sx, fy - 1, 22, 12.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = col; g.beginPath(); g.ellipse(sx, fy - 3.4, 19, 9.6, 0, Math.PI, 0); g.closePath(); g.fill();
    g.fillStyle = sole; g.beginPath(); g.roundRect(sx - 20, fy - 3.8, 40, 7.4, 3.5); g.fill();
    g.strokeStyle = L; g.lineWidth = 1.6; g.beginPath(); g.moveTo(sx - 19, fy - 3.6); g.lineTo(sx + 19, fy - 3.6); g.stroke(); // the sole line
    if (toeCap) { g.fillStyle = toeCap; g.beginPath(); g.ellipse(sx + 11 * dir, fy - 3.8, 8, 6.4, 0, Math.PI, 0); g.closePath(); g.fill(); }
    g.strokeStyle = glint; g.lineWidth = 1.7; g.beginPath(); g.moveTo(sx - 10, fy - 9.4); g.lineTo(sx + 3, fy - 11.2); g.stroke();
  };
  g.lineCap = 'round'; g.lineJoin = 'round';
  switch (o) {
    case 'hoodie': case 'puffer': { // jeans with a seam line and a stitched hem, then sneakers
      tube(0.04, 0.9, s.trousers);
      const st = o === 'hoodie' ? '#6E7FA8' : '#7B8CB6';
      g.strokeStyle = st; g.lineWidth = 1.1; g.setLineDash([2.6, 2.2]); g.lineCap = 'butt'; seg(0.12, 0.84); g.save(); g.translate(side * 3.3, 0); g.stroke(); g.restore(); g.setLineDash([]); g.lineCap = 'round';
      { const [x, y] = B(0.88); line(g, st, 1.3, x - 6.4, y - 1.5, x + 6.4, y + 1.5); }
      if (o === 'hoodie') shoe('#F6F2EA', '#E2DCCF', '#FFFFFF', '#FFFFFF'); else shoe('#2B2E36', '#E8E2D4', '#3A3E48', '#8A90A0');
      break;
    }
    case 'police': { // dark-blue trousers with a crease, black boots
      tube(0.04, 0.64, s.trousers); tube(0.6, 0.96, '#17151A');
      { const a = B(0.1), b = B(0.58); line(g, '#3A4C7C', 1.2, a[0] + side * 2.6, a[1], b[0] + side * 2.6, b[1]); }
      { const a = B(0.68), b = B(0.9); line(g, '#55535F', 1.6, a[0] - 2, a[1], b[0] - 2, b[1]); }
      shoe('#17151A', '#06050A', undefined, '#5A5864');
      break;
    }
    case 'medic': { // dark work trousers with a white reflective stripe at the shin, work shoes
      tube(0.04, 0.92, s.trousers);
      { const [x, y] = B(0.72); g.lineCap = 'butt'; line(g, L, 3.2, x - 7.8, y - 3.8, x + 7.8, y - 3.8); line(g, L, 3.2, x - 7.8, y + 3.8, x + 7.8, y + 3.8); g.strokeStyle = '#F2F6F8'; g.lineWidth = 7.6; g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x, y + 3); g.stroke(); g.lineCap = 'round'; }
      shoe('#3B424C', '#14131A', '#4A5260', '#8A93A0');
      break;
    }
    case 'oldcoat': { // wool trousers a shade darker than the coat, black lace-up shoes
      tube(0.04, 0.92, s.trousers);
      shoe('#1E1A1C', '#06050A', undefined, '#6A6268');
      break;
    }
    case 'longcoat': { // dark tights and short leather boots below the hem
      tube(0.04, 0.97, '#2A2226', 14, 8);
      tube(0.8, 0.97, '#3A2C26', 16.5, 10.5);
      shoe('#3A2C26', '#120D0E', undefined, '#7A6252');
      break;
    }
    case 'robe': break; // hidden under the robe
  }
}

// ---------------------------------------------------------------- arms and hands
// cuffs, stripes and sleeves painted along an arm's Bezier (B(u), u 0 = shoulder, 1 = the mitten)
const armDress = (g: G, s: CharSpec, L: string, P: number[], aSide: 'L' | 'R') => {
  const [x0, y0, c1x, c1y, c2x, c2y, x3, y3] = P;
  const B = (u: number): [number, number] => { const v = 1 - u; return [v * v * v * x0 + 3 * v * v * u * c1x + 3 * v * u * u * c2x + u * u * u * x3, v * v * v * y0 + 3 * v * v * u * c1y + 3 * v * u * u * c2y + u * u * u * y3]; };
  const seg = (u0: number, u1: number) => { g.beginPath(); for (let u = u0; u <= u1 + 0.001; u += 0.025) { const [x, y] = B(u); if (u === u0) g.moveTo(x, y); else g.lineTo(x, y); } };
  const tube = (u0: number, u1: number, col: string, wOut = 15.5, wIn = 9.6) => { g.lineCap = 'butt'; g.strokeStyle = L; g.lineWidth = wOut; seg(u0, u1); g.stroke(); g.strokeStyle = col; g.lineWidth = wIn; seg(u0, u1); g.stroke(); g.lineCap = 'round'; };
  const tick = (u: number, col: string, w: number, len: number) => { const [ax, ay] = B(u - 0.02), [bx, by] = B(u + 0.02), [cx, cy] = B(u); const d = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / d, ny = (bx - ax) / d; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(cx - nx * len, cy - ny * len); g.lineTo(cx + nx * len, cy + ny * len); g.stroke(); g.lineCap = 'round'; };
  const c = s.coat;
  switch (s.outfit) {
    case 'hoodie': { tube(0.76, 0.94, shade(c, 0.9), 17, 11.6); for (const u of [0.8, 0.85, 0.9]) tick(u, shade(c, 0.6), 1.5, 5.4); break; }
    case 'puffer': { tube(0.1, 0.72, c, 18.5, 13.5); for (const u of [0.3, 0.5]) tick(u, L, 2.4, 8.5); tube(0.74, 0.94, '#1B1A20', 17, 11.6); for (const u of [0.79, 0.84, 0.89]) tick(u, '#3A3944', 1.4, 5.2); break; }
    case 'police': { tube(0.1, 0.92, c, 15, 9.2); tick(0.2, '#3A4C7C', 1.3, 4.6); tick(0.9, '#3A4C7C', 1.3, 4.6); break; }
    case 'medic': { tube(0.1, 0.92, c, 15, 9.2); for (const u of [0.42, 0.62]) { g.lineCap = 'butt'; tick(u - 0.026, L, 2.6, 7.6); tick(u + 0.026, L, 2.6, 7.6); tick(u, '#F2F6F8', 6.4, 6.6); } break; }
    case 'oldcoat': { tube(0.1, 0.92, c, 15, 9.2); tube(0.8, 0.92, shade(c, 0.82), 15.6, 10); button(g, L, B(0.86)[0], B(0.86)[1], 2.4, c); break; }
    case 'longcoat': { tube(0.1, 0.92, c, 15, 9.2); tube(0.8, 0.92, shade(c, 0.84), 15.6, 10); button(g, L, B(0.86)[0], B(0.86)[1], 2.4, c); break; }
  }
  void aSide;
};

export function cityHands(g: G, s: CharSpec, lx: number, ly: number, rx: number, ry: number, L: string, bez: (k: 'L' | 'R') => number[]) {
  const fa = cityFrontArm(s);
  if (s.outfit === 'robe') { // wide sleeves that swallow the hands
    for (const k of ['L', 'R'] as const) {
      const [x0, y0, c1x, c1y, c2x, c2y, x3, y3] = bez(k), sg = k === 'L' ? -1 : 1;
      const B = (u: number): [number, number] => { const v = 1 - u; return [v * v * v * x0 + 3 * v * v * u * c1x + 3 * v * u * u * c2x + u * u * u * x3, v * v * v * y0 + 3 * v * v * u * c1y + 3 * v * u * u * c2y + u * u * u * y3]; };
      const edge = (u: number, side: number): [number, number] => { const [ax, ay] = B(Math.max(0, u - 0.03)), [bx, by] = B(Math.min(1, u + 0.03)), [cx, cy] = B(u); const d = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / d, ny = (bx - ax) / d, w = 12 + 22 * u * u + (u > 0.8 ? 8 : 0); return [cx + nx * w * side, cy + ny * w * side]; };
      const sl = () => { g.beginPath(); for (let i = 0; i <= 12; i++) { const [x, y] = edge(i / 12 * 1.04, 1); if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); } for (let i = 12; i >= 0; i--) { const [x, y] = edge(i / 12 * 1.04, -1); g.lineTo(x, y); } g.closePath(); };
      g.fillStyle = s.coat; sl(); g.fill(); bakeBody(g, s, sl); g.strokeStyle = L; hv(g, sl, 6);
      const [ex, ey] = B(1.04), [ex2, ey2] = B(0.98), d = Math.hypot(ex - ex2, ey - ey2) || 1;
      const m = Math.atan2(ey - ey2, ex - ex2);
      g.save(); g.translate(ex, ey); g.rotate(m); g.fillStyle = '#05030A'; g.beginPath(); g.ellipse(0, 0, 6, 26, 0, 0, 7); g.fill(); g.strokeStyle = L; g.lineWidth = 3; g.stroke(); g.restore(); void d; void sg;
      const hi = mixHex(s.coat, '#6A4C8C', 0.45); quad(g, hi, 2, ...((): number[] => { const a = edge(0.3, sg), b = edge(0.6, sg), c = edge(0.95, sg); return [a[0], a[1], b[0], b[1], c[0], c[1]]; })() as [number, number, number, number, number, number]);
    }
    return;
  }
  if (s.back) return;
  for (const k of ['L', 'R'] as const) { if (fa?.side === k) continue; armDress(g, s, L, bez(k), k); }
  // the folded white sheet, carried across both forearms: it spans the two mitten ends
  if (s.propR === 'sheetFolded' || s.propL === 'sheetFolded') {
    const mx = (lx + rx) / 2, my = (ly + ry) / 2, w = Math.max(62, Math.abs(lx - rx) + 46), h = 30;
    const sh = () => { g.beginPath(); g.roundRect(mx - w / 2, my - h + 2, w, h, 4); };
    g.fillStyle = '#F7F5EF'; sh(); g.fill(); g.strokeStyle = L; g.lineWidth = 3.4; sh(); g.stroke();
    // the layers of the fold on its front edge, a fold crease, a blue hospital stripe
    for (const dy of [-20, -11]) line(g, '#BFC6CE', 1.6, mx - w / 2 + 4, my + dy + 2, mx + w / 2 - 4, my + dy + 2);
    line(g, '#7FA7C9', 2, mx - w / 2 + 6, my - 3, mx + w / 2 - 6, my - 3);
    line(g, '#BFC6CE', 1.6, mx - w * 0.18, my - h + 6, mx - w * 0.18, my - 4);
  }
}
// the clenched right fist: bigger than a mitten, with the thumb wrapped over and knuckle marks
export function cityFist(g: G, x: number, y: number, L: string) {
  g.fillStyle = L; g.beginPath(); g.roundRect(x - 14, y - 13, 28, 26, 10); g.fill();
  g.beginPath(); g.ellipse(x - 4, y + 11, 9, 5.4, -0.2, 0, 7); g.fill();
  g.strokeStyle = '#6B5652'; g.lineWidth = 1.8; g.lineCap = 'round';
  for (const dx of [-6, 0, 6]) { g.beginPath(); g.moveTo(x + dx, y - 11); g.lineTo(x + dx + 0.5, y - 1.5); g.stroke(); }
  g.beginPath(); g.moveTo(x - 10, y + 5); g.quadraticCurveTo(x, y + 9, x + 10, y + 3); g.stroke();
}
export function cityNoMittens(s: CharSpec) { return s.outfit === 'robe' || !!s.lying; }
export function cityFrontArm(s: CharSpec): { side: 'L' | 'R' } | null { return s.handMouth ? { side: 'L' } : s.phoneEar ? { side: 'R' } : null; }

// an arm painted in front of the head: the left hand over the mouth (elbow bowed out), or the right hand holding the phone at the ear
export function cityFront(g: G, s: CharSpec, fa: { side: 'L' | 'R' }, head: { dx: number; dy: number; rot: number }, L: string, bez: (k: 'L' | 'R') => number[]) {
  const c = Math.cos(head.rot), sn = Math.sin(head.rot), tn = s.turn ?? 0;
  const P = (x: number, y: number): [number, number] => { const dx = x - 128, dy = y - 190; return [128 + head.dx + dx * c - dy * sn, 190 + head.dy + dx * sn + dy * c]; };
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = L; g.lineWidth = 8.5;
  if (fa.side === 'L') {
    const [hx, hy] = P(127 + tn * 24, 139);
    const pts = [90, 220, 46, 250, hx - 56, hy + 46, hx, hy];
    g.beginPath(); g.moveTo(pts[0], pts[1]); g.bezierCurveTo(pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]); g.stroke();
    armDress(g, s, L, pts, 'L');
    // a wide mitten laid across the mouth with the thumb under the chin
    g.save(); g.translate(hx, hy); g.rotate(head.rot - 0.12); g.fillStyle = L; g.beginPath(); g.ellipse(0, 0, 21, 14.5, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(-3, 12, 10, 6, 0.3, 0, 7); g.fill();
    g.strokeStyle = '#6B5652'; g.lineWidth = 1.8; for (const dx of [-9, -1, 7]) { g.beginPath(); g.moveTo(dx + 2, -12); g.lineTo(dx + 4, -2); g.stroke(); } g.restore();
  } else {
    const [hx, hy] = P(204, 142);
    const pts = [166, 220, 216, 232, hx + 26, hy + 56, hx, hy];
    g.beginPath(); g.moveTo(pts[0], pts[1]); g.bezierCurveTo(pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]); g.stroke();
    armDress(g, s, L, pts, 'R');
    if (s.propR === 'phone') { // the phone, its back to us, pressed against the side of the head
      g.save(); g.translate(hx - 3, hy - 22); g.rotate(head.rot + 0.1);
      g.fillStyle = '#23262F'; g.strokeStyle = L; g.lineWidth = 4; g.beginPath(); g.roundRect(-14, -27, 28, 54, 6); g.fill(); g.stroke();
      g.fillStyle = '#0D0E12'; g.beginPath(); g.arc(-4, -17, 5.4, 0, 7); g.fill(); g.strokeStyle = '#6A6F7E'; g.lineWidth = 1.6; g.stroke();
      g.strokeStyle = '#4A4F5E'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-9, 2); g.lineTo(9, 2); g.stroke(); g.restore();
    }
    g.fillStyle = L; g.beginPath(); g.arc(hx, hy, 11, 0, 7); g.fill();
  }
}

// ---------------------------------------------------------------- hats and hair
export function cityNoHead(s: CharSpec) { return s.outfit === 'robe' && s.hat === 'zhood'; }

export function cityHat(g: G, s: CharSpec, hx: number, hy: number, L: string, head: (k?: number) => void): boolean {
  if (s.mustache && !s.back && isCity(s)) stache(g, s, hx, hy, L);
  if (s.hat === 'zhood') { zHood(g, s, hx, hy, L); return true; }
  if (s.hat === 'kzcap') { kzCap(g, s, hx, hy, L); return true; }
  if (s.outfit === 'longcoat' && !s.back) { longHair(g, s, hx, hy, L, head); return true; }
  if (s.hat === 'beanie' && s.outfit === 'puffer') { beanie(g, s, hx, hy, L); return true; }
  if (s.hat === 'cap' && s.outfit === 'oldcoat') { flatCap(g, s, hx, hy - 7, L); return true; }
  return false;
}

// a mustache over the top of the mouth: two lobes sweeping out from the middle, tips curling down; hair strokes in a second solid tone.
// P1's is black and short; the old man's is white and long. (Painted in the hat pass, so it follows the head and sits over the mouth.)
function stache(g: G, s: CharSpec, hx: number, hy: number, L: string) {
  const col = s.beard ?? L, fx = hx + (s.turn ?? 0) * 24, big = s.outfit === 'oldcoat' ? 1.18 : 0.92, y = hy + 12;
  const strand = s.outfit === 'oldcoat' ? '#CFC8BC' : '#4A3E3A';
  g.lineCap = 'round'; g.lineJoin = 'round';
  // one closed outline: the left lobe out along its top edge and back under it, then the right lobe in reverse
  const S: number[][] = [[12, -3, 28, -1, 36, 13], [31, 17, 24, 14, 17, 14], [10, 14, 4, 17, 0, 13]];
  const X = (k: number, x: number) => fx + k * x * big, Y = (v: number) => y + v * big;
  const path = () => {
    g.beginPath(); g.moveTo(fx, Y(1));
    for (const c of S) g.bezierCurveTo(X(-1, c[0]), Y(c[1]), X(-1, c[2]), Y(c[3]), X(-1, c[4]), Y(c[5]));
    const ends = [[17, 14], [36, 13], [0, 1]];
    for (let i = 2; i >= 0; i--) { const c = S[i]; g.bezierCurveTo(X(1, c[2]), Y(c[3]), X(1, c[0]), Y(c[1]), X(1, ends[2 - i][0]), Y(ends[2 - i][1])); }
    g.closePath();
  };
  g.fillStyle = col; path(); g.fill(); g.strokeStyle = L; g.lineWidth = 3.4; path(); g.stroke();
  for (const k of [-1, 1]) for (const [a, b] of [[8, 6], [18, 8], [28, 11]]) quad(g, strand, 1.5, fx + k * a * big, y + 3, fx + k * (a + 4) * big, y + b * big * 0.8, fx + k * (a + 7) * big, y + (b + 3) * big);
}

// the police service cap: a flared dark-blue crown, a light-blue band, a round gold badge, a black visor
function kzCap(g: G, s: CharSpec, hx: number, hy: number, L: string) {
  const hc = s.hatCol ?? '#1A2444', band = '#7DB5E8', gold = '#E4B63E';
  g.lineCap = 'round'; g.lineJoin = 'round';
  const crown = () => { g.beginPath(); g.moveTo(hx - 66, hy - 56); g.bezierCurveTo(hx - 74, hy - 80, hx - 98, hy - 88, hx - 94, hy - 108); g.quadraticCurveTo(hx - 56, hy - 122, hx, hy - 120); g.quadraticCurveTo(hx + 56, hy - 122, hx + 94, hy - 108); g.bezierCurveTo(hx + 98, hy - 88, hx + 74, hy - 80, hx + 66, hy - 56); g.closePath(); };
  g.fillStyle = hc; crown(); g.fill();
  g.save(); crown(); g.clip();
  const sg = g.createLinearGradient(hx - 90, 0, hx + 90, 0); sg.addColorStop(0, '#2A3A66'); sg.addColorStop(0.5, hc); sg.addColorStop(1, shade(hc, 0.7)); g.fillStyle = sg; g.fillRect(hx - 100, hy - 130, 200, 80);
  g.restore();
  g.strokeStyle = L; hv(g, crown, 6.5);
  // the flat top plane, lit, with piping
  g.fillStyle = '#2E3F70'; g.beginPath(); g.ellipse(hx, hy - 111, 88, 11, 0, 0, Math.PI * 2); g.fill(); g.lineWidth = 4; g.strokeStyle = L; g.stroke();
  g.strokeStyle = band; g.lineWidth = 1.8; g.beginPath(); g.ellipse(hx, hy - 111, 82, 8, 0, 0.15, Math.PI - 0.15); g.stroke();
  // the light-blue band
  g.fillStyle = band; g.strokeStyle = L; g.lineWidth = 4.6; g.beginPath(); g.roundRect(hx - 69, hy - 70, 138, 19, 5); g.fill(); g.stroke();
  line(g, '#5E97CC', 1.5, hx - 66, hy - 65, hx + 66, hy - 65); line(g, '#A9D2F2', 1.5, hx - 66, hy - 56, hx + 66, hy - 56);
  // the round gold badge on the crown front: a wreath ring, a sun in the middle
  g.fillStyle = gold; g.strokeStyle = L; g.lineWidth = 3.2; g.beginPath(); g.arc(hx, hy - 85, 12.5, 0, 7); g.fill(); g.stroke();
  g.strokeStyle = '#A8791B'; g.lineWidth = 1.8; g.beginPath(); g.arc(hx, hy - 85, 8.2, 0, 7); g.stroke();
  g.fillStyle = '#F8E48C'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, r = i % 2 ? 2.4 : 5.2; g.lineTo(hx + Math.cos(a) * r, hy - 85 + Math.sin(a) * r); } g.closePath(); g.fill();
  // the black visor, shiny
  const vis = () => { g.beginPath(); g.moveTo(hx - 60, hy - 52); g.quadraticCurveTo(hx, hy - 30, hx + 62, hy - 52); g.quadraticCurveTo(hx, hy - 47, hx - 60, hy - 52); g.closePath(); };
  g.fillStyle = '#141216'; vis(); g.fill(); g.strokeStyle = L; hv(g, vis, 4.6);
  quad(g, '#5C5A66', 1.8, hx - 30, hy - 47, hx, hy - 39, hx + 30, hy - 47);
}

// the hooded figure's hood: a tall cowl with a void for a face. No head, no eyes, no mouth is painted under it.
function zHood(g: G, s: CharSpec, hx: number, hy: number, L: string) {
  const c = s.hatCol ?? s.coat, hi = mixHex(c, '#6A4C8C', 0.45), lip = mixHex(c, '#4A3668', 0.5);
  g.lineCap = 'round'; g.lineJoin = 'round';
  // the cowl: draped over the shoulders, a peak above
  const cowl = () => { g.beginPath(); g.moveTo(hx - 112, hy + 122); g.bezierCurveTo(hx - 106, hy + 40, hx - 98, hy - 40, hx - 74, hy - 86); g.bezierCurveTo(hx - 52, hy - 120, hx - 10, hy - 132, hx + 8, hy - 138); g.bezierCurveTo(hx + 54, hy - 118, hx + 96, hy - 70, hx + 100, hy - 6); g.bezierCurveTo(hx + 104, hy + 46, hx + 108, hy + 90, hx + 112, hy + 122); g.quadraticCurveTo(hx + 84, hy + 132, hx + 56, hy + 118); g.quadraticCurveTo(hx + 28, hy + 134, hx, hy + 120); g.quadraticCurveTo(hx - 28, hy + 134, hx - 56, hy + 118); g.quadraticCurveTo(hx - 84, hy + 132, hx - 112, hy + 122); g.closePath(); };
  g.fillStyle = c; cowl(); g.fill(); bakeBody(g, s, cowl);
  g.strokeStyle = L; hv(g, cowl, 8);
  // folds running down the cowl
  for (const [x0, y0, x1, y1] of [[-86, -40, -96, 114], [-70, -70, -78, 40], [74, -70, 82, 40], [90, -30, 100, 114], [10, -126, 14, -96], [-34, 70, -36, 122], [34, 70, 36, 122]]) quad(g, L, 2.8, hx + x0, hy + y0, hx + (x0 + x1) / 2 - 4, hy + (y0 + y1) / 2, hx + x1, hy + y1);
  for (const [x0, y0, x1, y1] of [[-80, -40, -88, 108], [82, -30, 92, 108]]) quad(g, hi, 2, hx + x0, hy + y0, hx + (x0 + x1) / 2 - 3, hy + (y0 + y1) / 2, hx + x1, hy + y1);
  // the opening: a pointed arch, its lip lit a little, and inside it a void: dark at the centre, the cloth's colour at the rim
  if (s.back) { quad(g, L, 3, hx + 2, hy - 130, hx + 4, hy - 40, hx, hy + 110); return; } // from behind the hood is closed: just its seam
  const arch = () => { g.beginPath(); g.moveTo(hx - 50, hy + 66); g.bezierCurveTo(hx - 66, hy + 20, hx - 62, hy - 56, hx + 2, hy - 92); g.bezierCurveTo(hx + 62, hy - 56, hx + 66, hy + 20, hx + 50, hy + 66); g.quadraticCurveTo(hx, hy + 80, hx - 50, hy + 66); g.closePath(); };
  g.strokeStyle = lip; g.lineWidth = 12; arch(); g.stroke();
  const vg = g.createRadialGradient(hx, hy + 6, 4, hx, hy + 6, 74); vg.addColorStop(0, '#05030A'); vg.addColorStop(0.55, '#07050C'); vg.addColorStop(1, c);
  g.fillStyle = vg; arch(); g.fill();
  g.strokeStyle = L; g.lineWidth = 5; arch(); g.stroke();
}

// the long coat's hair in front: a dark cap with a centre part and locks combed to the sides, down past the ears
function longHair(g: G, s: CharSpec, hx: number, hy: number, L: string, head: (k?: number) => void) {
  const hc = s.hairCol ?? '#1A1214', lt = mixHex(hc, '#7A5A62', 0.5);
  g.lineCap = 'round'; g.lineJoin = 'round';
  // everything above the hairline: a curve from temple to temple, dipping at the centre part
  const region = () => { g.beginPath(); g.moveTo(hx - 100, hy + 14); g.lineTo(hx - 82, hy + 6); g.bezierCurveTo(hx - 80, hy - 30, hx - 60, hy - 52, hx - 24, hy - 60); g.quadraticCurveTo(hx - 8, hy - 62, hx, hy - 56); g.quadraticCurveTo(hx + 8, hy - 62, hx + 24, hy - 60); g.bezierCurveTo(hx + 60, hy - 52, hx + 80, hy - 30, hx + 82, hy + 6); g.lineTo(hx + 100, hy + 14); g.lineTo(hx + 100, hy - 140); g.lineTo(hx - 100, hy - 140); g.closePath(); };
  g.save(); region(); g.clip();
  g.fillStyle = hc; head(1.06); g.fill();
  g.strokeStyle = L; g.lineWidth = 7; head(1.06); g.stroke();
  // strands combed away from the part
  for (const k of [-1, 1]) for (const [a, b] of [[10, 70], [22, 74], [36, 70]]) quad(g, lt, 2.2, hx + k * 3, hy - 78, hx + k * a * 1.2, hy - 82 + b * 0.2, hx + k * (a + 44), hy - 30 + b * 0.18);
  g.restore();
  // the side locks: from the temples, hugging the cheeks past the ears
  for (const k of [-1, 1]) {
    const lock = () => { g.beginPath(); g.moveTo(hx + k * 80, hy - 22); g.bezierCurveTo(hx + k * 92, hy - 4, hx + k * 92, hy + 34, hx + k * 80, hy + 52); g.quadraticCurveTo(hx + k * 72, hy + 34, hx + k * 70, hy + 4); g.quadraticCurveTo(hx + k * 72, hy - 10, hx + k * 80, hy - 22); g.closePath(); };
    g.fillStyle = hc; lock(); g.fill(); g.strokeStyle = L; g.lineWidth = 4.6; lock(); g.stroke();
  }
  g.strokeStyle = L; g.lineWidth = 3.4; g.beginPath(); g.moveTo(hx - 82, hy + 6); g.bezierCurveTo(hx - 80, hy - 30, hx - 60, hy - 52, hx - 24, hy - 60); g.quadraticCurveTo(hx - 8, hy - 62, hx, hy - 56); g.quadraticCurveTo(hx + 8, hy - 62, hx + 24, hy - 60); g.bezierCurveTo(hx + 60, hy - 52, hx + 80, hy - 30, hx + 82, hy + 6); g.stroke();
  quad(g, L, 2.4, hx, hy - 56, hx - 1, hy - 66, hx + 1, hy - 76); // the part
  if (s.earrings) for (const k of [-1, 1]) { g.strokeStyle = L; g.lineWidth = 6.4; g.beginPath(); g.arc(hx + k * 83, hy + 33, 6, 0, 7); g.stroke(); g.strokeStyle = '#E8B94A'; g.lineWidth = 3; g.beginPath(); g.arc(hx + k * 83, hy + 33, 6, 0, 7); g.stroke(); } // small gold hoops, over the hair
}

// the caller's black beanie: a domed crown with ribs, a turned-up cuff, no bobble; sits high so the brows stay on skin
function beanie(g: G, s: CharSpec, hx: number, hy: number, L: string) {
  const hc = s.hatCol ?? '#17161B', rib = '#34333D', hi = '#4A4956';
  g.lineCap = 'round'; g.lineJoin = 'round';
  const dome = () => { g.beginPath(); g.moveTo(hx - 80, hy - 52); g.bezierCurveTo(hx - 92, hy - 132, hx + 92, hy - 132, hx + 80, hy - 52); g.closePath(); };
  g.fillStyle = hc; dome(); g.fill();
  g.save(); dome(); g.clip(); g.lineCap = 'butt';
  for (let i = -5; i <= 5; i++) line(g, rib, 2, hx + i * 6, hy - 118, hx + i * 14.5, hy - 52);
  g.restore();
  g.strokeStyle = L; hv(g, dome, 6.5);
  quad(g, hi, 3, hx - 62, hy - 80, hx - 44, hy - 100, hx - 16, hy - 103);
  const cuff = () => { g.beginPath(); g.roundRect(hx - 84, hy - 76, 168, 28, 11); };
  g.fillStyle = '#201F26'; cuff(); g.fill(); g.strokeStyle = L; hv(g, cuff, 6);
  g.save(); cuff(); g.clip(); g.lineCap = 'butt'; for (let x = hx - 78; x <= hx + 80; x += 7) line(g, rib, 1.7, x, hy - 74, x, hy - 49); g.restore();
  line(g, hi, 2, hx - 70, hy - 72, hx - 20, hy - 74);
}

// the old man's flat cap: a soft crown sloping to the front, panel seams meeting at a button, a short stitched bill; a few tweed flecks
function flatCap(g: G, s: CharSpec, hx: number, hy: number, L: string) {
  const hc = s.hatCol ?? '#4A4440', dk = shade(hc, 0.66), lt = shade(hc, 1.35);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const crown = () => { g.beginPath(); g.moveTo(hx - 82, hy - 52); g.bezierCurveTo(hx - 90, hy - 100, hx - 40, hy - 116, hx + 4, hy - 112); g.bezierCurveTo(hx + 56, hy - 110, hx + 96, hy - 92, hx + 90, hy - 52); g.quadraticCurveTo(hx + 4, hy - 38, hx - 82, hy - 52); g.closePath(); };
  g.fillStyle = hc; crown(); g.fill();
  g.save(); crown(); g.clip();
  for (const [a, b] of [[-64, -54], [-28, -48], [14, -46], [58, -52]]) quad(g, dk, 2.2, hx + 6, hy - 112, hx + (6 + a) / 2 - 8, hy - 84, hx + a, hy + b);
  g.fillStyle = lt; for (let i = 0; i < 26; i++) { const a = Math.sin(i * 12.9) * 43758.5; const fx = hx - 74 + (a - Math.floor(a)) * 156, b = Math.sin(i * 78.2) * 24634.6; const fy = hy - 104 + (b - Math.floor(b)) * 46; g.beginPath(); g.arc(fx, fy, 1.4, 0, 7); g.fill(); }
  g.restore();
  g.strokeStyle = L; hv(g, crown, 6.5);
  g.fillStyle = dk; g.strokeStyle = L; g.lineWidth = 2.6; g.beginPath(); g.arc(hx + 6, hy - 112, 4.6, 0, 7); g.fill(); g.stroke();
  // the short bill at the front, stitched
  const bill = () => { g.beginPath(); g.moveTo(hx - 10, hy - 48); g.quadraticCurveTo(hx + 50, hy - 36, hx + 98, hy - 54); g.quadraticCurveTo(hx + 94, hy - 40, hx + 74, hy - 34); g.quadraticCurveTo(hx + 30, hy - 28, hx - 10, hy - 40); g.closePath(); };
  g.fillStyle = dk; bill(); g.fill(); g.strokeStyle = L; hv(g, bill, 5);
  stitchQ(g, lt, hx + 4, hy - 42, hx + 46, hy - 33, hx + 88, hy - 44, 1.2, 3);
}

// the back of a city head: dark hair over the skull (the deceased)
export function cityBackHead(g: G, s: CharSpec, hx: number, hy: number, L: string, head: () => void) {
  if (!isCity(s) || !s.hairCol) return;
  const hc = s.hairCol, lt = mixHex(hc, '#7A6A66', 0.5);
  g.save(); head(); g.clip();
  g.fillStyle = hc; g.fillRect(hx - 100, hy - 100, 200, 160);
  // a nape line, a few strands combed down from the crown
  quad(g, L, 3, hx - 70, hy + 52, hx, hy + 66, hx + 70, hy + 52);
  for (const k of [-1, 1]) for (const a of [10, 30, 52]) quad(g, lt, 2.2, hx + k * a * 0.3, hy - 76, hx + k * a * 1.3, hy - 20, hx + k * a * 1.2, hy + 40);
  g.restore();
  g.strokeStyle = L; hv(g, head, 8);
}

// ---------------------------------------------------------------- props
export function cityProp(g: G, p: string, x: number, y: number, side: 1 | -1, L: string, s: CharSpec): boolean {
  if (p === 'sheetFolded') return true; // drawn between the two hands in cityHands
  if (p === 'notepad') { // a pocket notepad held up flat: a spiral top, lined paper with scribbled notes
    const cx = x + side * 6, cy = y - 28;
    g.fillStyle = '#F5F0E0'; g.strokeStyle = L; g.lineWidth = 3.6; g.beginPath(); g.roundRect(cx - 19, cy - 25, 38, 50, 3); g.fill(); g.stroke();
    g.fillStyle = '#2C3E6E'; g.fillRect(cx - 19, cy - 25, 38, 7); g.strokeStyle = L; g.lineWidth = 1.6; g.strokeRect(cx - 19, cy - 25, 38, 7);
    g.fillStyle = '#C9CDD6'; for (let i = -3; i <= 3; i++) { g.beginPath(); g.arc(cx + i * 5.4, cy - 25, 1.9, 0, 7); g.fill(); }
    for (const [dy, w] of [[-10, 26], [-2, 20], [6, 25], [14, 14]]) line(g, '#3A5AA0', 1.6, cx - 13, cy + dy, cx - 13 + w, cy + dy + (dy % 8 ? 0.8 : -0.5));
    return true;
  }
  if (p === 'pen') { // a pen held in the mitten, its tip toward the body's centre line
    const d = x < 128 ? 1 : -1;
    g.save(); g.translate(x, y); g.scale(d, 1); g.rotate(-0.55);
    g.fillStyle = '#F2F2F0'; g.strokeStyle = L; g.lineWidth = 3.4; g.beginPath(); g.roundRect(-4, -30, 8, 40, 3); g.fill(); g.stroke();
    g.fillStyle = '#2C3E6E'; g.fillRect(-3, -30, 6, 10);
    g.fillStyle = L; g.beginPath(); g.moveTo(-3.4, -29); g.lineTo(0, -39); g.lineTo(3.4, -29); g.closePath(); g.fill();
    g.restore();
    void s; return true;
  }
  return false;
}

// ---------------------------------------------------------------- after everything: the robe's hem fades into the ground fog
// (an alpha gradient over the lowest ~18 % of the card; the card is 576 px tall, the feet sit at body y 432)
export function cityPost(g: G, s: CharSpec) {
  if (s.outfit !== 'robe') return;
  g.save();
  g.globalCompositeOperation = 'destination-out';
  const gr = g.createLinearGradient(0, 360, 0, 464); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = gr; g.fillRect(-100, 360, 460, 112);
  g.restore();
}
