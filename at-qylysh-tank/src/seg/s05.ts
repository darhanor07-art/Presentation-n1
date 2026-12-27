// s05 (810-1050): the water trembles, the horse drinks and hears, ТАНК on the horizon, then from high above two columns close the ring.
// frame  lens                                   focus        what                                              light
// 810    0.36 over the water, 35° from upright  water        still water with the warm sky; muzzle still out   sunset, low ahead-left
// 812..  same, slow push                        water        rings 812 824 835 845 853 860 866; muzzle 816-830
// 846    pulled back to 3.8 m, f 40             hero         horse stops, ears up; hero's hand on the saddle
// 862    hold, breathing                        hero         snort, head up; hero listen -> dread -> grim
// 828-876                                                    ТАНК stands on the horizon behind the horse
// 880-906 over the horse's back, f 40 -> 12     horizon      rack to the row of tanks in backlit dust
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
const HERO: V3 = [W[0] - 0.93, ground(W[0] - 0.93, W[2] - 0.62), W[2] - 0.62];
const RINGS = [812, 824, 835, 845, 853, 860, 866];

const ringAt = (F: number) => clamp(RINGS.reduce((v, h, i) => (F < h ? v : Math.max(v, (0.28 + 0.12 * i) * Math.min(1, (F - h + 1) / 2) * Math.exp(-(F - h) / 11))), 0) + (F > 866 ? 0.55 : 0));
const signsOp = (F: number) => seg(F, 828, 838) * (1 - seg(F, 872, 882));

// ---------------------------------------------------------------- the lens (steppe)
const near: Cam = { p: [W[0] + 0.005, WATER + 0.345, W[2] + 0.245], l: [W[0], WATER, W[2] - 0.012], f: 33 };
const push: Cam = { p: [W[0] + 0.004, WATER + 0.315, W[2] + 0.222], l: [W[0], WATER, W[2] - 0.012], f: 33 };
const mid: Cam = { p: [W[0] - 0.55, G + 1.42, W[2] + 3.95], l: [W[0] - 0.66, G + 1.26, W[2]], f: 40, fd: 4.2, ap: 9 };
const mid2: Cam = { p: [W[0] - 0.55, G + 1.45, W[2] + 3.7], l: [W[0] - 0.68, G + 1.3, W[2]], f: 39, fd: 4.1, ap: 9 };
const over: Cam = { p: [W[0] - 0.5, G + 2.62, W[2] + 2.0], l: [1.5, HOR + 2.2, -150], f: 26, fd: 170, ap: 11 };
const tanks: Cam = { p: [W[0] - 0.5, G + 2.75, W[2] + 1.2], l: [0.3, HOR + 2.4, -150], f: 11.5, fd: 172, ap: 10 };

function steppeCam(F: number): Cam {
  const c = camera(F, [
    { at: 810, ...near }, { at: 824, ...push, ease: 'lin' }, { at: 848, ...mid, ease: 'io' }, { at: 878, ...mid2, ease: 'lin' },
    { at: 893, ...over, ease: 'in' }, { at: 904, ...tanks, ease: 'out' }, { at: 908, ...tanks },
  ]);
  const h = handheld(F, F < 830 ? 0.12 : F < 880 ? 0.7 : 0.25, 5);
  c.p = [c.p[0] + h.p[0], c.p[1] + h.p[1], c.p[2] + h.p[2]];
  const k = c.f < 20 ? 3 : 0.5;
  c.l = [c.l[0] + h.l[0] * k, c.l[1] + h.l[1] * k, c.l[2]];
  c.roll = h.roll * 0.5;
  if (F >= 906) {
    const u = seg(F, 906, 932, 'in'), y = c.p[1] + u * 34;
    c.p = [c.p[0], y, c.p[2] - u * 2];
    const el = track(F, [[906, 0.0], [920, 1.3, 'io'], [932, 1.48]]), az: V3 = [c.l[0] - c.p[0], 0, c.l[2] - c.p[2]], n = Math.hypot(az[0], az[2]) || 1;
    c.l = [c.p[0] + az[0] / n * Math.cos(el) * 100, y + Math.sin(el) * 100 + (1 - seg(F, 906, 916)) * (tanks.l[1] - tanks.p[1]) * 100 / 172, c.p[2] + az[2] / n * Math.cos(el) * 100];
    c.f = track(F, [[906, 11.5], [920, 56, 'out'], [932, 66]]);
    c.fd = 100; c.ap = 3;
  }
  return c;
}

// ---------------------------------------------------------------- the man and his horse
function horseAndHero(F: number): Pick<FrameSpec, 'beasts' | 'actors' | 'props' | 'fx'> {
  // the head is down; it listens at 846 and comes up with a snort at 862. Until 816 the whole horse stands a hand's width back: only its muzzle could tell
  const back = 0.24 * (1 - seg(F, 815, 830));
  const sip = F < 846 ? 0.018 * Math.sin(F * 0.72) : 0;
  const neck = track(F, [[810, -0.78], [861, -0.78], [866, -0.84], [882, -0.02, 'io'], [920, 0.06]]) + sip;
  const ears = track(F, [[810, -0.1], [845, -0.1], [849, 1, 'out']]);
  const hp: V3 = [HORSE[0] - back, HORSE[1], HORSE[2]];
  const turn = track(F, [[810, -0.45], [848, -0.45], [858, 0.3, 'io'], [1000, 0.34]]);
  const face = act(F, [[810, 'calm'], [852, { name: 'listen', m: { bi: 0.3 } }, 7], [870, { name: 'dread', m: { lu: 0.1, mo: 0, mp: 0.4, pu: 0.85 } }, 8], [890, 'grim', 8]],
    { seed: 3, look: [[810, [-0.5, -0.45]], [849, [0.55, 0]], [862, [0.85, 0.12]]] });
  const h = POSES.stand;
  const breathe = Math.sin(F * 0.09);
  const s = 1.14, hand: V3 = [HORSE[0] + 0.02, G + 1.56, HERO[2]];
  const pose = {
    ...h, head: [turn * 12, breathe * 0.8] as [number, number], turn, tilt: track(F, [[848, -0.07], [860, 0.03]]),
    armL: { hand: [(hand[0] - HERO[0]) * 200 / s, (hand[1] - HERO[1]) * 200 / s] as [number, number], elbow: [-86, 176] as [number, number], shape: 'flat' as const, rot: 0.1 },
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
const TANKS: [number, number, number][] = [[-15, -154, 0.06], [-9.6, -148, -0.05], [-4.4, -153, 0.03], [0.6, -146, 0], [6, -152, -0.07], [11, -148.5, 0.05], [16.5, -156, 0.02]];
function horizonLine(F: number) {
  const t = F / 30;
  const props = TANKS.map(([x, z, yaw], i) => {
    const zz = z + 1.6 * (t - 29);
    return { id: `tk${i}`, item: 'tankfar', pos: [x, HOR, zz] as V3, rot: [0, yaw, 0] as V3, state: { t, nod: 0.012 * Math.sin(t * 9 + i * 2), turn: 0.06 * Math.sin(t * 0.4 + i) } };
  });
  const smoke: Smoke[] = [
    { id: 'dustwall', kind: 'wall', pos: [0, HOR - 1, -172], size: [72, 9, 6], n: 46, puff: 4.2, t, op: 0.85, col: '#E9A06A', wind: [0.8, 0, 0] },
    { id: 'dustlow', kind: 'wall', pos: [3, HOR - 1.6, -162], size: [50, 3.4, 4], n: 26, puff: 2.2, t, seed: 3, op: 0.75, col: '#B96E58', wind: [1.1, 0, 0] },
    ...[1, 3, 5].map(i => treadDust(`tr${i}`, q => [TANKS[i][0], HOR, TANKS[i][1] + 1.6 * (q - 29)], t, { width: 2.2, rise: 2.4, op: 0.7, life: 4, n: 34, puff: 1.5, col: '#D08A62' })),
  ];
  return { props, smoke };
}

function steppe(F: number): FrameSpec {
  const t = F / 30, cam = steppeCam(F), c = CH.sunset;
  const a = air(c, [W[0] - 0.6, G + 0.8, W[2]], F < 826 ? 1.5 : 5);
  const hz = horizonLine(F);
  const who = horseAndHero(F);
  const signs = signsOp(F) > 0 ? [{ id: 'tank', txt: 'ТАНК', pos: [W[0] + 0.3 - 0.04 * (F - 828) * 0.1, G - 0.1, W[2] - 46] as V3, h: 3.4, op: signsOp(F), rise: seg(F, 828, 844, 'out'), glow: 0.35, col: '#FFD9A8' }] : [];
  const close = F < 826;
  return {
    set: 'steppe', state: { t, sky: skyNo('sunset'), sky2: skyNo('sunset'), smokes: 0.5, tall: 0.45, wind: 1 + 0.5 * seg(F, 846, 900), flowers: 0.15, trample: 0.7 },
    cam, ...a,
    pal: { ...a.pal, level: close ? 1.1 : 1.35, hemi: 1.45 },
    beasts: who.beasts, actors: who.actors, fx: who.fx,
    props: [{ id: 'bucket', item: 'bucket', pos: [W[0], G, W[2]], state: { t, ring: ringAt(F) }, contact: true }, ...hz.props],
    signs,
    ...moreAir({ smoke: F >= 826 ? hz.smoke : [] }, {
      flurry: [{ id: 'motes', kind: 'mote', n: close ? 0 : 420, box: [3, 1.8, 3], t, wind: [0.2, 0.02, 0], col: '#FFD8A0', op: 0.8 },
        { id: 'fall', kind: 'petal', n: close ? 0 : 60, box: [3, 2, 3], t, wind: [0.35, 0, 0.1], fall: 0.25, size: 0.8 }],
    }),
    look: {
      ...a.look, vig: 0.5, rays: close ? 0 : 0.45, flare: close ? 0 : 0.35, ca: close ? 0.5 : 1,
      radial: 2 * seg(F, 908, 918), at: [0.5, 0.5], dirt: close ? 0 : 0.2,
      shake: F >= 866 && F < 908 ? [1.4 * Math.sin(F * 2.9), 1.8 * Math.sin(F * 3.7), 0] : [0, 0, 0],
    },
  };
}

// ---------------------------------------------------------------- the land from above
function aerial(F: number): FrameSpec {
  const t = F / 30, u = seg(F, 932, 1050, 'out');
  const ring = track(F, [[932, 0.22], [950, 0.45, 'lin'], [976, 0.82, 'lin'], [990, 1, 'out']]);
  const night = 0.8 * seg(F, 1000, 1040);
  const c = mixCh(CH.sunset, CH.dusk, seg(F, 1000, 1040));
  const turn = -0.05 + 0.14 * u, R = 80 - 6 * u;
  const cam: Cam = { p: [Math.sin(turn) * R, 236 - 46 * u, Math.cos(turn) * R], l: [0, 0, 0], f: 60, near: 5, far: 900, ap: 0 };
  return {
    set: 'aerial', state: { t, ring, line: ring, shut: F < 990 ? 0 : clamp((F - 990) / 12), night, cloud: 0.7 },
    cam, pal: c.pal,
    look: { vig: 0.42, grain: 0.3, grade: c.grade, radial: 2 * (1 - seg(F, 932, 950)), ca: 0.6,
      pulse: F >= 990 && F < 1002 ? 0.5 * Math.sin((F - 990) / 12 * Math.PI) : 0,
      shake: F >= 990 && F < 996 ? [0, 5 * (996 - F) / 6 * (F % 2 ? 1 : -1), 0] : [0, 0, 0] },
  };
}

/** the cloud sheet: once over the cut into the sky, once at the end, where it stays whole (u 0.5) */
function sheet(F: number): FrameSpec['clouds'] {
  if (F >= 916 && F < 952) return { u: (F - 932) / 36 + 0.5, dir: 1, a: 'evening', b: 'evening' };
  if (F >= 1032) return { u: track(F, [[1032, 0], [1048, 0.5, 'lin'], [1064, 0.5]]), dir: 1, a: 'dusk', b: 'dawn' };
  return undefined;
}

const s05: SegmentMod = { id: 's05', from: 810, to: 1050, frame: F => ({ ...(F < 932 ? steppe(F) : aerial(F)), clouds: sheet(F) }) };
export default s05;
