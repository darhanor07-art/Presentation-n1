// The steppe: the main world (s01, s02, s05, s07-s11). The charge runs toward -z; H = (0, 0, 0), the tank at T.
// state (all optional): t; wind (1); sky, sky2 (skyNo(), default battle), skyK (0), skyDim 0..1 darker (0), drift of the clouds (1); smokes, far plumes (0.6);
//   snow 0..1; green 0..1; tall 0..1 (0.5 knee-low); flowers 0..1; tracks 0..1 fresh ruts behind T; over 0..1 today's overgrown ruts from `dig` toward -z;
//   hole 0..1 the shell hole at (-4.4, 0, -6); wet 0..1; opened 0..1 soil laid open at `dig`; trample 0..1 along the lanes (0.7); shadeClouds 0..1.
// marks: H, T, well, horizon, saddle, rise, stop, sabre, dig. Lights and pal: CH.battle by default, scenes override.
import * as THREE from 'three';
import type { SetBuilder, State } from '../types';
import { CH, sunAt } from '../film/looks';
import { MARKS, ground } from '../lib/steppe/land';
import { U, fieldTex } from '../lib/steppe/shared';
import { makeGround } from '../lib/steppe/ground';
import { makeGrass } from '../lib/steppe/grass';
import { makeFar } from '../lib/steppe/far';
import { makeProps } from '../lib/steppe/props';
import { makeSky } from '../lib/steppe/sky';

const steppe: SetBuilder = () => {
  const root = new THREE.Group(), c = CH.battle;
  U.uField.value = fieldTex();
  const sky = makeSky(), land = makeGround(), grass = makeGrass(), far = makeFar(), props = makeProps();
  root.add(sky.mesh, land, grass.root, far.root, props.root);
  const update = (s: State, cam: THREE.PerspectiveCamera) => {
    const v = (k: string, d: number) => s[k] ?? d;
    const t = s.t ?? 0;
    U.uT.value = t; U.uWind.value = v('wind', 1); U.uSnow.value = v('snow', 0); U.uGreen.value = v('green', 0); U.uFlowers.value = v('flowers', 0);
    U.uTracks.value = v('tracks', 0); U.uOver.value = v('over', 0); U.uHole.value = v('hole', 0); U.uWet.value = v('wet', 0); U.uOpen.value = v('opened', 0); U.uShade.value = v('shadeClouds', 0);
    const a = v('sky', 0);
    sky.update(a, v('sky2', a), v('skyK', 0), v('skyDim', 0), v('drift', 1) * t * 0.0022, cam);
    far.update(cam, v('smokes', 0.6));
    grass.update(cam, { tall: v('tall', 0.5), snow: v('snow', 0), flowers: v('flowers', 0), over: v('over', 0), tracks: v('tracks', 0), hole: v('hole', 0), open: v('opened', 0), trample: v('trample', 0.7), green: v('green', 0) });
    props.update(v('hole', 0), v('opened', 0));
  };
  return { root, ground, marks: MARKS(), solids: props.solids, lights: [sunAt(c, [0, 0, 0], 16)], pal: c.pal, update };
};
export default steppe;
