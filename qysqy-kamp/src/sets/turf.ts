// The indoor football hall with artificial turf (s06). PLAN.md "turf".
// Real sizes: hall 24 x 14 x 7 m (x -13..11, z -6.5..7.5). Goal mouth 3 x 2 m, posts 8 cm, depth 1.0 m at the ground, 0.75 m at the top;
// net cords 4 mm on an 11 cm diamond grid. Turf pile 3.5 cm. Lines 8 cm. Balls 22 cm. Bench 2.2 x 0.4 x 0.46. High windows 2.4 x 1.4, sill 3.5.
// Parts: carpet in mown bands, 3D blade tufts + rubber crumb near the lens and the marks, lines; goal + real net (cords are geometry, bulge);
// walls (boards to 1.2, ribbed cladding, windows with dusk and falling snow, steel columns), trusses, roof, two + one rows of LED lamps,
// side netting on poles, benches with bibs and bottles, ball racks, tactical board, corner flags, cones, sign, clock.
import * as THREE from 'three';
import type { SetHandle, State, V3 } from '../types';
import { box, rbox, cyl, lathe, tube, extrude, plane, at, mesh, group, hash, rng, clamp, uvBox } from '../lib/geo';
import { mat, planks, paintedMetal, fabric, soft, glow, canvasTex } from '../lib/tex';
import { Bag, beam, countTris } from './turf_bag';
import { turfTex, duskTex, snowTex, ballTex, signTex, clockTex, boardTex, unlit } from './turf_paint';

const GOAL: V3 = [3.4, 0, -2.2];
const YAW = Math.atan2(-1, 0.55);                       // the mouth looks along local +z, turned toward (-1, 0, 0.55)
const toWorld = (x: number, y: number, z: number): V3 => [GOAL[0] + Math.cos(YAW) * x + Math.sin(YAW) * z, y, GOAL[2] - Math.sin(YAW) * x + Math.cos(YAW) * z];
const toLocal = (x: number, z: number): [number, number] => { const dx = x - GOAL[0], dz = z - GOAL[2]; return [Math.cos(YAW) * dx - Math.sin(YAW) * dz, Math.sin(YAW) * dx + Math.cos(YAW) * dz]; };

const ARC = 3.7, SIDE = [-4.55, 6.3];
/** is the ground point on a white line? */
function onLine(x: number, z: number) {
  if (Math.abs(z - SIDE[0]) < 0.04 || Math.abs(z - SIDE[1]) < 0.04) return true;
  const [lx, lz] = toLocal(x, z);
  if (lz >= 0 && Math.abs(Math.hypot(lx, lz) - ARC) < 0.04) return true;
  return Math.abs(lz) < 0.04 && Math.abs(lx) < 4.6;
}
const BAND = 1.5;
const bandK = (x: number) => (Math.floor((x + 13.2) / BAND) % 2 === 0 ? 1.0 : 0.74);

// ------------------------------------------------------------------ carpet
function carpet(root: THREE.Group) {
  const tex = turfTex('tf:turf', false), bump = turfTex('tf:turfh', false, true);
  const m = new THREE.MeshStandardMaterial({ map: tex, bumpMap: bump, bumpScale: 2.2, roughness: 0.82, vertexColors: true }); m.name = 'tf_turf';
  const bag = new Bag();
  for (let i = 0, x = -13.2; x < 11; i++, x += BAND) {
    const g = new THREE.PlaneGeometry(BAND, 14.2).rotateX(-Math.PI / 2).translate(x + BAND / 2, 0, 0.5);
    const k = bandK(x + 0.1), c = new THREE.Color().setRGB(k, k, k * 1.04);
    bag.add(m, uvBox(g), '#' + c.getHexString(), false, true);
  }
  // white lines
  const lm = new THREE.MeshStandardMaterial({ map: turfTex('tf:line', true), bumpMap: bump, bumpScale: 1.5, roughness: 0.75 }); lm.name = 'tf_line';
  for (const z of SIDE) bag.add(lm, uvBox(new THREE.PlaneGeometry(24, 0.08).rotateX(-Math.PI / 2).translate(-1, 0.003, z)), null, false);
  const arc = new THREE.RingGeometry(ARC - 0.04, ARC + 0.04, 96, 1, Math.PI, Math.PI).rotateX(-Math.PI / 2);   // local +z half
  arc.rotateY(YAW).translate(GOAL[0], 0.004, GOAL[2]); bag.add(lm, uvBox(arc), null, false);
  const gl = new THREE.PlaneGeometry(9.2, 0.08).rotateX(-Math.PI / 2).rotateY(YAW).translate(GOAL[0], 0.005, GOAL[2]); bag.add(lm, uvBox(gl), null, false);
  const pen = toWorld(0, 0, 3.0);
  bag.add(lm, uvBox(new THREE.CircleGeometry(0.11, 20).rotateX(-Math.PI / 2).translate(pen[0], 0.004, pen[2])), null, false);
  bag.build(root);
}

// ------------------------------------------------------------------ real blades and crumb around the lens and the marks
const ZONES: [number, number, number, number][] = [   // x, z, rx, rz
  [-1.1, -0.35, 1.5, 0.95], [-0.2, 2.45, 1.25, 1.1], [0.4, 3.5, 2.0, 1.1], [-0.5, -0.03, 0.8, 0.6], [1.1, 1.2, 1.3, 1.2],
];
const density = (x: number, z: number) => Math.max(...ZONES.map(([cx, cz, rx, rz]) => clamp((1.25 - Math.hypot((x - cx) / rx, (z - cz) / rz)) / 0.45)));
function blades(root: THREE.Group) {
  const r = rng(91);
  const pos: number[] = [], nrm: number[] = [], col: number[] = [];
  for (let b = 0; b < 4; b++) {
    const a = b * 1.57 + 0.4, h = 0.028 + 0.012 * ((b * 3) % 4) / 3, w = 0.0028, lean = 0.012 + 0.004 * b;
    const dx = Math.cos(a), dz = Math.sin(a), sx = -dz, sz = dx, ox = dx * 0.006, oz = dz * 0.006;
    const P = (s: number, t: number, u: number) => [ox + dx * lean * u * u + sx * s * t, h * u, oz + dz * lean * u * u + sz * s * t];
    const q = [P(-w, 1, 0), P(w, 1, 0), P(w, 0.8, 0.62), P(-w, 0.8, 0.62), P(0, 0, 1)];
    for (const [i, j, k] of [[0, 1, 2], [0, 2, 3], [3, 2, 4]]) for (const v of [q[i], q[j], q[k]]) {
      pos.push(...v); nrm.push(dx * 0.25, 0.95, dz * 0.25); const s = 0.62 + 0.55 * v[1] / h; col.push(s, s, s);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }); m.name = 'tf_blade';
  // both faces light like the top
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); };
  const N = 5600, im = new THREE.InstancedMesh(g, m, N);
  const tones = ['#2b8a30', '#379e36', '#4ab23c', '#66c448'].map(c => new THREE.Color(c)), white = new THREE.Color('#e8f0e0');
  const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  let n = 0;
  for (let z = -1.5; z < 4.8; z += 0.052) for (let x = -2.9; x < 2.7; x += 0.052) {
    const px = x + (r() - 0.5) * 0.05, pz = z + (r() - 0.5) * 0.05, d = density(px, pz), k = r();
    if (d <= 0 || k > d * 0.82 || n >= N) continue;
    const s = 0.75 + r() * 0.4;
    mm.compose(new THREE.Vector3(px, 0, pz), q.setFromAxisAngle(up, r() * 6.28), new THREE.Vector3(s, s * (0.55 + 0.45 * d), s));
    im.setMatrixAt(n, mm);
    if (onLine(px, pz)) c.copy(white); else c.copy(tones[(r() * 4) | 0]).multiplyScalar(bandK(px));
    im.setColorAt(n, c); n++;
  }
  im.count = n; im.receiveShadow = true; im.castShadow = false; im.name = 'tf_blades'; root.add(im);
  // rubber crumb
  const cg = new THREE.TetrahedronGeometry(0.0055);
  const cm = mat('tf_crumb', { color: '#17111c', rough: 0.55 });
  const M = 3000, ci = new THREE.InstancedMesh(cg, cm, M);
  for (let i = 0; i < M; i++) {
    const z = ZONES[i % ZONES.length], a = r() * 6.28, rr = Math.sqrt(r()), px = z[0] + Math.cos(a) * rr * z[2], pz = z[1] + Math.sin(a) * rr * z[3];
    mm.compose(new THREE.Vector3(px, 0.006 + r() * 0.012, pz), q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)), new THREE.Vector3(1, 0.7, 1).multiplyScalar(0.6 + r() * 0.7));
    ci.setMatrixAt(i, mm);
  }
  ci.receiveShadow = true; ci.name = 'tf_crumbs'; root.add(ci);
}

// ------------------------------------------------------------------ the net: square-section cords along both diagonals of each panel
type Panel = { a0: number; a1: number; b1: number; inside: (a: number, b: number) => boolean; map: (a: number, b: number) => [number, number, number]; nrm: V3 };
const CELL = 0.115, STEP = CELL / 2, RAD = 0.0022;
function netPanels(): Panel[] {
  const H = 1.98, sin = Math.sin, PI = Math.PI;
  const slant = Math.hypot(2.0, 0.25);
  const back: Panel = {                                  // a = x, b = up the slanted back from the ground bar
    a0: -1.5, a1: 1.5, b1: slant, inside: () => true, nrm: [0, 0, 1],
    map: (a, b) => { const t = b / slant, s = sin(PI * (a + 1.5) / 3) * sin(PI * t); return [a, 2.0 * t - 0.015 * s, -1.0 + 0.25 * t - 0.055 * s]; },
  };
  const top: Panel = {                                   // a = x, b = back from the crossbar
    a0: -1.5, a1: 1.5, b1: 0.75, inside: () => true, nrm: [0, 1, 0],
    map: (a, b) => { const s = sin(PI * (a + 1.5) / 3) * sin(PI * b / 0.75); return [a, 2.0 - 0.06 * s, -b]; },
  };
  const side = (sx: number): Panel => ({                 // a = depth, b = height
    a0: 0, a1: 1.0, b1: H + 0.02, inside: (a, b) => a <= 1.0 - 0.125 * b, nrm: [1, 0, 0],
    map: (a, b) => { const d = 1.0 - 0.125 * b, s = sin(PI * clamp(a / d)) * sin(PI * b / 2.0); return [sx * (1.5 - 0.035 * s), b, -a]; },
  });
  return [back, top, side(-1), side(1)];
}
function buildNet(mt: THREE.Material) {
  const segs: { p: number; a: number; b: number }[][] = [];
  const panels = netPanels();
  panels.forEach((P, pi) => {
    for (const dir of [1, -1]) {
      for (let k = -60; k <= 60; k++) {
        // the line a = k*CELL + dir*b
        let run: { p: number; a: number; b: number }[] = [];
        for (let j = 0; j * STEP <= P.b1 + STEP; j++) {
          const b = Math.min(j * STEP, P.b1), a = P.a0 + k * CELL + dir * b;
          const ok = a >= P.a0 - 1e-4 && a <= P.a1 + 1e-4 && P.inside(a - 1e-4, b);
          if (ok) run.push({ p: pi, a, b }); else { if (run.length > 1) segs.push(run); run = []; }
          if (b >= P.b1) break;
        }
        if (run.length > 1) segs.push(run);
      }
    }
  });
  const nv = segs.reduce((s, r) => s + r.length, 0) * 4;
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx: number[] = [];
  let base = 0;
  for (const run of segs) {
    for (let i = 0; i < run.length - 1; i++) for (let e = 0; e < 4; e++) {
      const a = base + i * 4 + e, b = base + i * 4 + (e + 1) % 4, c = a + 4, d = b + 4;
      idx.push(a, b, c, b, d, c);
    }
    base += run.length * 4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nv * 2), 2)); g.setIndex(idx);
  const o = mesh(g, mt, { cast: true, receive: false, name: 'tf_net' });
  o.frustumCulled = false;

  const t = new THREE.Vector3(), n = new THREE.Vector3(), s = new THREE.Vector3();
  let last = '';
  const shape = (u: number, nx: number, ny: number) => {
    const key = `${u.toFixed(4)},${nx.toFixed(3)},${ny.toFixed(3)}`;
    if (key === last) return;
    last = key;
    let v = 0;
    for (const run of segs) {
      const P = panels[run[0].p];
      const pts = run.map(q => {
        const p = P.map(q.a, q.b);
        if (u) {
          // smooth bulge toward -z (behind the goal); the frame holds the edges
          const hold = clamp((1.5 - Math.abs(p[0])) / 0.3) * clamp((2.0 - p[1]) / 0.3) * clamp(p[1] / 0.12 + 0.35);
          const dx = p[0] - nx, dy = p[1] - ny, d2 = dx * dx + dy * dy;
          const back = clamp((-p[2] - 0.55) / 0.3);
          const f = u * back * Math.sqrt(hold) * (0.42 * Math.exp(-d2 / 0.16) + 0.16 * Math.exp(-d2 / 0.8));
          p[2] -= f; const pull = u * back * hold * 0.09 * Math.exp(-d2 / 0.35);
          p[0] -= dx * pull; p[1] -= dy * pull;
          if (p[2] > -0.5 && run[0].p === 1) p[1] -= u * 0.02;
        }
        return new THREE.Vector3(...p);
      });
      for (let i = 0; i < pts.length; i++) {
        t.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize();
        n.set(...P.nrm); s.crossVectors(t, n).normalize(); n.crossVectors(s, t).normalize();
        const p = pts[i];
        for (let e = 0; e < 4; e++) {
          const cx = e === 0 ? n : e === 1 ? s : n, sg = e < 2 ? 1 : -1;
          const vec = e === 3 ? s : cx, sign = e === 3 ? -1 : sg;
          pos[v] = p.x + vec.x * sign * RAD; pos[v + 1] = p.y + vec.y * sign * RAD; pos[v + 2] = p.z + vec.z * sign * RAD;
          nor[v] = vec.x * sign; nor[v + 1] = vec.y * sign; nor[v + 2] = vec.z * sign; v += 3;
        }
      }
    }
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
  };
  shape(0, 0, 1);
  return { o, shape };
}
function goal(root: THREE.Group) {
  const g = group(); g.position.set(...GOAL); g.rotation.y = YAW; root.add(g);
  const bag = new Bag();
  const white = mat('tf_post', { color: '#ffffff', rough: 0.3, metal: 0.05, emissive: '#aab4ff', emi: 0.06 });
  const steel = mat('tf_stanch', { color: '#d5d9ea', rough: 0.4, metal: 0.35 });
  const red = mat('tf_tape', { color: '#FF5A2E', rough: 0.55 });
  for (const sx of [-1.54, 1.54]) {
    bag.add(white, at(cyl(0.04, 0.04, 2.0, 24), sx, 0, 0));
    bag.add(white, at(new THREE.SphereGeometry(0.0405, 20, 12), sx, 2.0, 0));
    bag.add(white, at(cyl(0.052, 0.052, 0.04, 20), sx, 0, 0));
    for (const y of [0.55, 1.4]) bag.add(red, at(cyl(0.042, 0.042, 0.06, 20), sx, y, 0));
    // back stanchion: top arm, slanted back, ground bar
    bag.add(steel, tube([[sx, 2.0, 0], [sx, 2.0, -0.75]], 0.022, 10));
    bag.add(steel, tube([[sx, 2.0, -0.75], [sx, 0.02, -1.0]], 0.022, 10));
    bag.add(steel, tube([[sx, 0.025, 0], [sx, 0.025, -1.0]], 0.022, 10));
    bag.add(steel, at(new THREE.SphereGeometry(0.03, 12, 8), sx, 2.0, -0.75));
    bag.add(steel, at(new THREE.SphereGeometry(0.03, 12, 8), sx, 0.025, -1.0));
  }
  bag.add(white, at(cyl(0.04, 0.04, 3.08, 24), 1.54, 2.0, 0, 0, 0, Math.PI / 2));
  bag.add(steel, tube([[-1.54, 0.025, -1.0], [1.54, 0.025, -1.0]], 0.022, 10));
  bag.add(steel, tube([[-1.54, 2.0, -0.75], [1.54, 2.0, -0.75]], 0.016, 8));
  bag.build(g);
  const cord = mat('tf_cord', { color: '#f2f4ff', rough: 0.55, emissive: '#8f9ae8', emi: 0.22 });
  const net = buildNet(cord); g.add(net.o);
  return net;
}

// ------------------------------------------------------------------ hall shell
const snowMaps: { t: THREE.Texture; v: number; x: number }[] = [];
function shell(root: THREE.Group) {
  const bag = new Bag();
  const boards = planks('tf_boards', '#C98A4A', 0.16, { rot: Math.PI / 2 });
  const clad = paintedMetal('tf_clad', '#5f6ab4', { rough: 0.6, metal: 0.12 });
  const rib = mat('tf_rib', { color: '#8f9ad8', rough: 0.45, metal: 0.25 });
  const steel = mat('tf_steel', { color: '#3d4a8c', rough: 0.45, metal: 0.4 });
  const frame = mat('tf_frame', { color: '#eef0ff', rough: 0.4 });
  const cap = mat('tf_cap', { color: '#7a4a2a', rough: 0.45 });
  const pad = mat('tf_pad', { color: '#2456c8', rough: 0.55 });
  const roof = mat('tf_roof', { color: '#343a78', rough: 0.8 });
  const dusk = unlit('tf_win', duskTex(), 0.95);
  const st = snowTex('tf:snowwin', 90).clone(); st.needsUpdate = true; st.wrapS = st.wrapT = THREE.RepeatWrapping;
  snowMaps.push({ t: st, v: 0.09, x: 0.02 });
  const snow = new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, opacity: 0.85 }); snow.name = 'tf_winsnow';
  const walls = [
    { L: 24, p: [-1, 0, -6.5] as V3, ry: 0 }, { L: 24, p: [-1, 0, 7.5] as V3, ry: Math.PI },
    { L: 14, p: [-13, 0, 0.5] as V3, ry: Math.PI / 2 }, { L: 14, p: [11, 0, 0.5] as V3, ry: -Math.PI / 2 },
  ];
  for (const w of walls) {
    const put = (mt: THREE.Material, g: THREE.BufferGeometry, cast = false) => { g.rotateY(w.ry); g.translate(...w.p); bag.add(mt, g, null, cast, true); };
    put(boards, box(w.L, 1.2, 0.1, 0, 0.6, -0.05));
    put(cap, box(w.L, 0.07, 0.15, 0, 1.235, -0.03));
    put(cap, box(w.L, 0.1, 0.13, 0, 0.05, -0.02));
    put(clad, box(w.L, 5.85, 0.1, 0, 4.18, -0.08));
    for (let x = -w.L / 2 + 0.25; x < w.L / 2; x += 0.5) put(rib, box(0.06, 5.8, 0.035, x, 4.2, -0.015));
    put(rib, box(w.L, 0.12, 0.06, 0, 3.0, -0.0));
    const n = Math.round(w.L / 4);
    for (let i = 0; i <= n; i++) {
      const x = -w.L / 2 + i * w.L / n;
      put(steel, box(0.2, 7, 0.05, x, 3.5, 0.02)); put(steel, box(0.04, 7, 0.14, x, 3.5, 0.08));
      put(pad, rbox(0.34, 1.5, 0.16, 0.06, 3).translate(x, 0.77, 0.1));
    }
    for (let i = 0; i < n; i++) {
      const x = -w.L / 2 + (i + 0.5) * w.L / n, y = 4.15, ww = 2.6, wh = 1.45;
      const gl = plane(ww, wh).translate(x, y, 0.012); put(dusk, gl);
      const sp = plane(ww, wh); const uv = sp.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 1.8 + hash(i, 4), uv.getY(k) * 1.0);
      put(snow, sp.translate(x, y, 0.02));
      for (const dx of [-ww / 2, -ww / 6, ww / 6, ww / 2]) put(frame, box(Math.abs(dx) > ww / 3 ? 0.09 : 0.04, wh + 0.09, 0.06, x + dx, y, 0.035));
      for (const dy of [-wh / 2, 0.12, wh / 2]) put(frame, box(ww + 0.09, dy === 0.12 ? 0.04 : 0.09, 0.065, x, y + dy, 0.035));
      put(frame, box(ww + 0.3, 0.07, 0.18, x, y - wh / 2 - 0.07, 0.08));
      put(mat('tf_snowsill', { color: '#e8eeff', rough: 0.8, emissive: '#5a62b0', emi: 0.25 }), rbox(ww - 0.1, 0.09, 0.05, 0.03, 2).translate(x, y - wh / 2 + 0.06, 0.05));
    }
    // duct
    put(rib, cyl(0.2, 0.2, w.L - 0.4, 14).rotateZ(Math.PI / 2).translate((w.L - 0.4) / 2, 5.55, 0.28));
    for (let x = -w.L / 2 + 1; x < w.L / 2; x += 1.6) put(steel, at(new THREE.TorusGeometry(0.205, 0.016, 6, 20), x, 5.55, 0.28, 0, Math.PI / 2));
  }
  // roof and trusses
  bag.add(roof, at(new THREE.PlaneGeometry(24.4, 14.4), -1, 7.05, 0.5, Math.PI / 2), null, false, false);
  for (let x = -11; x <= 10; x += 4) {
    bag.add(steel, box(0.1, 0.12, 14, x, 5.95, 0.5), null, false); bag.add(steel, box(0.1, 0.12, 14, x, 6.9, 0.5), null, false);
    for (let z = -6.5, i = 0; z < 7.4; z += 1.0, i++) {
      bag.add(steel, beam([x, 5.95, z], [x, 6.9, z + 0.5], 0.05), null, false);
      bag.add(steel, beam([x, 6.9, z + 0.5], [x, 5.95, z + 1.0], 0.05), null, false);
    }
  }
  for (const z of [-4.5, -1.5, 1.5, 4.5]) bag.add(steel, box(24, 0.08, 0.08, -1, 7.0, z), null, false);
  bag.build(root);
}
function lamps(root: THREE.Group) {
  const bag = new Bag();
  const house = mat('tf_lamphouse', { color: '#20284f', rough: 0.4, metal: 0.5 });
  const led = glow('tf_led', '#fff6e6', 2.6);
  const halos: number[] = [];
  for (const [z, y] of [[-5.5, 5.0], [-1.6, 5.4], [2.8, 5.4], [6.4, 5.1]]) for (let x = -10.5; x <= 9; x += 3.2) {
    bag.add(house, rbox(1.3, 0.14, 0.42, 0.04, 2).translate(x, y + 0.08, z), null, false);
    for (const dz of [-0.09, 0.09]) bag.add(led, box(1.18, 0.03, 0.11, x, y - 0.005, z + dz), null, false, false);
    const face = z < -5 ? 1 : 0;
    if (face) bag.add(led, box(1.18, 0.05, 0.02, x, y + 0.06, z + 0.215), null, false, false);
    for (const dx of [-0.5, 0.5]) bag.add(house, box(0.025, Math.max(0.05, 5.95 - y), 0.025, x + dx, (5.95 + y) / 2 + 0.05, z), null, false);
    halos.push(x, y, z + 0.1);
  }
  bag.build(root);
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(halos, 3));
  const dot = (soft('tf:halo', '#ffffff', 1) as THREE.SpriteMaterial).map;
  const hm = new THREE.PointsMaterial({ map: dot, color: '#cfdcff', size: 1.7, sizeAttenuation: true, transparent: true, depthWrite: false, opacity: 0.42, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(hg, hm); pts.name = 'tf_halo'; root.add(pts);
}

// ------------------------------------------------------------------ dressing
function dressing(root: THREE.Group) {
  const bag = new Bag();
  const paint = mat('tf_paint', { vc: true, rough: 0.5 });
  const cloth = fabric('tf_bibcloth', '#ffffff', { vc: true, side: THREE.DoubleSide });
  const benchWood = planks('tf_benchwood', '#D89B52', 0.12);
  const ball = new THREE.MeshStandardMaterial({ map: ballTex(), roughness: 0.4 }); ball.name = 'tf_ball';
  const addBall = (x: number, y: number, z: number, i: number) => bag.add(ball, at(new THREE.SphereGeometry(0.11, 22, 14), x, y, z, hash(i, 1) * 3, hash(i, 2) * 6, hash(i, 3)));

  const vest = () => {
    const s = new THREE.Shape();
    s.moveTo(-0.2, 0); s.lineTo(0.2, 0); s.lineTo(0.21, 0.3); s.quadraticCurveTo(0.12, 0.34, 0.14, 0.52); s.lineTo(0.08, 0.53);
    s.quadraticCurveTo(0.0, 0.37, -0.08, 0.53); s.lineTo(-0.14, 0.52); s.quadraticCurveTo(-0.12, 0.34, -0.21, 0.3); s.closePath();
    const g = extrude(s, 0.012, 0.004);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.sin(p.getX(i) * 34) * 0.012 * (1 - p.getY(i) / 0.55));
    g.computeVertexNormals(); return g;
  };
  const bottle = (x: number, y: number, z: number, col: string) => {
    bag.add(paint, at(lathe([[0, 0], [0.036, 0], [0.04, 0.02], [0.04, 0.1], [0.034, 0.12], [0.04, 0.14], [0.04, 0.19], [0.022, 0.23], [0.016, 0.24]], 18), x, y, z), col);
    bag.add(paint, at(cyl(0.02, 0.018, 0.035, 14), x, y + 0.238, z), '#FFF4E0');
    bag.add(paint, at(cyl(0.0415, 0.0415, 0.05, 18), x, y + 0.055, z), '#FFF4E0');
  };
  const bench = (x: number, z: number, ry: number) => {
    const put = (mt: THREE.Material, g: THREE.BufferGeometry, col?: string) => { g.rotateY(ry); g.translate(x, 0, z); bag.add(mt, g, col); };
    for (const dz of [-0.13, 0, 0.13]) put(benchWood, rbox(2.3, 0.04, 0.115, 0.012, 2).translate(0, 0.46, dz));
    for (const y of [0.72, 0.88]) put(benchWood, rbox(2.3, 0.11, 0.03, 0.012, 2).translate(0, y, -0.23));
    for (const dx of [-1.0, 0, 1.0]) {
      for (const dz of [-0.16, 0.16]) put(paint, box(0.05, 0.45, 0.05, dx, 0.225, dz), '#2a3270');
      put(paint, box(0.05, 0.05, 0.42, dx, 0.42, 0), '#2a3270'); put(paint, box(0.04, 0.55, 0.04, dx, 0.68, -0.21), '#2a3270');
    }
    for (let i = 0; i < 4; i++) {
      const col = i % 2 ? '#35d06a' : '#ff8a1e';
      put(cloth, vest().translate(-0.82 + i * 0.47, 0.42, -0.19 + 0.008 * i), col);
      put(cloth, rbox(0.3, 0.03, 0.09, 0.012, 2).translate(-0.82 + i * 0.47, 0.945, -0.23), col);
    }
    const c = Math.cos(ry), sn = Math.sin(ry);
    ['#1E8C8A', '#FF5A2E', '#3a7bff', '#E8A33C'].forEach((col, i) => { const lx = 0.35 + i * 0.17 + (i > 1 ? 0.25 : 0), lz = 0.06; bottle(x + c * lx + sn * lz, 0.48, z - sn * lx + c * lz, col); });
    addBall(x - c * 0.8 + sn * 0.45, 0.11, z + sn * 0.8 + c * 0.45, x * 7);
  };
  bench(-4.2, -5.45, 0); bench(-6.6, 6.7, Math.PI); bench(-12.2, 1.0, Math.PI / 2);

  const rack = (x: number, z: number, ry: number) => {
    const put = (g: THREE.BufferGeometry, col: string) => { g.rotateY(ry); g.translate(x, 0, z); bag.add(paint, g, col); };
    for (const dx of [-0.62, 0.62]) for (const dz of [-0.17, 0.17]) { put(tube([[dx, 0.06, dz], [dx, 1.05, dz]], 0.018, 8), '#d8dcf0'); put(at(new THREE.SphereGeometry(0.04, 10, 8), dx, 0.04, dz), '#222033'); }
    const c = Math.cos(ry), sn = Math.sin(ry);
    [0.25, 0.6, 0.95].forEach((y, k) => {
      for (const dz of [-0.12, 0.12]) put(tube([[-0.62, y - 0.06, dz], [0.62, y - 0.06, dz]], 0.012, 6), '#d8dcf0');
      for (let i = 0; i < 5; i++) if (k < 2 || i % 2 === 0) { const lx = -0.48 + i * 0.24; addBall(x + c * lx, y + 0.02, z - sn * lx, k * 9 + i); }
    });
  };
  rack(-0.9, -5.55, 0); rack(-3.4, 6.8, Math.PI);

  // tactical board on an easel
  const board = (x: number, z: number, ry: number) => {
    const put = (mt: THREE.Material, g: THREE.BufferGeometry, col?: string) => { g.rotateY(ry); g.translate(x, 0, z); bag.add(mt, g, col); };
    const bm = new THREE.MeshStandardMaterial({ map: boardTex(), roughness: 0.35 }); bm.name = 'tf_boardface';
    put(bm, plane(1.1, 0.82).translate(0, 1.35, 0.028));
    put(paint, rbox(1.18, 0.9, 0.04, 0.012, 2).translate(0, 1.35, 0), '#e9ecf8');
    for (const s of [-1, 1]) put(paint, beam([s * 0.45, 0, 0.2], [s * 0.35, 1.75, -0.02], 0.04), '#c98a4a');
    put(paint, beam([0, 0, -0.45], [0, 1.6, -0.03], 0.04), '#c98a4a');
    put(paint, box(0.9, 0.04, 0.08, 0, 0.89, 0.05), '#c98a4a');
  };
  board(-6.6, -4.6, 0.45);

  // corner flags
  for (const [x, z] of [[-5.4, -4.55], [8.4, -4.55], [-5.4, 6.3], [-10.5, -1.0]]) {
    bag.add(paint, at(cyl(0.015, 0.012, 1.5, 10), x, 0, z), '#FFF4E0');
    bag.add(paint, at(cyl(0.05, 0.035, 0.05, 14), x, 0, z), '#2a3270');
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.38, 0.11); s.lineTo(0, 0.25); s.closePath();
    const f = extrude(s, 0.004); const p = f.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.sin(p.getX(i) * 14) * 0.03 * p.getX(i) / 0.38);
    f.computeVertexNormals();
    bag.add(cloth, at(f, x + 0.012, 1.24, z), '#FF5A2E');
    bag.add(paint, at(new THREE.SphereGeometry(0.022, 10, 8), x, 1.51, z), '#FFB52E');
  }
  // training cones and spare balls
  const cone = (x: number, z: number, col: string) => {
    bag.add(paint, at(lathe([[0.11, 0], [0.11, 0.012], [0.07, 0.02], [0.02, 0.2], [0.014, 0.21]], 18), x, 0, z), col);
    bag.add(paint, at(cyl(0.051, 0.037, 0.04, 18), x, 0.08, z), '#FFF4E0');
  };
  [[-3.0, -2.2], [-3.9, -2.9], [-4.7, -1.9], [-5.6, -3.0], [-4.2, 1.2], [-6.0, 2.6]].forEach(([x, z], i) => cone(x, z, i % 2 ? '#FFD23C' : '#FF6A1E'));
  addBall(-4.3, 0.11, -3.9, 21); addBall(-3.9, 0.11, -4.1, 22); addBall(-6.8, 0.11, 0.4, 23); addBall(1.4, 0.11, -4.8, 24);
  // kit bag on the floor by the bench
  bag.add(cloth, at(rbox(0.6, 0.3, 0.3, 0.13, 5), -1.95, 0.155, -5.2, 0, 0.3), '#1E8C8A');
  for (const dx of [-0.14, 0.14]) bag.add(paint, tube([[-1.95 + dx - 0.02, 0.2, -5.04], [-1.95 + dx, 0.38, -5.18], [-1.95 + dx + 0.02, 0.2, -5.34]], 0.014, 6), '#E8A33C');

  // double door with a warm vestibule behind it, and a scoreboard: the two walls the lens behind the net sees
  const lit = glow('tf_doorglow', '#ffc474', 1.1), dark = mat('tf_scorebox', { color: '#141a3c', rough: 0.35, metal: 0.3 });
  for (const [x, z, ry] of [[-9.6, 7.42, Math.PI], [-12.92, -2.6, Math.PI / 2]]) {
    const put = (mt: THREE.Material, g: THREE.BufferGeometry, col?: string) => { g.rotateY(ry); g.translate(x, 0, z); bag.add(mt, g, col, false); };
    for (const dx of [-0.52, 0.52]) {
      put(paint, rbox(0.98, 2.3, 0.09, 0.02, 2).translate(dx, 1.15, 0.05), '#E8A33C');
      put(lit, box(0.5, 0.8, 0.02, dx, 1.55, 0.1));
      put(paint, box(0.56, 0.05, 0.05, dx, 1.55, 0.11), '#E8A33C'); put(paint, box(0.05, 0.86, 0.05, dx, 1.55, 0.11), '#E8A33C');
      put(paint, tube([[dx * 0.25, 0.95, 0.12], [dx * 0.25, 1.05, 0.17], [dx * 0.25, 1.25, 0.12]], 0.02, 8), '#e8ecff');
    }
    put(paint, box(2.2, 0.1, 0.14, 0, 2.36, 0.06), '#FFF4E0');
  }
  const score = unlit('tf_score', canvasTex('tf:score', 512, 192, g => {
    g.fillStyle = '#0c1030'; g.fillRect(0, 0, 512, 192);
    g.font = '900 120px "DejaVu Sans Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#FFB52E'; g.fillText('2', 110, 108); g.fillText('2', 402, 108);
    g.fillStyle = '#6fe6ff'; g.font = '900 64px "DejaVu Sans Mono", monospace'; g.fillText('20:00', 256, 108);
    g.fillStyle = '#ff8a1e'; g.fillRect(50, 24, 120, 14); g.fillStyle = '#35d06a'; g.fillRect(342, 24, 120, 14);
  }), 1.3);
  for (const [x, y, z, ry] of [[-12.9, 3.0, 2.6, Math.PI / 2], [-5.0, 2.9, 7.0, Math.PI]]) {
    bag.add(dark, rbox(2.5, 1.0, 0.1, 0.04, 2).rotateY(ry).translate(x, y, z), null, false);
    bag.add(score, plane(2.3, 0.86).translate(0, 0, 0.056).rotateY(ry).translate(x, y, z), null, false);
  }
  // pennant banners between the windows and bunting under them
  for (const [x, col, col2] of [[-5, '#FF7A1E', '#FFF4E0'], [7, '#1E8C8A', '#FFB52E'], [-9, '#1E8C8A', '#FFF4E0']] as [number, string, string][]) {
    const s = new THREE.Shape(); s.moveTo(-0.55, 0); s.lineTo(0, 0.3); s.lineTo(0.55, 0); s.lineTo(0.55, 1.9); s.lineTo(-0.55, 1.9); s.closePath();
    bag.add(cloth, extrude(s, 0.02).translate(x, 2.9, -6.32), col, false);
    bag.add(paint, at(new THREE.TorusGeometry(0.28, 0.05, 8, 32), x, 4.0, -6.28), col2, false);
    bag.add(paint, at(new THREE.CircleGeometry(0.12, 5), x, 4.0, -6.27), col2, false);
    bag.add(paint, box(0.8, 0.09, 0.02, x, 3.45, -6.28), col2, false);
    bag.add(paint, cyl(0.025, 0.025, 1.24, 10).rotateZ(Math.PI / 2).translate(x + 0.62, 4.82, -6.3), '#FFB52E', false);
  }
  const flagCols = ['#FF5A2E', '#FFB52E', '#35d06a', '#FFF4E0', '#3ac8d0'];
  for (let i = 0; i < 60; i++) {
    const x = -12 + i * 0.38, sag = Math.sin((i % 10) / 10 * Math.PI) * 0.25;
    const s = new THREE.Shape(); s.moveTo(-0.11, 0); s.lineTo(0.11, 0); s.lineTo(0, -0.24); s.closePath();
    bag.add(cloth, extrude(s, 0.008).translate(x, 5.3 - sag, -5.9), flagCols[i % 5], false);
    bag.add(paint, beam([x - 0.19, 5.3 - Math.sin(((i + 9.5) % 10) / 10 * Math.PI) * 0.25, -5.9], [x + 0.19, 5.3 - sag, -5.9], 0.012), '#e8ecff', false);
  }
  // sign and clock
  const sm = unlit('tf_sign', signTex(), 0.82);
  bag.add(sm, plane(3.0, 0.656).translate(0.45, 3.12, -6.09), null, false);
  bag.add(paint, box(3.1, 0.74, 0.05, 0.45, 3.12, -6.125), '#FFF4E0', false);
  const cm = unlit('tf_clock', clockTex('tf:clock'), 0.7);
  bag.add(cm, new THREE.CircleGeometry(0.3, 36).translate(3.1, 3.2, -6.09), null, false);
  bag.add(paint, at(new THREE.TorusGeometry(0.31, 0.035, 10, 40), 3.1, 3.2, -6.09), '#1E3C8A', false);
  bag.add(paint, at(cyl(0.33, 0.33, 0.05, 36), 3.1, 3.2, -6.15, Math.PI / 2), '#1E3C8A', false);

  // side netting on poles (in front of the boards)
  const nt = canvasTex('tf:farnet', 256, 256, g => {
    g.strokeStyle = 'rgba(235,240,255,0.95)'; g.lineWidth = 7;
    for (let i = -256; i <= 512; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 256, 256); g.moveTo(i, 0); g.lineTo(i - 256, 256); g.stroke(); }
  }, { repeat: [3.2, 3.2] });
  const nm = new THREE.MeshStandardMaterial({ map: nt, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide, roughness: 0.8, emissive: '#5a62b8', emissiveIntensity: 0.3 }); nm.name = 'tf_farnet';
  const sideNet = (len: number, x: number, z: number, ry: number) => {
    const g = new THREE.PlaneGeometry(len, 2.6, Math.round(len * 3), 3);
    const uv = g.attributes.uv as THREE.BufferAttribute, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len * 0.62 / 3.2 * 1.6, uv.getY(i) * 1.6 / 3.2 * 1.6);
    for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + len / 2) / 3; p.setZ(i, Math.sin((u - Math.floor(u)) * Math.PI) * 0.06); }
    g.computeVertexNormals(); g.rotateY(ry); g.translate(x, 1.3, z); bag.add(nm, g, null, false, false);
    const c = Math.cos(ry), sn = Math.sin(ry);
    for (let d = -len / 2; d <= len / 2 + 0.01; d += 3) {
      bag.add(paint, at(cyl(0.035, 0.035, 2.68, 10), x + c * d, 0, z - sn * d), '#FFB52E');
      bag.add(paint, at(new THREE.SphereGeometry(0.045, 10, 8), x + c * d, 2.69, z - sn * d), '#FFB52E');
    }
    bag.add(paint, beam([x - c * len / 2, 2.6, z + sn * len / 2], [x + c * len / 2, 2.6, z - sn * len / 2], 0.02), '#e8ecff');
  };
  sideNet(21, -1.5, -6.15, 0); sideNet(21, -1.5, 7.15, Math.PI); sideNet(12, -12.65, 0.5, Math.PI / 2);
  bag.build(root);
}

const build = (): SetHandle => {
  const root = group();
  snowMaps.length = 0;
  carpet(root); blades(root);
  const net = goal(root);
  shell(root); lamps(root); dressing(root);
  console.log('turf', countTris(root));
  return {
    root,
    lights: [
      { id: 'key', pos: [-2.6, 6.6, 2.6], col: '#FFF3E2', i: 190, target: [0.3, 0, -0.8], angle: 0.95, pen: 0.7, shadow: true, rim: 1.2 },
      { id: 'warm', pos: [5.6, 2.6, 1.6], col: '#FF8E4A', i: 70, target: [-1.0, 0.7, -0.6], angle: 0.75, pen: 0.8, rim: 3 },
      { id: 'fill', pos: [-5.5, 4.6, -3.6], col: '#BFD0FF', i: 95, rim: 1.5 },
    ],
    pal: { bg: '#2B2A66', hemiTop: '#8FA0FF', hemiBot: '#3F5A50', hemi: 0.8, amb: '#8C8CFF', ambI: 0.07, level: 1.15, expo: 1.28, bloom: 0.25 },
    marks: {
      spot: [-1.5, 0, -0.3], ball: [-0.85, 0.11, -0.35], topCorner: toWorld(-1.25, 1.74, -0.62), behind: toWorld(0, 1.15, -2.3),
      spot2: toWorld(0, 0, 4.5), layTurf: [-0.2, 0, 2.4],
    },
    update: (s: State) => {
      const t = s.t ?? 0;
      net.shape(clamp(s.netU ?? 0, -0.3, 1.2), s.netX ?? 0, s.netY ?? 1.0);
      for (const m of snowMaps) m.t.offset.set(t * m.x, t * m.v);
    },
  };
};
export default build;

