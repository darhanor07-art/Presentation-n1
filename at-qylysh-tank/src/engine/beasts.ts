// Horses for the stage: the interface it needs of `Horse` in ./toon.
import type * as THREE from 'three';
import type { Anchor, Beast, Pal } from '../types';
import type { LampAt } from './card';
import { Horse } from './toon';

export type AnchorName = Anchor | 'hoof0' | 'hoof1' | 'hoof2' | 'hoof3';   // hoof 0..3 = front left, front right, hind left, hind right
export interface HorseLike {
  group: THREE.Group;
  mirror: number; tremble: number;             // the reflection in the eye and its shiver
  update(b: Beast): void;
  light(cam: THREE.PerspectiveCamera, lamps: LampAt[], pal: Pal, order: number): void;
  anchor(name: AnchorName): THREE.Matrix4;     // world matrix; x = the animal's left, y up, z forward
}
export const makeHorse = (lod: 0 | 1): HorseLike => new Horse(lod);
