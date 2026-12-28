// s05 (810-1050): the water trembles, the horse drinks and hears, ТАНК on the horizon, then from high above two columns close the ring.
// frame  lens                                   focus        what                                              light
// 810    0.36 over the water, 35° from upright  water        still water with the warm sky; muzzle still out   sunset, low ahead-left
// 812..  same, slow push                        water        rings 812 824 835 845 853 860 866; muzzle 816-830
// 843    pulled back to 4.3 m, f 48             hero         horse stops, ears up; he at its shoulder, hand on the scarf (fist at 866)
// 862    hold, breathing                        hero         snort, head up; hero listen -> dread -> grim
// 838-876                                                    ТАНК stands whole above his hat; trembles from 860, dust takes it at 874
// 877-892 over him, f 47 -> 15                  horizon      over the lifted ears: five tanks 57-77 m off, the middle gun comes round 896-904
// 908-932 straight up, radial blur              -            dust, cloud sheet (cut inside it at 932)
// 932    aerial (0,230,80) f 60                 -            columns close; ring 1 at 990, pulse, dusk
// 1036-1050                                                  the cloud sheet closes (u 0.5 = s06's first frame)
import { camera, handheld, ride, seg, track } from '../film/kit';
import { air, CH, mixCh, skyNo } from '../film/looks';
import { moreAir, treadDust } from '../film/air';
import { act } from '../people';
import { POSES } from '../people/pose';
import { ground, MARKS } from '../lib/steppe/land';
import { clamp } from '../lib/geo';
import type { Cam, FrameSpec, SegmentMod, Smoke, V3 } from '../types';

const M = MARKS(), W = M.well, G = W[1], WATER = G + 0.245;
const HOR = M.horizon[1];
/** the horse faces +x; its muzzle with neck -0.8 is 1.38 m ahead of its ground point */
const HORSE: V3 = [W[0] - 1.43, G, W[2]];
// he stands at the near shoulder, in front of the neck, so that nothing crosses his face
const HERO: V3 = [W[0] - 0.96, ground(W[0] - 0.96, W[2] + 0.45), W[2] + 0.45];
const LX = W[0] - 0.66;
const RINGS = [816, 826, 836, 845, 853, 860, 866];

const ringAt = (F: number) => clamp(RINGS.reduce((v, h, i) => (F < h ? v : Math.max(v, (0.6 + 0.08 * i) * Math.min(1, (F - h + 1) / 2) * Math.exp(-(F - h) / 14))), 0) + (F > 866 ? 0.55 : 0));
const signsOp = (F: number) => seg(F, 828, 836) * (1 - seg(F, 879, 884));

// ---------------------------------------------------------------- the lens (steppe)
const near: Cam = { p: [W[0] + 0.005, WATER + 0.345, W[2] + 0.245], l: [W[0], WATER, W[2] - 0.012], f: 33 };
const push: Cam = { p: [W[0] + 0.004, WATER + 0.315, W[2] + 0.222], l: [W[0], WATER, W[2] - 0.012], f: 33 };
// wider, so that the man is smaller and the word has the sky: hat top under y 640, the horizon at about y 650
const mid: Cam = { p: [LX, G + 2.0, W[2] + 4.7], l: [LX, G + 1.45, W[2] + 0.5], f: 48, fd: 4.3, ap: 7 };
const mid2: Cam = { p: [LX - 0.01, G + 1.995, W[2] + 4.56], l: [LX - 0.01, G + 1.45, W[2] + 0.5], f: 47.3, fd: 4.15, ap: 7 };
// the long lens on the tanks, over the horse's ears: the middle one 57 m off and about 340 px wide
const LZ = W[2] + 1.4, TY = ground(LX, LZ - 57);
const AIM: V3 = [LX, TY + 0.25, LZ - 57];
const over: Cam = { p: [LX, G + 2.7, W[2] + 2.4], l: AIM, f: 25, fd: 57, ap: 11 };
const tanks: Cam = { p: [LX, G + 2.34, LZ], l: AIM, f: 15, fd: 57, ap: 9 };
const tanks2: Cam = { p: [LX, G + 2.34, LZ - 0.25], l: AIM, f: 13.2, fd: 56, ap: 9 };

function steppeCam(F: number): Cam {
  const c = camera(F, [
    { at: 810, ...near }, { at: 826, ...push, ease: 'lin' }, { at: 843, ...mid, ease: 'io' }, { at: 877, ...mid2, ease: 'lin' },
    { at: 884, ...over, ease: 'in' }, { at: 892, ...tanks, ease: 'out' }, { at: 908, ...tanks2, ease: 'lin' },
  ]);
  const h = handheld(F, F < 830 ? 0.12 : F < 880 ? 0.7 : 0.25, 5);
  c.p = [c.p[0] + h.p[0], c.p[1] + h.p[1], c.p[2] + h.p[2]];
  const k = c.f < 20 ? 1.6 : 0.5;
  c.l = [c.l[0] + h.l[0] * k, c.l[1] + h.l[1] * k, c.l[2]];
  c.roll = h.roll * 0.5;
  if (F >= 906) {
    const u = seg(F, 906, 932, 'in'), y = c.p[1] + u * 34;
    c.p = [c.p[0], y, c.p[2] - u * 2];
    const el = track(F, [[906, -0.02], [920, 1.3, 'io'], [932, 1.48]]), az: V3 = [c.l[0] - c.p[0], 0, c.l[2] - c.p[2]], n = Math.hypot(az[0], az[2]) || 1;
    c.l = [c.p[0] + az[0] / n * Math.cos(el) * 100, y + Math.sin(el) * 100 + (1 - seg(F, 906, 916)) * (tanks2.l[1] - tanks2.p[1]) * 100 / 57, c.p[2] + az[2] / n * Math.cos(el) * 100];
    c.f = track(F, [[906, 13.3], [920, 56, 'out'], [932, 66]]);
    c.fd = 100; c.ap = 3;
  }
  return c;
}

// ---------------------------------------------------------------- the man and his horse
function horseAndHero(F: number): Pick<FrameSpec, 'beasts' | 'actors' | 'props' | 'fx'> {
  // the head is down; it listens at 846 and comes up with a snort at 862. Until 816 the whole horse stands a hand's width back: only its muzzle could tell
  const back = (0.07 + 0.2 * (1 - seg(F, 815, 825)));
  const sip = F < 846 ? 0.018 * Math.sin(F * 0.72) : 0;
  const neck = track(F, [[810, -0.82], [861, -0.82], [866, -0.88], [882, -0.02, 'io'], [920, 0.06]]) + sip;
  const ears = track(F, [[810, -0.1], [845, -0.1], [849, 1, 'out']]);
  const hp: V3 = [HORSE[0] - back * (1 - seg(F, 828, 836)), HORSE[1], HORSE[2]];
  if (F >= 884) {
    return { beasts: [{ id: 'mount', clip: 'stand', ph: F / 110, pos: [LX + 0.02, G, LZ - 3.4] as V3, yaw: Math.PI, coat: 'hero', tack: 'saddle', neck: track(F, [[884, -0.3], [894, 0.06, 'out']]), ears: 1, look: 0.04 * Math.sin((F - 884) * 0.21) }], actors: [], fx: [] };
  }
  const turn = track(F, [[810, -0.45], [848, -0.45], [858, 0.3, 'io'], [1000, 0.34]]);
  const face = act(F, [[810, 'calm'], [852, { name: 'listen', m: { bi: 0.3 } }, 7], [870, { name: 'dread', m: { lu: 0.1, mo: 0, mp: 0.4, pu: 0.85 } }, 8], [890, 'grim', 8]],
    { seed: 3, look: [[810, [-0.5, -0.45]], [849, [0.55, 0]], [862, [0.85, 0.12]]] });
  const h = POSES.stand;
  const breathe = Math.sin(F * 0.09);
  const s = 1.1;
  const pose = {
    ...h, head: [turn * 12, breathe * 0.8] as [number, number], turn, tilt: track(F, [[848, -0.07], [860, 0.03]]),
    armL: { hand: [-8, 156] as [number, number], elbow: [-68, 126] as [number, number], shape: F < 866 ? 'flat' as const : 'fist' as const, rot: 0.1, front: true },
  };
  return {
    beasts: [{ id: 'mount', clip: 'stand', ph: F / 110, pos: hp, yaw: Math.PI / 2, coat: 'hero', tack: 'saddle', neck, ears, look: track(F, [[862, 0], [886, -0.12]]), blink: F > 872 && F < 876 ? 1 : 0 }],
    actors: F < 814 ? [] : [{ id: 'hero', spec: { who: 'rider', v: 0, view: 'front', outfit: 'coat', pose, face, res: 4.5 }, pos: HERO, s, contact: true }],
    fx: F >= 862 && F < 876 ? [
      { kind: 'breath', pos: [HORSE[0] + 1.62, G + 0.34 + (F - 862) * 0.022, W[2] + 0.02], u: (F - 862) / 14, s: 1.5, seed: 4, dir: [1, -0.3, 0.3], col: '#ffd6b4' },
    ] : [],
  };
}

// ---------------------------------------------------------------- the horizon
// [x on the screen at its distance (px from the middle), distance, yaw]: the middle one nearest, two beside it, two in the gaps behind
const TANKS: [number, number, number][] = [[0, 57, 0], [-405, 62, 0.1], [405, 63, -0.1], [-205, 74, 0.05], [220, 77, -0.06]];
const PX = 960 / Math.tan(7 * Math.PI / 180);
function horizonLine(F: number) {
  const t = F / 30;
  const at = (i: number, q: number): V3 => { const [px, d] = TANKS[i], x = LX + px * d / PX, z = LZ - d + 3.5 * (q - 30); return [x, ground(x, z), z]; };
  const props = TANKS.map(([, , yaw], i) => ({
    id: `tk${i}`, item: 'tankfar', pos: at(i, t), rot: [0, yaw, 0] as V3,
    // the middle one looks aside, then its gun comes round onto us
    state: { t, nod: 0.014 * Math.sin(t * 11 + i * 2), turn: i === 0 ? 0.95 * (1 - seg(F, 896, 904)) : 0.07 * Math.sin(t * 0.4 + i), lift: 0.02 },
  }));
  const z0 = LZ;
  const smoke: Smoke[] = [
    // the glowing bank behind them: the sun stands in it, and it swallows the far hills
    { id: 'glow', kind: 'wall', pos: [LX, TY - 1.5, z0 - 100], size: [34, 7, 4], n: 60, puff: 2.6, t, op: 1, col: '#FFD59A', wind: [0.9, 0, 0],
      glow: [-7, -2, 3, 8].map((x, i) => ({ p: [LX + x, TY + 2 + (i % 2), z0 - 96] as V3, r: 6, col: '#FFB850', i: 1.8 })) },
    { id: 'high', kind: 'wall', pos: [LX, TY + 1, z0 - 122], size: [56, 10, 5], n: 44, puff: 4.5, t, seed: 5, op: 0.95, col: '#C8788C', wind: [0.6, 0, 0] },
    ...[0, 1, 2].map(i => treadDust(`tr${i}`, q => at(i, q), t, { width: 1.3, rise: 1.8, op: 0.8, life: 3, n: 24, puff: 0.8, col: '#8E5668' })),
  ];
  return { props, smoke };
}

function steppe(F: number): FrameSpec {
  const t = F / 30, cam = steppeCam(F), c = CH.sunset;
  const a = air(c, [W[0] - 0.6, G + 0.8, W[2]], F < 826 ? 1.5 : 5);
  const hz = horizonLine(F);
  const who = horseAndHero(F);
  // the enemy's word: dark steel with the sun burning round its edge; from 860 it shakes with the ground, at 874 the dust takes it
  const tr = F >= 860 ? 0.055 : 0, sx = LX + tr * Math.sin(F * 2.7), sy = G + 2.8 + tr * Math.sin(F * 4.3), sz = W[2] - 41;
  const word = { txt: 'ТАНК', h: 6.2, op: signsOp(F), rise: seg(F, 828, 840, 'out') };
  const signs = signsOp(F) > 0 ? [
    { id: 'tank', ...word, pos: [sx, sy, sz] as V3, col: '#322A52', glow: 0 },
    { id: 'tankrim', ...word, pos: [sx - 0.17, sy + 0.17, sz - 0.5] as V3, col: '#FF9A3A', glow: 1.1 },
  ] : [];
  const crumbs = F >= 860 && F < 880 ? [-7, -4, -1, 2, 5, 7.5].map((x, i) => ({ kind: 'dust' as const, pos: [LX + x, sy + 0.2, sz + 0.6] as V3, u: ((F - 860 + i * 5) % 14) / 14, s: 3.2, seed: i })) : [];
  const swallow: Smoke[] = F >= 870 && F < 886 ? [{ id: 'swallow', kind: 'wall', pos: [LX, G - 1 + 5 * seg(F, 870, 880), sz + 3], size: [24, 7, 2], n: 48, puff: 2.6, t, seed: 21, op: 0.95 * seg(F, 871, 879) * (1 - seg(F, 881, 886)), col: '#D89084', wind: [1.5, 0, 0] }] : [];
  const close = F < 826;
  return {
    set: 'steppe', state: { t, sky: skyNo('sunset'), sky2: skyNo('dusk'), skyK: 0.3, green: 0.35, smokes: F > 878 ? 0 : 0.5, tall: 0.45, wind: 1 + 0.5 * seg(F, 846, 900), flowers: 0.15, trample: 0.7 },
    cam, ...a,
    pal: { ...a.pal, level: close ? 1.1 : 1.3, hemi: 1.6, hemiTop: '#7C86F4', hemiBot: '#4E3E86', amb: '#C4C0FF', fog: '#DC96A0', ...(F > 878 ? { fogNear: 22 + 68 * seg(F, 878, 892), fogFar: 260 + 160 * seg(F, 878, 892) } : {}) },
    beasts: who.beasts, actors: who.actors, fx: [...(who.fx ?? []), ...crumbs],
    props: [{ id: 'bucket', item: 'bucket', pos: [W[0], G, W[2]], state: { t, ring: ringAt(F) }, contact: true }, ...hz.props],
    signs,
    ...moreAir({ smoke: [...(F >= 877 ? hz.smoke : []), ...swallow] }, {
      flurry: [{ id: 'motes', kind: 'mote', n: close ? 0 : 420, box: [3, 1.8, 3], t, wind: [0.2, 0.02, 0], col: '#FFD8A0', op: 0.8 },
        { id: 'fall', kind: 'petal', n: close || (F >= 834 && F < 880) ? 0 : 60, box: [3, 2, 3], t, wind: [0.35, 0, 0.1], fall: 0.25, size: 0.8 }],
    }),
    look: {
      ...a.look, grade: { ...a.look.grade, sat: 1.06, split: ['#28187A', '#FFC496', 0.26] }, vig: 0.5, rays: close ? 0 : 0.3, flare: close ? 0 : 0.25, ca: close ? 0.5 : 1,
      radial: 2 * seg(F, 908, 918), at: [0.5, 0.5], dirt: close ? 0 : 0.2,
      shake: F >= 866 && F < 908 ? [1.4 * Math.sin(F * 2.9), 1.8 * Math.sin(F * 3.7), 0] : [0, 0, 0],
    },
  };
}

// ---------------------------------------------------------------- the land from above
function aerial(F: number): FrameSpec {
  const t = F / 30, u = 0.4 * seg(F, 932, 962, 'out') + 0.6 * seg(F, 932, 1050, 'lin');   // keeps sinking and turning until the clouds close
  const ring = track(F, [[932, 0.22], [950, 0.45, 'lin'], [976, 0.82, 'lin'], [990, 1, 'out']]);
  const night = 0.8 * seg(F, 1000, 1040);
  const c = mixCh(CH.sunset, CH.dusk, seg(F, 1000, 1040));
  const turn = -0.09 + 0.24 * u, R = 80 - 8 * u;
  const cam: Cam = { p: [Math.sin(turn) * R, 240 - 58 * u, Math.cos(turn) * R], l: [0, 0, 0], f: 60, near: 5, far: 900, ap: 0 };
  return {
    set: 'aerial', state: { t, ring, line: ring, shut: F < 990 ? 0 : clamp((F - 990) / 12), night, cloud: 0.7 },
    cam, pal: c.pal,
    look: { vig: 0.42, grain: 0.3, grade: c.grade, radial: 2 * (1 - seg(F, 932, 950)), ca: 0.6,
      pulse: F >= 990 && F < 1002 ? 0.5 * Math.sin((F - 990) / 12 * Math.PI) : 0,
      shake: F >= 990 && F < 996 ? [0, 5 * (996 - F) / 6 * (F % 2 ? 1 : -1), 0] : [0, 0, 0] },
  };
}

/** the cloud sheet: once over the cut into the sky, once at the end: whole (u 0.5) exactly at the cut, never standing still */
function sheet(F: number): FrameSpec['clouds'] {
  if (F >= 916 && F < 952) return { u: (F - 932) / 36 + 0.5, dir: 1, a: 'evening', b: 'evening' };
  if (F >= 1032) return { u: 0.5 * seg(F, 1032, 1050, 'lin'), dir: 1, a: 'dusk', b: 'dawn' };
  return undefined;
}

const s05: SegmentMod = { id: 's05', from: 810, to: 1050, frame: F => ({ ...(F < 932 ? steppe(F) : aerial(F)), clouds: sheet(F) }) };
export default s05;
