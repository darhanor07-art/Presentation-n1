// The sabre and the rifle for close shots.
// sabre: grip centre at the origin, blade up (+y) 0.07..0.88 m, edge toward +z. state: glint 0..1 (where on the blade the flash stands), shine (how strong), rust 0..1. anchors tip, mid, grip
// rifle: Mosin with bayonet along +z (muzzle forward), sights up, the balance point near the origin, 1.66 m long. mortar: stands on y 0, tube leans to +z
import * as THREE from 'three';
import type { ItemBuilder } from '../types';
import rifleBin from '../../assets/items/rifle.bin'; import rifleTex from '../../assets/items/rifle_Image_0.jpg'; import rust from '../../assets/tex/rust.jpg';
import { loadTex } from '../engine/assets';
import { BLADE, blade, bladeAt, hilt, mortar } from '../lib/arms';
import { inked, readBin } from '../lib/bin';
/** painted steel or brass that can flash along its length and rust away; uv.y must run along the thing */
export function steel(o: THREE.MeshStandardMaterialParameters = {}) {
  const u = { uGlint: { value: 0.5 }, uShine: { value: 0 }, uRust: { value: 0 }, uRustMap: { value: loadTex(rust, { repeat: true }) } }, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.12, side: THREE.DoubleSide, ...o });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vS; uniform float uGlint, uShine, uRust; uniform sampler2D uRustMap;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 ru = texture2D(uRustMap, vS * vec2(0.35, 2.3)).rgb; float rn = texture2D(uRustMap, vS * vec2(0.8, 4.1) + 0.37).g * 1.7, rk = smoothstep(rn - 0.16, rn + 0.16, uRust * 1.35 - 0.12); diffuseColor.rgb = mix(diffuseColor.rgb, ru * 0.95, rk);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, rk);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat gd = (vS.y - uGlint) / 0.05; totalEmissiveRadiance += vec3(1.0, 0.92, 0.78) * uShine * (6.0 * exp(-gd * gd) + 0.35 * exp(-gd * gd * 0.06)) * (1.0 - rk);');
  };
  m.customProgramCacheKey = () => 'steel'; return { m, u };
}
const sabre: ItemBuilder = () => {
  const root = new THREE.Group(), b = steel(), h = steel({ roughness: 0.6 }), tip = new THREE.Object3D(), mid = new THREE.Object3D(), grip = new THREE.Object3D(), g = hilt(18), n = g.attributes.uv.count, p = g.attributes.position;
  for (let i = 0; i < n; i++) g.attributes.uv.setXY(i, g.attributes.uv.getX(i), (p.getY(i) + 0.12) / 0.2);
  tip.position.set(...bladeAt(0.99)); mid.position.set(...bladeAt(0.55)); root.add(inked(blade(), b.m, 0.0035, 0.9, 4.5), inked(g, h.m, 0.0035, 0.9, 4.5), tip, mid, grip);
  return { root, anchors: { tip, mid, grip }, set: s => { b.u.uGlint.value = s.glint ?? 0.5; b.u.uShine.value = s.shine ?? 0; b.u.uRust.value = s.rust ?? 0; h.u.uRust.value = (s.rust ?? 0) * 0.92; } };
};
const rifle: ItemBuilder = () => {
  const root = new THREE.Group(), m = new THREE.MeshStandardMaterial({ map: loadTex(rifleTex), color: '#ffffff', roughness: 0.62, metalness: 0.1, side: THREE.DoubleSide });
  for (const p of readBin(rifleBin)) { p.geo.translate(-(p.lo[0] + p.hi[0]) / 2, 0, 0); root.add(inked(p.geo, m, 0.004, 0.8, 4)); }
  return { root };
};
const mortarItem: ItemBuilder = () => ({ root: inked(mortar(22), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1, side: THREE.DoubleSide }), 0.005, 0.8, 4) });
export const items: Record<string, ItemBuilder> = { sabre, rifle, mortar: mortarItem };
export { BLADE };
