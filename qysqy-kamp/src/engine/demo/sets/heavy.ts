// Stress set for timing: the demo room plus about 150k triangles of small objects.
import * as THREE from 'three';
import { mesh, merge, at, rbox } from '../../../lib/geo';
import { wood, fabric, leather, knit } from '../../../lib/tex';
import type { SetBuilder } from '../../../types';
import demo from './demo';

const heavy: SetBuilder = () => {
  const s = demo();
  const mats = [wood('heavy:w'), fabric('heavy:f', '#1e8c8a'), leather('heavy:l', '#7a3f28'), knit('heavy:k', '#e8a33c')];
  for (let m = 0; m < 4; m++) {
    const parts: THREE.BufferGeometry[] = [];
    // 588 triangles each, 64 per material
    for (let i = 0; i < 64; i++) parts.push(at(rbox(0.12, 0.12, 0.12, 0.025, 3), -2.6 + (i % 16) * 0.33 + m * 0.07, 0.3 + Math.floor(i / 16) * 0.42 + m * 0.09, -1.8 + m * 0.1, 0.3, i, 0));
    s.root.add(mesh(merge(parts), mats[m]));
  }
  return s;
};
export default heavy;
