// Visible cones of light in dusty air (spec.beams): headlights, shafts from above. Each is integrated along the view ray inside the cone, up to
// the solid depth, at half size, added into the soft pass's target. A Beam's `t` drifts the dust in it. r0 / r1 = radius at source and far end.
import * as THREE from 'three';
import type { Beam } from '../types';
import type { LayerCtx } from './layers';

const VERT = `uniform vec4 rect; varying vec2 vNdc; void main(){ vNdc = mix(rect.xy, rect.zw, position.xy * 0.5 + 0.5); gl_Position = vec4(vNdc, 0.0, 1.0); }`;
const FRAG = `precision highp float; varying vec2 vNdc;
uniform sampler2D tDep; uniform mat4 invVP; uniform vec3 eye, P, D, C; uniform float len, r0, r1, near, far, t; uniform vec3 fwdV;
float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  vec2 uv = vNdc * 0.5 + 0.5;
  vec4 w = invVP * vec4(vNdc, 1.0, 1.0); vec3 rd = normalize(w.xyz / w.w - eye);
  float zs = texture2D(tDep, uv).x * 2.0 - 1.0; zs = 2.0 * near * far / (far + near - zs * (far - near));
  float tmax = zs / max(dot(rd, fwdV), 0.05);
  // the stretch of the ray inside the cylinder of radius r1 around the axis, and between source and far end
  vec3 o = eye - P; float od = dot(o, D), dd = dot(rd, D); vec3 a = o - D * od, b = rd - D * dd;
  float A = dot(b, b), B = dot(a, b), c = dot(a, a) - r1 * r1 * 1.1;
  float h = B * B - A * c; if (h <= 0.0) discard; h = sqrt(h);
  float t0 = (-B - h) / max(A, 1e-6), t1 = (-B + h) / max(A, 1e-6);
  if (abs(dd) > 1e-5) { float u = -od / dd, v = (len - od) / dd; t0 = max(t0, min(u, v)); t1 = min(t1, max(u, v)); }
  else if (od < 0.0 || od > len) discard;
  t0 = max(t0, 0.15); t1 = min(t1, tmax); if (t1 <= t0) discard;
  float ds = (t1 - t0) / 12.0, j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float sum = 0.0;
  for (int i = 0; i < 12; i++) {
    float s = t0 + ds * (float(i) + j);
    vec3 q = eye + rd * s - P; float x = dot(q, D); float R = mix(r0, r1, x / len);
    float rad = length(q - D * x) / max(R, 0.01);
    float side = 1.0 - smoothstep(0.15, 1.0, rad);
    if (side <= 0.0) continue;
    float along = smoothstep(0.0, 0.07 * len, x) * (1.0 - smoothstep(0.45 * len, len, x)) * (0.55 + 0.9 / (1.0 + 7.0 * x / len));
    vec3 n = (q + P) * 2.4 + vec3(t * 0.25, -t * 0.12, t * 0.18);
    float dust = 0.62 + 0.55 * noise(n) + 0.3 * noise(n * 3.7);
    sum += side * side * along * dust * ds / (R + 0.12);
  }
  float g = 1.0 - exp(-sum * 0.75);
  gl_FragColor = vec4(C * g, 0.0);
}`;

export class Beams {
  group = new THREE.Group();
  private pool: THREE.Mesh[] = [];
  private tri = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); return g; })();

  private make(): THREE.Mesh {
    const v3 = () => ({ value: new THREE.Vector3() }), n = () => ({ value: 0 });
    const m = new THREE.Mesh(this.tri, new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      uniforms: { rect: { value: new THREE.Vector4() }, tDep: { value: null }, invVP: { value: new THREE.Matrix4() }, eye: v3(), P: v3(), D: v3(), C: v3(), fwdV: v3(), len: n(), r0: n(), r1: n(), near: n(), far: n(), t: n() },
    }));
    m.frustumCulled = false; m.renderOrder = 10; this.group.add(m); this.pool.push(m);
    return m;
  }

  /** returns how many beams are on the screen */
  update(list: Beam[], depth: THREE.Texture, _w: number, _h: number, ctx: LayerCtx): number {
    const cam = ctx.camera;
    let used = 0;
    const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), inv = vp.clone().invert();
    for (const b of list) {
      if (b.i <= 0 || b.len <= 0) continue;
      const P = new THREE.Vector3(...b.p), D = new THREE.Vector3(...b.dir).normalize(), r1 = Math.max(b.r1, b.r0, 0.02);
      // screen box of the cone: the two end squares; the whole screen if any corner is behind the lens
      const e1 = new THREE.Vector3(0, 1, 0).cross(D); if (e1.lengthSq() < 1e-6) e1.set(1, 0, 0); e1.normalize(); const e2 = D.clone().cross(e1);
      let x0 = 1, y0 = 1, x1 = -1, y1 = -1, behind = false;
      for (const [s, r] of [[0, r1], [b.len, r1]] as const) for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const v = P.clone().addScaledVector(D, s).addScaledVector(e1, i * r).addScaledVector(e2, j * r);
        if (v.clone().applyMatrix4(cam.matrixWorldInverse).z > -cam.near) { behind = true; continue; }
        v.applyMatrix4(vp); x0 = Math.min(x0, v.x); y0 = Math.min(y0, v.y); x1 = Math.max(x1, v.x); y1 = Math.max(y1, v.y);
      }
      if (behind) { x0 = y0 = -1; x1 = y1 = 1; }
      x0 = Math.max(-1, x0); y0 = Math.max(-1, y0); x1 = Math.min(1, x1); y1 = Math.min(1, y1);
      if (x1 <= x0 || y1 <= y0) continue;
      const m = this.pool[used] ?? this.make(); used++; m.visible = true;
      const u = (m.material as THREE.ShaderMaterial).uniforms, c = new THREE.Color(b.col).multiplyScalar(b.i);
      u.rect.value.set(x0, y0, x1, y1); u.tDep.value = depth; u.invVP.value.copy(inv); u.eye.value.copy(cam.position); u.P.value.copy(P); u.D.value.copy(D); u.C.value.set(c.r, c.g, c.b);
      cam.getWorldDirection(u.fwdV.value); u.len.value = b.len; u.r0.value = b.r0; u.r1.value = b.r1; u.near.value = cam.near; u.far.value = cam.far; u.t.value = b.t ?? ctx.t;
    }
    for (let i = used; i < this.pool.length; i++) this.pool[i].visible = false;
    return used;
  }
}
