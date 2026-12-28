// s07 · frames 1260-1470 · the frozen instant of s02, from the hero's RIGHT side. Time starts at 1392 (tau = seconds since).
// frame     : lens                                          : seen
// 1260-1290 : low, out of dust, rising                      : hanging hooves, belly, stirrup, up to the wild eye
// 1290-1314 : the head of his horse only                    : "a horse"
// 1314-1345 : three-quarter close-up from his right front   : HIS face under the titles, sabre at the shoulder; eyes to the tank, one blink, the jaw sets
// 1346-1366 : whip onto the gun, slow push                  : the black muzzle
// 1366-1392 : three faces, hard cuts, fast push 1.25x       : the friend mid-shout, the youngest (a tear), the oldest (a prayer); low in the picture
// 1392-1440 : at head height behind the tank, looking back  : "They": time starts, the charge comes at us past the tank, the hero wipes the lens
// 1440-1470 : the same lens                                 : dust and smoke roll over it, two flashes, grey
import * as THREE from 'three';
import { riderAt, shot, tankLight, RIDERS, type RiderOpts } from '../film/battle';
import { camera, join, handheld, pulse, seg, shake, track, type CamKey } from '../film/kit';
import { sunIn } from './s01';
import s06 from './s06';
import { swordHand, swordTip } from '../people';
import type { Cam, FrameSpec, SegmentMod, V3 } from '../types';

export const tauAt = (F: number) => Math.max(0, (F - 1392) / 30);
const rd = (id: string) => RIDERS.find(r => r.id === id)!;
// the three of the front rank: the friend, the youngest, the oldest
const FACES: [number, string][] = [[1366, 'friend'], [1374, 'r1'], [1383, 'r2']];

function lens(F: number): Cam {
    const keys: CamKey[] = [
    // hooves, belly, stirrup, the eye
    { at: 1260, p: [2.7, 0.35, -0.3], l: [0, 0.45, -0.5], f: 50, fd: 2.6, ap: 10 },
    { at: 1274, p: [2.4, 0.75, -0.35], l: [0, 1.0, -0.4], f: 46, fd: 2.3, ap: 11, ease: 'lin' },
    { at: 1288, p: [1.5, 1.5, -1.55], l: [0.12, 1.55, -1.2], f: 42, fd: 1.45, ap: 12 },
    // only the horse: a slow drift along its head
    { at: 1314, p: [1.42, 1.5, -1.85], l: [0.12, 1.52, -1.42], f: 41, fd: 1.4, ap: 12, ease: 'lin' },
    // then quickly up to his face; hat top y 690, the titles stand above
    { at: 1321, p: [3.2, 2.56, -3.2], l: [0.02, 2.75, -0.1], f: 43, fd: 4.4, ap: 13, ease: 'io' },
    { at: 1345, p: [2.95, 2.55, -2.95], l: [0.02, 2.74, -0.1], f: 42, fd: 4.05, ap: 14, ease: 'lin' },
    // whip behind his right shoulder: he, and the whole tank before him, under the titles
    { at: 1353, p: [1.24, 3.12, 5.25], l: [-0.4, 2.5, -8.6], f: 50, fd: 8, ap: 4, ease: 'swoop' },
    { at: 1365.9, p: [1.2, 3.08, 4.95], l: [-0.38, 2.47, -8.6], f: 49.5, fd: 8, ap: 4, ease: 'lin' },
  ];
  // the faces: head low in the picture (hat top y 830, chin 1690), from a front quarter on his right
  FACES.forEach(([a, id], i) => {
    const q = riderAt(rd(id), 0).pos, head: V3 = [q[0], 2.44, q[2] - 0.02], d = 2.35;
    const k = (at: number, f: number, cut: boolean): CamKey => {
      const h = 2 * d * Math.tan(f * Math.PI / 360), up = (1260 - 960) / 1920 * h;
      return { at, cut, p: [head[0] + d * 0.62, head[1] + up * 0.55, head[2] - d * 0.78], l: [head[0], head[1] + up, head[2]], f, fd: d, ap: 12, ease: 'out' };
    };
    keys.push(k(a, 62, true), k(a + 7.9, 52, false));
    void i;
  });
  const c = camera(Math.min(F, 1391.9), keys);
  if (F < 1386) return c;
  if (F < 1392) {    // the head whips away from the old man's face
    const u = seg(F, 1386, 1392, 'in');
    return { ...c, l: [c.l[0] + 3.5 * u, c.l[1] - 0.6 * u, c.l[2] + 2.5 * u] };
  }
  // at the height of their heads behind the tank's flank, looking back at them; they pass, the dust and the smoke take the picture
  const settle = 1 - seg(F, 1392, 1397, 'out');
  const P: V3 = [-5.4, 2.5, -15.5 - 0.7 * seg(F, 1440, 1470, 'lin')];
  const a = Math.atan2(0.4 - P[0], -4 - P[2]) + 0.3 * settle, up = 0.068;
  return { p: P, l: [P[0] + Math.sin(a) * 10, P[1] + Math.tan(up) * 10, P[2] + Math.cos(a) * 10], f: track(F, [[1392, 58], [1412, 60], [1446, 57], [1470, 54]]),
    fd: track(F, [[1392, 8], [1410, 6.5], [1420, 4.5], [1434, 6], [1446, 9]]), ap: 6 };
}
// the charge, drawn up for this lens (beyond the tank's left flank, so nobody meets it): [x at the start, x at tau 1.15, z at the start, speed]
const RUN: Record<string, [number, number, number, number]> = {
  hero: [-1.9, -4.62, -8.3, 6.4], friend: [-3.6, -6.5, -7.2, 6.2], r1: [-0.95, -2.2, -5.6, 6.3], r6: [-5.6, -7.4, -5.0, 6.5],
  r7: [-2.7, -3.6, -3.4, 7.0], r2: [-7.0, -8.6, -3.0, 6.4], r4: [-1.1, -1.8, -1.2, 6.8], r9: [-4.4, -6.3, -0.6, 7.0],
};
const runAt = (id: string, t: number) => {
  const [x0, x1, z, v] = RUN[id], i = Object.keys(RUN).indexOf(id), u = Math.min(1.15, t) / 1.15;
  // after the hero has wiped the lens the rearmost spur on, so that all eight are past by frame 1440
  const spur = Math.max(0, 4 * (16.5 + z - 1.6 * v)) * Math.max(0, t - 1.1) ** 2;
  return { pos: [x0 + (x1 - x0) * u, 0, z - v * t - spur] as V3, ph: 0.52 + i * 0.23 + v * t / 5.5, yaw: Math.PI };
};

const s07: SegmentMod = {
  id: 's07', from: 1260, to: 1470,
  frame(F): FrameSpec {
    const tau = tauAt(F), c = lens(F), run = F >= 1392;
    const hh = handheld(F, run ? 1.8 : 0.5, 7);
    const cam: Cam = { ...c, p: [c.p[0] + hh.p[0], c.p[1] + hh.p[1], c.p[2] + hh.p[2]], l: [c.l[0] + hh.l[0], c.l[1] + hh.l[1], c.l[2] + hh.l[2]], roll: (c.roll ?? 0) + hh.roll };
    const sun = sunIn(cam), face = FACES.filter(f => F >= f[0]).pop(), close = F >= 1366 && !run, his = F >= 1315 && F < 1346, gun = F >= 1346 && F < 1366;
    const own = (id: string, o: RiderOpts): RiderOpts => (run && RUN[id] ? { ...o, at: runAt(id, tau), speed: RUN[id][3], lod: 0, gallop: 1, freeze: false, view: 'front', res: id === 'hero' || id === 'friend' ? 4 : 3 } : o);
    const riders: Record<string, RiderOpts> = {
      // the frozen instant: only his eyes live
      hero: own('hero', run ? { seed: 7, sword: 'up', keys: [[1392, { name: 'resolve', m: { jw: 1, mp: 0.7 } }], [1400, { name: 'resolve', m: { nf: 1, mo: 0.18, mp: 0, cp: 0.3 } }, 4], [1404, { name: 'cry', m: { mo: 1, vein: 1 } }, 3]] }
        : { view: his ? 'q' : F < 1315 ? 'side' : gun && F >= 1350 ? 'qb' : undefined, res: his || gun ? 5 : undefined, lod: 0, freeze: true, gallop: 0, seed: 7, sword: 'up',
          keys: [[1260, { name: 'resolve', m: { jw: 0.3, mp: 0.35, wet: 0.8, lu: 0.15 } }], [1332, { name: 'resolve', m: { lu: -1, jw: 0.4, wet: 0.8 } }, 2], [1335, { name: 'resolve', m: { lu: 0.05, jw: 0.4, wet: 0.85 } }, 3], [1340, { name: 'resolve', m: { jw: 1, mp: 0.7, nf: 0.6, wet: 0.9 } }, 6]],
          look: [[1260, [0.2, 0]], [1317, [0.75, -0.04]]] }),
      friend: own('friend', run ? { seed: 21, sword: 'up', keys: [[1392, 'cry'], [1412, 'teeth'], [1420, 'cry']] }
        : { view: close ? 'q' : undefined, res: close ? 5 : undefined, lod: 0, seed: 21, freeze: true, gallop: 0, sword: close ? 'up' : undefined, keys: [[1260, { name: 'cry', m: { mo: 0.9 } }]] }),
      r1: own('r1', run ? { seed: 5, sword: 'up', keys: [[1392, 'dread'], [1400, 'cry']] }
        : { view: close ? 'q' : undefined, res: close ? 5 : undefined, lod: 0, seed: 5, freeze: true, sword: close ? 'up' : undefined, keys: [[1260, { name: 'dread', m: { tear: 0.7, wet: 1, mp: 0.3, mo: 0.12 } }]] }),
      r2: own('r2', run ? { seed: 9, sword: 'up', keys: [[1392, 'shut'], [1414, 'resolve']] }
        : { view: close ? 'q' : undefined, res: close ? 5 : undefined, lod: 0, seed: 9, freeze: true, keys: [[1260, { name: 'shut', m: { mo: 0.07, mp: 0, bi: 0.3 } }]] }),
      r4: own('r4', { keys: [[1260, 'resolve']] }), r6: own('r6', { keys: [[1260, 'teeth'], [1415, 'cry']] }), r7: own('r7', { keys: [[1260, 'cry'], [1418, 'teeth']] }), r9: own('r9', { keys: [[1260, 'resolve'], [1406, 'cry']] }),
    };
    // whoever would stand between a close lens and its subject is left out for that shot
    const hide: string[] = run ? RIDERS.filter(r => !(r.id in RUN)).map(r => r.id) : [];
    if (!run) for (const r of RIDERS) {
      const q = riderAt(r, 0).pos, a = new THREE.Vector2(cam.p[0], cam.p[2]), ab = new THREE.Vector2(cam.l[0], cam.l[2]).sub(a), ap = new THREE.Vector2(q[0], q[2]).sub(a);
      const u = ap.dot(ab) / ab.lengthSq();
      if (gun && r.id !== 'hero' && q[2] < 1) hide.push(r.id);
      else if (r.id !== face?.[1] && u > -0.2 && u < 0.75 && ap.addScaledVector(ab, -u).length() < 1.6) hide.push(r.id);
    }
    const blow = shake(F, 1392, { amp: 36, hz: 11, dur: 0.6, seed: 9 });
    const hoof = run ? (1 - seg(F, 1440, 1460)) * 9 * Math.sin(tau * 2 * Math.PI * 4.6) * (0.5 + 0.5 * seg(F, 1400, 1425)) : 0;
    const hit = [1408, 1420].map(a => shake(F, a, { amp: 24, dur: 0.3, seed: a }));
    const spec = shot(F, tau, cam, {
      still: 1 - seg(F, 1392, 1398), frozen: !run, riders, hide, flurryT: run ? tau : (F - 1260) * 0.0022, flurry: run ? 0.9 : gun ? 0 : his ? 0.15 : close ? 0.4 : 0.7,
      aim: run ? [-3, 0, -10] : [cam.l[0], 0, cam.l[2]], r: run ? 12 : 5, dust: run ? 0.75 : F < 1366 ? 0.7 : 0.45, kicks: his ? 0 : 1,
      lens: {
        shake: run ? [blow[0] + hit[0][0] + hit[1][0], blow[1] + hit[0][1] + hit[1][1] + hoof, blow[2] + hit[0][2] + hit[1][2]] : [0, 0, 0],
        pulse: pulse(F, [1262, 1296, 1328, 1356, 1388]) * 0.7,
        dirt: 0.14 + 0.14 * seg(F, 1408, 1409) + 0.16 * seg(F, 1420, 1421) - 0.3 * seg(F, 1450, 1466),
        rays: 0.5 * sun * (1 - seg(F, 1450, 1462)), flare: 0.25 * sun,
        radial: run ? 7 * (1 - seg(F, 1392, 1410)) + 2 : 9 * seg(F, 1346, 1350) * (1 - seg(F, 1350, 1356)), ca: run ? 2 : 1.2,
        vig: 0.45,
      },
    });
    // a streak of light runs along the raised blade
    if (F >= 1331 && F < 1341) {
      const sp = { who: 'rider' as const, v: 0, view: 'q' as const, flip: false, seat: { sword: 'up' as const, ph: 0.52, wind: 1, arm: 'reins' as const, lean: 0.16, rise: 0.12 } };
      const yaw = Math.atan2(cam.p[0], cam.p[2] - 0.11), at = ([x, y]: [number, number]): V3 => [Math.cos(yaw) * x * 0.0055 + Math.sin(yaw) * 0.06, 1.51 + (y - 92) * 0.0055, 0.11 - Math.sin(yaw) * x * 0.0055 + Math.cos(yaw) * 0.06];
      const a = at(swordHand(sp)), b = at(swordTip(sp)), u = seg(F, 1331, 1340, 'lin'), d = b.map((v, i) => v - a[i]) as V3, len = Math.hypot(...d);
      spec.beams = [{ id: 'streak', p: a.map((v, i) => v + d[i] * (0.15 + 0.8 * u)) as V3, dir: d, len: len * 0.22, r0: 0.02, r1: 0.004, col: '#FFF6DC', i: 6 * Math.sin(Math.PI * (F - 1330) / 11) }];
    }
    // in the standing time only grass blades hang (as in s02): a flake near the lens reads as a crumb on a face
    if (!run) spec.flurry = spec.flurry!.filter(f => f.id === 'grs');
    // beside the horse's head the nearest sod would hang like a boulder, or as a blot behind the title
    if (F < 1316) spec.bursts = spec.bursts!.filter(b => b.id !== 'air1');
    // nothing hangs before his face
    if (his) spec.bursts = spec.bursts!.filter(b => !/^(air[015]|near)/.test(b.id));
    // dust that the picture clears out of
    if (F < 1290) spec.smoke!.push({ id: 'clear', kind: 'mist', pos: [1.6 + 0.02 * (F - 1260), -0.1, -0.5 - 0.05 * (F - 1260)], size: [1.2, 1.8, 3], n: 18, puff: 0.6, t: (F - 1260) * 0.01, seed: 21, op: 0.85 * (1 - seg(F, 1262, 1288)), col: '#E4C497' });
    if (run) {
      spec.smoke = spec.smoke!.filter(s => s.id !== 'tankback');
      // nobody else: only the eight
      spec.crowd = [];
      // the dust of the old shell stands at the right edge of this lens: thin and violet, no orange block
      for (const s of spec.smoke) if (s.id.startsWith('shellA')) { s.op = 0.3; s.col = '#A294A0'; s.pos = [s.pos[0] + 1.2, s.pos[1], s.pos[2] + 4]; }
      // earth thrown against the glass
      for (const [a, x] of [[1408, -0.25], [1420, 0.3]]) if (F >= a && F < a + 14)
        spec.bursts!.push({ id: 'glass' + a, kind: 'earth', pos: [cam.p[0] + x, cam.p[1] - 0.35, cam.p[2] + 0.8], t: (F - a) / 30, power: 0.2, n: 3, seed: a });
      // the low sun catches the edges of those who come
      spec.extra = [...tankLight(tau), { id: 'rim', pos: [-4, 4.5, runAt('hero', tau).pos[2] + 3.5], col: '#FFB858', i: 80 * (1 - seg(F, 1436, 1456)) }];
      // dust and smoke roll over the lens after the last has passed; two dull flashes inside
      const flash = [1447, 1456].map(x => (F >= x && F < x + 3 ? 1 - (F - x) / 3 : 0));
      const roll = seg(F, 1438, 1456), fx = Math.sin(cam.l[0] - cam.p[0] > 0 ? 0.45 : 0);
      if (roll > 0) spec.smoke.push({ id: 'grey', kind: 'mist', pos: [cam.p[0] + 3.5 * fx + 1.5 * (1 - roll), 0, cam.p[2] + 5.5 - 1.5 * roll], size: [11, 6, 4], n: 34, puff: 2.0, t: tau, seed: 37, op: 0.95 * roll, col: '#948A90', wind: [0.9, 0.12, -0.2],
        glow: flash[0] ? [{ p: [cam.p[0] + 0.5, 2, cam.p[2] + 6], r: 3.5, col: '#FFC070', i: 5 * flash[0] }] : flash[1] ? [{ p: [cam.p[0] + 3, 2.6, cam.p[2] + 7], r: 4, col: '#FFC070', i: 6 * flash[1] }] : undefined });
      const grey = seg(F, 1450, 1464);
      if (grey > 0) { spec.look!.tint = ['#8E8482', grey * 0.86]; spec.look!.blur = 8 * grey; }
      spec.look!.grade = { ...spec.look!.grade, sat: (spec.look!.grade?.sat ?? 1) * (0.78 - 0.26 * seg(F, 1430, 1446)) };
    }
    // out of the dust that ends s06
    Object.assign(spec, join(s06, F, { from: 1260, to: 1272 }));
    spec.look!.white = F >= 1392 && F < 1393 ? 0.4 : 0;
    return spec;
  },
};
export default s07;
