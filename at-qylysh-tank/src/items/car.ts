// An open German staff car of the thirties (after a Horch 901 model, see CREDITS.md). Faces +z, 4.75 m long; the open rear seat is at y 1.0, z -0.6.
// state: roll (wheels, radians), steer, nod (pitch forward + when it brakes), on (headlamps 0..1). anchors: lampL, lampR, seat, rail (top of the windscreen)
import * as THREE from 'three';
import type { ItemBuilder } from '../types';
import bin from '../../assets/items/car.bin';
import i0 from '../../assets/items/car_Image_0.jpg'; import i3 from '../../assets/items/car_Image_3.jpg'; import i6 from '../../assets/items/car_Image_6.jpg'; import i9 from '../../assets/items/car_Image_9.jpg'; import i12 from '../../assets/items/car_Image_12.jpg';
import i15 from '../../assets/items/car_Image_15.jpg'; import i18 from '../../assets/items/car_Image_18.jpg'; import i25 from '../../assets/items/car_Image_25.jpg';
import { loadTex } from '../engine/assets';
import { inked, readBin } from '../lib/bin';
const TEX: Record<string, string> = { Image_0: i0, Image_3: i3, Image_6: i6, Image_9: i9, Image_12: i12, Image_15: i15, Image_18: i18, Image_25: i25 };
const car: ItemBuilder = () => {
  const root = new THREE.Group(), body = new THREE.Group(), wheels: { spin: THREE.Group; turn: THREE.Group; front: boolean }[] = [], lampL = new THREE.Object3D(), lampR = new THREE.Object3D(), seat = new THREE.Object3D(), rail = new THREE.Object3D(); root.add(body);
  const mats: Record<string, THREE.Material> = {};
  for (const p of readBin(bin)) {
    const k = p.tex ? p.tex.slice(p.tex.indexOf('Image')) : '';
    if (p.name === 'glass') { const g = new THREE.Mesh(p.geo, new THREE.MeshStandardMaterial({ color: '#9fb4d8', transparent: true, opacity: 0.22, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false })); body.add(g); continue; }
    const m = (mats[k] ??= new THREE.MeshStandardMaterial(k ? { map: loadTex(TEX[k], { repeat: true }), color: '#cfcac4', roughness: 0.7, metalness: 0.1, side: THREE.DoubleSide } : { color: '#4b4a44', roughness: 0.95, side: THREE.DoubleSide }));
    if (/^wheel_[FB]/.test(p.name)) {
      const c = [0, 1, 2].map(a => (p.lo[a] + p.hi[a]) / 2), turn = new THREE.Group(), spin = new THREE.Group(); p.geo.translate(-c[0], -c[1], -c[2]); turn.position.set(c[0], c[1], c[2]); spin.add(inked(p.geo, m, 0.01, 0.7, 4)); turn.add(spin); root.add(turn); wheels.push({ spin, turn, front: p.name[6] === 'F' });
    } else body.add(inked(p.geo, m, 0.01, 0.7, 4));
  }
  const lens = new THREE.MeshBasicMaterial({ color: '#000000' }), disc = new THREE.CircleGeometry(0.105, 24);
  for (const [x, o] of [[0.62, lampL], [-0.62, lampR]] as const) { const d = new THREE.Mesh(disc, lens); d.position.set(x, 0.89, 2.045); o.position.set(x, 0.89, 2.08); body.add(d, o); }
  seat.position.set(0, 1.0, -0.6); rail.position.set(0, 1.9, 0.45); body.add(seat, rail);
  const cold = new THREE.Color('#5a5648'), hot = new THREE.Color('#ffd694').multiplyScalar(7);
  return { root, anchors: { lampL, lampR, seat, rail }, set: s => { for (const w of wheels) { w.spin.rotation.x = s.roll ?? 0; w.turn.rotation.y = w.front ? s.steer ?? 0 : 0; } body.rotation.x = s.nod ?? 0; body.position.y = s.lift ?? 0; lens.color.copy(cold).lerp(hot, s.on ?? 0); } };
};
export const items: Record<string, ItemBuilder> = { car };
