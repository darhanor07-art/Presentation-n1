// THE NIGHT CITY (slide 7). A square about 26 m wide, open toward the lens (+z): twelve house fronts (back ones at z = -13, side ones at x about
// +-13.5 .. +-17, turned inward), her step at (0, 0.18, 0) under the street lamp, roofs, towers and a hill far behind.
// STATE: wave 0..1 the front of golden light (cobbles, walls, then windows: the first at 0.18, ten by 0.32, all by 0.95), lamp 0..1,
// voice 0..1 the quiet rings of the loop, k1 k2 k3 0..1 the ring of each word, pool 0..1 the lamp's round pool seen from above; ph, T.
import * as THREE from 'three';
import { clamp } from '../lib/geo';
import { turns } from '../lib/loop';
import { wind } from '../lib/wind';
import type { SetHandle, State, V3 } from '../types';
import { Bin, U, frontR } from './city_kit';
import { front, M, type Front, type Out } from './city_houses';
import { buildWindows, figureMat, order, type Win } from './city_windows';
import { buildGround, LAMP_HEAD } from './city_ground';
import { buildSky } from './city_sky';
import { FIG, softTex } from './city_tex';
import { box, mesh } from '../lib/geo';
import { M4, instanced } from './city_kit';

/** a front from the two ends of its foot, seen from outside: a = left, b = right */
function between(a: [number, number], b: [number, number], o: Omit<Front, 'c' | 'ry' | 'w'>): Front {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  return { ...o, c: [(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2], ry: Math.atan2(-dz, dx), w: Math.hypot(dx, dz) };
}

const FRONTS: Front[] = [
  // ---- the back of the square, left to right
  between([-18, -13.2], [-10.6, -13.2], { floors: 4, cols: 4, col: '#c9785a', trim: '#e6c8a8', roof: 'mansard', roofCol: '#54487a', balc: (f, c) => f === 1 && c % 2 === 0 || f === 2 && c === 3, shop: 'arches' }),
  between([-10.6, -12.8], [-4.2, -12.8], { floors: 3, cols: 3, col: '#4f948c', trim: '#e8dcc0', roof: 'flat', clock: true, shop: 'awning', awn: ['#d8584a', '#f4e4c4'], win: 'shutter', shutters: '#2f5a70', balc: (f, c) => f === 1 && c === 1, roofCol: '#8a4a58' }),
  between([-4.2, -13.6], [1.4, -13.6], { floors: 4, cols: 3, col: '#e2c496', trim: '#fff0d4', roof: 'gable', roofCol: '#a04c4c', bay: [1], win: 'tall', shop: 'door', balc: (f, c) => f === 2 && c !== 1 }),
  between([1.4, -12.7], [8.8, -12.7], { floors: 3, cols: 3, col: '#d8707a', trim: '#f6dcc8', roof: 'gable', roofCol: '#4a5a8a', topArch: true, hero: [0, 0], shop: 'awning', awn: ['#2f7a78', '#f4e4c4'], balc: (f, c) => f === 1 && c === 2 }),
  between([8.8, -13.1], [14.4, -13.1], { floors: 4, cols: 3, col: '#dca24a', trim: '#8a3a52', roof: 'flat', tank: true, shop: 'cinema', win: 'tall', boxes: false }),
  between([14.4, -12.6], [19, -12.6], { floors: 3, cols: 2, col: '#6a6ab0', trim: '#d8d0f0', roof: 'mansard', roofCol: '#8a4a60', win: 'arch', shop: 'door' }),
  // ---- the left side, from the lens to the back
  between([-17.2, 12], [-16, 3.6], { floors: 3, cols: 3, col: '#5e8a6a', trim: '#e4dcb8', roof: 'gable', roofCol: '#8a4452', win: 'shutter', shutters: '#a85a3a', shop: 'door', low: true }),
  between([-15.6, 3.6], [-14.6, -4.4], { floors: 4, cols: 3, col: '#e0ccb0', trim: '#a86a5a', roof: 'flat', win: 'arch', long: [1], balc: (f) => f === 1, shop: 'arches', tank: true }),
  between([-14.9, -4.4], [-13.7, -13], { floors: 3, cols: 3, col: '#b4604e', trim: '#e8cca8', brick: true, roof: 'mansard', roofCol: '#3c4872', win: 'shutter', shutters: '#3a7068', shop: 'awning', awn: ['#c88a30', '#f4e4c4'] }),
  // ---- the right side, from the back to the lens
  between([13.7, -13], [14.8, -4.6], { floors: 3, cols: 3, col: '#b8c4dc', trim: '#5a6a9a', roof: 'gable', roofCol: '#7a4658', long: [1, 2], balc: (f) => f >= 1, balcWood: true, shop: 'door', boxes: false }),
  between([14.4, -4.6], [15.8, 3.4], { floors: 4, cols: 3, col: '#c46c52', trim: '#f0d4b0', roof: 'flat', bay: [1], shop: 'awning', awn: ['#4a5a9a', '#f4e4c4'], balc: (f, c) => f === 1 && c !== 1 }),
  between([15.9, 3.4], [17.2, 12], { floors: 3, cols: 3, col: '#8a6aa0', trim: '#ecd8e8', roof: 'mansard', roofCol: '#34506a', win: 'arch', shop: 'door', low: true }),
];

export default function city(): SetHandle {
  const root = new THREE.Group();
  const bin = new Bin();
  const out: Out = { bin, wins: [] as Win[], chimneys: [], heroWin: null, lines: [] };
  FRONTS.forEach((f, i) => front(out, f, i + 3));
  order(out.wins);
  const wins = buildWindows(out.wins); root.add(wins.group);
  const ground = buildGround(root, bin);
  const sky = buildSky(root, bin, out.chimneys);
  const shopGlow = M.glow;
  bin.flush(root);

  // ---- the first window: two sashes that swing open, and the woman who leans out
  const hw = out.heroWin!;
  const n: V3 = [Math.sin(hw.ry), 0, Math.cos(hw.ry)], r: V3 = [Math.cos(hw.ry), 0, -Math.sin(hw.ry)];
  const at = (o: number, a: number, u: number): V3 => [hw.p[0] + n[0] * o + r[0] * a, hw.p[1] + u, hw.p[2] + n[2] * o + r[2] * a];
  const frameM = M.wood;
  const sashes = [-1, 1].map(s => {
    const g = new THREE.Group(); g.position.set(...at(0.09, s * hw.w / 2, 0)); g.rotation.y = hw.ry;
    const w = hw.w / 2;
    const col = new THREE.Color('#e8ddd0');
    const part = (bw: number, bh: number, x: number, y: number) => { const geo = box(bw, bh, 0.05, -s * x, y, 0); const c = new Float32Array(geo.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3) c.set([col.r, col.g, col.b], i); geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.add(mesh(geo, frameM, { cast: false })); };
    part(0.07, hw.h, 0.035, 0); part(0.07, hw.h, w - 0.035, 0);
    for (const y of [-hw.h / 2 + 0.04, hw.h * 0.17, hw.h / 2 - 0.04]) part(w, 0.06, w / 2, y);
    root.add(g); return { g, s };
  });
  const fm = figureMat();
  const stand = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const lady = instanced(stand, fm, [{ m: M4(at(0.14, -0.06, -hw.h / 2 + 0.04), hw.ry, 1.9, 1.95, 1), a: [9, 0.181, 0, 0.2], b: [0, 0, 0.018, 0] }]);
  lady.renderOrder = 6; root.add(lady);
  const hand = instanced(stand, fm, [{ m: M4(at(0.16, 0.82, -hw.h / 2 + 0.75), hw.ry, 0.95, 1.2, 1, -0.15), a: [FIG.hand, 0.19, 0, 0.1], b: [1, 0, 0, 0] }]);
  hand.renderOrder = 7; root.add(hand);

  // the first answer flares as it wakes, so that nobody can miss it
  const flareM = new THREE.SpriteMaterial({ map: softTex('city_flare', [[0, 0.9], [0.2, 0.4], [0.55, 0.1], [1, 0]]), color: '#ffa83c', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
  const flare = new THREE.Sprite(flareM); flare.position.set(...at(0.1, 0, 0)); flare.scale.set(6.5, 6.5, 1); flare.renderOrder = 30; root.add(flare);

  const lights = [
    { id: 'lamp', pos: [LAMP_HEAD[0], LAMP_HEAD[1] - 0.12, LAMP_HEAD[2] + 0.12] as V3, target: [0, 0, 0.25] as V3, col: '#ffc172', i: 62, angle: 1.12, pen: 0.85, shadow: true, rim: 1.6 },
    { id: 'moon', pos: [-22, 34, 30] as V3, target: [2, 4, -10] as V3, col: '#8ea6ff', i: 3400, angle: 0.95, pen: 0.8, rim: 0.7 },
    { id: 'glow', pos: [0, 6.5, -6] as V3, col: '#ffa63c', i: 0, rim: 1.2 },
  ];
  const marks: Record<string, V3> = { step: [0, 0.18, 0], lampHead: LAMP_HEAD, window1: hw.p, sky: [0, 62, -80] };

  return {
    root, lights, marks,
    pal: { bg: '#0c1038', hemiTop: '#7088e0', hemiBot: '#4a3468', hemi: 1.0, amb: '#8a90d0', ambI: 0.55, level: 0.96, expo: 1.0, bloom: 0.62, fog: '#1c2660', fogNear: 42, fogFar: 230 },
    mirror: { names: ['city_ground'], y: 0, k: 1.5 },
    update(s: State) {
      const ph = s.ph ?? 0, c = { ph, T: s.T ?? 4 };
      const wave = clamp(s.wave ?? 0), lamp = s.lamp ?? 1;
      U.uPh.value = ph; U.uN.value.set(turns(c, 4), turns(c, 2), turns(c, 1.33), turns(c, 1));
      U.uWave.value = wave; U.uR.value = frontR(wave);
      U.uRing.value = Math.min(1, wave / 0.05) * (1 - Math.min(1, Math.max(0, (wave - 0.82) / 0.18)));
      U.uW.value.set(s.k1 ?? 0, s.k2 ?? 0, s.k3 ?? 0);
      U.uVoice.value = s.voice ?? 0; U.uLamp.value = lamp; U.uPool.value = s.pool ?? 0;
      wind(s, 0.8);
      ground.update(lamp, ph); sky.update(s);
      lights[0].i = 62 * lamp * (1 + 0.02 * Math.sin(6.2831 * 9 * ph) * Math.sin(6.2831 * 4 * ph + 1));
      lights[2].i = 90 * wave * wave + 14 * wave;
      shopGlow.emissiveIntensity = 0.55 + 0.7 * wave;
      shopGlow.emissive.set('#ffffff');
      const open = clamp((wave - 0.195) / 0.075), o = open * open * (3 - 2 * open);
      flareM.opacity = 0.45 * clamp((wave - 0.18) / 0.025) * (1 - clamp((wave - 0.21) / 0.07));
      flare.visible = flareM.opacity > 0.003;
      for (const q of sashes) q.g.rotation.y = hw.ry + q.s * o * 1.95;
    },
  };
}
