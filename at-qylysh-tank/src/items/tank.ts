// The German medium tank (after a Panzer III model, see CREDITS.md), painted grey under dust. Faces +z, 5.5 m long, 2.7 m high, muzzle at z 3.6.
// tank: state turn (turret, radians to its left +), lift (gun up +), nod (hull pitches forward +), open; tankfar: light version for distance, no line.
import * as THREE from 'three';
import type { ItemBuilder } from '../types';
import near from '../../assets/items/tank.bin'; import far from '../../assets/items/tankfar.bin';
import i0 from '../../assets/items/tank_Image_0.jpg'; import i3 from '../../assets/items/tank_Image_3.jpg'; import i6 from '../../assets/items/tank_Image_6.jpg'; import i9 from '../../assets/items/tank_Image_9.jpg';
import i12 from '../../assets/items/tank_Image_12.jpg'; import i15 from '../../assets/items/tank_Image_15.jpg'; import i18 from '../../assets/items/tank_Image_18.jpg'; import i21 from '../../assets/items/tank_Image_21.jpg';
import { loadTex } from '../engine/assets';
import { inked, readBin } from '../lib/bin';
const TEX: Record<string, string> = { Image_0: i0, Image_3: i3, Image_6: i6, Image_9: i9, Image_12: i12, Image_15: i15, Image_18: i18, Image_21: i21 };
const PIVOT = [0, 1.72, -0.12], AXIS = [0, 1.985, 0.95];             // turret ring; gun trunnion
const FAT = 1.45;                                                    // the gun is drawn thicker than life: it has to look at us
const build = (bin: Uint8Array, ink: number): ItemBuilder => () => {
  const root = new THREE.Group(), hull = new THREE.Group(), turret = new THREE.Group(), gun = new THREE.Group(), muzzle = new THREE.Object3D(); root.add(hull); hull.add(turret);
  turret.position.set(PIVOT[0], PIVOT[1], PIVOT[2]); gun.position.set(0, AXIS[1] - PIVOT[1], AXIS[2] - PIVOT[2]); turret.add(gun);
  const mats: Record<string, THREE.Material> = {};
  for (const p of readBin(bin)) {
    const k = p.tex.slice(p.tex.indexOf('Image')), m = (mats[k] ??= new THREE.MeshStandardMaterial({ map: loadTex(TEX[k], { repeat: true }), color: '#d8d2c6', roughness: 0.82, metalness: 0.08, side: THREE.DoubleSide }));
    const to = p.name === 'gun' ? gun : p.name === 'turret' ? turret : hull, q = p.name === 'gun' ? AXIS : p.name === 'turret' ? PIVOT : [0, 0, 0]; p.geo.translate(-q[0], -q[1], -q[2]);
    if (p.name === 'gun') { const v = p.geo.attributes.position as THREE.BufferAttribute; for (let i = 0; i < v.count; i++) { const z = v.getZ(i), r = Math.hypot(v.getX(i), v.getY(i)); if (z > 0.25 && r < 0.16) { const f = 1 + (FAT - 1) * Math.min(1, (z - 0.25) / 0.3); v.setX(i, v.getX(i) * f); v.setY(i, v.getY(i) * f); } } }
    to.add(inked(p.geo, m, ink, 0.7, 4));
  }
  // the bore: a black disc in a bright worn ring, just before the end of the barrel
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.047, 24), new THREE.MeshBasicMaterial({ color: '#050307' })), ring = new THREE.Mesh(new THREE.RingGeometry(0.046, 0.072, 24), new THREE.MeshStandardMaterial({ color: '#8d8a90', roughness: 0.5, metalness: 0.3 }));
  bore.position.z = 3.6 - AXIS[2]; ring.position.z = 3.599 - AXIS[2]; muzzle.position.z = 3.62 - AXIS[2]; gun.add(bore, ring, muzzle);
  return { root, anchors: { muzzle }, set: s => { turret.rotation.y = s.turn ?? 0; gun.rotation.x = -(s.lift ?? 0); hull.rotation.x = s.nod ?? 0; hull.rotation.z = s.roll ?? 0; } };
};
export const items: Record<string, ItemBuilder> = { tank: build(near, 0.011), tankfar: build(far, 0) };
