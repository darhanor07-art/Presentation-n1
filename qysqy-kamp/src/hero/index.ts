// The hero's card: one 2D canvas, a pure function of the spec. Layers from far to near.
import { CARD, type HeroSpec } from '../types';
import { drawHairBack, drawHead, drawHeadFromBehind } from './head';
import { POSES, elbowOf, headAt, shoulderAt } from './pose';
import { G, foot, hand } from './body';
import { armGeom, drawHoodBack, drawHoodBehind, drawLeg, drawNeckThings, drawPelvis, drawSleeve, drawTorso, drawWaist, sitting } from './outfits';
import { drawBag, drawHeld, drawStrapBehind } from './held';

export function base(o: Partial<HeroSpec> = {}): HeroSpec {
  const full = { outfit: 'hoodie', feetL: 'boots', feetR: 'boots', face: { name: 'calm' }, pose: POSES.stand, view: 'front', res: 3, shade: 1 } as HeroSpec;
  for (const k in o) if ((o as any)[k] !== undefined) (full as any)[k] = (o as any)[k];
  return full;
}
export const heroKey = (s: Partial<HeroSpec>): string =>
  JSON.stringify(base(s), (_k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v));

type Side = 'L' | 'R';

function arm(g: G, s: HeroSpec, side: Side, root = true) {
  const a = side === 'L' ? s.pose.armL : s.pose.armR, held = side === 'L' ? s.holdL : s.holdR;
  const k = side === 'L' ? -1 : 1, sh = s.shade!, geo = armGeom(s.pose, side);
  const dir = geo.dir + (a.rot ?? 0), [x, y] = a.hand;
  const it = held?.it, draw = () => drawHeld(g, it!, x, y, k, sh, held!.rot ?? 0, held!.s ?? 1);
  if (it === 'ball') { drawSleeve(g, s, side, geo, root); draw(); hand(g, x, y, dir, 'flat', k, sh); return; }
  drawSleeve(g, s, side, geo, root);
  if (!it || it === 'pillow') { hand(g, x, y, dir, a.shape ?? 'rest', k, sh); return; }
  // palm behind, the thing, fingers over it
  hand(g, x, y, dir, 'grip', k, sh, 'back');
  draw();
  hand(g, x, y, dir, 'grip', k, sh, 'front');
}

function footOf(g: G, s: HeroSpec, side: Side) {
  const l = side === 'L' ? s.pose.legL : s.pose.legR;
  foot(g, l.foot[0], l.foot[1], l.rot ?? 0, side === 'L' ? s.feetL : s.feetR, side === 'L' ? -1 : 1, s.shade!);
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

function paintHero(g: G, s: HeroSpec) {
  const p = s.pose, back = s.view === 'back', hc = headAt(p);
  const head = (fn: (g: G, s: HeroSpec) => void) => {
    g.save(); g.translate(hc[0], hc[1]); g.scale(1, -1); g.rotate(p.tilt); g.lineJoin = 'round'; g.lineCap = 'round'; fn(g, s); g.restore();
  };
  if (!back) head(drawHairBack);
  drawHoodBehind(g, s);
  if (!back) drawStrapBehind(g, s);

  const sit = (['L', 'R'] as Side[]).filter(k => sitting(p, k));
  // the leg that trails goes first (a kick's wind-up passes behind the standing leg)
  const order: Side[] = p.legR.foot[1] > p.legL.foot[1] + 6 ? ['R', 'L'] : ['L', 'R'];
  const under = order.filter(k => !sit.includes(k));
  drawPelvis(g, s);
  for (const k of under) drawLeg(g, s, k);
  drawWaist(g, s);
  for (const k of under) footOf(g, s, k);

  // seen from behind, hands held in front of the body are hidden by it
  const hidden = back ? (['L', 'R'] as Side[]).filter(k => Math.abs((k === 'L' ? p.armL : p.armR).hand[0] - p.hip[0]) < 46) : [];
  for (const k of hidden) arm(g, s, k);

  drawTorso(g, s);
  for (const k of order.filter(k => sit.includes(k))) { drawLeg(g, s, k); footOf(g, s, k); }

  if (!back) drawBag(g, s);
  const sides = (['L', 'R'] as Side[]).filter(k => !hidden.includes(k));
  for (const k of sides) arm(g, s, k);
  // Paints an arm again on top of what now covers it: the arm alone (no torso, no collar), and only farther than `near` of its
  // upper length from the shoulder. It goes through its own layer, so the cut leaves no hairline where it overlaps itself.
  const again = (k: Side, near: number) => {
    const at = shoulderAt(p, k), el = elbowOf(p, k), l = layerFor(g);
    arm(l, s, k, false);
    l.globalCompositeOperation = 'destination-out';
    l.fillStyle = '#000';
    l.beginPath(); l.arc(at[0], at[1], Math.max(34, near * Math.hypot(el[0] - at[0], el[1] - at[1])), 0, Math.PI * 2); l.fill();
    l.globalCompositeOperation = 'source-over';
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(l.canvas, 0, 0); g.restore();
  };
  // a pillow lies on his chest, over the tops of the sleeves and under both forearms
  const pillow = s.holdL?.it === 'pillow' ? s.holdL : s.holdR?.it === 'pillow' ? s.holdR : null;
  if (pillow) {
    drawHeld(g, 'pillow', (p.armL.hand[0] + p.armR.hand[0]) / 2, (p.armL.hand[1] + p.armR.hand[1]) / 2 + 28, -1, s.shade!, pillow.rot ?? p.tilt * -0.4, pillow.s ?? 1);
    for (const k of sides) again(k, 0.55);
  }
  if (!back) drawNeckThings(g, s);
  if (back) { head(drawHeadFromBehind); drawHoodBack(g, s); drawStrapBehind(g, s); drawBag(g, s); }
  else head(drawHead);
  // a `front` arm comes over the head and hair from the elbow on: the upper arm stays behind the jaw
  for (const k of sides) if ((k === 'L' ? p.armL : p.armR).front) again(k, 0.78);
}

const cache = new Map<string, HTMLCanvasElement>();
export function drawHero(spec: Partial<HeroSpec>): HTMLCanvasElement {
  const key = heroKey(spec);
  const hit = cache.get(key);
  if (hit) { cache.delete(key); cache.set(key, hit); return hit; }
  const s = base(spec), res = s.res!;
  const c = document.createElement('canvas');
  c.width = Math.round(CARD.W * res); c.height = Math.round(CARD.H * res);
  const g = c.getContext('2d')!;
  g.setTransform(res, 0, 0, -res, CARD.OX * res, (CARD.H - CARD.OY) * res);
  paintHero(g, s);
  cache.set(key, c);
  if (cache.size > 6) cache.delete(cache.keys().next().value!);
  return c;
}
