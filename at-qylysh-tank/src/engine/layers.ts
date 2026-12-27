// The slots for what is drawn besides sets, items, horses and people. A Layer lives in the main pass (depth tested against everything solid):
// flurries, bursts, beams, signs. The SoftPass runs between the main pass and post on the resolved buffers (half-size smoke).
// Register new ones in makeLayers() / makeSoft(); the stage needs no other change.
import * as THREE from 'three';
import type { FrameSpec, Pal, Proj, SetHandle } from '../types';
import type { LampAt } from './card';
import { FxLayer } from './fx';
import { FlurryLayer } from './air';
import { BurstLayer } from './burst';
import { SignLayer } from './sign';
import { SmokePass } from './smoke';

export interface LayerCtx {
  camera: THREE.PerspectiveCamera;      // already set for this frame
  lamps: LampAt[];                      // world position, colour, candela, direction of the cone, rim; .shadow marks the sun
  pal: Pal; set: SetHandle;             // set.ground(x, z) for things that land
  t: number; F: number;                 // world time of the spec (state.t, else F / 30) and film frame
  width: number; height: number;        // size of the 3D buffers in texels
}
/** update() is called on every render, also with nothing to show: hide what the spec does not name. No state from frame to frame */
export interface Layer { group: THREE.Group; update(spec: FrameSpec, ctx: LayerCtx): void }
/** `color` = the main pass, linear HDR, resolved; `depth` = its depth texture. Return the colour post should use (your own target), or `color` itself.
 *  ctx.camera gives near, far and the matrices. Draw into your own targets only */
export interface SoftPass { render(r: THREE.WebGLRenderer, color: THREE.Texture, depth: THREE.Texture, spec: FrameSpec, ctx: LayerCtx): THREE.Texture }

export function makeLayers(): Layer[] {
  const fx = new FxLayer();
  return [{ group: fx.group, update: spec => fx.update(spec.fx ?? []) }, new SignLayer(), new BurstLayer(), new FlurryLayer()];
}
export function makeSoft(width: number, height: number): SoftPass | null { return new SmokePass(width, height); }
