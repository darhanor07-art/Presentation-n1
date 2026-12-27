// The painted horse of the far rows: seen straight from the front or from behind, saddled, standing or at the gallop. Same coats as the 3D horses.
// Card units (200 = 1 m), y UP, origin on the ground under the saddle; the saddle's seat is at SEAT.
import type { PersonSpec, V2 } from '../types';
import { G, INK, curve, ellipse, line, paint, path, rounded, tubeFill, tubeInk, tubeOf, tubeShade } from './body';
import { paintRider } from './rider';
import { smooth } from './figure';

export const SEAT = 290;
interface Coat { col: string; mane: string; leg: string; light: string }
const COATS: Record<string, Coat> = {
  bay: { col: '#7E4326', mane: '#211315', leg: '#2A181A', light: '#A8653C' }, black: { col: '#342B36', mane: '#17121B', leg: '#211B25', light: '#554A5C' },
  chestnut: { col: '#A6562B', mane: '#6E3218', leg: '#7E3D1E', light: '#CC7C46' }, grey: { col: '#BDB7C0', mane: '#6E6876', leg: '#7E7886', light: '#DEDAE0' },
  dun: { col: '#C49B63', mane: '#2D1E1A', leg: '#3A2822', light: '#E0BC86' },
};
const HOOF = '#2B2020', LEATHER = '#5A3420', CLOTH = '#6E6A44';

function limb(g: G, c: Coat, hip: V2, knee: V2, foot: V2, sh: number, w: number, far: boolean) {
  const t = tubeOf(hip, knee, foot, w, 15, 0.3);
  tubeInk(g, t, 5.4); tubeFill(g, t, c.col); tubeFill(g, t, c.leg, 0.55, 1); tubeShade(g, t, sh);
  if (far) tubeFill(g, t, 'rgba(30,10,40,0.28)');
  paint(g, rounded([[foot[0] - 12, foot[1] + 6], [foot[0] + 12, foot[1] + 6], [foot[0] + 15, foot[1] - 10], [foot[0] - 15, foot[1] - 10]], 6), HOOF, sh, () => line(g, [[foot[0] - 14, foot[1] + 3], [foot[0] + 14, foot[1] + 3]], 2, '#6E5A5A'), 4.6, 7);
}
/** one leg of the pair: standing straight, or folded up in its turn of the stride */
function stride(g: G, c: Coat, x: number, top: number, ph: number | null, off: number, sh: number, far: boolean, w: number) {
  const u = ph === null ? 0 : Math.max(0, Math.sin((ph + off) * Math.PI * 2)), k = x < 0 ? -1 : 1;
  limb(g, c, [x, top], [x + k * (3 + u * 9), top * 0.5 + u * 30], [x + k * (2 - u * 4), 11 + u * (far ? 52 : 82)], sh, w, far);
}
function saddle(g: G, sh: number, back: boolean) {
  paint(g, smooth([[-80, 262], [-80, 262], [-40, 292], [0, 298], [40, 292], [80, 262], [80, 262], [72, 196], [72, 196], [0, 214], [-72, 196], [-72, 196]]), CLOTH, sh, () => { line(g, [[-78, 206], [0, 224], [78, 206]], 5, '#B5493C'); }, 5);
  for (const e of [-1, 1]) {
    paint(g, rounded([[e * 46, 272], [e * 78, 262], [e * 82, 214], [e * 58, 208]], 10), LEATHER, e * sh > 0 ? sh : 0, undefined, 4.4);
    line(g, [[e * 70, 224], [e * 82, 170]], 9, INK); line(g, [[e * 70, 224], [e * 82, 170]], 4, LEATHER);
    for (const [w, col] of [[9, INK], [4, '#C9CED8']] as [number, string][]) { g.strokeStyle = col; g.lineWidth = w; g.stroke(ellipse(e * 83, 158, 10, 13)); }
  }
  // the rolled greatcoat strapped behind
  if (back) { paint(g, rounded([[-58, 306], [58, 306], [58, 280], [-58, 280]], 12), '#7C6E62', sh, () => { for (const x of [-30, 30]) line(g, [[x, 312], [x, 274]], 6, LEATHER); }, 4.6); }
}
function head(g: G, c: Coat, sh: number, sway: number, drop: number) {
  g.save(); g.translate(sway, -drop);
  for (const e of [-1, 1]) paint(g, path(o => { o.moveTo(e * 8, 374); o.quadraticCurveTo(e * 18, 414, e * 30, 424); o.quadraticCurveTo(e * 40, 396, e * 32, 366); o.closePath(); }), c.col, e * sh > 0 ? sh : 0, () => curve(g, [e * 18, 378], [e * 24, 398], [e * 29, 410], 6, c.mane), 5);
  const face = smooth([[-30, 382], [0, 390], [30, 382], [37, 348], [25, 310], [22, 278], [26, 256], [16, 236], [0, 232], [-16, 236], [-26, 256], [-22, 278], [-25, 310], [-37, 348]]);
  paint(g, face, c.col, sh, () => {
    paint(g, ellipse(0, 248, 34, 24), '#3A2A2E', 0, undefined, 0);
    g.fillStyle = c.light; g.fill(ellipse(-sh * 10, 344, 11, 30));
    // bridle
    for (const [a, b] of [[[-42, 366], [42, 366]], [[-32, 276], [32, 276]], [[-34, 366], [-24, 276]], [[34, 366], [24, 276]]] as V2[][]) { line(g, [a, b], 8, INK); line(g, [a, b], 4, LEATHER); }
  }, 5.6);
  for (const e of [-1, 1]) {
    paint(g, ellipse(e * 30, 338, 7, 9, e * 0.3), '#1A0E10', 0, undefined, 3); g.fillStyle = '#fff'; g.fill(ellipse(e * 28, 342, 2.4, 2.6));
    g.fillStyle = '#140A0C'; g.fill(ellipse(e * 12, 250, 4.6, 7, -e * 0.4));
    paint(g, ellipse(e * 27, 278, 6, 6), '#C9CED8', 0, undefined, 3);
  }
  paint(g, smooth([[-14, 388], [0, 398], [16, 388], [10, 366], [4, 342], [-4, 362], [-12, 358]]), c.mane, sh, undefined, 4.2, 7);
  g.restore();
}

/** the horse from the front: 'rear' = what the rider sits in front of, 'fore' = chest, fore legs, neck and head */
export function horseFront(g: G, coat: string, ph: number | null, sh: number, part: 'rear' | 'fore') {
  const c = COATS[coat] ?? COATS.bay;
  if (part === 'rear') {
    for (const e of [-1, 1]) stride(g, c, e * 46, 170, ph, e < 0 ? 0.55 : 0.7, sh, true, 34);
    paint(g, ellipse(0, 210, 74, 76), c.col, sh, undefined, 6, 22);
    saddle(g, sh, false);
    return;
  }
  for (const e of [-1, 1]) stride(g, c, e * 30, 168, ph, e < 0 ? 0 : 0.18, sh, false, 36);
  paint(g, smooth([[-56, 232], [-30, 262], [30, 262], [56, 232], [48, 160], [20, 128], [0, 142], [-20, 128], [-48, 160]]), c.col, sh, () => {
    curve(g, [0, 210], [-3, 170], [0, 142], 3.4, 'rgba(30,10,20,0.5)');
    line(g, [[-60, 222], [0, 196], [60, 222]], 12, INK); line(g, [[-60, 222], [0, 196], [60, 222]], 6, LEATHER);
  }, 5.6, 18);
  paint(g, ellipse(0, 196, 10, 10), '#C9A24A', 0, undefined, 3.4);
  const sway = ph === null ? 0 : Math.sin(ph * Math.PI * 2) * 5;
  // at the gallop the neck is stretched at the lens: the head rides lower
  const drop = ph === null ? 8 : 52;
  paint(g, smooth([[-38, 222], [-28, 300 - drop / 2], [-32 + sway, 372 - drop], [32 + sway, 372 - drop], [28, 300 - drop / 2], [38, 222], [0, 206]]), c.col, sh, () => {
    for (const e of [-1, 1]) curve(g, [e * 28, 360 - drop], [e * 14, 280 - drop / 2], [e * 30, 226], 3, 'rgba(30,10,20,0.45)');
  }, 5.6);
  const wind = ph === null ? 0 : 1;
  paint(g, smooth([[-26 + sway, 368 - drop], [-44 - wind * 22, 332 - drop], [-36 - wind * 8, 318 - drop], [-42 - wind * 20, 282 - drop / 2], [-24, 290 - drop / 2], [-22, 340 - drop]]), c.mane, sh, undefined, 4.4, 8);
  head(g, c, sh, sway, drop);
}
/** the horse from behind: 'fore' = what lies beyond the rider (fore legs, neck, ears), 'rear' = the rump, hind legs and tail */
export function horseBack(g: G, coat: string, ph: number | null, sh: number, part: 'rear' | 'fore') {
  const c = COATS[coat] ?? COATS.bay, sway = ph === null ? 0 : Math.sin(ph * Math.PI * 2) * 6;
  if (part === 'fore') {
    for (const e of [-1, 1]) stride(g, c, e * 34, 176, ph, e < 0 ? 0 : 0.18, sh, true, 32);
    paint(g, smooth([[-40, 230], [-24, 330], [-24 + sway, 378], [24 + sway, 378], [24, 330], [40, 230], [0, 214]]), c.col, sh, () => line(g, [[sway, 376], [0, 270]], 17, c.mane), 5.6);
    for (const e of [-1, 1]) paint(g, path(o => { o.moveTo(sway + e * 6, 372); o.quadraticCurveTo(sway + e * 16, 404, sway + e * 27, 414); o.quadraticCurveTo(sway + e * 36, 390, sway + e * 28, 368); o.closePath(); }), c.col, 0, undefined, 5);
    saddle(g, sh, true);
    return;
  }
  for (const e of [-1, 1]) stride(g, c, e * 40, 180, ph, e < 0 ? 0.55 : 0.7, sh, false, 40);
  paint(g, smooth([[-78, 214], [-60, 258], [0, 262], [60, 258], [78, 214], [66, 150], [28, 128], [0, 144], [-28, 128], [-66, 150]]), c.col, sh, () => {
    curve(g, [0, 258], [-2, 200], [0, 144], 3.6, 'rgba(30,10,20,0.5)');
    for (const e of [-1, 1]) g.fillStyle = 'rgba(255,220,190,0.14)', g.fill(ellipse(e * 38, 218, 24, 28));
  }, 6, 22);
  const s2 = ph === null ? 0 : Math.sin(ph * Math.PI * 2 + 1) * 14, up = ph === null ? 0 : 40;
  paint(g, smooth([[-10, 250], [-24, 196], [-30 + s2, 104 + up], [-6 + s2, 56 + up], [2 + s2, 66 + up], [16 + s2, 58 + up], [28 + s2, 108 + up], [20, 200], [10, 250]]), c.mane, sh, () => {
    for (const x of [-10, 2, 14]) curve(g, [x * 0.4, 236], [x + s2 * 0.4, 170], [x * 1.2 + s2, 76 + up], 2.6, 'rgba(255,230,230,0.22)');
  }, 5.4);
}

/** a crowd cell with a horse in it: gear 'hrs:<coat>' a saddled horse alone, 'rid:<coat>:<phase>' horse and rider at the gallop (painted 0.72 of life) */
export function paintHorseCell(g: G, s: PersonSpec) {
  const [kind, coat, p] = s.gear!.split(':'), back = s.view === 'back', sh = s.shade!;
  const H = back ? horseBack : horseFront, first = back ? 'fore' : 'rear', second = back ? 'rear' : 'fore';
  if (kind === 'hrs') { H(g, coat, null, sh, first); H(g, coat, null, sh, second); return; }
  const ph = Number(p) / 6, bob = Math.sin(ph * Math.PI * 2) * 7;
  const man = (layer: 'body' | 'leg') => {
    g.save(); g.translate(0, SEAT + bob - 92 * 1.1); g.scale(1.1, 1.1);
    paintRider(g, { ...s, gear: undefined, layer, seat: { ph, wind: 0.9, lean: 0.42, sword: s.v === 2 || s.v === 6 ? 'shoulder' : 'forward' } });
    g.restore();
  };
  g.save(); g.scale(0.72, 0.72);
  g.save(); g.translate(0, bob + 8); H(g, coat, ph, sh, first); g.restore();
  man('body');
  // from the front his thighs lie behind the horse's neck; from behind they lie over the rump
  if (!back) man('leg');
  g.save(); g.translate(0, bob + 8); H(g, coat, ph, sh, second); g.restore();
  if (back) man('leg');
  g.restore();
}
