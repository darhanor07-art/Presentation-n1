// A courtyard garden of a small house on a summer evening, with one great old tree and two rope swings (s05-s09, s17, s18).
// Parts: yard_sky.ts (dome, sun, moon, stars, clouds, hills, birds), yard_tree.ts, yard_swing.ts, yard_ground.ts (lawn), yard_props.ts
// (hedge, fence, house, table, bicycle, washing, beds, garden trees, cat, bulbs, fireflies, seeds, smoke), yard_light.ts (the hour).
// State: h = hour (any real number, mod 24), th / thL = angles of the right / left swing, left 0..1 = the left swing is there, wind 0..2, ph, T.
// Slides spread yardLight(h).pal and .lights into their FrameSpec; update() sets the same on the set itself, so that h alone is enough.
import * as THREE from 'three';
import type { SetHandle, SetLight, State, V3, Pal } from '../types';
import { clock } from '../lib/loop';
import { wind } from '../lib/wind';
import { SWING_L, SWING_R, seatAt } from '../lib/swing';
import { mood, yardLight, FILL_LAMP, HOUSE_LAMP } from './yard_light';
import { makeSky } from './yard_sky';
import { makeTree, TRUNK } from './yard_tree';
import { makeSwings } from './yard_swing';
import { makeGround } from './yard_ground';
import { makeProps } from './yard_props';

export { yardLight };

export default function yard(): SetHandle {
  const root = new THREE.Group();
  const sky = makeSky(root);
  const tree = makeTree(root);
  const swings = makeSwings(root);
  makeGround(root);
  const props = makeProps(root);

  const l0 = yardLight(19.6);
  const lights: SetLight[] = [
    { id: 'sun', pos: [0, 10, -10], target: [0, 0, 0], col: '#ffffff', i: 1, angle: 0.43, pen: 0.45, shadow: true, rim: 2, ...l0.lights.sun },
    { id: 'fill', pos: FILL_LAMP, col: '#ffffff', i: 1, rim: 0.5, ...l0.lights.fill },
    { id: 'house', pos: HOUSE_LAMP, col: '#ffb060', i: 1, rim: 1.2, ...l0.lights.house },
  ];
  const pal = { ...l0.pal } as Pal;

  let tris = 0;
  root.traverse(o => { const m = o as THREE.InstancedMesh; if (m.isMesh) { const g = m.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); } });
  let calls = 0; const by: [string, number][] = [];
  root.traverse(o => { const m = o as THREE.InstancedMesh; if (m.isMesh) { calls++; by.push([(m.material as THREE.Material).name, Math.round((m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1))]); } });
  console.log(by.sort((a, b) => b[1] - a[1]).map(b => b.join(':')).join(' '));
  console.log(`yard: ${Math.round(tris)} triangles, ${calls} draw calls, ${tree.leaves} crown sprigs`);

  const update = (s: State) => {
    const h = s.h ?? 19.6, c = clock(s), md = mood(h), l = yardLight(h);
    Object.assign(pal, l.pal);
    for (const d of lights) Object.assign(d, l.lights[d.id]);
    wind(s, s.wind ?? 1);
    sky(md, c); tree.update(md); props(md, c);
    swings(s.th ?? 0, s.thL ?? 0, s.left ?? 1);
  };

  const marks: Record<string, V3> = {
    trunk: TRUNK, pivotR: SWING_R, pivotL: SWING_L, seatR: seatAt(SWING_R, 0), seatL: seatAt(SWING_L, 0), girl: [-1.1, 0, 0], girlL: [-7.5, 0, 0],
    ropeTop: [0.117, 3.05, -0.02], ropeBottom: [0.117, 0.55, -0.02], underR: [0, 0, 0.1], underL: [-6.4, 0, 0.1],
    formula: [1.9, 2.0, 0], house: [-11.4, 1.6, -10.4], table: [-4.95, 0.75, -2.5], bicycle: [4.55, 0.5, -3.9], cat: [5.75, 1.4, -5.14], birdhouse: [-2.93, 2.02, -0.33],
  };
  return { root, lights, pal, marks, update };
}
