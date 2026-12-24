// Slide 7: out of the radio's round light into the pool of a street lamp; one small person speaks, one window answers, ten, the whole city.
// Beats (frames): 0-56 into the dial (dissolve 34-56) | 46-134 the lens swings down before her | 130, 165, 215 she calls, a ring runs out at each
// | 150-185 rings of light over the cobbles | 185 the first window | 197-215 ten | 235-340 the whole city | 208-350 the lens cranes up and back.
import type { Cam, FrameSpec, SegmentMod, V3 } from '../types';
import { alive, amb, blink, faces, join, poses, seg, tail, track } from '../film/kit';
import { clamp, lerp, prog } from '../lib/geo';
import { turns } from '../lib/loop';
import { FAM } from '../people/poses_family';
import { marks as towerMarks } from '../sets/tower';
import s15 from './s15';

const ID = 's16';
const mix3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

/** the lens of the city: over the lamp, swung down before her, then up and back over the whole square */
function lens(f: number): Cam {
  const s1 = seg(f, 44, 136), s2 = seg(f, 206, 352), drift = seg(f, 40, 240, 'lin');
  // the swing is an arc about the point she is looked at
  // while the first windows answer, the lens turns a little their way
  const turn = seg(f, 168, 204) * (1 - seg(f, 228, 300));
  const look: V3 = [1.0 * turn, lerp(0, 1.75, s1) + 0.55 * turn, 0];
  const el = lerp(87.4, -2.2, s1) * Math.PI / 180, az = lerp(0, 14.5, s1) * Math.PI / 180;
  const r = lerp(13.2, 6.3, s1) + 0.55 * seg(f, 130, 235) - 0.3 * (1 - drift) * s1;
  const p: V3 = [look[0] + Math.sin(az) * Math.cos(el) * r, look[1] + Math.sin(el) * r, look[2] + Math.cos(az) * Math.cos(el) * r];
  const P = mix3(p, [3, 17, 31], s2), L = mix3(look, [0, 8.5, -8], s2);
  const d = Math.hypot(P[0] - L[0], P[1] - L[1], P[2] - L[2]);
  return { p: P, l: L, f: lerp(lerp(38, 42, s1), 44, s2), fd: lerp(d, 37, s2), ap: lerp(lerp(7, 2, seg(f, 160, 192)), 3, s2) };
}

/** the last picture of the radio, the lens going on into its glowing dial */
function radio(f: number): FrameSpec {
  const s = tail(s15, f), u = seg(f, 0, 58, 'in') * 0.35 + seg(f, 0, 56) * 0.65;
  if (u <= 0) return s;
  const c = s.cam, d = towerMarks.dial, n = towerMarks.dialNormal;
  const to: V3 = [d[0] + (n[0] - d[0]) * 0.17, d[1] + (n[1] - d[1]) * 0.17, d[2] + (n[2] - d[2]) * 0.17];
  const fd0 = c.fd ?? Math.hypot(c.l[0] - c.p[0], c.l[1] - c.p[1], c.l[2] - c.p[2]);
  const p = mix3(c.p, to, u);
  const near = Math.hypot(d[0] - p[0], d[1] - p[1], d[2] - p[2]);
  return {
    ...s,
    cam: { p, l: mix3(c.l, d, seg(f, 0, 30)), f: lerp(c.f, 30, u), fd: lerp(fd0, near * 1.35, seg(f, 6, 50)), ap: lerp(c.ap ?? 9, 22, seg(f, 20, 52)), near: 0.03 },
    look: { ...(s.look ?? {}), blur: (s.look?.blur ?? 0) + 26 * seg(f, 28, 54), tint: ['#ffb040', 0.22 * seg(f, 26, 48)] },
  };
}

function frame(f: number): FrameSpec {
  const state0 = amb(ID, f), T = state0.T, ph = state0.ph;
  const cam = lens(f);
  const wave = track(f, [[150, 0], [185, 0.18, 'lin'], [215, 0.315, 'lin'], [236, 0.37, 'lin'], [341, 1, 'lin']]);
  const state = {
    ...state0, wave, lamp: 1, voice: 0.6 * seg(f, 262, 345), pool: 1 - seg(f, 52, 108) + 0.45 * seg(f, 260, 345),
    k1: prog(f, 130, 182), k2: prog(f, 165, 217), k3: prog(f, 215, 267),
  };
  // she
  let pose = poses(f, [
    { at: 0, pose: FAM.speakStand },
    { at: 132, pose: FAM.speak1, hit: 8, wind: 10 },
    { at: 156, pose: FAM.speakStand, hit: 12, wind: 0 },
    { at: 167, pose: FAM.speak1, hit: 7 },
    { at: 196, pose: FAM.speakStand, hit: 14, wind: 0 },
    { at: 218, pose: FAM.speak2, hit: 9, wind: 10 },
  ]);
  pose = alive(pose, ID, f, 3);
  const face = faces(f, [
    [0, { name: 'calm' }], [100, { name: 'hopeful' }], [129, { name: 'shout' }], [150, { name: 'hopeful' }], [164, { name: 'shout' }],
    [183, { name: 'hopeful' }], [188, { name: 'wonder', look: [0.6, 0.5] }], [213, { name: 'shout' }], [238, { name: 'wonder' }], [262, { name: 'joy' }],
  ]);
  face.blink = blink(ID, f, 3, [[125, 260]]);
  const hairPh = 2 * Math.PI * turns({ ph, T }, 1.33) * ph;
  const spec: FrameSpec = {
    set: 'city', state, cam,
    actors: f < 58 ? [] : [{ id: 'speaker', pos: [0, 0.18, 0], opacity: seg(f, 62, 92), spec: { who: 'speaker', pose, face, hair: { wind: 0.75 + 0.15 * Math.sin(2 * Math.PI * turns({ ph, T }, 4) * ph), ph: hairPh } } }],
    // a little warm light on her face while the lens is near
    extra: [{ id: 'face', pos: [1.3, 2.3, 2.6], col: '#ffd0a4', i: 7 * (1 - clamp(seg(f, 230, 340) * 0.5)), rim: 0 }],
    // the light of the radio goes on as the pool: a little bloom more while they are one
    pal: { bloom: 0.62 + 0.4 * (1 - seg(f, 40, 90)) },
  };
  if (f < 56) Object.assign(spec, join(s15, f, { from: 34, to: 56, caps: 12, spec: radio(f) }));
  return spec;
}

const s16: SegmentMod = { id: ID, frame };
export default s16;
