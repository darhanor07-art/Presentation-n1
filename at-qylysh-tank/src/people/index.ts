// One person's card: one 2D canvas, a pure function of the spec. Layers from far to near; the parts come from the person's Wear.
import { CARD, type PersonSpec, type V2 } from '../types';
import { G, hand } from './body';
import { paintHand } from './hands';
import { drawBag, drawHeld } from './held';
import { paintHorseCell } from './horse';
import { HERO } from './hero';
import { armGeom, sitting } from './outfits';
import { POSES, elbowOf, headAt, shoulderAt } from './pose';
import { paintRider, rig } from './rider';
import { paintStand } from './stand';
import type { Side, Wear } from './wear';

export { MIMICS, mixFace, mimicOf } from './mimic';
export { act, muscle, type FaceKey, type ActOpts } from './act';
export function base(o: Partial<PersonSpec> = {}): PersonSpec {
  const full = { who: 'hero', outfit: 'hoodie', feetL: 'boots', feetR: 'boots', face: { name: 'calm' }, pose: POSES.stand, view: 'front', res: 3, shade: 1 } as PersonSpec;
  for (const k in o) if ((o as any)[k] !== undefined) (full as any)[k] = (o as any)[k];
  if (!o.who) { full.who = 'civil'; full.v ??= 2; }          // nobody named: a man of 1941, never the actor of the older film
  return full;
}
export const heroKey = (s: Partial<PersonSpec>): string =>
  // the leg layer has no face on it: a living face must not repaint it every frame
  JSON.stringify(s.layer === 'leg' ? { ...base(s), face: undefined, sweat: undefined } : base(s), (_k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v));

function arm(g: G, s: PersonSpec, w: Wear, side: Side, root = true) {
  const a = side === 'L' ? s.pose.armL : s.pose.armR, held = side === 'L' ? s.holdL : s.holdR;
  const k = side === 'L' ? -1 : 1, sh = s.shade!, geo = armGeom(s.pose, side);
  const dir = geo.dir + (a.rot ?? 0), [x, y] = a.hand;
  const it = held?.it, draw = () => drawHeld(g, it!, x, y, k, sh, held!.rot ?? 0, held!.s ?? 1);
  w.sleeve(g, s, side, geo, root);
  if (it === 'ball') { draw(); hand(g, x, y, dir, 'flat', k, sh); return; }
  if (!it || it === 'pillow') { hand(g, x, y, dir, a.shape ?? 'rest', k, sh); return; }
  // palm behind, the thing, fingers over it
  hand(g, x, y, dir, 'grip', k, sh, 'back');
  draw();
  hand(g, x, y, dir, 'grip', k, sh, 'front');
}

let scratch: HTMLCanvasElement | null = null;
/** an empty layer of the card's size with the card's transform */
function layerFor(g: G): G {
  scratch ??= document.createElement('canvas');
  scratch.width = g.canvas.width; scratch.height = g.canvas.height;     // setting the size also clears it
  const l = scratch.getContext('2d')!;
  l.setTransform(g.getTransform());
  return l;
}

function paintHero(g: G, s: PersonSpec) {
  const w: Wear = HERO, p = s.pose, back = s.view === 'back', hc = headAt(p);
  const head = (fn?: (g: G, s: PersonSpec) => void) => {
    if (!fn) return;
    g.save(); g.translate(hc[0], hc[1]); g.scale(1, -1); g.rotate(p.tilt); g.lineJoin = 'round'; g.lineCap = 'round'; fn(g, s); g.restore();
  };
  if (!back) { head(w.headBack); w.behind?.(g, s); }

  const sit = (['L', 'R'] as Side[]).filter(k => sitting(p, k));
  // the leg that trails goes first (a kick's wind-up passes behind the standing leg)
  const order: Side[] = p.legR.foot[1] > p.legL.foot[1] + 6 ? ['R', 'L'] : ['L', 'R'];
  const under = order.filter(k => !sit.includes(k));
  w.pelvis(g, s);
  for (const k of under) w.leg(g, s, k);
  w.waist?.(g, s);
  for (const k of under) w.foot(g, s, k);

  // seen from behind, hands held in front of the body are hidden by it
  const hidden = back ? (['L', 'R'] as Side[]).filter(k => Math.abs((k === 'L' ? p.armL : p.armR).hand[0] - p.hip[0]) < 46) : [];
  for (const k of hidden) arm(g, s, w, k);

  w.torso(g, s);
  for (const k of order.filter(k => sit.includes(k))) { w.leg(g, s, k); w.foot(g, s, k); }

  if (!back) drawBag(g, s);
  const sides = (['L', 'R'] as Side[]).filter(k => !hidden.includes(k));
  for (const k of sides) arm(g, s, w, k);
  // Paints an arm again on top of what now covers it: the arm alone (no torso, no collar), and only farther than `near` of its
  // upper length from the shoulder. It goes through its own layer, so the cut leaves no hairline where it overlaps itself.
  const again = (k: Side, near: number) => {
    const at = shoulderAt(p, k), el = elbowOf(p, k), l = layerFor(g);
    arm(l, s, w, k, false);
    l.globalCompositeOperation = 'destination-out';
    l.fillStyle = '#000';
    l.beginPath(); l.arc(at[0], at[1], Math.max(34, near * Math.hypot(el[0] - at[0], el[1] - at[1])), 0, Math.PI * 2); l.fill();
    l.globalCompositeOperation = 'source-over';
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(l.canvas, 0, 0); g.restore();
  };
  const pillow = s.holdL?.it === 'pillow' ? s.holdL : s.holdR?.it === 'pillow' ? s.holdR : null;
  if (pillow) {
    drawHeld(g, 'pillow', (p.armL.hand[0] + p.armR.hand[0]) / 2, (p.armL.hand[1] + p.armR.hand[1]) / 2 + 28, -1, s.shade!, pillow.rot ?? p.tilt * -0.4, pillow.s ?? 1);
    for (const k of sides) again(k, 0.55);
  }
  w.neck?.(g, s);
  head(back ? w.headBehind : w.head);
  w.top?.(g, s);
  // a `front` arm comes over the head and hair from the elbow on: the upper arm stays behind the jaw
  for (const k of sides) if ((k === 'L' ? p.armL : p.armR).front) again(k, 0.78);
}

/** which painter: the older films' actor, a close-up hand, a rider on his horse, or anybody on his own feet */
function paintPerson(g: G, s: PersonSpec) {
  if (s.gear?.startsWith('hrs:') || s.gear?.startsWith('rid:')) paintHorseCell(g, s);
  else if (s.who === 'hand') paintHand(g, s);
  else if (s.who === 'hero') paintHero(g, s);
  else if (s.seat) paintRider(g, s);
  else paintStand(g, s);
}

const cache = new Map<string, HTMLCanvasElement>();
export function drawHero(spec: Partial<PersonSpec>): HTMLCanvasElement {
  const key = heroKey(spec);
  const hit = cache.get(key);
  if (hit) { cache.delete(key); cache.set(key, hit); return hit; }
  const s = base(spec), res = s.res!, fx = s.flip ? -1 : 1;
  const c = document.createElement('canvas');
  c.width = Math.round(CARD.W * res); c.height = Math.round(CARD.H * res);
  const g = c.getContext('2d')!;
  g.setTransform(res * fx, 0, 0, -res, CARD.OX * res, (CARD.H - CARD.OY) * res);
  // a mirrored picture keeps its light: the baked shade is painted on the other side before the mirror
  paintPerson(g, fx < 0 ? { ...s, shade: -s.shade! as 1 | -1 } : s);
  cache.set(key, c);
  if (cache.size > 6) cache.delete(cache.keys().next().value!);
  return c;
}

// ------------------------------------------------------------------ for the scenes: points of a rider's card, in card units, after flip
const riderPoint = (spec: Partial<PersonSpec>, pick: (r: ReturnType<typeof rig>) => V2): V2 => {
  const s = base(spec), [x, y] = pick(rig({ ...s, seat: s.seat ?? {} }));
  return [s.flip ? -x : x, y];
};
/** the point of the sabre (with sword 'none' it is the hand itself) */
export const swordTip = (spec: Partial<PersonSpec>): V2 => riderPoint(spec, r => r.tip);
/** the fist that holds the sabre */
export const swordHand = (spec: Partial<PersonSpec>): V2 => riderPoint(spec, r => r.hand);
/** the end of the longer tail of the white scarf */
export const scarfEnd = (spec: Partial<PersonSpec>): V2 => riderPoint(spec, r => r.end);
export { capWalk } from './pose';
