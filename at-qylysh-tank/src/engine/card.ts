// The hero: a painted canvas on a card in the lit world. The card turns to the lens, is lit as a whole by the lamps (a soft pillow normal
// from its own blurred silhouette), gets a crescent of each lamp's colour just outside its ink line, casts a real shadow with a twin that
// faces the shadow lamp, and writes depth where it is solid.
import * as THREE from 'three';
import { CARD, type Actor, type Pal } from '../types';

export interface LampAt { pos: THREE.Vector3; col: THREE.Color; i: number; dir: THREE.Vector3 | null; cosA: number; cosB: number; rim: number; shadow: boolean }

// uFront: depth only, as if that much nearer the lens (same place and size on the screen)
const VERT = `uniform float uFront; varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
  if (uFront != 0.0) { vec4 n = projectionMatrix * viewMatrix * vec4(w.xyz + normalize(cameraPosition - w.xyz) * uFront, 1.0); gl_Position.z = n.z / n.w * gl_Position.w; } }`;
const FRAG = `
uniform sampler2D map; uniform vec3 uAmb, uL[3], uDir[3], uRim[3], uN, uR, uU, uFog; uniform vec2 uOff[3], uTexel; uniform float uDim, uOp, uBulge, uExpo, uFogNear, uFogFar, uGray; uniform vec4 uTint;
varying vec2 vUv; varying vec3 vW;
vec3 lin(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
void main(){
  vec4 t = texture2D(map, vUv); float a = t.a;
  vec3 c = lin(clamp(t.rgb / max(a, 1e-4), 0.0, 1.0));
  vec2 d = uTexel * 28.0;
  float gx = textureLod(map, vUv + vec2(d.x, 0.0), 4.5).a - textureLod(map, vUv - vec2(d.x, 0.0), 4.5).a;
  float gy = textureLod(map, vUv + vec2(0.0, d.y), 4.5).a - textureLod(map, vUv - vec2(0.0, d.y), 4.5).a;
  vec3 N = normalize(uN - (uR * gx + uU * gy) * uBulge);
  vec3 E = uAmb;
  for (int i = 0; i < 3; i++) E += uL[i] * clamp((dot(N, uDir[i]) + 0.7) / 1.7, 0.0, 1.0);
  E = mix(vec3(dot(E, vec3(0.2126, 0.7152, 0.0722))), E, 0.7);
  vec3 col = c * E * uDim;
  { float g = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = mix(col, vec3(g) * vec3(0.92, 0.97, 1.12), uGray); col = mix(col, uTint.rgb * (0.35 + 0.9 * g), uTint.a); }
  float mx = max(col.r, max(col.g, col.b)); if (mx > 0.9) col *= (0.9 + 0.12 * (1.0 - exp(-(mx - 0.9) * 3.0))) / mx;
  vec3 rim = vec3(0.0); float ra = 0.0;
  float out_ = 1.0 - smoothstep(0.05, 0.95, a);
  if (out_ > 0.001) for (int i = 0; i < 3; i++) {
    float w = max(uRim[i].r, max(uRim[i].g, uRim[i].b));
    if (w <= 0.0) continue;
    float cr = textureLod(map, vUv - uOff[i], 1.0).a * out_;
    rim += uRim[i] * cr; ra = max(ra, cr * min(1.0, w));
  }
  vec3 o = (col * a + rim * uDim) / uExpo;
  float al = a + ra * (1.0 - a);
  float f = uFogFar > 0.0 ? smoothstep(uFogNear, uFogFar, distance(vW, cameraPosition)) : 0.0;
  o = mix(o, uFog * al, f);
  gl_FragColor = vec4(o, al) * uOp;
}`;
const DEPTHF = `uniform sampler2D map; uniform float uOp; varying vec2 vUv; varying vec3 vW; void main(){ if (texture2D(map, vUv).a < 0.5 || uOp < 0.5) discard; gl_FragColor = vec4(0.0); }`;

const W = CARD.W / CARD.UPM, H = CARD.H / CARD.UPM, CY = (CARD.H / 2 - CARD.OY) / CARD.UPM;
const geo = new THREE.PlaneGeometry(W, H).translate(0, CY, 0);
export const HERO_SIZE = { W, H, CY };

export function makeTexture(cv: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = true; t.anisotropy = 4;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  return t;
}

export class Card {
  group = new THREE.Group();      // the painted card
  twin = new THREE.Group();       // the shadow caster
  private mat: THREE.ShaderMaterial; private depth: THREE.ShaderMaterial;
  private colorMesh: THREE.Mesh; private depthMesh: THREE.Mesh; private twinMesh: THREE.Mesh;
  private twinMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, forceSinglePass: true });
  private dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.5, side: THREE.DoubleSide });
  private distm = new THREE.MeshDistanceMaterial({ alphaTest: 0.5, side: THREE.DoubleSide });

  constructor() {
    const v3 = () => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const uniforms: Record<string, THREE.IUniform> = {
      map: { value: null }, uAmb: { value: new THREE.Vector3() }, uL: { value: v3() }, uDir: { value: v3() }, uRim: { value: v3() },
      uOff: { value: [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()] }, uTexel: { value: new THREE.Vector2() },
      uN: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector3() }, uU: { value: new THREE.Vector3() }, uFog: { value: new THREE.Vector3() },
      uDim: { value: 1 }, uOp: { value: 1 }, uGray: { value: 0 }, uTint: { value: new THREE.Vector4() }, uBulge: { value: 1.6 }, uExpo: { value: 1 }, uFogNear: { value: 0 }, uFogFar: { value: 0 }, uFront: { value: 0 },
    };
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    this.depth = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: DEPTHF, uniforms, transparent: true, colorWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
    this.colorMesh = new THREE.Mesh(geo, this.mat); this.depthMesh = new THREE.Mesh(geo, this.depth);
    this.group.add(this.colorMesh, this.depthMesh);
    this.twinMesh = new THREE.Mesh(geo, this.twinMat);
    this.twinMesh.castShadow = true; this.twinMesh.customDepthMaterial = this.dm; this.twinMesh.customDistanceMaterial = this.distm;
    this.twin.add(this.twinMesh);
    this.group.rotation.order = this.twin.rotation.order = 'YXZ';
  }

  update(a: Actor, tex: THREE.Texture, cam: THREE.PerspectiveCamera, lamps: LampAt[], pal: Pal, order: number, dist: number) {
    const u = this.mat.uniforms, s = a.s ?? 1;
    const img = tex.image as HTMLCanvasElement;
    u.uFront.value = a.front ?? 0;
    u.map.value = tex; u.uTexel.value.set(1 / img.width, 1 / img.height);
    // three copies map and alphaTest of the visible material into the shadow material, so the silhouette has to sit on the twin's own material
    if (this.twinMat.map !== tex) { this.twinMat.map = this.dm.map = this.distm.map = tex; if (!this.dm.userData.init) { this.twinMat.needsUpdate = this.dm.needsUpdate = this.distm.needsUpdate = true; this.dm.userData.init = true; } }
    const pos = new THREE.Vector3(...a.pos);
    const yaw = a.yaw ?? Math.atan2(cam.position.x - pos.x, cam.position.z - pos.z);
    this.group.position.copy(pos); this.group.rotation.set(a.tilt ?? 0, yaw, a.roll ?? 0); this.group.scale.setScalar(s); this.group.updateMatrixWorld(true);
    this.colorMesh.renderOrder = order; this.depthMesh.renderOrder = order + 1;
    const right = new THREE.Vector3(), up = new THREE.Vector3(), nrm = new THREE.Vector3();
    this.group.matrixWorld.extractBasis(right, up, nrm); right.normalize(); up.normalize(); nrm.normalize();
    if (nrm.dot(cam.position.clone().sub(pos)) < 0) nrm.negate();
    u.uR.value.copy(right); u.uU.value.copy(up); u.uN.value.copy(nrm);
    const centre = pos.clone().addScaledVector(up, 1.1 * s);
    // the lamps as they reach him
    const got = lamps.map(l => {
      const to = l.pos.clone().sub(centre), d = Math.max(0.35, to.length()); to.normalize();
      let k = l.i / (d * d) / Math.PI;
      if (l.dir) { const c = -to.dot(l.dir); const x = Math.min(1, Math.max(0, (c - l.cosA) / Math.max(1e-4, l.cosB - l.cosA))); k *= 0.12 + 0.88 * x * x * (3 - 2 * x); }
      return { l, to, k };
    });
    const main = got.slice().sort((p, q) => q.k - p.k).slice(0, 3);
    const lum = (v: THREE.Vector3) => 0.2126 * v.x + 0.7152 * v.y + 0.0722 * v.z;
    const amb = new THREE.Color(pal.amb), ambV = new THREE.Vector3(amb.r, amb.g, amb.b).multiplyScalar(pal.ambI);
    const flat = new THREE.Vector3();
    for (const g of main) flat.addScaledVector(new THREE.Vector3(g.l.col.r, g.l.col.g, g.l.col.b), g.k * Math.min(1, Math.max(0, (nrm.dot(g.to) + 0.7) / 1.7)));
    // exposure: the paint reads at pal.level where he stands; a floor keeps him readable when every lamp is behind him
    const fl = lum(flat);
    const share = Math.max(0.25, pal.level - Math.min(pal.level * 0.75, lum(ambV)));
    const scale = fl > 1e-4 ? share / fl : 0;
    const front = fl > 0.02 ? 1 : fl / 0.02;
    u.uAmb.value.copy(ambV).addScalar(share * (1 - front));
    const pxWorld = 2 * dist * Math.tan(cam.fov * Math.PI / 360) / 1080;
    for (let i = 0; i < 3; i++) {
      const g = main[i];
      if (!g) { u.uL.value[i].set(0, 0, 0); u.uRim.value[i].set(0, 0, 0); u.uDir.value[i].set(0, 1, 0); continue; }
      const col = new THREE.Vector3(g.l.col.r, g.l.col.g, g.l.col.b);
      u.uL.value[i].copy(col).multiplyScalar(g.k * scale * front); u.uDir.value[i].copy(g.to);
      const x = g.to.dot(right), y = g.to.dot(up), len = Math.hypot(x, y);
      const back = Math.max(0, -g.to.dot(nrm));
      const str = g.l.rim * Math.min(0.9, Math.sqrt(g.k) * 0.9) * Math.min(1, len * 1.6) * (0.75 + 0.6 * back);
      const mx = Math.max(col.x, col.y, col.z, 1e-4);
      u.uRim.value[i].copy(col).multiplyScalar(1 / mx);
      const rv = u.uRim.value[i]; rv.set(rv.x * rv.x, rv.y * rv.y, rv.z * rv.z).multiplyScalar(Math.min(0.95, str * 1.1));      // deeper colour than the lamp's own
      // 8 px at 1080p, thinner when he is small in the frame
      const off = Math.min(8, Math.max(2, 2.3 * s / pxWorld * 0.011)) * pxWorld / s;
      u.uOff.value[i].set(len > 1e-4 ? x / len * off / W : 0, len > 1e-4 ? y / len * off / H : 0);
    }
    u.uDim.value = a.dim ?? 1; u.uOp.value = a.opacity ?? 1; u.uExpo.value = pal.expo || 1; u.uGray.value = a.gray ?? 0;
    if (a.tint) { const c = new THREE.Color(a.tint); u.uTint.value.set(c.r, c.g, c.b, 0.45); } else u.uTint.value.set(0, 0, 0, 0);
    if (pal.fog) { const f = new THREE.Color(pal.fog); u.uFog.value.set(f.r, f.g, f.b); u.uFogNear.value = pal.fogNear ?? 10; u.uFogFar.value = pal.fogFar ?? 60; } else u.uFogFar.value = 0;
    // the shadow twin faces the shadow lamp
    const sl = lamps.find(l => l.shadow);
    this.twin.visible = !!sl && a.shadow !== false && (a.opacity ?? 1) > 0.5;
    if (sl) {
      let ty = Math.atan2(sl.pos.x - pos.x, sl.pos.z - pos.z); if (Math.cos(ty - yaw) < 0) ty += Math.PI;      // edge to edge with the card, not mirrored
      this.twin.position.copy(pos); this.twin.rotation.set(a.tilt ?? 0, ty, a.roll ?? 0); this.twin.scale.setScalar(s); this.twin.updateMatrixWorld(true);
    }
  }
}

/** the same light for a whole crowd: what reaches its middle, in the frame of the lens (x right, y up, z toward the lens) */
export function crowdLight(u: Record<string, THREE.IUniform>, at: THREE.Vector3, cam: THREE.PerspectiveCamera, lamps: LampAt[], pal: Pal) {
  const right = new THREE.Vector3(), up = new THREE.Vector3(), back = new THREE.Vector3();
  cam.matrixWorld.extractBasis(right, up, back);
  const got = lamps.map(l => {
    const to = l.pos.clone().sub(at), d = Math.max(0.35, to.length()); to.normalize();
    let k = l.i / (d * d) / Math.PI;
    if (l.dir) { const c = -to.dot(l.dir), x = Math.min(1, Math.max(0, (c - l.cosA) / Math.max(1e-4, l.cosB - l.cosA))); k *= 0.12 + 0.88 * x * x * (3 - 2 * x); }
    return { l, v: new THREE.Vector3(to.dot(right), to.dot(up), to.dot(back)), k };
  }).sort((p, q) => q.k - p.k).slice(0, 3);
  const lum = (x: number, y: number, z: number) => 0.2126 * x + 0.7152 * y + 0.0722 * z;
  const amb = new THREE.Color(pal.amb); let fl = 0;
  for (const g of got) fl += lum(g.l.col.r, g.l.col.g, g.l.col.b) * g.k * Math.min(1, Math.max(0, (g.v.z + 0.7) / 1.7));
  const share = Math.max(0.25, pal.level - Math.min(pal.level * 0.75, lum(amb.r, amb.g, amb.b) * pal.ambI)), scale = fl > 1e-4 ? share / fl : 0, front = fl > 0.02 ? 1 : fl / 0.02;
  u.uAmb.value.set(amb.r, amb.g, amb.b).multiplyScalar(pal.ambI).addScalar(share * (1 - front));
  for (let i = 0; i < 3; i++) {
    const g = got[i];
    if (!g) { u.uL.value[i].set(0, 0, 0); u.uRim.value[i].set(0, 0, 0); u.uDir.value[i].set(0, 1, 0); continue; }
    u.uL.value[i].set(g.l.col.r, g.l.col.g, g.l.col.b).multiplyScalar(g.k * scale * front); u.uDir.value[i].copy(g.v);
    const len = Math.hypot(g.v.x, g.v.y), str = g.l.rim * Math.min(0.9, Math.sqrt(g.k) * 0.9) * Math.min(1, len * 1.6) * (0.75 + 0.6 * Math.max(0, -g.v.z)), mx = Math.max(g.l.col.r, g.l.col.g, g.l.col.b, 1e-4);
    u.uRim.value[i].set((g.l.col.r / mx) ** 2, (g.l.col.g / mx) ** 2, (g.l.col.b / mx) ** 2).multiplyScalar(Math.min(0.95, str * 1.1));
    u.uRd.value[i].set(len > 1e-4 ? g.v.x / len / W : 0, len > 1e-4 ? g.v.y / len / H : 0);
  }
  u.uExpo.value = pal.expo || 1;
  if (pal.fog) { const f = new THREE.Color(pal.fog); u.uFog.value.set(f.r, f.g, f.b); u.uFogNear.value = pal.fogNear ?? 10; u.uFogFar.value = pal.fogFar ?? 60; } else u.uFogFar.value = 0;
}
