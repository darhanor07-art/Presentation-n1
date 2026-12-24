// THE SQUARE ITSELF. REAL SIZES (m): cobbles 0.16 on a mirror-wet ground, the stone step 1.15 across x 0.18, the street lamp 4.3 (post at (-0.9, -0.5),
// its arm over the step, a six-sided lantern 0.55 with a glass crown), trees 5-7 with crowns 4.4 across, bench 1.8 x 0.45, bicycle wheel 0.66,
// kiosk 1.9 across x 3.2, poster column 1.1 x 3.3, garden wall 0.85. PARTS: ground, rings of light (an overlay), step, lamp, trees (trunk, limbs, leaves),
// bench, bicycle, kiosk, poster column, wall with a cat, planters, kerb, crates, laundry, cables with birds.
import * as THREE from 'three';
import { box, cyl, hash, lathe, rng, tube, uvBox, at, group, mesh } from '../lib/geo';
import { mat } from '../lib/tex';
import { windy, windyShadow } from '../lib/wind';
import type { V3 } from '../types';
import { Bin, M4, RINGS, U, instanced, waved } from './city_kit';
import { M } from './city_houses';
import { cobbleTex, puddleTex, postersTex, softTex, FIG } from './city_tex';
import { figureMat } from './city_windows';

export const LAMP_HEAD: V3 = [0, 3.78, 0];
export const TREES: [number, number, number][] = [[-10.2, -6.5, 1], [10.6, -4.2, 0.92], [-12.6, 4.5, 0.85], [12.9, 6.5, 0.8]];

export function buildGround(root: THREE.Group, bin: Bin) {
  // ---- wet cobbles (mirrored by the engine: the material must not be patched by us)
  const { map, bump } = cobbleTex();
  const gm = mat('city_ground', { map, bump, bumpScale: 2.2, color: '#8a86a6', rough: 1 });
  gm.roughnessMap = puddleTex();
  const ground = new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2);
  const g = mesh(uvBox(ground), gm, { cast: false }); g.matrixAutoUpdate = false; root.add(g);

  // ---- the light that runs over them
  const rm = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${RINGS}
      uniform float uPool, uLamp; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        float d = length(vW.xz);
        float wob = 0.12 * sin(vW.x * 5.3 + vW.z * 3.1) + 0.1 * sin(vW.z * 7.7 - vW.x * 2.3);
        // the light catches the tops of the stones, not the joints
        vec2 c = vW.xz * 6.4; c.x += 0.5 * floor(c.y); vec2 f = fract(c) - 0.5;
        float stone = 0.55 + 0.75 * (1.0 - smoothstep(0.25, 0.52, max(abs(f.x), abs(f.y)))) * (0.6 + 0.8 * h(floor(c)));
        float g = rings(d + wob) * smoothstep(0.55, 1.3, d);
        vec3 col = vec3(1.0, 0.5, 0.08) * g * stone * 0.55;
        // the pool of the lamp
        float pool = (1.0 - smoothstep(0.3, 2.9, d)) * (0.1 + 0.55 * uPool) + uPool * 0.32 * band(d, 2.35, 0.34);
        col += vec3(1.0, 0.62, 0.22) * pool * uLamp * mix(1.0, stone, 0.7);
        gl_FragColor = vec4(col, 0.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
  const ov = new THREE.Mesh(new THREE.PlaneGeometry(64, 56).rotateX(-Math.PI / 2).translate(0, 0.012, 8), rm);
  ov.renderOrder = -2; ov.matrixAutoUpdate = false; ov.updateMatrix(); root.add(ov);

  // ---- the step under her feet
  const stone = mat('city_stone', { vc: true, rough: 0.6 });
  bin.add(stone, lathe([[0, 0.18], [0.52, 0.18], [0.56, 0.165], [0.57, 0.11], [0.6, 0.095], [0.6, 0.0]].reverse() as [number, number][], 40), '#a39ab4');
  bin.add(stone, new THREE.TorusGeometry(0.42, 0.008, 4, 40).rotateX(Math.PI / 2).translate(0, 0.18, 0), '#6c6488');
  bin.cast(stone);

  // ---- the street lamp
  const iron = mat('city_lampiron', { vc: true, rough: 0.45, metal: 0.4 });
  const P: V3 = [-0.9, 0, -0.5];
  bin.add(iron, lathe([[0.24, 0], [0.22, 0.12], [0.13, 0.2], [0.11, 0.55], [0.14, 0.6], [0.08, 0.7], [0.065, 2.4], [0.085, 2.45], [0.055, 2.55], [0.045, 4.25], [0.07, 4.3], [0, 4.42]], 14).translate(...P), '#2b3052');
  bin.add(iron, tube([[-0.9, 3.95, -0.5], [-0.72, 4.42, -0.4], [-0.36, 4.52, -0.2], [0, 4.34, 0], [0, 4.14, 0]], 0.03, 8), '#2b3052');
  bin.add(iron, tube([[-0.9, 3.45, -0.5], [-0.7, 3.95, -0.39], [-0.42, 4.2, -0.23], [-0.36, 4.44, -0.2]], 0.014, 6), '#2b3052');
  bin.add(iron, new THREE.TorusGeometry(0.11, 0.012, 4, 16).translate(-0.62, 4.15, -0.34), '#2b3052');
  const [lx, ly, lz] = LAMP_HEAD;
  bin.add(iron, lathe([[0.3, 0.2], [0.33, 0.23], [0.24, 0.28], [0.17, 0.33], [0.16, 0.36]], 6).translate(lx, ly, lz), '#343a60');
  bin.add(iron, lathe([[0.02, -0.34], [0.05, -0.28], [0.17, -0.22], [0.18, -0.2]], 6).translate(lx, ly, lz), '#343a60');
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 2; bin.add(iron, tube([[lx + Math.sin(a) * 0.17, ly - 0.21, lz + Math.cos(a) * 0.17], [lx + Math.sin(a) * 0.265, ly + 0.22, lz + Math.cos(a) * 0.265]], 0.012, 5), '#343a60'); }
  const glassM = new THREE.MeshBasicMaterial({ color: '#ffd68a' }); glassM.name = 'city_lampglass';
  const glass = new THREE.Mesh(lathe([[0.155, -0.2], [0.25, 0.22]], 6).translate(lx, ly, lz), glassM); root.add(glass);
  const crownM = new THREE.MeshBasicMaterial({ color: '#ffe9b8' });
  const crown = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24).rotateX(-Math.PI / 2).translate(lx, ly + 0.365, lz), crownM); root.add(crown);
  const glowTex = softTex('city_glow', [[0, 1], [0.18, 0.55], [0.5, 0.13], [1, 0]]);
  const spr = (col: string, s: number, p: V3) => { const m = new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); const q = new THREE.Sprite(m); q.position.set(...p); q.scale.set(s, s, 1); q.renderOrder = 30; root.add(q); return m; };
  const g1 = spr('#ffb24a', 1.6, [lx, ly, lz + 0.1]), g2 = spr('#ff9a3a', 4.6, [lx, ly - 0.2, lz]);

  // ---- trees
  const trunk = waved(mat('city_trunk', { vc: true, rough: 0.9 }), 0.7);
  const rnd = rng(77);
  const leaves: { p: V3; s: number; r: number; c: number }[] = [];
  for (const [x, z, s] of TREES) {
    bin.add(trunk, tube([[x, 0, z], [x + 0.08 * s, 1.3 * s, z], [x - 0.05, 2.5 * s, z + 0.05], [x + 0.1, 3.4 * s, z]], 0.17 * s, 8), '#5a4250');
    bin.add(trunk, cyl(0.3 * s, 0.17 * s, 0.35, 10).translate(x, 0, z), '#4a3848');
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + x; bin.add(trunk, tube([[x, (2.1 + i * 0.2) * s, z], [x + Math.cos(a) * 0.6 * s, (3.1 + i * 0.22) * s, z + Math.sin(a) * 0.6 * s], [x + Math.cos(a) * 1.35 * s, (3.9 + i * 0.25) * s, z + Math.sin(a) * 1.3 * s]], 0.055 * s, 5), '#5a4250'); }
    bin.add(stone, new THREE.TorusGeometry(0.75 * s, 0.09, 5, 24).rotateX(Math.PI / 2).translate(x, 0.04, z), '#8a82a0');
    const clumps: [number, number, number, number][] = [[0, 4.9, 0, 1.45], [-1.2, 4.3, 0.2, 1.05], [1.2, 4.4, -0.1, 1.1], [0.2, 5.9, -0.2, 0.95], [-0.5, 4.1, 0.9, 0.85], [0.7, 3.9, 0.7, 0.8], [-0.7, 5.3, -0.5, 0.9]];
    for (const [cx, cy, cz, cr] of clumps) for (let i = 0; i < 100; i++) {
      const u = rnd() * 2 - 1, a = rnd() * 6.283, q = Math.sqrt(1 - u * u), k = cr * s * (0.55 + 0.5 * rnd());
      leaves.push({ p: [x + cx * s + Math.cos(a) * q * k, cy * s + u * k * 0.72, z + cz * s + Math.sin(a) * q * k], s: (0.2 + rnd() * 0.14) * s, r: rnd() * 6.283, c: u * 0.5 + 0.5 + (rnd() - 0.5) * 0.5 });
    }
  }
  bin.cast(trunk);
  const leafShape = new THREE.Shape(); leafShape.moveTo(0, -0.7); leafShape.quadraticCurveTo(0.55, -0.15, 0, 0.75); leafShape.quadraticCurveTo(-0.55, -0.15, 0, -0.7);
  const leafG = new THREE.ShapeGeometry(leafShape, 3);
  const sway = new Float32Array(leafG.attributes.position.count).fill(1); leafG.setAttribute('aSway', new THREE.BufferAttribute(sway, 1));
  const lm = windy(mat('city_leaf', { rough: 0.7, side: THREE.DoubleSide }), { k: 0.05, attr: true, flutter: 0.018 });
  const li = new THREE.InstancedMesh(leafG, lm, leaves.length);
  const dummy = new THREE.Object3D(), c = new THREE.Color();
  leaves.forEach((l, i) => {
    dummy.position.set(...l.p); dummy.rotation.set(Math.sin(l.r * 3) * 0.9 - 0.3, l.r, Math.sin(l.r * 7) * 1.1); dummy.scale.setScalar(l.s); dummy.updateMatrix(); li.setMatrixAt(i, dummy.matrix);
    li.setColorAt(i, c.set(l.c > 0.72 ? '#5f9a78' : l.c > 0.42 ? '#3c7468' : '#2a5060').multiplyScalar(0.85 + 0.3 * hash(i, 5)));
  });
  li.castShadow = false; li.receiveShadow = false; li.frustumCulled = false; li.matrixAutoUpdate = false; li.customDepthMaterial = windyShadow({ k: 0.05, attr: true }); root.add(li);

  // ---- bench
  const wood = M.wood;
  const put = (m: THREE.Material, geo: THREE.BufferGeometry, col: string) => bin.add(m, geo, col);
  bin.m = M4([-4.6, 0, -3.2], 0.45);
  for (let i = 0; i < 3; i++) put(wood, box(1.85, 0.05, 0.13, 0, 0.47, -0.16 + i * 0.16), '#b87a50');
  for (let i = 0; i < 3; i++) put(wood, box(1.85, 0.11, 0.04, 0, 0.66 + i * 0.15, -0.27 - i * 0.025), '#b87a50');
  for (const x of [-0.82, 0.82]) { put(iron, tube([[x, 0, 0.2], [x, 0.3, 0.14], [x, 0.45, 0.2], [x, 0.45, -0.2], [x, 1.02, -0.34]], 0.03, 6), '#2b3052'); put(iron, tube([[x, 0, -0.26], [x, 0.45, -0.2]], 0.03, 6), '#2b3052'); put(iron, tube([[x, 0.46, 0.22], [x, 0.68, 0.18], [x, 0.66, -0.26]], 0.022, 6), '#2b3052'); }
  // ---- a bicycle
  bin.m = M4([5.9, 0, -8.6], -0.25);
  for (const x of [-0.55, 0.55]) {
    put(iron, new THREE.TorusGeometry(0.33, 0.028, 6, 28).translate(x, 0.36, 0), '#1c1c30');
    put(iron, new THREE.TorusGeometry(0.3, 0.008, 4, 28).translate(x, 0.36, 0), '#c8c4e0');
    for (let i = 0; i < 6; i++) put(iron, box(0.006, 0.6, 0.006).rotateZ(i * Math.PI / 6).translate(x, 0.36, 0), '#a8a4c0');
  }
  const bike = '#d8453c';
  for (const t of [[[-0.55, 0.36], [-0.2, 0.8]], [[-0.2, 0.8], [0.36, 0.82]], [[-0.55, 0.36], [0.02, 0.34]], [[0.02, 0.34], [-0.24, 0.92]], [[0.02, 0.34], [0.36, 0.82]], [[0.55, 0.36], [0.33, 0.96]]]) put(iron, tube([[t[0][0], t[0][1], 0], [t[1][0], t[1][1], 0]], 0.022, 6), bike);
  put(wood, box(0.24, 0.05, 0.1, -0.25, 0.95, 0), '#4a2a28'); put(iron, tube([[0.33, 0.96, 0], [0.3, 1.04, 0], [0.24, 1.02, 0.16]], 0.018, 6), '#1c1c30');
  put(wood, box(0.34, 0.22, 0.24, 0.6, 0.82, 0), '#a8704a'); for (let i = 0; i < 6; i++) put(M.leaf, new THREE.IcosahedronGeometry(0.07, 0).translate(0.5 + i * 0.045, 0.97 + hash(i, 2) * 0.06, (hash(i, 3) - 0.5) * 0.14), i % 2 ? '#f0d060' : '#e86a70');
  // ---- kiosk
  bin.m = M4([-8.0, 0, -10.4], 0.3);
  put(M.trim, cyl(0.98, 0.98, 2.35, 8), '#2f6a68');
  put(M.trim, cyl(1.06, 1.06, 0.2, 8), '#214a52'); put(M.trim, cyl(1.04, 1.04, 0.12, 8).translate(0, 1.0, 0), '#e8d0a0');
  put(M.roof, lathe([[1.4, 2.35], [1.2, 2.55], [0.75, 2.75], [0.35, 3.15], [0.12, 3.3], [0.02, 3.6]], 8), '#b8484a');
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; put(M.trim, new THREE.CircleGeometry(0.17, 8, Math.PI, Math.PI).rotateY(a).translate(Math.sin(a) * 1.3, 2.38, Math.cos(a) * 1.3), i % 2 ? '#f1e2c8' : '#b8484a'); }
  put(M.glow, box(1.0, 0.85, 0.05, 0, 1.6, 0.9), '#7a5030');
  for (let i = 0; i < 8; i++) put(M.trim, box(0.09, 0.3 + hash(i, 8) * 0.2, 0.04, -0.4 + i * 0.115, 1.38, 0.95), ['#c8d8f0', '#e86a60', '#f0d070', '#70b090'][i % 4]);
  put(M.trim, box(1.2, 0.07, 0.25, 0, 1.14, 0.98), '#e8d0a0');
  // ---- poster column
  bin.m = M4([7.7, 0, -6.6], -0.2);
  put(M.trim, cyl(0.62, 0.6, 0.35, 20), '#3a5a50'); put(M.trim, cyl(0.64, 0.64, 0.14, 20).translate(0, 2.75, 0), '#3a5a50');
  put(M.roof, lathe([[0.72, 2.88], [0.62, 3.05], [0.3, 3.35], [0.08, 3.45], [0.02, 3.75]], 20), '#4a7a6a');
  bin.m = null;
  const pm = waved(mat('city_posterm', { map: postersTex(), rough: 0.7 }), 0.5);
  const pg = new THREE.CylinderGeometry(0.54, 0.54, 2.4, 32, 1, true); const uv = pg.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 1.0);
  const col = mesh(at(pg, 7.7, 1.55, -6.6, 0, -0.9, 0), pm, { cast: false }); col.matrixAutoUpdate = false; root.add(col);
  // ---- a garden wall with planters on the right front, and one on the left
  for (const [x, z, w, ry] of [[8.6, 3.4, 4.2, -0.12], [-8.8, 1.8, 3.8, 0.14]]) {
    bin.m = M4([x, 0, z], ry);
    put(M.brick, box(w, 0.8, 0.34, 0, 0.4, 0), '#8a5a66'); put(M.trim, box(w + 0.16, 0.1, 0.46, 0, 0.85, 0), '#8c84a0');
    for (const px of [-w / 2, w / 2]) { put(M.brick, box(0.42, 1.05, 0.42, px, 0.52, 0), '#8a5a66'); put(M.trim, box(0.54, 0.1, 0.54, px, 1.1, 0), '#8c84a0'); put(M.leaf, new THREE.IcosahedronGeometry(0.26, 1).translate(px, 1.36, 0), '#32685c'); }
    for (let i = 0; i < 26; i++) put(M.leaf, new THREE.IcosahedronGeometry(0.11 + hash(i, 4) * 0.1, 0).translate(-w / 2 + 0.4 + hash(i, 1) * (w - 0.8), 0.1 + hash(i, 2) * 0.2, 0.34 + hash(i, 3) * 0.2), i % 6 === 0 ? '#c8607a' : '#2e5a58');
  }
  bin.m = null;
  // ---- crates and a milk can by the shop
  for (const [x, z, s, y] of [[3.9, -11.6, 0.55, 0], [4.45, -11.7, 0.5, 0], [4.1, -11.65, 0.45, 0.55], [-11.3, -10.8, 0.6, 0]]) { put(wood, box(s, s, s, x, y + s / 2, z, 0.2), '#a87448'); put(wood, box(s + 0.03, 0.06, s + 0.03, x, y + s - 0.06, z, 0.2), '#c8905c'); }

  // ---- cats: one on the garden wall, one under the lamp's far side; their tails swing
  const figm = figureMat();
  const cats = [
    { m: M4([9.4, 0.9, 3.45], -0.12, 0.85, 1.02, 1), a: [FIG.sitcat, 0, 0, 0.3], b: [2, 0, 0.012, 0] },
    { m: M4([-8.0, 0.9, 2.0], 0.2, 0.75, 0.9, 1), a: [FIG.cat, 0, 0, 0.7], b: [2, 1, 0.01, 0] },
  ];
  const ci = instanced(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), figm, cats); ci.renderOrder = 5; root.add(ci);
  const tails: THREE.Object3D[] = [];
  for (const [x, y, z, col2] of [[9.67, 0.93, 3.48, '#2a1a28'], [-8.2, 0.93, 2.0, '#c8783a']] as [number, number, number, string][]) {
    const t = group(mesh(tube([[0, 0, 0], [0.16, -0.12, 0.02], [0.17, -0.34, 0.03], [0.25, -0.46, 0.03]], 0.035, 7), mat('city_tail' + col2, { color: col2 }), { cast: false }));
    t.position.set(x, y, z); tails.push(t); root.add(t);
  }

  // ---- cables with birds asleep on them, and laundry
  const cableM = mat('city_cable', { color: '#141428', rough: 0.9 });
  const lines: [V3, V3, number][] = [[[-14, 11.4, -8], [13.8, 12.6, -9.5], 1.1], [[-15.6, 9.2, 2], [-9.4, 9.8, -12.6], 0.7], [[14.6, 10.4, 0], [9.2, 9.0, -12.6], 0.6]];
  const onLine = (a: V3, b: V3, sag: number, u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
  for (const [a, b, sag] of lines) bin.add(cableM, tube(Array.from({ length: 9 }, (_, i) => onLine(a, b, sag, i / 8)), 0.018, 4), '#ffffff');
  const bird = mat('city_bird', { vc: true, rough: 0.9 });
  for (const u of [0.2, 0.235, 0.29, 0.68, 0.715]) {
    const p = onLine(lines[0][0], lines[0][1], lines[0][2], u), s = u > 0.5 ? 1 : -1;
    bin.add(bird, new THREE.SphereGeometry(0.13, 8, 6).scale(1.15, 0.95, 0.9).translate(p[0], p[1] + 0.14, p[2]), '#23203c');
    bin.add(bird, new THREE.SphereGeometry(0.08, 8, 6).translate(p[0] + s * 0.1, p[1] + 0.27, p[2]), '#2c2848');
    bin.add(bird, new THREE.ConeGeometry(0.05, 0.22, 5).rotateZ(s * 1.9).translate(p[0] - s * 0.19, p[1] + 0.09, p[2]), '#23203c');
  }
  // laundry between two windows on the left, and across the back right
  const cloth = windy(mat('city_cloth', { vc: true, rough: 0.9, side: THREE.DoubleSide }), { k: 0.09, attr: true, flutter: 0.012 });
  const parts: THREE.BufferGeometry[] = [], cols: string[] = [];
  for (const [a, b, sag, n] of [[[-14.9, 7.6, -3], [-12.9, 7.9, -12.5], 0.35, 7], [[9.0, 6.9, -12.3], [14.3, 7.3, -8], 0.3, 5]] as [V3, V3, number, number][]) {
    bin.add(cableM, tube(Array.from({ length: 7 }, (_, i) => onLine(a, b, sag, i / 6)), 0.012, 4), '#ffffff');
    const ry = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
    for (let i = 0; i < n; i++) {
      const p = onLine(a, b, sag, (i + 0.7) / (n + 0.5)), w = 0.55 + hash(i, n) * 0.4, h = 0.7 + hash(i, 3) * 0.6;
      const q = new THREE.PlaneGeometry(w, h, 3, 4).translate(0, -h / 2, 0).toNonIndexed();
      const pos = q.attributes.position, sw = new Float32Array(pos.count), col3 = new Float32Array(pos.count * 3);
      c.set(['#c8d4f0', '#d85a50', '#e8b850', '#70a8a0', '#e8e0d0'][(i * 2 + n) % 5]);
      for (let k = 0; k < pos.count; k++) { sw[k] = -pos.getY(k) / h; col3.set([c.r, c.g, c.b], k * 3); }
      q.setAttribute('aSway', new THREE.BufferAttribute(sw, 1)); q.setAttribute('color', new THREE.BufferAttribute(col3, 3));
      q.rotateY(ry).translate(...p); parts.push(q); cols.push('');
    }
  }
  const all = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['aSway', 1]] as [string, number][]) {
    const arr: number[] = []; for (const q of parts) arr.push(...(q.attributes[name].array as Float32Array));
    all.setAttribute(name, new THREE.Float32BufferAttribute(arr, size));
  }
  const lau = mesh(all, cloth, { cast: false }); lau.matrixAutoUpdate = false; root.add(lau);

  return {
    update(lamp: number, ph: number) {
      const fl = 1 + 0.025 * Math.sin(6.2831 * 9 * ph) * Math.sin(6.2831 * 4 * ph + 1) + 0.012 * Math.sin(6.2831 * 23 * ph);
      glassM.color.set('#ffd68a').multiplyScalar(0.25 + 1.35 * lamp * fl);
      crownM.color.set('#ffe9b8').multiplyScalar(0.2 + 1.5 * lamp * fl);
      g1.opacity = 0.75 * lamp * fl; g2.opacity = 0.16 * lamp * fl;
      tails.forEach((t, i) => t.rotation.z = 0.35 * Math.sin(6.2831 * (ph + i * 0.37)));
    },
  };
}
