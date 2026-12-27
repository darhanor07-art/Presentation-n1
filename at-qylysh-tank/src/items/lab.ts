// A test item for the engine: a striped post with a knob, to judge props, anchors and motion blur.
import * as THREE from 'three';
import type { ItemBuilder } from '../types';
import { box, group, mesh } from '../lib/geo';
import { mat } from '../lib/tex';

const labpost: ItemBuilder = () => {
  const parts = [0, 1, 2, 3, 4].map(i => mesh(box(0.14, 0.24, 0.14, 0, 0.12 + i * 0.24, 0), mat(i % 2 ? 'lab:white' : 'lab:red', { color: i % 2 ? '#e8e0d0' : '#a02c30' })));
  return { root: group(...parts, mesh(new THREE.SphereGeometry(0.11, 16, 12).translate(0, 1.3, 0), mat('lab:knob', { color: '#e0b040', rough: 0.35, metal: 0.6 }))) };
};
export const items = { labpost };
