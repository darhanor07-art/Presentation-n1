// The white sheet (S22, and the flash-forward S1-S2): a Verlet cloth, 26 x 18 particles, 1.9 x 1.3 m, white cotton. A pure function of t:
// the last state is cached; if t goes backwards it is re-simulated from events.sheetLift (the sheet before that is the folded prop in M2's
// arms). Between sheetLift and sheetRelease its two top corners are pinned to M1's and M2's mittens (handWorld); after the release it falls,
// drapes over the body and settles by sheetSettled. Fixed dt 1/120, structural + shear + bend constraints, 10 iterations, a tiny wind.
import * as THREE from 'three';
import { EV, FPS, V3, BODY, KERB_H, ST_END, clamp, camAt } from './cues';
import { sheetCorners } from './cast';
import { ct } from './tex2';

// the held edge (the long side, 1.9 m) runs along the body: NV particles along it, NU rows outward (1.3 m deep)
export const NU = 18, NV = 26, LEN = 1.9, WID = 1.3;
const DU = WID / (NU - 1), DV = LEN / (NV - 1), DT = 1 / 120, ITER = 10;
const N = NU * NV, idx = (i: number, j: number) => i * NV + j;
const T0 = EV.sheetLift;
export const TILT = 0.4;   // the body card's tip toward the lens (rad), the cloth drapes over the same slope

// the body under the sheet: five ellipsoids along the card (head end z0 -> feet end z1); the card is tipped so the feet end is higher
export const bodyRise = (z: number) => (BODY.z0 - z) * Math.sin(TILT);
const COLL = Array.from({ length: 5 }, (_, k) => {
  const u = (k + 0.5) / 5, z = BODY.z0 + (BODY.z1 - BODY.z0) * u, hump = k === 0 ? 1.5 : k === 1 ? 1.9 : k === 2 ? 1.7 : k === 3 ? 1.4 : 1.2;
  return { c: [BODY.x, BODY.y + 0.03 + bodyRise(z) + 0.07 * hump, z] as V3, r: [0.36, 0.1 * hump + 0.02, 0.4] as V3 };
});

type Sim = { p: Float32Array; q: Float32Array; n: number };
let SIM: Sim | null = null;
let PINS: [V3, V3][] | null = null;   // the mittens' corners at every 30 fps frame from sheetLift to sheetRelease
const pins = () => {
  if (PINS) return PINS;
  PINS = [];
  for (let f = Math.floor(T0 * FPS) - 1; f <= Math.ceil(EV.sheetRelease * FPS) + 1; f++) { const t = f / FPS; PINS.push(sheetCorners(t, camAt(t).p)); }
  return PINS;
};
const pinAt = (tau: number): [V3, V3] => {
  const P = pins(), f0 = Math.floor(T0 * FPS) - 1, x = clamp(tau * FPS - f0, 0, P.length - 1.001), i = Math.floor(x), u = x - i;
  const a = P[i], b = P[i + 1];
  return [0, 1].map((k) => [0, 1, 2].map((c) => a[k][c] + (b[k][c] - a[k][c]) * u)) as [V3, V3];
};
const init = (): Sim => {
  const [c0, c1] = pinAt(T0), p = new Float32Array(N * 3), floor = KERB_H + 0.008;
  const drop = Math.max(0, Math.floor((c0[1] - floor) / DU));
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const s = j / (NV - 1), x0 = c0[0] + (c1[0] - c0[0]) * s, z = c0[2] + (c1[2] - c0[2]) * s, y0 = c0[1] + (c1[1] - c0[1]) * s;
    const hang = Math.min(i, drop);
    const y = Math.max(floor, y0 - hang * DU), x = x0 + Math.max(0, i - drop) * DU * 0.9;   // the rest lies on the ground behind the medics (+x)
    const k = idx(i, j) * 3; p[k] = x + (i > 0 ? 0.01 * Math.sin(j * 1.7 + i) : 0); p[k + 1] = y + (i > drop ? 0.002 * (i - drop) : 0); p[k + 2] = z;
  }
  return { p, q: p.slice(), n: 0 };
};
const sat = (a: number, b: number, x: number, y: number, z: number, p: Float32Array, q: Float32Array, rest: number, pa: boolean, pb: boolean) => {
  void x; void y; void z; void q;
  const ia = a * 3, ib = b * 3, dx = p[ib] - p[ia], dy = p[ib + 1] - p[ia + 1], dz = p[ib + 2] - p[ia + 2], d = Math.hypot(dx, dy, dz) || 1e-6;
  const diff = (d - rest) / d, wa = pa ? 0 : pb ? 1 : 0.5, wb = pb ? 0 : pa ? 1 : 0.5;
  p[ia] += dx * diff * wa; p[ia + 1] += dy * diff * wa; p[ia + 2] += dz * diff * wa;
  p[ib] -= dx * diff * wb; p[ib + 1] -= dy * diff * wb; p[ib + 2] -= dz * diff * wb;
};
const step = (s: Sim) => {
  const tau = T0 + s.n * DT, p = s.p, q = s.q, floor = KERB_H + 0.006;
  const pinned = tau < EV.sheetRelease, [c0, c1] = pinned ? pinAt(tau) : [[0, 0, 0], [0, 0, 0]] as [V3, V3];
  const wind = 0.35 * Math.sin(tau * 1.3) + 0.15 * Math.sin(tau * 3.1);
  for (let a = 0; a < N; a++) {
    const k = a * 3, vx = (p[k] - q[k]) * 0.992, vy = (p[k + 1] - q[k + 1]) * 0.992, vz = (p[k + 2] - q[k + 2]) * 0.992;
    q[k] = p[k]; q[k + 1] = p[k + 1]; q[k + 2] = p[k + 2];
    p[k] += vx + wind * 0.02 * DT; p[k + 1] += vy - 9.81 * DT * DT * 0.9; p[k + 2] += vz + wind * 0.03 * DT;
  }
  const pinA = (i: number, j: number) => i === 0 && pinned && (j === 0 || j === NV - 1);
  for (let it = 0; it < ITER; it++) {
    if (pinned) { for (const [j, c] of [[0, c0], [NV - 1, c1]] as [number, V3][]) { const k = idx(0, j) * 3; p[k] = c[0]; p[k + 1] = c[1]; p[k + 2] = c[2]; } }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
      const a = idx(i, j), pa = pinA(i, j);
      if (i + 1 < NU) sat(a, idx(i + 1, j), 0, 0, 0, p, q, DU, pa, pinA(i + 1, j));
      if (j + 1 < NV) sat(a, idx(i, j + 1), 0, 0, 0, p, q, DV, pa, pinA(i, j + 1));
      if (i + 1 < NU && j + 1 < NV) { sat(a, idx(i + 1, j + 1), 0, 0, 0, p, q, Math.hypot(DU, DV), pa, pinA(i + 1, j + 1)); sat(idx(i + 1, j), idx(i, j + 1), 0, 0, 0, p, q, Math.hypot(DU, DV), pinA(i + 1, j), pinA(i, j + 1)); }
      if (i + 2 < NU) sat(a, idx(i + 2, j), 0, 0, 0, p, q, 2 * DU, pa, pinA(i + 2, j));
      if (j + 2 < NV) sat(a, idx(i, j + 2), 0, 0, 0, p, q, 2 * DV, pa, pinA(i, j + 2));
    }
    // collisions: the ground (with friction) and the five body ellipsoids
    for (let a = 0; a < N; a++) {
      const k = a * 3;
      if (p[k + 1] < floor) { p[k + 1] = floor; q[k] += (p[k] - q[k]) * 0.35; q[k + 2] += (p[k + 2] - q[k + 2]) * 0.35; }
      for (const e of COLL) {
        const dx = (p[k] - e.c[0]) / e.r[0], dy = (p[k + 1] - e.c[1]) / e.r[1], dz = (p[k + 2] - e.c[2]) / e.r[2], d = Math.hypot(dx, dy, dz);
        if (d < 1 && d > 1e-6) { const f = 1.02 / d; p[k] = e.c[0] + dx * f * e.r[0]; p[k + 1] = e.c[1] + dy * f * e.r[1]; p[k + 2] = e.c[2] + dz * f * e.r[2]; q[k] += (p[k] - q[k]) * 0.3; q[k + 2] += (p[k + 2] - q[k + 2]) * 0.3; }
      }
    }
  }
  s.n++;
};
// the cloth's particle positions at time t (flat x,y,z); in the flash-forward shots it is the settled state at ST_END
export const sheetState = (t: number): Float32Array => {
  const tt = Math.min(t, ST_END), n = Math.max(0, Math.floor((tt - T0) / DT));
  if (!SIM || SIM.n > n) SIM = init();
  while (SIM.n < n) step(SIM);
  return SIM.p;
};
export const sheetVisible = (t: number) => t >= T0;

let MESH: THREE.Mesh | null = null;
export const sheetMesh = (): THREE.Mesh => {
  if (MESH) return MESH;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  const uv = new Float32Array(N * 2); for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { uv[idx(i, j) * 2] = j / (NV - 1) * 1.9; uv[idx(i, j) * 2 + 1] = i / (NU - 1) * 1.3; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const ind: number[] = [];
  for (let i = 0; i + 1 < NU; i++) for (let j = 0; j + 1 < NV; j++) { const a = idx(i, j), b = idx(i + 1, j), c = idx(i + 1, j + 1), d = idx(i, j + 1); ind.push(a, b, c, a, c, d); }
  g.setIndex(ind);
  const tex = ct('sheet_weave', 256, 256, (c) => {
    c.fillStyle = '#EFEEE8'; c.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 256; k += 2) { c.fillStyle = k % 4 ? 'rgba(180,176,166,0.10)' : 'rgba(255,255,255,0.12)'; c.fillRect(k, 0, 1, 256); c.fillRect(0, k, 256, 1); }
    for (let k = 0; k < 260; k++) { c.fillStyle = `rgba(150,146,136,${0.03 + ((k * 37) % 7) / 120})`; c.fillRect((k * 53) % 256, (k * 91) % 256, 18 + (k % 23), 2); }
  }, { repeat: [3, 4] });
  const m = new THREE.MeshStandardMaterial({ map: tex, color: '#F4F2EA', emissive: '#3A4268', emissiveIntensity: 0.55, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  m.name = 'sheet';
  MESH = new THREE.Mesh(g, m); MESH.castShadow = true; MESH.receiveShadow = true; MESH.frustumCulled = false; MESH.userData.auditSkip = false;
  return MESH;
};
export const updateSheet = (t: number) => {
  const m = sheetMesh(); m.visible = sheetVisible(t);
  if (!m.visible) return m;
  const p = sheetState(t), pos = m.geometry.attributes.position as THREE.BufferAttribute;
  pos.array.set(p); pos.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere();
  return m;
};
