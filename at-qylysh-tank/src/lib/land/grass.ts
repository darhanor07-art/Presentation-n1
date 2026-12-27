// Grass as real blades (3 segments) in tufts, for instancing: lit by the engine's lamps as the ground is (normals mostly up), moving in the wind,
// and glowing through when the low sun stands behind it. GRASS holds the shared numbers a set writes every frame.
import * as THREE from 'three';
import { rng } from '../geo';

export const GRASS = { uT: { value: 0 }, uWind: { value: 1 }, uRim: { value: 0.2 } };

/** n blades of height h and half width w, fanned out by `spread`; plume = long bent feather-grass stems with a pale broad end */
export function tuftGeo(n: number, h: number, w: number, spread: number, seed: number, plume = false) {
  const r = rng(seed), pos: number[] = [], nor: number[] = [], sway: number[] = [], col: number[] = [], ix: number[] = [], SEG = 3;
  for (let b = 0; b < n; b++) {
    const a = r() * 6.28, d = r() * h * 0.22, bx = Math.cos(a) * d, bz = Math.sin(a) * d, dir = a + (r() - 0.5) * 1.6, lean = (0.15 + r()) * spread * h, hh = h * (0.55 + r() * 0.6), px = -Math.sin(dir), pz = Math.cos(dir), base = pos.length / 3;
    for (let s = 0; s <= SEG; s++) {
      const u = s / SEG, out = lean * u * u, y = hh * (u - 0.22 * spread * u * u * u), wd = plume ? w * (s === 2 ? 2.4 : s === 3 ? 0.4 : 0.6) : w * (1 - u * 0.92);
      for (const k of [-1, 1]) {
        pos.push(bx + Math.cos(dir) * out + px * wd * k, y, bz + Math.sin(dir) * out + pz * wd * k);
        nor.push(Math.cos(dir) * 0.35 + px * k * 0.25, 1, Math.sin(dir) * 0.35 + pz * k * 0.25);
        sway.push(u); const v = 0.42 + 0.72 * u; col.push(v, v, v);
      }
      if (s) { const i = base + s * 2; ix.push(i - 2, i - 1, i, i - 1, i + 1, i); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 1)); g.setIndex(ix);
  g.normalizeNormals();
  return g;
}

export function grassMat(sway = 1) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, GRASS);
    sh.vertexShader = 'attribute float aSway; uniform float uT, uWind; varying float vH; varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vH = aSway;
      { vec3 o = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float p = o.x * 0.7 + o.z * 0.43, w = aSway * aSway;
        float s = 0.4 + 0.6 * sin(uT * 1.9 - p) + 0.3 * sin(uT * 3.7 - p * 2.3);
        vec3 d = vec3(0.95, 0.0, 0.3) * s * ${(0.05 * sway).toFixed(3)} * uWind * w;
        mat3 im = mat3(instanceMatrix); transformed += (d * im) / max(1e-6, dot(im[0], im[0]));
        vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; }`);
    sh.fragmentShader = 'uniform float uRim; varying float vH; varying vec3 vWp;\n' + sh.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')       // both faces are lit alike
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // dew and backlight: the tips burn where the grass stands between the lens and the dawn (toward -z)
        { vec3 v = normalize(vWp - cameraPosition); float back = pow(max(0.0, -v.z), 3.0);
          float rim = smoothstep(2.6, 4.0, vWp.y) * step(vWp.z, -5.0);
          totalEmissiveRadiance += vec3(1.0, 0.45, 0.36) * pow(vH, 2.0) * back * (0.05 + rim * uRim * 0.9); }`);
  };
  m.customProgramCacheKey = () => `land-grass${sway}`;
  return m;
}
