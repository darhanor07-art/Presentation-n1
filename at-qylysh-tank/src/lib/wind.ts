// Wind for foliage, grass and hanging cloth: a sway patched into a MeshStandardMaterial and into the shadow it casts. It closes with the living loop.
//   in the builder:  const leaf = windy(mat('leaf', {...}), { k: 0.12, h0: 0, h1: 1.5 });  const m = mesh(geo, leaf); m.customDepthMaterial = windyShadow({ k: 0.12, h0: 0, h1: 1.5, map, alphaTest: 0.5 });
//   in update(s):    wind(s, 1);            // 0.4 = almost still air, 1 = a light breeze, 2.5 = a storm
// Works for plain, merged and instanced meshes (an instance sways as one thing, its phase from where it stands). The travel goes with the weight
// squared: 0 at local height h0, 1 at h1 (heights BEFORE the instance matrix); or give the geometry an attribute `aSway` (0 root .. 1 tip) and pass attr: true.
import * as THREE from 'three';
import type { State } from '../types';
import { clock, turns } from './loop';

export interface WindOpts { k: number; h0?: number; h1?: number; attr?: boolean; flutter?: number }   // k = metres of travel at weight 1 in a light breeze; flutter = extra fast shiver, metres
const U = { uWPh: { value: 0 }, uWN: { value: new THREE.Vector3(1, 2, 3) }, uWK: { value: 1 }, uWDir: { value: new THREE.Vector2(0.95, 0.3) } };

export function wind(s: State, strength = 1, dir: [number, number] = [0.95, 0.3]): void {
  const c = clock(s);
  U.uWPh.value = c.ph; U.uWN.value.set(turns(c, 4), turns(c, 2.1), turns(c, 0.8)); U.uWK.value = strength; U.uWDir.value.set(...dir);
}
function patch<T extends THREE.Material>(m: T, o: WindOpts): T {
  const h0 = o.h0 ?? 0, h1 = o.h1 ?? 1;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { uWO: { value: new THREE.Vector4(o.k, h0, 1 / Math.max(1e-4, h1 - h0), o.flutter ?? 0) } });
    sh.vertexShader = `uniform float uWPh, uWK; uniform vec3 uWN; uniform vec2 uWDir; uniform vec4 uWO;${o.attr ? 'attribute float aSway;' : ''}\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { float w = ${o.attr ? 'aSway' : 'clamp((position.y - uWO.y) * uWO.z, 0.0, 1.0)'}; w *= w;
    #ifdef USE_INSTANCING
      vec3 wp = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    #else
      vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
    #endif
    float p = dot(wp, vec3(0.37, 0.11, 0.23)), a = 6.2831853 * uWPh;
    float sw = 0.35 + 0.55 * sin(a * uWN.x - p) + 0.3 * sin(a * uWN.y - p * 2.3 + 1.0) + 0.12 * sin(a * uWN.z - p * 5.0 + 2.0);
    vec3 d = vec3(uWDir.x, 0.0, uWDir.y) * sw * uWO.x * uWK * w;
    d.y -= abs(sw) * uWO.x * uWK * w * 0.18;
    d += uWO.w * uWK * w * vec3(sin(a * uWN.z * 2.0 + p * 17.0), sin(a * uWN.z * 2.0 + p * 23.0 + 1.7), 0.0);
    #ifdef USE_INSTANCING
      mat3 im = mat3(instanceMatrix); d = (d * im) / max(1e-6, dot(im[0], im[0]));
    #endif
    transformed += d; }`);
  };
  m.customProgramCacheKey = () => `wind${o.attr ? 1 : 0}`;
  return m;
}
export const windy = <T extends THREE.MeshStandardMaterial>(m: T, o: WindOpts): T => patch(m, o);
/** the matching shadow: set it as mesh.customDepthMaterial (spot light). map/alphaTest as in the visible material */
export function windyShadow(o: WindOpts & { map?: THREE.Texture | null; alphaTest?: number; side?: THREE.Side }): THREE.MeshDepthMaterial {
  return patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: o.map ?? null, alphaTest: o.alphaTest ?? 0, side: o.side ?? THREE.DoubleSide }), o);
}
