// Small shared kit for the room and bath sets: merge-by-material bins, parametric surfaces, glows and soft decals.
import * as THREE from 'three';
import * as geo from '../lib/geo';
import { canvasTex, mat, chrome } from '../lib/tex';
import type { V3 } from '../types';

type G = THREE.BufferGeometry;

/** collects static geometry per material; build() makes one mesh per material */
export class Bin {
  private m = new Map<THREE.Material, { parts: (G | [G, string])[]; cast: boolean; receive: boolean }>();
  add(mat_: THREE.Material, g: G, colour?: string, o: { cast?: boolean; receive?: boolean } = {}) {
    let e = this.m.get(mat_);
    if (!e) { e = { parts: [], cast: o.cast ?? true, receive: o.receive ?? true }; this.m.set(mat_, e); }
    e.parts.push(colour ? [g, colour] : g);
    return g;
  }
  build(root: THREE.Group) {
    for (const [material, e] of this.m) {
      const out = geo.mesh(geo.merge(e.parts), material, { cast: e.cast, receive: e.receive });
      out.matrixAutoUpdate = false; out.updateMatrix(); root.add(out);
    }
    this.m.clear();
  }
}

/** vertex-coloured workhorse materials */
export const M = {
  matte: () => mat('rk:matte', { vc: true, rough: 0.85 }),
  satin: () => mat('rk:satin', { vc: true, rough: 0.45 }),
  gloss: () => mat('rk:gloss', { vc: true, rough: 0.18 }),
  cloth: () => mat('rk:cloth', { vc: true, rough: 0.95, side: THREE.DoubleSide }),
  metal: () => chrome('rk:metal', { vc: true, color: '#ffffff', rough: 0.28 }),
};

/** a surface from a function of (u, v) in 0..1; uv = (u * su, v * sv). Normal points along dP/du x dP/dv. */
export function surf(nu: number, nv: number, f: (u: number, v: number) => V3, su = 1, sv = 1): G {
  const pos: number[] = [], uv: number[] = [], ix: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; pos.push(...f(u, v)); uv.push(u * su, v * sv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix); g.computeVertexNormals();
  return g;
}

/** rounded box placed at x,y,z with a turn about y (and optional tilt about z) */
export function rb(w: number, h: number, d: number, x: number, y: number, z: number, r = 0.008, ry = 0, rz = 0): G {
  const g = geo.rbox(w, h, d, r, 2);
  return geo.at(g, x, y, z, 0, ry, rz);
}
export function sph(r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, seg = 10): G {
  const g = new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.7 | 0));
  g.scale(sx, sy, sz); g.translate(x, y, z); return g;
}
/** cylinder between two points */
export function rod(a: V3, b: V3, r: number, seg = 8, r1 = r): G {
  const va = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(va), len = d.length();
  const g = geo.cyl(r, r1, len, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate(a[0], a[1], a[2]); return g;
}

/** an unlit additive patch of light (decal): texture painted white on black */
export function lightMat(key: string, color: string, strength: number, draw: (g: CanvasRenderingContext2D) => void, w = 256, h = 256): THREE.MeshStandardMaterial {
  const map = canvasTex(key + ':l', w, h, g => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); draw(g); });
  const m = mat(key, { color: '#000000', emissive: color, emiMap: map, emi: strength, rough: 1, transparent: true });
  m.blending = THREE.AdditiveBlending; m.depthWrite = false;
  return m;
}
export function radial(g: CanvasRenderingContext2D, x: number, y: number, r: number, a = 1) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.45, `rgba(255,255,255,${a * 0.45})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}
/** frost feathers growing from the corners of a pane (alpha texture) */
export function frostMat(key: string): THREE.MeshStandardMaterial {
  const map = canvasTex(key + ':map', 256, 256, (g, rnd) => {
    for (const [cx, cy] of [[0, 256], [256, 256], [0, 0], [256, 0]]) {
      const big = cy > 0 ? 1 : 0.55;
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, 95 * big);
      gr.addColorStop(0, 'rgba(225,236,255,0.85)'); gr.addColorStop(1, 'rgba(225,236,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      const a0 = Math.atan2(128 - cy, 128 - cx);
      for (let i = 0; i < 26; i++) {
        let x = cx, y = cy; const a = a0 + (rnd() - 0.5) * 1.7, L = (30 + rnd() * 75) * big;
        g.strokeStyle = 'rgba(235,244,255,0.55)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 6; s++) {
          x += Math.cos(a) * L / 6; y += Math.sin(a) * L / 6; g.lineTo(x, y);
          for (const d of [-1, 1]) { g.lineTo(x + Math.cos(a + d) * L / 14, y + Math.sin(a + d) * L / 14); g.moveTo(x, y); }
        }
        g.stroke();
      }
    }
  });
  return mat(key, { map, transparent: true, opacity: 0.9, rough: 0.6, emissive: '#2c3a66', emi: 0.5 });
}
/** falling snow: a few layers of small flakes in a box; move(t) sets their fall (pure) */
export function snowLayers(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, n: number, material: THREE.Material) {
  const group = new THREE.Group(), H = y1 - y0, layers: { m: THREE.Mesh; v: number; ph: number }[] = [];
  for (let k = 0; k < 3; k++) {
    const rnd = geo.rng(31 + k), parts: G[] = [];
    for (let i = 0; i < n; i++) {
      const r = 0.006 + rnd() * 0.008, x = x0 + rnd() * (x1 - x0), y = rnd() * H, z = z0 + (k + rnd()) / 3 * (z1 - z0);
      for (const dy of [0, H]) { const g = new THREE.OctahedronGeometry(r, 1); g.translate(x, y0 + y + dy - H, z); parts.push(g); }
    }
    const m = geo.mesh(geo.merge(parts), material, { cast: false, receive: false });
    group.add(m); layers.push({ m, v: 0.16 + k * 0.09, ph: k * 0.37 });
  }
  return { group, move(t: number) { for (const l of layers) { l.m.position.y = H - ((t * l.v + l.ph) % H); l.m.position.x = Math.sin(t * 0.7 + l.ph * 9) * 0.025; } } };
}
/** a pot plant: leaves as bent blades from a few stems */
export function leaf(x: number, y: number, z: number, len: number, wid: number, yaw: number, lift: number, droop: number): G {
  const g = surf(4, 8, (u, v) => {
    const s = (u - 0.5) * 2, w = wid * Math.sin(Math.PI * Math.min(0.97, v * 0.9 + 0.05));
    const r = v * len * Math.cos(lift), h = v * len * Math.sin(lift) - droop * v * v * len;
    return [s * w, h + Math.abs(s) * w * 0.35, r];
  });
  return geo.at(g, x, y, z, 0, yaw, 0);
}
