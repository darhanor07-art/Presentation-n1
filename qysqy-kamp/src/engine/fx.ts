// Little effects as soft sprites; each is a pure function of its life u (0..1), size s and seed.
import * as THREE from 'three';
import { hash } from '../lib/geo';
import { canvasTex } from '../lib/tex';
import type { Fx } from '../types';

const dot = () => canvasTex('fx:dot', 64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const star = () => canvasTex('fx:star', 64, 64, g => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 14); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#ffffff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? 4 : 31; g.lineTo(32 + Math.cos(a) * d, 32 + Math.sin(a) * d); } g.fill();
});

export class FxLayer {
  group = new THREE.Group();
  private pool: THREE.Sprite[] = [];
  private n = 0;
  private put(x: number, y: number, z: number, size: number, col: string, op: number, kind: 'dot' | 'star' = 'dot', add = false, k = 1) {
    if (op <= 0.004 || size <= 0) return;
    let s = this.pool[this.n];
    if (!s) { s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, map: dot() })); s.renderOrder = 900; this.pool.push(s); this.group.add(s); }
    const m = s.material;
    m.map = kind === 'star' ? star() : dot(); m.color.set(col).multiplyScalar(k); m.opacity = Math.min(1, op);
    m.blending = add ? THREE.AdditiveBlending : THREE.NormalBlending;
    s.position.set(x, y, z); s.scale.setScalar(size); s.visible = true; this.n++;
  }
  update(list: Fx[]) {
    this.n = 0;
    for (const f of list) {
      const u = Math.min(1, Math.max(0, f.u)), s = f.s ?? 1, seed = f.seed ?? 1, [x, y, z] = f.pos, out = 1 - (1 - u) * (1 - u);
      if (u <= 0 || u >= 1) continue;
      const H = (i: number, k: number) => hash(i * 17 + k, seed);
      if (f.kind === 'puff') {
        for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + H(i, 1), r = (0.08 + 0.22 * out * (0.7 + 0.6 * H(i, 2))) * s; this.put(x + Math.cos(a) * r, y + (0.02 + 0.07 * out * H(i, 3)) * s, z + Math.sin(a) * r * 0.7, (0.05 + 0.09 * out) * s * (0.6 + H(i, 4) * 0.8), '#dcc4b0', 0.4 * (1 - u)); }
      } else if (f.kind === 'breath') {
        const d = new THREE.Vector3(...(f.dir ?? [0.5, -0.1, 0.4])).normalize();
        for (let i = 0; i < 11; i++) { const v = out * (0.1 + 0.26 * H(i, 1)) * s, j = 0.02 + 0.07 * u; this.put(x + d.x * v + (H(i, 2) - 0.5) * j * s, y + d.y * v + (H(i, 3) - 0.4) * j * s + 0.04 * u * u * s, z + d.z * v, (0.04 + 0.1 * out) * s * (0.6 + 0.8 * H(i, 4)), '#eef0ff', 0.3 * Math.sin(Math.min(1, u * 3) * Math.PI / 2) * (1 - u)); }
      } else if (f.kind === 'dust') {
        for (let i = 0; i < 26; i++) this.put(x + (H(i, 1) - 0.5) * s + Math.sin(u * 6 + i) * 0.03 * s, y + (H(i, 2) - 0.5) * 0.8 * s + u * 0.12 * s * (H(i, 4) - 0.3), z + (H(i, 3) - 0.5) * 0.6 * s, (0.006 + 0.012 * H(i, 5)) * s, '#ffe2b0', 0.8 * Math.sin(u * Math.PI), 'dot', true);
      } else if (f.kind === 'spark') {
        for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + H(i, 1) * 0.5, r = (0.05 + 0.2 * out * (0.6 + 0.8 * H(i, 2))) * s; this.put(x + Math.cos(a) * r, y + Math.sin(a) * r, z + (H(i, 3) - 0.5) * 0.05 * s, (0.035 + 0.06 * H(i, 4)) * s * Math.sin(Math.min(1, u * 1.15) * Math.PI), i % 3 ? '#ffd27a' : '#fff6dc', 1 - u * u, 'star', true, 2.2); }
      } else if (f.kind === 'snowburst') {
        const d = new THREE.Vector3(...(f.dir ?? [0, 0.3, 1])).normalize();
        for (let i = 0; i < 90; i++) { const sp = (0.25 + 1.3 * H(i, 1)) * s, v = out * sp; this.put(x + d.x * v + (H(i, 2) - 0.5) * (0.2 + u) * s, y + d.y * v + (H(i, 3) - 0.5) * (0.2 + u * 0.8) * s - u * u * 0.5 * s, z + d.z * v + (H(i, 4) - 0.5) * (0.2 + u * 0.7) * s, (0.012 + 0.035 * H(i, 5) * H(i, 6) + (i < 10 ? 0.09 : 0)) * s, '#eef2ff', (i < 10 ? 0.35 : 0.95) * (1 - u * u), 'dot', false, 1.15); }
      }
    }
    for (let i = this.n; i < this.pool.length; i++) this.pool[i].visible = false;
  }
}
