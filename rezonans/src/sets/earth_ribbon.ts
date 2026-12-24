// Light drawn on and over the planet: one growing buffer of ribbons per material, rewritten on every frame (a pure function of the state).
// A ribbon with tangents turns its width toward the lens (waves standing over the ground); without them it lies flat on the sphere (rings, dots).
import * as THREE from 'three';
import { add, cross, mul, norm, sub } from './earth_geo';
import type { V3 } from '../types';

export type RGBA = [number, number, number, number];
export const col = (hex: string, a = 1, k = 1): RGBA => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k, a]; };

export class Ribbons {
  mesh: THREE.Mesh;
  private pos: Float32Array; private tan: Float32Array; private side: Float32Array; private wid: Float32Array; private rgba: Float32Array; private idx: Uint32Array;
  private nv = 0; private ni = 0;
  private geo = new THREE.BufferGeometry();
  constructor(max: number, o: { additive?: boolean; soft?: number; order: number; fade?: boolean }) {
    this.pos = new Float32Array(max * 3); this.tan = new Float32Array(max * 3); this.side = new Float32Array(max); this.wid = new Float32Array(max);
    this.rgba = new Float32Array(max * 4); this.idx = new Uint32Array(max * 3);
    const at = (name: string, a: Float32Array, n: number) => this.geo.setAttribute(name, new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage));
    at('position', this.pos, 3); at('aTan', this.tan, 3); at('aSide', this.side, 1); at('aW', this.wid, 1); at('aCol', this.rgba, 4);
    this.geo.setIndex(new THREE.BufferAttribute(this.idx, 1).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uSoft: { value: o.soft ?? 0.55 }, uFade: { value: o.fade === false ? 0 : 1 } },
      vertexShader: `attribute vec3 aTan; attribute float aSide, aW; attribute vec4 aCol; varying float vSide, vFade; varying vec4 vCol; varying vec2 vQ; uniform float uFade;
        void main(){ vec3 p = position; vec3 view = cameraPosition - p;
          vQ = vec2(0.0);
          if (aW > 0.0 && dot(aTan, aTan) > 0.0) p += normalize(cross(aTan, view)) * aSide * aW * 0.5;
          vSide = aSide; vCol = aCol; vFade = mix(1.0, smoothstep(0.02, 0.3, dot(normalize(position), normalize(view))), uFade);
          vec4 mv = viewMatrix * vec4(p, 1.0);
          if (aW < 0.0) { vQ = aTan.xy; mv.xy -= aTan.xy * aW; }
          gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vSide, vFade; varying vec4 vCol; varying vec2 vQ; uniform float uSoft;
        void main(){ float a = vCol.a * vFade * (1.0 - smoothstep(1.0 - uSoft, 1.0, abs(vSide))); a *= pow(max(0.0, 1.0 - length(vQ)), 2.0); if (a < 0.0002) discard; gl_FragColor = vec4(vCol.rgb, a); }`,
    });
    this.mesh = new THREE.Mesh(this.geo, m);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = o.order; this.mesh.castShadow = this.mesh.receiveShadow = false;
  }
  private vert(p: V3, t: V3, side: number, w: number, c: RGBA) {
    const i = this.nv++;
    this.pos.set(p, i * 3); this.tan.set(t, i * 3); this.side[i] = side; this.wid[i] = w; this.rgba.set(c, i * 4);
    return i;
  }
  private quad(a: number, b: number, c: number, d: number) { this.idx.set([a, b, c, b, d, c], this.ni); this.ni += 6; }
  begin() { this.nv = 0; this.ni = 0; }
  /** a camera-facing ribbon along the points; width and colour per point */
  line(pts: V3[], w: (i: number) => number, c: (i: number) => RGBA) {
    if (this.nv + pts.length * 2 > this.side.length) return;
    let pa = -1, pb = -1;
    for (let i = 0; i < pts.length; i++) {
      const t = norm(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])), k = c(i), ww = w(i);
      const a = this.vert(pts[i], t, -1, ww, k), b = this.vert(pts[i], t, 1, ww, k);
      if (i) this.quad(pa, pb, a, b);
      pa = a; pb = b;
    }
  }
  /** a soft round glow that always faces the lens */
  puff(p: V3, radius: number, c: RGBA) {
    if (this.nv + 4 > this.side.length || radius <= 0 || c[3] <= 0) return;
    const [a, b, d, e] = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => this.vert(p, [x, y, 0], 0, -radius, c));
    this.quad(a, b, d, e);
  }
  /** a sheet between two lines of points: the colour of `top` above, of `bot` below */
  sheet(lo: V3[], hi: V3[], bot: (i: number) => RGBA, top: (i: number) => RGBA) {
    if (this.nv + lo.length * 2 > this.side.length) return;
    let pa = -1, pb = -1;
    for (let i = 0; i < lo.length; i++) {
      const a = this.vert(lo[i], [0, 0, 0], 0, 0, bot(i)), b = this.vert(hi[i], [0, 0, 0], 0, 0, top(i));
      if (i) this.quad(pa, pb, a, b);
      pa = a; pb = b;
    }
  }
  /** a ring lying on the sphere: centre direction n, angular radius rho, width w (world units), at radius r */
  ring(n: V3, rho: number, w: number, r: number, c: RGBA, seg = 64) {
    if (this.nv + (seg + 1) * 2 > this.side.length) return;
    const e1 = norm(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n)), e2 = cross(n, e1), h = w / r / 2;
    let pa = -1, pb = -1;
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, d = add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a)));
      const at = (q: number) => mul(add(mul(n, Math.cos(q)), mul(d, Math.sin(q))), r);
      const x = this.vert(at(Math.max(0, rho - h)), [0, 0, 0], -1, 0, c), y = this.vert(at(rho + h), [0, 0, 0], 1, 0, c);
      if (i) this.quad(pa, pb, x, y);
      pa = x; pb = y;
    }
  }
  /** a round dot lying on the sphere */
  dot(n: V3, radius: number, r: number, c: RGBA, edge: RGBA = c, seg = 28) {
    if (this.nv + seg + 2 > this.side.length) return;
    const e1 = norm(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n)), e2 = cross(n, e1), rho = radius / r;
    const mid = this.vert(mul(n, r), [0, 0, 0], 0, 0, c);
    let prev = -1;
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, d = add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a)));
      const v = this.vert(mul(add(mul(n, Math.cos(rho)), mul(d, Math.sin(rho))), r), [0, 0, 0], 1, 0, edge);
      if (i) { this.idx.set([mid, prev, v], this.ni); this.ni += 3; }
      prev = v;
    }
  }
  end() {
    for (const k in this.geo.attributes) (this.geo.attributes[k] as THREE.BufferAttribute).needsUpdate = true;
    this.geo.index!.needsUpdate = true;
    this.geo.setDrawRange(0, this.ni);
    this.mesh.visible = this.ni > 0;
  }
}
