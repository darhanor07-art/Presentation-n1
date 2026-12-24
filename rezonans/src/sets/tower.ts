// The set `tower`: the lookout cabin above the spruce forest at dusk, with the old radio (PLAN, part T).
// States: on 0..1, tune 88..108, noise 0..1, music 0..1, lamp 0..1, spark 0..1 (the warm point the cabin makes seen from far off), ph, T.
import * as THREE from 'three';
import type { SetHandle, SetLight, State, V3 } from '../types';
import { wind } from '../lib/wind';
import { cabin, LANTERN } from './tower_cabin';
import { forest } from './tower_forest';
import { radio, radioMarks } from './tower_radio';

export const marks: Record<string, V3> = { stand: [-0.5, 0, -0.35], railing: [-1.41, 0.93, 1.4], lantern: LANTERN, ...radioMarks };

export default function tower(): SetHandle {
  const root = new THREE.Group();
  const c = cabin(), r = radio(), f = forest();
  root.add(f.root, c.root, r.root);
  const dn = radioMarks.dialNormal, d = radioMarks.dial;
  const lights: SetLight[] = [
    { id: 'lantern', pos: [1.22, 1.72, 0.22], target: [0.15, 0.35, -0.95], col: '#ffa858', i: 8, angle: 1.25, pen: 0.85, shadow: true, rim: 1.2 },
    { id: 'dial', pos: [d[0] + (dn[0] - d[0]) * 0.2, d[1] - 0.02, d[2] + (dn[2] - d[2]) * 0.2], col: '#ffb448', i: 0, rim: 1 },
    { id: 'dusk', pos: [-3.6, 3.0, -2.6], col: '#58b4d8', i: 34, rim: 2.2 },
  ];
  return {
    root, lights, marks,
    pal: { bg: '#2a5a70', hemiTop: '#6aa8c8', hemiBot: '#6a4050', hemi: 0.95, amb: '#8c88c4', ambI: 0.42, level: 0.93, expo: 1.0, bloom: 0.45, fog: '#1f4a62', fogNear: 30, fogFar: 250 },
    update(s: State) {
      wind(s, 0.9);
      f.update(s);
      const live = c.update(s), k = r.update(s);
      lights[0].i = 8 * live;
      lights[1].i = k * (0.11 + 0.05 * (s.music ?? 0));
    },
  };
}
