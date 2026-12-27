// The test set: 60 x 60 m of neutral ground under the battle sky, the chapter's sun and violet fill (src/film/looks.ts).
// For judging people, horses and items in the film's light without the real sets.
import * as THREE from 'three';
import type { SetBuilder } from '../types';
import { canvasTex } from '../lib/tex';
import { rng } from '../lib/geo';
import { loadTex } from '../engine/assets';
import { CH, skyTurn, sunAt } from '../film/looks';
import skyUrl from '../../assets/sky/battle.jpg';

const ground = (x: number, z: number) => 0.04 * Math.sin(x * 0.31) * Math.sin(z * 0.23);
const lab: SetBuilder = () => {
  const root = new THREE.Group(), c = CH.battle;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(240, 64, 24, 0, Math.PI * 2, 0, Math.PI * 0.5625), new THREE.MeshBasicMaterial({ map: loadTex(skyUrl), side: THREE.BackSide, fog: false }));
  dome.rotation.y = skyTurn('battle', c.sun); root.add(dome);
  const geo = new THREE.PlaneGeometry(60, 60, 120, 120).rotateX(-Math.PI / 2), p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const tex = canvasTex('lab:ground', 512, 512, (g, r) => {
    g.fillStyle = '#9c8468'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(70,48,40,0.25)' : 'rgba(215,190,140,0.25)'; g.fillRect(r() * 512, r() * 512, 2 + r() * 5, 2 + r() * 3); }
    g.strokeStyle = 'rgba(60,40,50,0.45)'; g.lineWidth = 2; g.strokeRect(0, 0, 512, 512);      // a line every 5 m
  }, { repeat: [12, 12] });
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })); m.receiveShadow = true; root.add(m);
  // small stones, so that movement and depth can be read
  const r = rng(7), n = 500, stones = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 0), new THREE.MeshStandardMaterial({ color: '#8a7a70', roughness: 1, flatShading: true }), n), M = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const x = (r() - 0.5) * 56, z = (r() - 0.5) * 56, s = 0.4 + r() * 1.4; stones.setMatrixAt(i, M.makeRotationY(r() * 6.3).scale(new THREE.Vector3(s, s * 0.6, s)).setPosition(x, ground(x, z), z)); }
  stones.castShadow = stones.receiveShadow = true; root.add(stones);
  return { root, ground, marks: {}, lights: [sunAt(c, [0, 0, 0], 14)], pal: c.pal };
};
export default lab;
