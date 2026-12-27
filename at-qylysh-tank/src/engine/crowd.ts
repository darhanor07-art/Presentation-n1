// A crowd of small painted people: one atlas (the cells of src/people/crowd.ts), one instanced card. Every card turns to the lens, stands along
// `up` (a slope), and is lit like the big cards, by the light that falls on the middle of the crowd. Drawn far to near in one call, depth written
// where solid. Cells are painted when first asked for; the atlas has a second page (one more sampler) if the first would pass 8192 px.
import * as THREE from 'three';
import { CARD, type CrowdMan, type Pal, type PersonSpec } from '../types';
import { HERO_SIZE, crowdLight, makeTexture, type LampAt } from './card';

export interface CrowdMod { CELLS: Record<string, Partial<PersonSpec>>; RES?: number }
const MAX = 1400, SIDE = 8192;

const VERT = `attribute vec4 aCell, aExtra; uniform float uPx; uniform vec2 uCell; varying vec2 vUv, vMin, vMax; varying vec3 vW; varying float vDim, vOff, vLit, vPage;
void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz; vUv = aCell.xy + vec2(aCell.z > 0.0 ? uv.x : 1.0 - uv.x, uv.y) * uCell; vMin = aCell.xy; vMax = aCell.xy + uCell;
  vDim = aExtra.x; vLit = aExtra.w; vPage = aCell.w; float px = distance(w.xyz, cameraPosition) * uPx; vOff = clamp(2.3 * aExtra.y / px * 0.011, 1.0, 8.0) * px / aExtra.y; gl_Position = projectionMatrix * viewMatrix * w;
  if (aExtra.z > 0.0) { vec4 n = projectionMatrix * viewMatrix * vec4(w.xyz + normalize(cameraPosition - w.xyz) * aExtra.z, 1.0); gl_Position.z = n.z / n.w * gl_Position.w; } }`;     // front: depth only
const PAGES = `uniform sampler2D map, map2; varying float vPage;
vec4 at(vec2 p){ return vPage < 0.5 ? texture2D(map, p) : texture2D(map2, p); }`;
const FRAG = `${PAGES} uniform vec3 uSil, uAmb, uL[3], uDir[3], uRim[3], uFog; uniform vec2 uRd[3], uTexel, uCell; uniform float uExpo, uFogNear, uFogFar;
varying vec2 vUv, vMin, vMax; varying vec3 vW; varying float vDim, vOff, vLit;
vec3 lin(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
float al(vec2 p, float l){ p = clamp(p, vMin, vMax); return (vPage < 0.5 ? textureLod(map, p, l) : textureLod(map2, p, l)).a; }
void main(){
  vec4 t = at(vUv); float a = t.a;
  vec3 c = lin(clamp(t.rgb / max(a, 1e-4), 0.0, 1.0));
  vec2 d = uTexel * 12.0;
  float gx = al(vUv + vec2(d.x, 0.0), 3.0) - al(vUv - vec2(d.x, 0.0), 3.0), gy = al(vUv + vec2(0.0, d.y), 3.0) - al(vUv - vec2(0.0, d.y), 3.0);
  vec3 N = normalize(vec3(-gx * 1.6, -gy * 1.6, 1.0));                 // in the lens's own frame, like uDir
  vec3 E = uAmb;
  for (int i = 0; i < 3; i++) E += uL[i] * clamp((dot(N, uDir[i]) + 0.7) / 1.7, 0.0, 1.0);
  E = mix(vec3(dot(E, vec3(0.2126, 0.7152, 0.0722))), E, 0.7);
  vec3 col = mix(uSil * (0.5 + 0.5 * dot(c, vec3(0.2126, 0.7152, 0.0722))), c * E, vLit) * vDim;     // lit 0: a blue silhouette
  float mx = max(col.r, max(col.g, col.b)); if (mx > 0.9) col *= (0.9 + 0.12 * (1.0 - exp(-(mx - 0.9) * 3.0))) / mx;
  vec3 rim = vec3(0.0); float ra = 0.0; float o1 = 1.0 - smoothstep(0.05, 0.95, a);
  if (o1 > 0.001) for (int i = 0; i < 3; i++) { float w = max(uRim[i].r, max(uRim[i].g, uRim[i].b)); if (w <= 0.0) continue; float cr = al(vUv - uRd[i] * vOff * uCell, 0.5) * o1; rim += uRim[i] * cr; ra = max(ra, cr * min(1.0, w)); }
  vec3 o = (col * a + rim * vDim * (0.2 + 0.8 * vLit)) / uExpo; float A = a + ra * (1.0 - a);
  float f = uFogFar > 0.0 ? smoothstep(uFogNear, uFogFar, distance(vW, cameraPosition)) : 0.0;
  gl_FragColor = vec4(mix(o, uFog * A, f), A);
}`;
const DEPTHF = `${PAGES} varying vec2 vUv, vMin, vMax; varying vec3 vW; varying float vDim, vOff, vLit; void main(){ if (at(vUv).a < 0.5) discard; gl_FragColor = vec4(0.0); }`;

export class CrowdLayer {
  group = new THREE.Group();
  private mesh: THREE.InstancedMesh | null = null; private depth!: THREE.InstancedMesh; private pools!: THREE.InstancedMesh;
  private cell!: THREE.InstancedBufferAttribute; private extra!: THREE.InstancedBufferAttribute;
  private u!: Record<string, THREE.IUniform>; private index = new Map<string, number>(); private rows = 1;
  private warned = new Set<string>();
  constructor(private mod: CrowdMod | null, private draw: ((s: Partial<PersonSpec>) => HTMLCanvasElement) | null, private pool: THREE.Material) {}

  private cols = 1; private per = 1; private cw = 1; private ch = 1; private res = 1;
  private pages: { g: CanvasRenderingContext2D; t: THREE.Texture }[] = [];
  private painted = new Set<number>();
  /** paints the cell on first use; true = its page has to be uploaded again */
  private paint(name: string, i: number): boolean {
    if (this.painted.has(i)) return false;
    this.painted.add(i);
    const k = i % this.per;
    this.pages[Math.floor(i / this.per)].g.drawImage(this.draw!({ ...this.mod!.CELLS[name], res: this.res * 2 }), (k % this.cols) * this.cw, Math.floor(k / this.cols) * this.ch, this.cw, this.ch);
    return true;
  }
  private build() {
    const names = Object.keys(this.mod!.CELLS), n = names.length;
    let res = this.mod!.RES ?? 0.75;
    for (;;) {                                  // at most two pages
      this.cw = Math.round(CARD.W * res); this.ch = Math.round(CARD.H * res);
      this.cols = Math.max(1, Math.min(Math.floor(SIDE / this.cw), Math.ceil(Math.sqrt(n * this.ch / this.cw))));
      const rows = Math.min(Math.floor(SIDE / this.ch), Math.ceil(n / this.cols));
      this.rows = rows; this.per = this.cols * rows;
      if (n <= this.per * 2) break;
      res *= 0.9;
    }
    this.res = res;
    names.forEach((nm, i) => this.index.set(nm, i));
    for (let p = 0; p * this.per < n; p++) {
      const cv = document.createElement('canvas'); cv.width = this.cw * this.cols; cv.height = this.ch * this.rows;
      const g = cv.getContext('2d')!; g.imageSmoothingQuality = 'high';
      this.pages.push({ g, t: makeTexture(cv) });
    }
    const cv = this.pages[0].g.canvas;
    const v = () => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    this.u = { map: { value: this.pages[0].t }, map2: { value: (this.pages[1] ?? this.pages[0]).t }, uSil: { value: new THREE.Vector3() }, uTexel: { value: new THREE.Vector2(1 / cv.width, 1 / cv.height) }, uCell: { value: new THREE.Vector2(1 / this.cols, 1 / this.rows) }, uPx: { value: 0.001 },
      uAmb: { value: new THREE.Vector3() }, uL: { value: v() }, uDir: { value: v() }, uRim: { value: v() }, uRd: { value: [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()] },
      uFog: { value: new THREE.Vector3() }, uExpo: { value: 1 }, uFogNear: { value: 0 }, uFogFar: { value: 0 } };
    const geo = new THREE.PlaneGeometry(HERO_SIZE.W, HERO_SIZE.H).translate(0, HERO_SIZE.CY, 0);
    this.cell = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.extra = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    geo.setAttribute('aCell', this.cell); geo.setAttribute('aExtra', this.extra);
    const mk = (m: THREE.Material, order: number) => { const x = new THREE.InstancedMesh(geo, m, MAX); x.frustumCulled = false; x.renderOrder = order; this.group.add(x); return x; };
    this.mesh = mk(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }), 90);
    this.depth = mk(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: DEPTHF, uniforms: this.u, transparent: true, colorWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), 91);
    this.pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.pool, MAX); this.pools.frustumCulled = false; this.pools.renderOrder = -1; this.group.add(this.pools);
  }

  update(men: CrowdMan[], cam: THREE.PerspectiveCamera, lamps: LampAt[], pal: Pal) {
    this.group.visible = men.length > 0;
    if (!men.length) return;
    if (!this.mod || !this.draw) { this.group.visible = false; return; }
    if (!this.mesh) this.build();
    const cp = cam.position, list = men.map(m => ({ m, d: (m.pos[0] - cp.x) ** 2 + (m.pos[1] + 0.9 - cp.y) ** 2 + (m.pos[2] - cp.z) ** 2 })).sort((a, b) => b.d - a.d).slice(-MAX);
    const M = new THREE.Matrix4(), e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), qp = new THREE.Quaternion();
    let n = 0, np = 0;
    const mid = new THREE.Vector3(), dirty = new Set<number>();
    for (const { m } of list) {
      let i = this.index.get(m.cell);
      if (i === undefined) { if (!this.warned.has(m.cell)) { this.warned.add(m.cell); console.warn(`crowd: no cell "${m.cell}"`); } continue; }
      const s = m.s ?? 1, yaw = m.yaw ?? Math.atan2(cp.x - m.pos[0], cp.z - m.pos[2]);
      up.set(...(m.up ?? [0, 1, 0]));
      // the card's up edge follows the ground's normal
      const along = up.x * Math.cos(yaw) - up.z * Math.sin(yaw), toward = up.x * Math.sin(yaw) + up.z * Math.cos(yaw);
      e.set(Math.asin(Math.max(-1, Math.min(1, toward))) * 0.6, yaw, -Math.asin(Math.max(-1, Math.min(1, along))) + (m.roll ?? 0));
      M.compose(P.set(...m.pos), q.setFromEuler(e), S.setScalar(s));
      this.mesh!.setMatrixAt(n, M);
      if (this.paint(m.cell, i)) dirty.add(Math.floor(i / this.per));
      const k = i % this.per;
      this.cell.setXYZW(n, (k % this.cols) / this.cols, 1 - (Math.floor(k / this.cols) + 1) / this.rows, m.flip ? -1 : 1, Math.floor(i / this.per));
      this.extra.setXYZW(n, m.dim ?? 1, s, m.front ?? 0, m.lit ?? 1);
      mid.add(P); n++;
      if (m.contact !== false) { qp.setFromUnitVectors(Y, up); M.compose(P.addScaledVector(up, 0.012), qp, S.set(0.74 * s, 1, 0.42 * s)); this.pools.setMatrixAt(np++, M); }
    }
    this.mesh!.count = this.depth.count = n; this.pools.count = np;
    this.depth.instanceMatrix.copy(this.mesh!.instanceMatrix as any);
    this.mesh!.instanceMatrix.needsUpdate = this.depth.instanceMatrix.needsUpdate = this.pools.instanceMatrix.needsUpdate = this.cell.needsUpdate = this.extra.needsUpdate = true;
    for (const p of dirty) this.pages[p].t.needsUpdate = true;
    if (!n) { this.group.visible = false; return; }
    mid.multiplyScalar(1 / n); mid.y += 1;
    this.u.uPx.value = 2 * Math.tan(cam.fov * Math.PI / 360) / 1080;
    crowdLight(this.u, mid, cam, lamps, pal);
    const a = new THREE.Color(pal.amb); this.u.uSil.value.set(a.r * 0.35, a.g * 0.45, a.b).multiplyScalar(pal.ambI * 0.7);
  }
}
