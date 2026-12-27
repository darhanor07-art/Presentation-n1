// Anybody on their own feet (and crouching, sitting against a slope, walking): the joints come from a card-unit Pose, the trunk turns with the view.
// armL / legL = the viewer's left in front and back views, the NEAR one in q and side views.
import type { Arm, PersonSpec, Pose, V2 } from '../types';
import { G, hand as drawHand } from './body';
import { hasScarf, personOf } from './cast';
import { paintFigure, type ArmF, type Fig, type LegF, type V3 } from './figure';
import { paper, rifle, sabre, scarfNeck, scarfTails, tails } from './gear';
import { POSES, headAt, kneeOf } from './pose';
import { YAW } from './rider';

const same = (a: Arm, b: Arm) => a.hand[0] === b.hand[0] && a.hand[1] === b.hand[1];

export function standFig(s: PersonSpec): Fig {
  const view = s.view ?? 'front', yaw = YAW[view], cy = Math.cos(yaw), sy = Math.sin(yaw), p: Pose = s.pose, back = yaw > Math.PI / 2 + 0.01;
  const person = personOf(s), sideways = view === 'side' || view === 'q';
  const k = 1 - 0.18 * p.sq, kx = 1 + 0.1 * p.sq, cl = Math.cos(p.lean), sl = Math.sin(p.lean);
  const T = (r: number, u: number, f: number): V3 => {
    const x = (-r * cy + f * sy) * kx, y = u * k;
    return [p.hip[0] + x * cl + y * sl, 92 + p.hip[1] - x * sl + y * cl, r * sy + f * cy];
  };
  const xy = (v: V3): V2 => [v[0], v[1]];
  const stock = same(p.armL, POSES.stand.armL) && same(p.armR, POSES.stand.armR);
  const sit = person.dress.hem < -44 && p.hip[1] < -20;
  const wind = Math.abs(s.hair?.wind ?? 0), ph = (s.hair?.ph ?? 0) / (Math.PI * 2);

  const arms: ArmF[] = (['L', 'R'] as const).map((side, i) => {
    const a = side === 'L' ? p.armL : p.armR, e = i ? 1 : -1, r = (back ? 1 : -1) * e * 43;      // trunk r of this shoulder
    let sh = xy(T(r, 80, 0));
    if (view === 'side') sh = [sh[0] + (i ? 9 : -5), sh[1]];
    let hand = a.hand, el = a.elbow ?? [(sh[0] + a.hand[0]) / 2 + e * 14, (sh[1] + a.hand[1]) / 2 - 12] as V2;
    if (stock) { hand = xy(T(r * 1.34, 4, 8)); el = xy(T(r * 1.33, 42, -3)); if (view === 'side') { hand = [sh[0] + 6 + i * 6, 96]; el = [sh[0] - 7, 134]; } }
    let order: ArmF['order'] = a.front ? 'over' : 'under';
    if (sideways && i === 1 && !(person.head.woman && a.front)) order = 'back';
    if (back && Math.abs(hand[0] - p.hip[0]) < 46) order = 'back';
    return { sh, el, hand, side: (view === 'side' ? -1 : e) as -1 | 1, d: -i, shape: a.shape ?? 'rest', rot: a.rot, order };
  });
  if (person.dress.sling && !back) { const a = arms[1]; a.el = xy(T(-52, 42, 8)); a.hand = xy(T(8, 52, 34)); a.shape = 'flat'; a.order = 'under'; a.skip = false; }

  const legs: LegF[] = (['L', 'R'] as const).map((side, i) => {
    const l = side === 'L' ? p.legL : p.legR, e = i ? 1 : -1;
    let ankle = l.foot, knee = kneeOf(p, side);
    // seen from the side a knee always bends forward
    if (sideways && !l.knee) knee = [(p.hip[0] + l.foot[0]) / 2 + 5, (89 + p.hip[1] + l.foot[1]) / 2];
    if (stock && view === 'side') { ankle = [i ? 12 : -8, 12]; knee = [ankle[0] * 0.6 + 2, 52]; }
    const face = view === 'side' ? 1 : view === 'q' ? 0.7 : view === 'qb' ? 0.6 : e * 0.24;
    const hip = xy(T((back ? 1 : -1) * e * 18, -3, 0));
    return { hip, knee, ankle, face, rot: l.rot ?? 0, d: view === 'side' ? -i : 0, near: true };
  });

  const h = headAt(p);
  const F: Fig = {
    s, p: person, yaw, sh: s.shade!, seated: false, T, arms, legs,
    hem: sit ? -18 : Math.max(person.dress.hem, -80 - p.hip[1] * 1),
    head: { x: h[0] + 4 * sy, y: h[1] + 6, tilt: p.tilt, back, turn: Math.max(-1, Math.min(1, (view === 'q' ? 0.55 : view === 'side' ? 0.92 : view === 'qb' ? 0.62 : 0) + p.turn)) },
    extra: {},
  };
  // a coat never goes into the ground
  F.hem = Math.max(F.hem, -(92 + p.hip[1]) + 12);

  const scarf = hasScarf(s) ? tails(yaw, s.flip ? -1 : 1, wind, ph) : null;
  const has = (it: string) => s.holdL?.it === it || s.holdR?.it === it;
  const rifleArm = s.holdL?.it === 'rifle' ? arms[0] : s.holdR?.it === 'rifle' ? arms[1] : null;
  const held = new Map<ArmF, (g: G) => void>();
  F.extra = {
    held,
    behind: g => {
      if (scarf) scarfTails(g, F, scarf, false);
      // an infantryman's rifle stands against him
      if (s.who === 'infantry' && !rifleArm && s.gear !== 'none' && !person.dress.sling) rifle(g, [p.hip[0] + 86, 2], [p.hip[0] + 52, Math.min(396, 330 + p.hip[1])]);
    },
    mid: g => { if (scarf && s.who === 'rider') scarfNeck(g, F); if (scarf && s.who === 'civil') scarfNeck(g, F); },
    under: g => { if (scarf) scarfTails(g, F, scarf, true); },
    over: g => {
      if (has('sabre')) {
        // the blade lies across both open hands
        const a = arms[0].hand, b = arms[1].hand;
        let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
        if (d < 24) { dx = 1; dy = 0.12; d = Math.hypot(dx, dy); }
        dx /= d; dy /= d;
        sabre(g, a[0] - dx * 6, a[1] + 9, [dx, dy], Math.min(196 - a[0], 168), -1);
        for (const q of [a, b]) drawHand(g, q[0], q[1] - 1, -Math.PI / 2 + 0.2, 'fist', q === a ? -1 : 1, s.shade!, 'front');
      }
    },
  };
  if (rifleArm) held.set(rifleArm, g => { const [x, y] = rifleArm.hand; rifle(g, [x - 4, Math.max(-6, y - 130)], [x + 6, y + 190]); });
  const list = s.holdL?.it === 'list' ? arms[0] : s.holdR?.it === 'list' || s.who === 'clerk' ? arms[1] : null;
  if (list) held.set(list, g => paper(g, list.hand[0], list.hand[1]));
  return F;
}
export const paintStand = (g: G, s: PersonSpec) => paintFigure(g, standFig(s));
