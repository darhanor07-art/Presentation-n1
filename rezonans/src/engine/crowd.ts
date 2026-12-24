// A crowd of small painted people: one atlas (the cells of src/people/crowd.ts), one instanced card. Every card turns to the lens, stands along
// `up` (a tilting deck), and is lit like the big cards, by the light that falls on the middle of the crowd. Drawn far to near, depth written where solid.
import * as THREE from 'three';
import { CARD, type CrowdMan, type Pal, type PersonSpec } from '../types';
import { HERO_SIZE, crowdLight, makeTexture, type LampAt } from './card';

export interface CrowdMod { CELLS: Record<string, Partial<PersonSpec>>; RES?: number }
const MAX = 700, COLS = 12;

const VERT = `attribute vec4 aCell; attribute vec3 aExtra; uniform float uPx; uniform vec2 uCell; varying vec2 vUv, vMin, vMax; varying vec3 vW; varying float vDim, vOff;
void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz; vUv = aCell.xy + vec2(aCell.z > 0.0 ? uv.x : 1.0 - uv.x, uv.y) * uCell; vMin = aCell.xy; vMax = aCell.xy + uCell;
  vDim = aExtra.x; float px = distance(w.xyz, cameraPosition) * uPx; vOff = clamp(2.3 * aExtra.y / px * 0.011, 1.0, 8.0) * px / aExtra.y; gl_Position = projectionMatrix * viewMatrix * w;
  if (aExtra.z > 0.0) { vec4 n = projectionMatrix * viewMatrix * vec4(w.xyz + normalize(cameraPosition - w.xyz) * aExtra.z, 1.0); gl_Position.z = n.z / n.w * gl_Position.w; } }`;     // front: depth only
const FRAG = `uniform sampler2D map; uniform vec3 uAmb, uL[3], uDir[3], uRim[3], uFog; uniform vec2 uRd[3], uTexel, uCell; uniform float uExpo, uFogNear, uFogFar;
varying vec2 vUv, vMin, vMax; varying vec3 vW; varying float vDim, vOff;
vec3 lin(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
float al(vec2 p, float l){ return textureLod(map, clamp(p, vMin, vMax), l).a; }
void main(){
  vec4 t = texture2D(map, vUv); float a = t.a;
  vec3 c = lin(clamp(t.rgb / max(a, 1e-4), 0.0, 1.0));
  vec2 d = uTexel * 12.0;
  float gx = al(vUv + vec2(d.x, 0.0), 3.0) - al(vUv - vec2(d.x, 0.0), 3.0), gy = al(vUv + vec2(0.0, d.y), 3.0) - al(vUv - vec2(0.0, d.y), 3.0);
  vec3 N = normalize(vec3(-gx * 1.6, -gy * 1.6, 1.0));                 // in the lens's own frame, like uDir
  vec3 E = uAmb;
  for (int i = 0; i < 3; i++) E += uL[i] * clamp((dot(N, uDir[i]) + 0.7) / 1.7, 0.0, 1.0);
  E = mix(vec3(dot(E, vec3(0.2126, 0.7152, 0.0722))), E, 0.7);
  vec3 col = c * E * vDim;
  float mx = max(col.r, max(col.g, col.b)); if (mx > 0.9) col *= (0.9 + 0.12 * (1.0 - exp(-(mx - 0.9) * 3.0))) / mx;
  vec3 rim = vec3(0.0); float ra = 0.0; float o1 = 1.0 - smoothstep(0.05, 0.95, a);
  if (o1 > 0.001) for (int i = 0; i < 3; i++) { float w = max(uRim[i].r, max(uRim[i].g, uRim[i].b)); if (w <= 0.0) continue; float cr = al(vUv - uRd[i] * vOff * uCell, 0.5) * o1; rim += uRim[i] * cr; ra = max(ra, cr * min(1.0, w)); }
  vec3 o = (col * a + rim * vDim) / uExpo; float A = a + ra * (1.0 - a);
  float f = uFogFar > 0.0 ? smoothstep(uFogNear, uFogFar, distance(vW, cameraPosition)) : 0.0;
  gl_FragColor = vec4(mix(o, uFog * A, f), A);
}`;
const DEPTHF = `uniform sampler2D map; varying vec2 vUv, vMin, vMax; varying vec3 vW; varying float vDim, vOff; void main(){ if (texture2D(map, vUv).a < 0.5) discard; gl_FragColor = vec4(0.0); }`;

export class CrowdLayer {
  group = new THREE.Group();
  private mesh: THREE.InstancedMesh | null = null; private depth!: THREE.InstancedMesh; private pools!: THREE.InstancedMesh;
  private cell!: THREE.InstancedBufferAttribute; private extra!: THREE.InstancedBufferAttribute;
  private u!: Record<string, THREE.IUniform>; private index = new Map<string, number>(); private rows = 1;
  private warned = new Set<string>();
  constructor(private mod: CrowdMod | null, private draw: ((s: Partial<PersonSpec>) => HTMLCanvasElement) | null, private pool: THREE.Material) {}

  private build() {
    const names = Object.keys(this.mod!.CELLS), res = this.mod!.RES ?? 0.75, cw = Math.round(CARD.W * res), ch = Math.round(CARD.H * res);
    this.rows = Math.ceil(names.length / COLS);
    const cv = document.createElement('canvas'); cv.width = cw * COLS; cv.height = ch * this.rows;
    const g = cv.getContext('2d')!; g.imageSmoothingQuality = 'high';
    names.forEach((n, i) => { this.index.set(n, i); g.drawImage(this.draw!({ ...this.mod!.CELLS[n], res: res * 2 }), (i % COLS) * cw, Math.floor(i / COLS) * ch, cw, ch); });
    const v = () => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    this.u = { map: { value: makeTexture(cv) }, uTexel: { value: new THREE.Vector2(1 / cv.width, 1 / cv.height) }, uCell: { value: new THREE.Vector2(1 / COLS, 1 / this.rows) }, uPx: { value: 0.001 },
      uAmb: { value: new THREE.Vector3() }, uL: { value: v() }, uDir: { value: v() }, uRim: { value: v() }, uRd: { value: [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()] },
      uFog: { value: new THREE.Vector3() }, uExpo: { value: 1 }, uFogNear: { value: 0 }, uFogFar: { value: 0 } };
    const geo = new THREE.PlaneGeometry(HERO_SIZE.W, HERO_SIZE.H).translate(0, HERO_SIZE.CY, 0);
    this.cell = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.extra = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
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
    const mid = new THREE.Vector3();
    for (const { m } of list) {
      let i = this.index.get(m.cell);
      if (i === undefined) { if (!this.warned.has(m.cell)) { this.warned.add(m.cell); console.warn(`crowd: no cell "${m.cell}"`); } i = 0; }
      const s = m.s ?? 1, yaw = m.yaw ?? Math.atan2(cp.x - m.pos[0], cp.z - m.pos[2]);
      up.set(...(m.up ?? [0, 1, 0]));
      // the card's up edge follows the ground's normal
      const along = up.x * Math.cos(yaw) - up.z * Math.sin(yaw), toward = up.x * Math.sin(yaw) + up.z * Math.cos(yaw);
      e.set(Math.asin(Math.max(-1, Math.min(1, toward))) * 0.6, yaw, -Math.asin(Math.max(-1, Math.min(1, along))) + (m.roll ?? 0));
      M.compose(P.set(...m.pos), q.setFromEuler(e), S.setScalar(s));
      this.mesh!.setMatrixAt(n, M);
      this.cell.setXYZW(n, (i % COLS) / COLS, 1 - (Math.floor(i / COLS) + 1) / this.rows, m.flip ? -1 : 1, 0);
      this.extra.setXYZ(n, m.dim ?? 1, s, m.front ?? 0);
      mid.add(P); n++;
      if (m.contact !== false) { qp.setFromUnitVectors(Y, up); M.compose(P.addScaledVector(up, 0.012), qp, S.set(0.74 * s, 1, 0.42 * s)); this.pools.setMatrixAt(np++, M); }
    }
    this.mesh!.count = this.depth.count = n; this.pools.count = np;
    this.depth.instanceMatrix.copy(this.mesh!.instanceMatrix as any);
    this.mesh!.instanceMatrix.needsUpdate = this.depth.instanceMatrix.needsUpdate = this.pools.instanceMatrix.needsUpdate = this.cell.needsUpdate = this.extra.needsUpdate = true;
    mid.multiplyScalar(1 / n); mid.y += 1;
    this.u.uPx.value = 2 * Math.tan(cam.fov * Math.PI / 360) / 1080;
    crowdLight(this.u, mid, cam, lamps, pal);
  }
}
