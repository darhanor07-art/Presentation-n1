// The moving parts of the bridge: timber deck in 24 pieces (one geometry per material, bent or thrown vertex by vertex), hangers, the two
// main cables with their clamps, the torn ends after the snap.
// REAL SIZES (m): piece 3 long; 12 planks 0.24 wide x 7.1 x 0.07; 2 cross beams 0.2 x 0.3 x 8.0 a piece; 4 stringers 0.16 x 0.2; kerbs 0.18 x 0.14 at z 3.3;
// railing at z 3.42, posts 0.13 sq every 1.5, rail 1.1 high, St Andrew's cross in each bay; hangers 56 mm every 1.5 from the deck edge z 3.6; cables 0.19 thick.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { at, clamp, hash, smooth } from '../lib/geo';
import { mat, wood } from '../lib/tex';
import { BREAK_X, HALF_W, PIECE, PIECES, PYLON_Y, SPAN, cableAt, deckAt, pieceAt, pieceX, releaseAt, roadY, rollAt } from '../lib/bridge_motion';
import { clock, cyc } from '../lib/loop';
import type { State, V3 } from '../types';

type G = THREE.BufferGeometry;
interface Part { g: G; piece: number; col: string; k: number }

const box = (w: number, h: number, d: number, x: number, y: number, z: number, rz = 0, rx = 0, ry = 0) => at(uvb(new THREE.BoxGeometry(w, h, d), w, h, d), x, y, z, rx, ry, rz);
/** uv in metres, grain along the longest side */
function uvb(g: G, w: number, h: number, d: number) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv as THREE.BufferAttribute;
  const long = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
  for (let i = 0; i < p.count; i++) {
    const c = [p.getX(i), p.getY(i), p.getZ(i)], nn = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    const other = [0, 1, 2].filter(a => a !== long && nn[a] < 0.5)[0] ?? (long + 1) % 3;
    uv.setXY(i, c[long], c[other]);
  }
  return g;
}

/** one merged buffer whose vertices remember their piece and their place in bridge coordinates */
class Bent {
  mesh: THREE.Mesh; private src: Float32Array; private nsrc: Float32Array; private piece: Uint8Array;
  constructor(parts: Part[], m: THREE.Material) {
    const list = parts.map(p => ({ ...p, g: p.g.index ? p.g.toNonIndexed() : p.g }));
    const n = list.reduce((a, p) => a + p.g.attributes.position.count, 0);
    this.src = new Float32Array(n * 3); this.nsrc = new Float32Array(n * 3); this.piece = new Uint8Array(n);
    const uv = new Float32Array(n * 2), col = new Float32Array(n * 3), c = new THREE.Color();
    let o = 0;
    for (const p of list) {
      const cnt = p.g.attributes.position.count;
      this.src.set(p.g.attributes.position.array as Float32Array, o * 3); this.nsrc.set(p.g.attributes.normal.array as Float32Array, o * 3); uv.set(p.g.attributes.uv.array as Float32Array, o * 2);
      c.set(p.col).multiplyScalar(p.k);
      for (let i = 0; i < cnt; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; this.piece[o + i] = p.piece; }
      o += cnt;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.mesh = new THREE.Mesh(g, m); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }
  update(s: State, pieces: THREE.Matrix4[] | null) {
    const P = this.mesh.geometry.attributes.position as THREE.BufferAttribute, N = this.mesh.geometry.attributes.normal as THREE.BufferAttribute;
    const p = P.array as Float32Array, nn = N.array as Float32Array, src = this.src, ns = this.nsrc;
    let lx = NaN, ry = 0, c = 1, sn = 0;
    for (let i = 0; i < this.piece.length; i++) {
      const o = i * 3, x = src[o], h = src[o + 1], z = src[o + 2];
      if (pieces) {
        const e = pieces[this.piece[i]].elements, lxp = x - pieceX(this.piece[i]);
        p[o] = e[0] * lxp + e[4] * h + e[8] * z + e[12]; p[o + 1] = e[1] * lxp + e[5] * h + e[9] * z + e[13]; p[o + 2] = e[2] * lxp + e[6] * h + e[10] * z + e[14];
        const a = ns[o], b = ns[o + 1], d = ns[o + 2];
        nn[o] = e[0] * a + e[4] * b + e[8] * d; nn[o + 1] = e[1] * a + e[5] * b + e[9] * d; nn[o + 2] = e[2] * a + e[6] * b + e[10] * d;
      } else {
        if (x !== lx) { lx = x; const r = rollAt(x, s); ry = roadY(x, s); c = Math.cos(r); sn = Math.sin(r); }
        p[o] = x; p[o + 1] = ry - z * sn + h * c; p[o + 2] = z * c + h * sn;
        const b = ns[o + 1], d = ns[o + 2];
        nn[o] = ns[o]; nn[o + 1] = b * c - d * sn; nn[o + 2] = b * sn + d * c;
      }
    }
    P.needsUpdate = N.needsUpdate = true;
  }
}

/** how the pieces lie after the snap. The end pieces stay hanging from the piers, their neighbours half sunk. */
export function pieceMatrices(s: State): THREE.Matrix4[] {
  const t = s.brk ?? -1, out: THREE.Matrix4[] = [];
  const e = new THREE.Euler(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  for (let i = 0; i < PIECES; i++) {
    const P = pieceAt(i, s), x = pieceX(i), flat = 1 - clamp(t / releaseAt(i));
    const slope = Math.atan((roadY(x + 0.4, s) - roadY(x - 0.4, s)) / 0.8) * flat;
    let p: V3 = P.p, r: V3 = [P.rot[0], P.rot[1], P.rot[2] + slope];
    const end = i === 0 || i === PIECES - 1, near = i === 1 || i === PIECES - 2;
    // each slab tumbles its own way once it is loose, and goes right under after it has struck
    const loose = smooth((t - releaseAt(i)) / 0.9);
    r = [r[0] + (hash(i, 71) - 0.45) * 0.85 * loose, r[1] + (hash(i, 72) - 0.5) * 0.85 * loose, r[2] + (hash(i, 73) - 0.5) * 1.25 * loose];
    p = [p[0] + (hash(i, 74) - 0.5) * 0.7 * loose, p[1] - (P.hit > 0 ? 4.6 * (1 - Math.exp(-P.hit * 1.3)) : 0), p[2] + (hash(i, 75) - 0.5) * 1.4 * loose];
    if ((end || near) && P.hit > -0.6) {
      const k = smooth((P.hit + 0.6) / 1.5), side = x < 0 ? -1 : 1;
      const rest: V3 = end ? [side * 34.55, 1.55, 0.5] : [side * 31.6, -0.22, 1.7];
      const rr: V3 = end ? [0.18, side * 0.06, side * 0.82] : [0.3, side * 0.35, side * -0.2];
      p = [p[0] + (rest[0] - p[0]) * k, p[1] + (rest[1] - p[1]) * k, p[2] + (rest[2] - p[2]) * k];
      r = [r[0] + (rr[0] - r[0]) * k, r[1] + (rr[1] - r[1]) * k, r[2] + (rr[2] - r[2]) * k];
    }
    out.push(new THREE.Matrix4().compose(v.set(...p), q.setFromEuler(e.set(...r)), one));
  }
  return out;
}

export function deck(root: THREE.Group) {
  const planks: Part[] = [], beams: Part[] = [], rail: Part[] = [], iron: Part[] = [];
  for (let i = 0; i < PIECES; i++) {
    const x0 = -SPAN + i * PIECE, add = (l: Part[], g: G, col: string, k = 1) => l.push({ g, piece: i, col, k });
    for (let j = 0; j < 12; j++) {
      const h = hash(i * 12 + j, 11), x = x0 + 0.125 + j * 0.25;
      add(planks, box(0.238, 0.07, 6.9 + 0.18 * hash(i * 12 + j, 12), x, -0.035 - 0.006 * hash(j, i), (hash(i * 12 + j, 13) - 0.5) * 0.1), ['#d8c4aa', '#b4987a', '#ecdabc', '#937b64'][(h * 4) | 0], 0.78 + 0.42 * hash(i * 12 + j, 14));
    }
    for (const dx of [0.75, 2.25]) {
      add(beams, box(0.22, 0.32, 8.0, x0 + dx, -0.43, 0), '#8f7564');
      for (const z of [-3.6, 3.6]) add(iron, box(0.12, 0.42, 0.1, x0 + dx - 0.75, -0.14, z), '#3b3b48');
      for (const z of [-4.02, 4.02]) add(iron, box(0.26, 0.36, 0.05, x0 + dx, -0.43, z), '#32323e');
    }
    for (const z of [-2.7, -0.9, 0.9, 2.7]) add(beams, box(PIECE, 0.2, 0.17, x0 + 1.5, -0.17, z), '#7c6455');
    for (const z of [-3.54, 3.54]) add(beams, box(PIECE, 0.3, 0.1, x0 + 1.5, -0.17, z), '#a88a72', 1.05);
    for (const sg of [-1, 1]) {
      add(rail, box(PIECE, 0.13, 0.19, x0 + 1.5, 0.065, sg * 3.3), '#cbb194', 0.9);
      for (const dx of [0, 1.5]) {
        add(rail, box(0.13, 1.14, 0.13, x0 + dx + 0.07, 0.57, sg * 3.42), '#d8bc9a');
        add(rail, box(0.18, 0.06, 0.18, x0 + dx + 0.07, 1.165, sg * 3.42), '#e2c9a6');
        const bx = x0 + dx + 0.82, len = Math.hypot(1.37, 0.74), a = Math.atan2(0.74, 1.37);
        add(rail, box(len, 0.075, 0.06, bx, 0.6, sg * 3.42, a), '#c2a688');
        add(rail, box(len, 0.075, 0.055, bx, 0.6, sg * 3.415, -a), '#b49a7e');
      }
      add(rail, box(PIECE, 0.11, 0.17, x0 + 1.5, 1.09, sg * 3.42), '#e4cba8');
      add(rail, box(PIECE, 0.07, 0.07, x0 + 1.5, 0.21, sg * 3.42), '#b89c80');
    }
  }
  const woodM = (key: string, base: string, rough: number) => { const m = wood(key, base, { vc: true, rough, scale: 1.6 }); return m; };
  const bent = [
    new Bent(planks, woodM('br_plank', '#c2a488', 0.5)),
    new Bent(beams, woodM('br_beam', '#a88a70', 0.75)),
    new Bent(rail, woodM('br_rail', '#c9ab8c', 0.6)),
    new Bent(iron, mat('br_iron', { vc: true, rough: 0.5, metal: 0.5 })),
  ];
  for (const b of bent) root.add(b.mesh);
  // what stays on the piers: splintered beams and planks hanging over the water, a length of railing bent down
  const stubs: G[] = [];
  for (const sg of [-1, 1]) {
    for (let k = 0; k < 15; k++) {
      const z = -3.3 + k * 0.47, L = 0.5 + 1.9 * hash(k, sg + 40), a = 0.15 + 0.85 * hash(k, sg + 41) ** 2;
      stubs.push(box(L, k % 4 === 0 ? 0.28 : 0.09, k % 4 === 0 ? 0.2 : 0.3, sg * (36 - Math.cos(a) * L / 2), 4.95 - Math.sin(a) * L / 2, z, sg * a, 0, (hash(k, sg + 42) - 0.5) * 0.3));
    }
    for (const z of [-3.42, 3.42]) {
      const a = z > 0 ? 0.8 : 0.45;
      stubs.push(box(3.4, 0.13, 0.16, sg * (36 - Math.cos(a) * 1.7), 6.1 - Math.sin(a) * 1.7, z, sg * a));
      for (const d of [0.6, 1.7, 2.8]) stubs.push(box(0.13, 1.1, 0.13, sg * (36 - Math.cos(a) * d), 5.55 - Math.sin(a) * d, z, sg * a));
    }
  }
  const wreck = new THREE.Mesh(mergeGeometries(stubs.map(g => g.toNonIndexed()))!, wood('br_wreck', '#b09276', { rough: 0.7, scale: 1.6 }));
  wreck.castShadow = true; wreck.frustumCulled = false; root.add(wreck);
  return (s: State, pieces: THREE.Matrix4[] | null) => {
    for (const b of bent) b.update(s, pieces);
    wreck.visible = (s.brk ?? -1) > releaseAt(0);
  };
}

// ---------------------------------------------------------------- cables and hangers
/** a tube whose path is given anew every frame */
class Rope {
  mesh: THREE.Mesh; private pos: Float32Array; private nor: Float32Array;
  constructor(private n: number, private sides: number, m: THREE.Material, uvLen: number) {
    const cnt = (n + 1) * (sides + 1);
    this.pos = new Float32Array(cnt * 3); this.nor = new Float32Array(cnt * 3);
    const uv = new Float32Array(cnt * 2), ix: number[] = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= sides; j++) { uv[(i * (sides + 1) + j) * 2] = i / n * uvLen; uv[(i * (sides + 1) + j) * 2 + 1] = j / sides; }
    for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
  }
  set(pts: THREE.Vector3[], r: number, fray = 0) {
    const t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(1, 0, 0);
    for (let i = 0; i <= this.n; i++) {
      t.subVectors(pts[Math.min(this.n, i + 1)], pts[Math.max(0, i - 1)]).normalize();
      a.crossVectors(t, Math.abs(t.z) < 0.9 ? Z : X).normalize(); b.crossVectors(t, a);
      const rr = r * (1 - fray * clamp((i / this.n - 0.9) / 0.1) * 0.6);
      for (let j = 0; j <= this.sides; j++) {
        const th = j / this.sides * Math.PI * 2, cx = Math.cos(th), sx = Math.sin(th), o = (i * (this.sides + 1) + j) * 3;
        const nx = a.x * cx + b.x * sx, ny = a.y * cx + b.y * sx, nz = a.z * cx + b.z * sx;
        this.pos[o] = pts[i].x + nx * rr; this.pos[o + 1] = pts[i].y + ny * rr; this.pos[o + 2] = pts[i].z + nz * rr;
        this.nor[o] = nx; this.nor[o + 1] = ny; this.nor[o + 2] = nz;
      }
    }
    const g = this.mesh.geometry; g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  }
}

/** ropes' surface: strands of wire twisted together */
function wireTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d')!;
  g.fillStyle = '#8d8d9c'; g.fillRect(0, 0, 128, 64);
  for (let i = -8; i < 24; i++) { g.strokeStyle = i % 2 ? '#c4c4d2' : '#54545f'; g.lineWidth = 4; g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 64, 64); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(3, 1); t.anisotropy = 4;
  return t;
}

export const HANGERS = 47;                                   // x = -34.5 + 1.5 j, both sides
export const hangerX = (j: number) => -SPAN + 1.5 * (j + 1);
const N = 64;

export function cables(root: THREE.Group) {
  const wire = mat('br_cable', { map: wireTex(), color: '#a2a2b4', rough: 0.4, metal: 0.5 });
  const ironM = mat('br_clamp', { color: '#2e2d3a', rough: 0.5, metal: 0.6 });
  const strands = [1, 1, -1, -1].map((side, i) => ({ side: side as 1 | -1, half: (i % 2 ? 1 : -1) as 1 | -1, rope: new Rope(N, 7, wire, 30), pts: Array.from({ length: N + 1 }, () => new THREE.Vector3()) }));
  for (const st of strands) root.add(st.rope.mesh);
  const inst = (g: G, m: THREE.Material, n: number) => { const x = new THREE.InstancedMesh(g, m, n); x.frustumCulled = false; x.castShadow = true; root.add(x); return x; };
  const unit = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).translate(0, 0.5, 0);
  const hang = inst(unit, mat('br_hanger', { color: '#4a4a58', rough: 0.45, metal: 0.6 }), 200);
  const clamps = inst(new THREE.CylinderGeometry(0.12, 0.12, 0.13, 8).rotateZ(Math.PI / 2), ironM, 96);
  const eyes = inst(new THREE.BoxGeometry(0.11, 0.18, 0.09), ironM, 96);

  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), S = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
  const rod = (i: number, a: THREE.Vector3, b: THREE.Vector3, r: number) => { D.subVectors(b, a); const L = D.length(); q.setFromUnitVectors(Y, D.divideScalar(L || 1)); M.compose(a, q, S.set(r, L, r)); hang.setMatrixAt(i, M); };

  return (s: State, pieces: THREE.Matrix4[] | null) => {
    const c = clock(s), t = s.brk ?? -1;
    for (let k = 0; k < 4; k++) {
      const st = strands[k], { side, half } = st, tc = side === 1 ? t : t - 1.5;
      const go = tc <= 0 ? 0 : 1 - Math.exp(-tc * tc * 7) * (1 + 0.3 * tc), settle = smooth(go);
      // where the torn strand hangs: from its pylon down into the river
      const top: V3 = [half * SPAN, PYLON_Y, side * 3.9];
      const ctl: V3 = side === 1 ? [half * (half < 0 ? 30.6 : 29.8), 10.2 + half * 0.3, 4.8] : [half * (half < 0 ? 33.0 : 32.4), 6.6, -4.5];
      const end: V3 = side === 1 ? [half * (half < 0 ? 28.8 : 28.2), -1.4, 5.8] : [half * (half < 0 ? 31.8 : 31.0), -1.4, -5.6];
      const sw = cyc(c, 4, k * 0.23), sw2 = cyc(c, 2, k * 0.31 + 0.1);
      for (let i = 0; i <= N; i++) {
        const u = i / N, x = half * SPAN + (BREAK_X - half * SPAN) * u;
        const a = cableAt(x, side, s), P = st.pts[i].set(a[0], a[1], a[2]);
        // a small shiver in the wind while it holds
        P.z += Math.sin(u * Math.PI) * 0.015 * sw2 * (s.wind ?? 1);
        if (settle > 0) {
          const v = 1 - u, hx = v * v * top[0] + 2 * u * v * ctl[0] + u * u * end[0], hy = v * v * top[1] + 2 * u * v * ctl[1] + u * u * end[1], hz = v * v * top[2] + 2 * u * v * ctl[2] + u * u * end[2];
          const swy = Math.sin(u * 2.6) * (u < 0.9 ? 1 : 0.9);
          P.set(P.x + (hx + swy * 0.16 * sw - P.x) * settle, P.y + (hy + 0.05 * sw2 * u - P.y) * settle, P.z + (hz + swy * 0.3 * cyc(c, 4, k * 0.23 + 0.27) - P.z) * settle);
          if (tc > 0 && tc < 4) {          // the whip
            const w = Math.exp(-tc * 1.7) * u * u * Math.min(1, tc * 7);
            P.y += Math.sin(u * 8 - tc * 13) * 5.0 * w + 5.5 * w * Math.exp(-tc * 2); P.z += Math.cos(u * 6 - tc * 11) * 4.0 * w * side;
          }
        }
      }
      st.rope.set(st.pts, 0.1 + 0.095 * settle + (tc > 0 ? 0.05 * Math.exp(-tc) : 0), settle);
    }

    let n = 0, nc = 0, ne = 0;
    for (const side of [1, -1] as const) for (let j = 0; j < HANGERS; j++) {
      const x = hangerX(j), i = Math.min(PIECES - 1, Math.floor((x + SPAN) / PIECE)), tc = side === 1 ? t : t - 1.5;
      const half = x < BREAK_X ? -1 : 1, st = strands[(side === 1 ? 0 : 2) + (half < 0 ? 0 : 1)];
      const u = clamp((x - half * SPAN) / (BREAK_X - half * SPAN)), fi = u * N, i0 = Math.min(N - 1, Math.floor(fi));
      A.lerpVectors(st.pts[i0], st.pts[i0 + 1], fi - i0);
      const holds = t < 0 || (tc <= 0.02 && t < releaseAt(i) + 0.1);
      if (holds) {
        if (pieces) B.set(x - pieceX(i), 0, side * HALF_W).applyMatrix4(pieces[i]);
        else { const d = deckAt(x, side * HALF_W, s).p; B.set(d[0], d[1], d[2]); }
        rod(n++, B, A, 0.028);
        M.makeTranslation(B.x, B.y - 0.02, B.z); eyes.setMatrixAt(ne++, M);
      } else if (tc > 0 && hash(j, side + 5) > 0.55 && A.y > 0.4) {
        // a torn hanger dangling from the fallen cable
        const L = 1.2 + 3.4 * hash(j, side + 9), sw = cyc(c, 2, hash(j, 3)) * 0.16 + (hash(j, 17) - 0.5) * 0.5;
        B.set(A.x + sw * 0.5, A.y - L, A.z + cyc(c, 4, hash(j, 7)) * 0.2);
        rod(n++, B, A, 0.06);
      }
      if (tc <= 0 || (hash(j, side + 21) > 0.4 && A.y > 0.3)) {
        D.subVectors(st.pts[i0 + 1], st.pts[i0]).normalize(); q.setFromUnitVectors(X, D.x * half > 0 ? D.negate() : D);
        M.compose(A, q, S.set(1, 1, 1)); clamps.setMatrixAt(nc++, M);
      }
    }
    hang.count = n; clamps.count = nc; eyes.count = ne;
    for (const m of [hang, clamps, eyes]) m.instanceMatrix.needsUpdate = true;
  };
}
