// s10-s12: the storm once more, the commander, and his battalion waiting on the road before the bridge. One source for all three slides.
import type { Actor, CrowdMan, Pose, State } from '../types';
import { deckAt, rollAt } from '../lib/bridge_motion';
import { hash } from '../lib/geo';
import { MIL } from '../people/poses_military';
import { cell, FILES, RANK, STEP } from './column';
import { br, mix } from './bridge_men';

export const X0 = -44.5, WAITING = 6, OFFICER: [number, number, number] = [-46.1, 5.2, -1.5];

/** the bridge standing empty in the storm, swaying a little (flat at the loop's start) */
export const emptyState = (base: State): State => ({ ...base, hv: 0.1, hp: 4 * Math.PI * base.ph, rl: 0.045, rp: 2 * Math.PI * base.ph, brk: -1, rain: 1, wind: 1.5, flash: 0, hats: 0, calm: 0 });
/** a stroke of lightning that starts on frame a */
export const flashAt = (f: number, a: number) => (f >= a && f < a + 14 ? [0.9, 0.4, 0.15, 0.7, 1, 0.6, 0.45, 0.3, 0.2, 0.13, 0.08, 0.05, 0.03, 0.01][Math.floor(f - a)] : 0);

export interface Rank { x: number; z: number; v: number; id: number; k: number; n: number }
const LOOK = [0, 2, 1, 3, 3, 1, 0, 2];
export function man(n: number, k: number): Rank {
  const id = (n % 2) * 4 + k, h = n * 4 + k;
  const x = n < WAITING ? X0 + n * RANK : -34.1 + (n - WAITING) * RANK;
  return { x: x + (hash(h, 81) - 0.5) * 0.18, z: FILES[k] + (hash(h, 82) - 0.5) * 0.18, v: LOOK[id], id: h, k, n };
}
export const waiting: Rank[] = Array.from({ length: WAITING * 4 }, (_, i) => man(Math.floor(i / 4), i % 4));

// ---------------------------------------------------------------- the order: off they go, each in his own rhythm
const V = 0.033;                                                // metres a frame at a brisk step
/** metres marched by s11's frame g (0 before the order; the pace dies into slow motion by 240) */
export function gone(m: Rank, g: number): number {
  const start = 156 + 12 * hash(m.id, 83) + (WAITING - 1 - m.n) * 1.2, v = V * (0.82 + 0.36 * hash(m.id, 84));
  const ramp = 14, ease = 204;                                   // speeds up, then slows from `ease` to nothing on 240
  const t = Math.min(g, 240);
  if (t <= start) return 0;
  const run = (a: number) => (a <= start ? 0 : a - start < ramp ? (a - start) ** 2 / (2 * ramp) : a - start - ramp / 2);
  let d = run(Math.min(t, ease));
  if (t > ease) { const T = 240 - ease, u = (t - ease) / T; d += T * (u - 0.94 * u * u / 2); }
  return v * d;
}
export const phaseOf = (m: Rank, d: number) => d / STEP + 2 * hash(m.id, 85);
const sway = (m: Rank, s: State) => 0.014 * Math.sin(2 * Math.PI * (s.ph + hash(m.id, 86)));

/** the men on the road as s11 sees them at its frame g */
export function atRoad(g: number, s: State): CrowdMan[] {
  return waiting.map(m => {
    const d = gone(m, g), x = m.x + d + (g >= 240 ? 0.016 * br((s.ph + hash(m.id, 87)) % 1) - 0.016 * br(hash(m.id, 87)) : 0);
    const at = deckAt(x, m.z, s);
    return { cell: d < 0.03 ? `r${m.v}` : cell('b', m.v, phaseOf(m, d)), pos: at.p, up: at.up, roll: sway(m, s) - 0.5 * rollAt(x, s) };
  });
}

/** the whole battalion on the bridge, leaning with it: s = the state with its roll */
export function onBridge(s: State): CrowdMan[] {
  const out: CrowdMan[] = [];
  for (let n = 0; n < WAITING + 49; n++) for (let k = 0; k < 4; k++) {
    const m = man(n, k), d = n < WAITING ? gone(m, 240) : 0.3 + hash(m.id, 88), x = n < WAITING ? m.x + d : m.x;
    const r = rollAt(x, s), at = deckAt(x, m.z + 1.1 * r, s);       // the whole mass shifts toward the low side
    const name = Math.abs(r) > 0.035 ? `k${m.v}.${r > 0 ? 1 : 0}` : cell('b', m.v, phaseOf(m, d));
    // they all go with it, together: the card stands on the deck's normal and leans a little more
    out.push({ cell: name, pos: at.p, up: at.up, roll: sway(m, s) - 1.5 * r });
  }
  return out;
}

export function officer(pose: Pose, sabre: boolean): Actor {
  return { id: 'officer', pos: OFFICER, s: 1.1, spec: { who: 'officer', view: 'back', gear: sabre ? 'sabre' : 'none', pose, face: { name: 'focus' }, res: 4 } };
}
export const stand = MIL.cmdStand;
export const raise = MIL.cmdRaise;
export const lerp = mix;
