// Late-autumn street trees (poplars and elms): a real branch skeleton (nature.ts buildTree) with a thin scatter of yellow leaf cards,
// most of the leaves already down, the twigs showing. Geometry is built once per kind and shared (instanced for the far rows).
import * as THREE from 'three';
import { buildTree, barkMaterial, TreeP } from './nature';
import { ct } from './tex2';
import { V3 } from './citygeo';

const POPLAR: TreeP = { seed: 12, trunkH: 4.8, trunkR: 0.28, limbs: 8, depth: 3, lenK: 0.6, spread: [0.35, 0.5, 0.6, 0.6], up: 0.9, wobble: 0.18, trunkWobble: 0.05, leafR: [0.4, 0.7], cardsPerM2: 1.2, card: 0.4, leafCol: [[0.12, 0.1, 0.85], [0.11, 0.15, 0.95]], flare: 0.6, midClusters: true, squash: 1.4, minY: 0.3 };
const ELM: TreeP = { seed: 24, trunkH: 3.4, trunkR: 0.3, limbs: 6, depth: 3, lenK: 0.72, spread: [0.85, 0.75, 0.8, 0.7], up: 0.38, wobble: 0.24, trunkWobble: 0.07, leafR: [0.5, 0.9], cardsPerM2: 1.2, card: 0.42, leafCol: [[0.12, 0.1, 0.85], [0.1, 0.15, 0.95]], flare: 0.8, midClusters: true, squash: 0.8, minY: 0.3 };

// a card of autumn leaves on a twig: yellow, ochre, a few brown ones; alpha-cut
export const autumnLeafCard = () => ct('c_autumn_card', 256, 256, (g, r) => {
  g.clearRect(0, 0, 256, 256);
  const cols = ['#F0C030', '#E0A020', '#C8801A', '#F4D448', '#A8641A', '#E8B028'];
  g.strokeStyle = '#2A2018'; g.lineWidth = 3; g.beginPath(); g.moveTo(128, 250); g.quadraticCurveTo(122, 160, 130, 60); g.stroke();
  for (let i = 0; i < 9; i++) {
    const u = i / 8, bx0 = 128 + (u - 0.5) * 10, by0 = 220 - u * 170, side = i % 2 ? 1 : -1, ang = side * (0.7 + r() * 0.5) * (1 - u * 0.4), L = 54 + r() * 24, W = 30 + r() * 14;
    g.save(); g.translate(bx0, by0); g.rotate(ang);
    g.fillStyle = cols[Math.floor(r() * cols.length)];
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-W * 0.7, -L * 0.2, -W * 0.5, -L * 0.8, 0, -L); g.bezierCurveTo(W * 0.5, -L * 0.8, W * 0.7, -L * 0.2, 0, 0); g.fill();
    g.strokeStyle = 'rgba(90,50,10,0.7)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, -2); g.lineTo(0, -L * 0.9); g.stroke();
    g.restore();
  }
});
const noFlip = (m: THREE.Material) => { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;'); }; };

export type TreeKind = 'poplar' | 'elm';
const built = new Map<string, { wood: THREE.BufferGeometry; leaves: THREE.BufferGeometry; height: number }>();
const geo = (kind: TreeKind, seed: number) => {
  const k = kind + seed; let b = built.get(k); if (b) return b;
  const P = { ...(kind === 'poplar' ? POPLAR : ELM), seed };
  const t = buildTree(P);
  // the leaves card geometry already carries colour; thin it (late autumn): drop every second card, keep the shape of the crown
  const li = t.leaves.index!.array as Uint32Array | Uint16Array, keep: number[] = [];
  for (let q = 0; q < li.length / 6; q++) if ((q * 7 + seed) % 2 === 0) for (let k2 = 0; k2 < 6; k2++) keep.push(li[q * 6 + k2]);
  t.leaves.setIndex(keep);
  b = { wood: t.wood, leaves: t.leaves, height: t.height }; built.set(k, b); return b;
};
let MATS: { bark: THREE.Material; leaf: THREE.Material } | null = null;
const mats = () => {
  if (MATS) return MATS;
  const bark = barkMaterial('#4A4036', '#16110E', '#7A6E60', 5);
  const leaf = new THREE.MeshStandardMaterial({ map: autumnLeafCard(), vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8, emissive: '#6A4208', emissiveMap: autumnLeafCard(), emissiveIntensity: 0.55 }); noFlip(leaf);
  leaf.name = 'autumnleaf'; MATS = { bark, leaf }; return MATS;
};
export const treeGeo = geo;
export const treeMats = mats;
// one tree as a group at p (y = ground): bark + leaves, casting shadows
export const makeTree = (kind: TreeKind, seed: number, p: V3, s = 1, yaw = 0) => {
  const b = geo(kind, seed), m = mats();
  const g = new THREE.Group(); g.position.set(...p); g.scale.setScalar(s); g.rotation.y = yaw;
  const w = new THREE.Mesh(b.wood, m.bark); w.castShadow = true; w.receiveShadow = true; g.add(w);
  const l = new THREE.Mesh(b.leaves, m.leaf); l.castShadow = true; g.add(l);
  return g;
};
// a row of far trees as two instanced meshes (bark + leaves) per kind
export const treeRow = (kind: TreeKind, seed: number, items: { p: V3; s: number; yaw: number }[]) => {
  const b = geo(kind, seed), m = mats(), g = new THREE.Group(), o = new THREE.Object3D();
  const iw = new THREE.InstancedMesh(b.wood, m.bark, items.length), il = new THREE.InstancedMesh(b.leaves, m.leaf, items.length);
  items.forEach((it, i) => { o.position.set(...it.p); o.rotation.set(0, it.yaw, 0); o.scale.setScalar(it.s); o.updateMatrix(); iw.setMatrixAt(i, o.matrix); il.setMatrixAt(i, o.matrix); });
  iw.frustumCulled = il.frustumCulled = false; g.add(iw, il); return g;
};
