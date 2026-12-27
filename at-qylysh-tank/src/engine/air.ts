// Flurries (spec.flurry): small things in a box that wraps round the lens (or stands at `at`, half sizes `box`): snow (3 sizes, painted crystals
// within 0.7 m), petal, mote, ash, grass, spark. Alpha-to-coverage geometry that writes depth, so depth of field and motion blur reach it.
// Pure function of the Flurry's t; `fall` = sinking speed (m/s, default by kind, negative rises), `size` = factor on the size.
import * as THREE from 'three';
import { hash } from '../lib/geo';
import { canvasTex } from '../lib/tex';
import type { Flurry, FrameSpec } from '../types';
import type { Layer, LayerCtx } from './layers';
import { lampsAt, skyOf, type Sky } from './light';

type Kind = Flurry['kind'];
/** shapes: 0 soft disc, 1 crystal, 2 petal, 3 mote, 4 ash, 5 grass blade, 6 spark streak */
const VERT = `
attribute vec3 iPos; attribute vec4 iRot, iCol; attribute vec2 iSize;
uniform float uBill;
varying vec2 vUv; varying vec3 vN, vW; varying vec4 vCol; varying float vZ;
vec3 turn(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main(){
  vUv = uv; vCol = iCol;
  if (uBill > 0.5) {                      // flat to the lens, turned by iRot.x
    float c = cos(iRot.x), s = sin(iRot.x); vec4 mv = viewMatrix * vec4(iPos, 1.0); mv.xy += mat2(c, s, -s, c) * (position.xy * iSize);
    vN = vec3(0.0, 0.0, 1.0); vW = iPos; vZ = -mv.z; gl_Position = projectionMatrix * mv;
  } else {
    vec3 w = iPos + turn(iRot, position * vec3(iSize.x, iSize.y, iSize.x));
    vN = turn(iRot, normal); vW = w; vec4 mv = viewMatrix * vec4(w, 1.0); vZ = -mv.z; gl_Position = projectionMatrix * mv;
  }
}`;
const FRAG = `precision highp float;
uniform int uShape; uniform sampler2D tex; uniform vec3 uSunDir, uSun, uTop, uBot, uFog, uEye; uniform float fogNear, fogFar;
varying vec2 vUv; varying vec3 vN, vW; varying vec4 vCol; varying float vZ;
void main(){
  vec3 col = vCol.rgb; float a = vCol.a; vec2 p = vUv * 2.0 - 1.0;
  if (uShape == 0) a *= 1.0 - smoothstep(0.35, 1.0, length(p));
  else if (uShape == 1) { vec4 t = texture2D(tex, vUv); a *= t.a; col *= mix(vec3(0.62, 0.72, 1.0), vec3(1.15), t.r); }
  else if (uShape == 3) { float r = length(p); a *= 1.0 - smoothstep(0.55, 1.0, r); }
  else if (uShape == 6) { a *= (1.0 - smoothstep(0.3, 1.0, abs(p.x))) * (1.0 - smoothstep(0.55, 1.0, abs(p.y))); col *= 0.6 + 1.4 * smoothstep(-0.2, 0.9, p.y); }
  else {
    // petal, ash, grass: a surface with two sides that takes the sun, the violet fill and shines through
    vec3 n = normalize(vN), V = normalize(uEye - vW); if (dot(n, V) < 0.0) n = -n;
    float ndl = dot(n, uSunDir);
    vec3 fill = mix(uBot, uTop, clamp(n.y * 0.5 + 0.5, 0.0, 1.0));
    float thru = uShape == 4 ? 0.04 : 0.45;
    float back = max(-ndl, 0.0) * thru + pow(max(dot(-V, uSunDir), 0.0), 3.0) * thru;
    col = vCol.rgb * (fill * 1.15 + uSun * (0.62 * smoothstep(-0.05, 0.4, ndl) + back * 0.8));
    if (uShape == 2) col *= mix(vec3(1.0, 0.72, 0.8), vec3(1.04), smoothstep(0.0, 0.75, vUv.y));
    if (uShape == 5) col *= 0.75 + 0.45 * vUv.y;
  }
  col = mix(col, uFog, smoothstep(fogNear, fogFar, vZ));
  if (a < 0.04) discard;
  gl_FragColor = vec4(col, min(1.0, a));
}`;

/** a six-armed flake painted with a brush: r = how white, a = shape */
const crystal = () => canvasTex('air:crystal', 256, 256, g => {
  g.translate(128, 128); g.lineCap = g.lineJoin = 'round';
  const arm = (w: number, col: string) => {
    for (let k = 0; k < 6; k++) {
      g.save(); g.rotate(k * Math.PI / 3); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -112);
      for (const [y, l] of [[-44, 30], [-74, 36], [-98, 16]]) { g.moveTo(0, y); g.lineTo(l * 0.8, y - l * 0.66); g.moveTo(0, y); g.lineTo(-l * 0.8, y - l * 0.66); }
      g.stroke(); g.restore();
    }
  };
  g.shadowColor = 'rgba(120,150,255,0.7)'; g.shadowBlur = 16; arm(19, '#4a5aa0'); g.shadowBlur = 0; arm(10, '#dfe8ff'); arm(3.5, '#ffffff');
  g.fillStyle = '#ffffff'; g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(Math.cos(k * Math.PI / 3) * 24, Math.sin(k * Math.PI / 3) * 24); g.fill();
}, { srgb: false });

/** a surface of nu x nv quads from f(u, v) */
function sheet(nu: number, nv: number, f: (u: number, v: number) => [number, number, number]) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(uv.getX(i), uv.getY(i)));
  g.computeVertexNormals(); return g;
}
function shapeGeo(kind: number): THREE.BufferGeometry {
  if (kind === 2) return sheet(6, 7, (u, v) => {                       // petal: heart-tipped, cupped and curled
    const x = u * 2 - 1, w = Math.pow(Math.sin(Math.PI * Math.min(0.96, v * 0.92 + 0.04)), 0.6) * (0.35 + 0.65 * v), y = v * 2 - 1 - (v > 0.8 ? (v - 0.8) * 1.2 * (1 - Math.abs(x)) : 0);
    return [x * w, y, 0.34 * x * x * w + 0.22 * (v - 0.5) * (v - 0.5) * 2];
  });
  if (kind === 4) return sheet(4, 3, (u, v) => { const k = 0.55 + 0.75 * hash(Math.round(u * 4) * 7 + Math.round(v * 3), 5); return [(u * 2 - 1) * k, (v * 2 - 1) * k * 0.8, (hash(Math.round(u * 4), Math.round(v * 3) + 9) - 0.5) * 0.5]; });
  if (kind === 5) return sheet(2, 8, (u, v) => { const x = u * 2 - 1, w = 0.08 * (1 - v * v) + 0.012; return [x * w + 0.35 * (v - 0.5) * (v - 0.5), v * 2 - 1, Math.abs(x) * w * 0.8 + 0.3 * Math.sin(v * 2.6)]; });
  return new THREE.PlaneGeometry(2, 2);
}

interface Batch { mesh: THREE.Mesh; geo: THREE.InstancedBufferGeometry; cap: number; n: number; pos: Float32Array; rot: Float32Array; col: Float32Array; size: Float32Array }
const DEF: Record<Kind, { col: string; fall: number; size: number }> = {
  snow: { col: '#F4F6FF', fall: 0.55, size: 1 }, petal: { col: '#FFF0F2', fall: 0.45, size: 1 }, mote: { col: '#FFE2B4', fall: 0.015, size: 1 },
  ash: { col: '#453642', fall: 0.3, size: 1 }, grass: { col: '#C9A852', fall: 0.5, size: 1 }, spark: { col: '#FF8A2A', fall: -0.5, size: 1 },
};
const fr = (x: number) => x - Math.floor(x);

export class FlurryLayer implements Layer {
  group = new THREE.Group();
  private batches = new Map<number, Batch>();
  private uni = {
    uSunDir: { value: new THREE.Vector3() }, uSun: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uBot: { value: new THREE.Color() },
    uFog: { value: new THREE.Color() }, uEye: { value: new THREE.Vector3() }, fogNear: { value: 1e5 }, fogFar: { value: 2e5 },
  };

  private batch(shape: number, need: number): Batch {
    let b = this.batches.get(shape);
    if (b && b.cap >= b.n + need) return b;
    const cap = Math.max(256, (b ? b.n : 0) + need) * 2, base = shapeGeo(shape), geo = new THREE.InstancedBufferGeometry();
    geo.setIndex(base.index); for (const k of ['position', 'normal', 'uv']) geo.setAttribute(k, base.attributes[k]);
    const nb: Batch = { geo, cap, n: b?.n ?? 0, pos: new Float32Array(cap * 3), rot: new Float32Array(cap * 4), col: new Float32Array(cap * 4), size: new Float32Array(cap * 2), mesh: null as any };
    if (b) { nb.pos.set(b.pos); nb.rot.set(b.rot); nb.col.set(b.col); nb.size.set(b.size); this.group.remove(b.mesh); b.geo.dispose(); (b.mesh.material as THREE.Material).dispose(); }
    for (const [k, a, n] of [['iPos', nb.pos, 3], ['iRot', nb.rot, 4], ['iCol', nb.col, 4], ['iSize', nb.size, 2]] as const) geo.setAttribute(k, new THREE.InstancedBufferAttribute(a, n));
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, alphaToCoverage: true,
      uniforms: { ...this.uni, uShape: { value: shape }, uBill: { value: shape === 0 || shape === 1 || shape === 3 || shape === 6 ? 1 : 0 }, tex: { value: shape === 1 ? crystal() : null } } });
    nb.mesh = new THREE.Mesh(geo, mat); nb.mesh.frustumCulled = false; this.group.add(nb.mesh); this.batches.set(shape, nb);
    return nb;
  }

  update(spec: FrameSpec, ctx: LayerCtx) {
    for (const b of this.batches.values()) b.n = 0;
    const list = spec.flurry ?? [];
    if (list.length) {
      const sky = skyOf(ctx), u = this.uni;
      u.uSunDir.value.copy(sky.dir); u.uSun.value.copy(sky.sun); u.uTop.value.copy(sky.top); u.uBot.value.copy(sky.bot); u.uFog.value.copy(sky.fog);
      u.uEye.value.copy(ctx.camera.position); u.fogNear.value = sky.fogNear; u.fogFar.value = sky.fogFar;
      for (const f of list) this.one(f, ctx, sky);
    }
    for (const b of this.batches.values()) {
      b.mesh.visible = b.n > 0; b.geo.instanceCount = b.n;
      for (const k of ['iPos', 'iRot', 'iCol', 'iSize']) { const a = b.geo.attributes[k] as THREE.InstancedBufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, b.n * a.itemSize); a.needsUpdate = true; }
    }
  }

  private one(f: Flurry, ctx: LayerCtx, sky: Sky) {
    const n = Math.max(0, Math.min(6000, Math.round(f.n))), def = DEF[f.kind], cam = ctx.camera, t = f.t;
    let seed = f.seed ?? 0; for (let i = 0; i < f.id.length; i++) seed = (Math.imul(seed, 31) + f.id.charCodeAt(i)) | 0;
    const H = (i: number, k: number) => hash(i * 37 + k, seed);
    const c = f.at ?? [cam.position.x, cam.position.y, cam.position.z], half = f.box, w = f.wind ?? [0, 0, 0], fall = f.fall ?? def.fall;
    const col = new THREE.Color(f.col ?? def.col), op = f.op ?? 1, k = (f.size ?? 1) * def.size, lamp = new THREE.Color();
    const px = 2 * Math.tan(cam.fov * Math.PI / 360) / 1920;           // metres per picture pixel at 1 m
    const fwd = cam.getWorldDirection(new THREE.Vector3()), q = new THREE.Quaternion(), ax = new THREE.Vector3(), vel = new THREE.Vector3();
    const shapeOf: Record<Kind, number> = { snow: 0, petal: 2, mote: 3, ash: 4, grass: 5, spark: 6 };
    this.batch(shapeOf[f.kind], n); if (f.kind === 'snow') this.batch(1, n);
    for (let i = 0; i < n; i++) {
      const speed = 0.7 + 0.6 * H(i, 4), ph = H(i, 5) * 6.283, sway = f.kind === 'mote' ? 0.05 : f.kind === 'spark' ? 0.06 : f.kind === 'ash' || f.kind === 'petal' ? 0.16 : 0.08, rate = 0.8 + 1.4 * H(i, 6);
      const off = [w[0] * t * speed + Math.sin(t * rate + ph) * sway, (w[1] - fall) * t * speed + Math.sin(t * rate * 1.7 + ph * 2) * sway * 0.4, w[2] * t * speed + Math.cos(t * rate * 0.8 + ph) * sway];
      // wrap into the box round the centre; shrink to nothing at its walls
      const p: number[] = []; let edge = 1;
      for (let a = 0; a < 3; a++) {
        const L = 2 * Math.max(0.05, half[a]), u = fr((H(i, 1 + a) * L + off[a] - c[a] + half[a]) / L);
        p[a] = c[a] - half[a] + u * L; edge *= Math.min(1, Math.min(u, 1 - u) / 0.09);
      }
      const dx = p[0] - cam.position.x, dy = p[1] - cam.position.y, dz = p[2] - cam.position.z, dist = Math.hypot(dx, dy, dz);
      const z = dx * fwd.x + dy * fwd.y + dz * fwd.z;
      if (z < 0.1 || edge <= 0.01) continue;
      const toSun = dist > 0 ? Math.max(0, (dx * sky.dir.x + dy * sky.dir.y + dz * sky.dir.z) / dist) : 0;
      lampsAt(ctx, p[0], p[1], p[2], lamp);
      const nearK = Math.min(1, Math.max(0, (dist - 0.1) / 0.15));
      let shape = shapeOf[f.kind], sx = 0, sy = 0, r = col.r, g = col.g, bl = col.b, alpha = op * edge * nearK;
      let rx = 0, ry = 0, rz = 0, rw = 1;
      const tumble = (sp: number) => { ax.set(H(i, 8) - 0.5, H(i, 9) - 0.5, H(i, 10) - 0.5).normalize(); q.setFromAxisAngle(ax, ph + t * sp * (0.6 + H(i, 11))); rx = q.x; ry = q.y; rz = q.z; rw = q.w; };
      if (f.kind === 'snow') {
        const s3 = H(i, 7), size = (s3 < 0.55 ? 0.0055 : s3 < 0.87 ? 0.009 : 0.014) * k;
        const light = (m: number, s: number, l: number) => m * (0.34 * (s * 0.0 + 1) + 0) + l;
        void light;
        const lr = (sky.top.r + sky.bot.r) * 0.62 + sky.sun.r * (0.3 + 0.9 * toSun ** 4) + lamp.r, lg = (sky.top.g + sky.bot.g) * 0.62 + sky.sun.g * (0.3 + 0.9 * toSun ** 4) + lamp.g, lb = (sky.top.b + sky.bot.b) * 0.62 + sky.sun.b * (0.3 + 0.9 * toSun ** 4) + lamp.b;
        r *= lr; g *= lg; bl *= lb;
        if (dist < 0.7 && s3 > 0.4) { shape = 1; sx = sy = Math.max(0.008, size * 1.25); rx = ph + t * (H(i, 12) - 0.5) * 2.2; }
        else { sx = sy = Math.max(size, 1.7 * px * z); if (size < sx) alpha *= Math.max(0.35, size / sx); rx = ph; }
      } else if (f.kind === 'petal') {
        sx = sy = (0.012 + 0.008 * H(i, 7)) * k; if (sx < 2 * px * z) sx = sy = 2 * px * z;
        sx *= edge; sy *= edge; alpha = op * nearK; tumble(2.6);
      } else if (f.kind === 'mote') {
        const size = (0.0016 + 0.0028 * H(i, 7) ** 2) * k; sx = sy = Math.max(size, 1.4 * px * z); alpha *= Math.min(1, 0.35 + size / sx);
        const tw = 0.7 + 0.3 * Math.sin(t * 3 * rate + ph), lk = (0.35 + 3.2 * toSun ** 6) * tw;
        r = r * (sky.sun.r * lk + sky.top.r * 0.6 + lamp.r); g = g * (sky.sun.g * lk + sky.top.g * 0.6 + lamp.g); bl = bl * (sky.sun.b * lk + sky.top.b * 0.6 + lamp.b);
      } else if (f.kind === 'ash') {
        sx = sy = (0.006 + 0.012 * H(i, 7) ** 2) * k; if (sx < 1.7 * px * z) sx = sy = 1.7 * px * z;
        sx *= edge; sy *= edge; alpha = op * nearK; tumble(1.6);
      } else if (f.kind === 'grass') {
        sy = (0.025 + 0.045 * H(i, 7)) * k * edge; sx = sy; alpha = op * nearK; tumble(3.2);
      } else {
        const len = (0.02 + 0.035 * H(i, 7)) * k;
        sy = Math.max(len, 3 * px * z) * edge; sx = Math.max(0.0032 * k, 1.3 * px * z) * edge; alpha = op * nearK;
        // the streak lies along the way it flies, as the lens sees it
        vel.set(w[0] * speed + Math.cos(t * rate + ph) * sway * rate, (w[1] - fall) * speed, w[2] * speed - Math.sin(t * rate * 0.8 + ph) * sway * rate).transformDirection(cam.matrixWorldInverse);
        rx = Math.atan2(-vel.x, vel.y);
        const hot = 3.5 * (0.7 + 0.3 * Math.sin(t * 9 * rate + ph)); r *= hot; g *= hot; bl *= hot;
      }
      const b = this.batch(shape, 1), j = b.n++;
      b.pos.set([p[0], p[1], p[2]], j * 3); b.rot.set([rx, ry, rz, rw], j * 4); b.col.set([r, g, bl, alpha], j * 4); b.size.set([sx, sy], j * 2);
    }
  }
}
