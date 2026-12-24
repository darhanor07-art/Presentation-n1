// The storm bridge of Angers, 1850: a wire suspension bridge over a wide dark river that runs toward +z.
// REAL SIZES (m): span 72 (pylons x = +-36), deck 7.2 wide at y 5.2 (camber 0.35), main cables z = +-3.9 from y 12.4 down to 8.2, hangers every 1.5
// (x = -36 + 1.5 k, from the deck edge z = +-3.6). Water y = 0, quays x = +-39, roads go on to x = +-75. Parts: bridge_deck.ts (deck, cables), bridge_land.ts
// (piers, obelisks, banks, houses, trees, castle), bridge_sky.ts (sky, river), bridge_fx.ts (rain, splashes, things afloat).
// All motion comes from lib/bridge_motion.ts and the loop clock: a pure function of the state.
import * as THREE from 'three';
import type { SetHandle, SetLight } from '../types';
import { group, clamp } from '../lib/geo';
import { broken } from '../lib/bridge_motion';
import { clock, cyc } from '../lib/loop';
import { wind } from '../lib/wind';
import { SKY_U, WATER_U, skyDome, skyState, water, waterState } from './bridge_sky';
import { cables, deck, pieceMatrices } from './bridge_deck';
import { land } from './bridge_land';
import { bolt, effects, flotsam, rain } from './bridge_fx';

export default function bridge(): SetHandle {
  const root = group();
  root.add(skyDome());
  const L = land(root);
  // the lanterns that lay their light on the water: the ones nearest to the river
  const onWater = [[-40.4, 11], [-40.4, 24], [40.4, 11], [40.4, 24], [-40.4, -14], [40.4, -14], [-40.5, -3.5], [40.5, 3.5]]
    .map(([x, z]) => new THREE.Vector3(...L.lamps.reduce((a, b) => (Math.hypot(b[0] - x, b[2] - z) < Math.hypot(a[0] - x, a[2] - z) ? b : a))));
  root.add(water(onWater));
  const bend = deck(root), ropes = cables(root), wet = effects(root, L.chimneys), floats = flotsam(root), drops = rain(root), flashBolt = bolt(root);

  const lights: SetLight[] = [
    // a soft cool key from the lens side (the one that casts shadows)
    { id: 'key', pos: [-15, 30, 32], target: [-1, 4, -2], col: '#c3d2ff', i: 4300, angle: 1.05, pen: 0.9, shadow: true, rim: 0.25, sh: { near: 14, far: 160, focus: 0.7, size: 2048, nb: 0.05 } },
    // the torn bright slit behind the bridge: rims
    { id: 'slit', pos: [20, 30, -62], target: [-4, 5, 0], col: '#dfe4ff', i: 15000, angle: 0.95, pen: 0.8, rim: 2.6 },
    // amber lantern on the near road, where the commander stands
    { id: 'lamp', pos: [-44.5, 8.4, 2.6], col: '#ffa448', i: 75, rim: 1.4 },
  ];
  const pal = {
    bg: '#46597a', hemiTop: '#a9bce8', hemiBot: '#4c3f5e', hemi: 1.55, amb: '#8f98c4', ambI: 0.55, level: 0.92,
    expo: 1.05, bloom: 0.5, fog: '#53657f', fogNear: 55, fogFar: 300,
  };
  const marks: SetHandle['marks'] = { survivor: [-25, -0.52, 72], cmd: [-47, 5.2, -1.5], nearBreak: [-9, 8.4, 3.9] };
  const fogA = new THREE.Color('#53657f'), fogB = new THREE.Color('#7b8ca8'), fogC = new THREE.Color();

  return {
    root, lights, pal, marks,
    update(s) {
      const calm = clamp(s.calm ?? 0), flash = clamp(s.flash ?? 0), c = clock(s);
      wind(s, (0.35 + 1.25 * (s.wind ?? 1.3)) * (1 - 0.6 * calm));
      const st = calm ? { ...s, wind: (s.wind ?? 1.3) * (1 - 0.55 * calm) } : s;
      fogC.copy(fogA).lerp(fogB, calm);
      pal.fog = pal.bg = '#' + fogC.getHexString();
      SKY_U.uHaze.value.copy(fogC);
      pal.hemi = 1.55 + 0.25 * calm + 1.6 * flash;
      lights[0].i = 4300 * (1 + 1.1 * flash);
      lights[1].i = 15000 * (1 + 1.5 * flash - 0.25 * calm);
      lights[2].i = 75 * (1 + 0.1 * cyc(c, 1.3, 0.2) + 0.06 * cyc(c, 0.5, 0.7));
      WATER_U.uLampI.value = 1 + 0.08 * cyc(c, 1.3, 0.4);
      skyState(st); waterState(st);
      const pieces = broken(s) ? pieceMatrices(s) : null;
      bend(s, pieces);
      ropes(st, pieces);
      L.update(st);
      wet(st);
      floats(st);
      drops(st);
      flashBolt(s);
    },
  };
}
