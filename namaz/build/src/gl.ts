// Рендер: HDR нысана (MSAA), bloom, тереңдік бұлдыры, күн сәулесі, түс. Ажыратымдылық қайта құрылмай өзгереді: бәрі бір үлкен нысананың бұрышына салынады.
import * as THREE from 'three';
import { clamp } from './util';

const VS = `out vec2 vUv; void main(){ vUv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0); }`;
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); tri.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
export const fsMat = (fs: string, uniforms: Record<string, THREE.IUniform>, o: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: `precision highp float;\nin vec2 vUv; out vec4 o;\n${fs}`, uniforms, depthTest: false, depthWrite: false, ...o });

export interface Grade { exp: number; sat: number; con: number; lift: THREE.Color; gain: THREE.Color; vig: number; bloom: number; rays: number; grain: number }
export interface Dof { f: number; far: number; near: number }

export class GL {
  r: THREE.WebGLRenderer; rt!: THREE.WebGLRenderTarget; W: number; H: number; s = 1; w = 0; h = 0;
  private sc = new THREE.Scene(); private q: THREE.Mesh; private cam = new THREE.Camera();
  private down: THREE.WebGLRenderTarget[] = []; private up: THREE.WebGLRenderTarget[] = []; private far: THREE.WebGLRenderTarget[] = []; private ray: THREE.WebGLRenderTarget[] = [];
  private mB: THREE.ShaderMaterial; private mD: THREE.ShaderMaterial; private mU: THREE.ShaderMaterial; private mF: THREE.ShaderMaterial; private mF2: THREE.ShaderMaterial; private mR0: THREE.ShaderMaterial; private mR: THREE.ShaderMaterial; mO: THREE.ShaderMaterial;
  useDof = true; useRays = true;
  constructor(canvas: HTMLCanvasElement, W: number, H: number, public msaa: number, o: { preserve?: boolean } = {}) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.preserve });
    this.r.autoClear = false; this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.toneMapping = THREE.NoToneMapping; this.r.shadowMap.enabled = false; this.r.sortObjects = true; this.r.info.autoReset = false; this.r.debug.checkShaderErrors = true;
    this.W = W; this.H = H; this.r.setPixelRatio(1); this.r.setSize(W, H, false);
    const mk = (w: number, h: number, type: THREE.TextureDataType = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    const dt = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: msaa, depthBuffer: true, depthTexture: dt, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    for (let i = 1; i <= 6; i++) this.down.push(mk(W >> i, H >> i)); for (let i = 1; i <= 5; i++) this.up.push(mk(W >> i, H >> i));
    this.far.push(mk(W >> 1, H >> 1), mk(W >> 1, H >> 1)); this.ray.push(mk(W >> 2, H >> 2), mk(W >> 2, H >> 2));
    const T = () => ({ value: null as any }), S = { value: new THREE.Vector4(1, 1, 1, 1) };
    const head = `uniform sampler2D t; uniform vec2 px; uniform vec2 uS; vec2 cl(vec2 u){ return clamp(u, px * .5, uS - px * .5); }\n`;
    this.mB = fsMat(head + `void main(){ vec2 u = vUv * uS; vec3 c = (texture(t, cl(u + px * vec2(-.5,-.5))).rgb + texture(t, cl(u + px * vec2(.5,-.5))).rgb + texture(t, cl(u + px * vec2(-.5,.5))).rgb + texture(t, cl(u + px * vec2(.5,.5))).rgb) * .25;
      c = min(c, vec3(24.0)); float l = max(c.r, max(c.g, c.b)); o = vec4(c * smoothstep(.7, 1.9, l), 1.0); }`, { t: T(), px: { value: new THREE.Vector2() }, uS: { value: new THREE.Vector2(1, 1) } });
    this.mD = fsMat(head + `void main(){ vec2 u = vUv * uS; vec3 c = texture(t, cl(u)).rgb * 4.0; c += texture(t, cl(u + px * vec2(-1,-1))).rgb + texture(t, cl(u + px * vec2(1,-1))).rgb + texture(t, cl(u + px * vec2(-1,1))).rgb + texture(t, cl(u + px)).rgb; o = vec4(c / 8.0, 1.0); }`, { t: T(), px: { value: new THREE.Vector2() }, uS: { value: new THREE.Vector2(1, 1) } });
    this.mU = fsMat(head + `uniform sampler2D b; uniform float k; void main(){ vec2 u = vUv * uS; vec3 c = texture(t, cl(u + px * vec2(-1,0))).rgb + texture(t, cl(u + px * vec2(1,0))).rgb + texture(t, cl(u + px * vec2(0,1))).rgb + texture(t, cl(u + px * vec2(0,-1))).rgb; c += 2.0 * (texture(t, cl(u + px * vec2(-.5,-.5))).rgb + texture(t, cl(u + px * vec2(.5,-.5))).rgb + texture(t, cl(u + px * vec2(-.5,.5))).rgb + texture(t, cl(u + px * .5)).rgb);
      o = vec4(mix(texture(b, u).rgb, c / 12.0, k), 1.0); }`, { t: T(), b: T(), k: { value: .6 }, px: { value: new THREE.Vector2() }, uS: { value: new THREE.Vector2(1, 1) } });
    const LIN = `uniform sampler2D tD; uniform vec2 nf; uniform vec4 uD; float lin(float z){ return nf.x * nf.y / (nf.y - z * (nf.y - nf.x)); }
      float cocF(float d){ return clamp((d - uD.x) / max(d, .01) * uD.y - .04, 0.0, 1.0); } float cocN(float d){ return clamp((uD.x - d) / max(d, .01) * uD.z - .05, 0.0, 1.0); }\n`;
    this.mF = fsMat(head + LIN + `void main(){ vec2 u = vUv * uS; vec4 a = vec4(0); for (int i = 0; i < 4; i++) { vec2 q = cl(u + px * vec2(i & 1, i >> 1) - px * .5); float d = lin(texture(tD, q).r), c = max(cocF(d), cocN(d)); a += vec4(min(texture(t, q).rgb, vec3(12.0)) * c, c); } o = a * .25 + vec4(0, 0, 0, 1e-4); }`, { t: T(), tD: T(), nf: { value: new THREE.Vector2(.1, 900) }, uD: { value: new THREE.Vector4(5, 1, 0, 0) }, px: { value: new THREE.Vector2() }, uS: { value: new THREE.Vector2(1, 1) } });
    // спираль бойымен 20 үлгі: радиус бұлдыр күшіне ілеседі, анық тұрған дене бұлдырға араласпайды
    this.mF2 = fsMat(head + `uniform float R; void main(){ vec2 u = vUv * uS; vec4 c0 = texture(t, cl(u)); vec4 a = c0; float g = 2.39996, n = 0.0; vec2 asp = px * R; for (int i = 1; i <= 20; i++) { float f = float(i), r = sqrt(f / 20.0), th = f * g; vec2 d = vec2(cos(th), sin(th)) * r; vec4 s = texture(t, cl(u + d * asp)); a += s * smoothstep(r - .25, r + .05, s.a + .12); } o = a; }`, { t: T(), R: { value: 9 }, px: { value: new THREE.Vector2() }, uS: { value: new THREE.Vector2(1, 1) } });
    this.mR0 = fsMat(head + `uniform sampler2D tD; uniform vec2 sun; uniform float asp; void main(){ vec2 u = vUv * uS; float z = texture(tD, cl(u)).r; vec3 c = min(texture(t, cl(u)).rgb, vec3(6.0)); float d = length((vUv - sun) * vec2(asp, 1.0)); o = vec4(c * step(.99995, z) * smoothstep(.75, .0, d), 1.0); }`, { t: T(), tD: T(), sun: { value: new THREE.Vector2() }, asp: { value: 16 / 9 }, px: { value: new THREE.Vector2() }, uS: { value: new THREE.Vector2(1, 1) } });
    this.mR = fsMat(head + `uniform vec2 sun; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } void main(){ vec2 d = (sun - vUv) * .86; float j = h(gl_FragCoord.xy); vec3 c = vec3(0); float w = 1.0, s = 0.0; for (int i = 0; i < 24; i++) { float f = (float(i) + j) / 24.0; c += texture(t, cl((vUv + d * f) * uS)).rgb * w; s += w; w *= .955; } o = vec4(c / s, 1.0); }`, { t: T(), sun: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() }, uS: { value: new THREE.Vector2(1, 1) } });
    this.mO = fsMat(LIN + `uniform sampler2D tC, tB, tF, tR; uniform vec2 uS, uP; uniform vec4 uG; uniform vec3 uLift, uGain; uniform vec4 uK; uniform float uT, uFade, uVeil; uniform vec3 uVeilC; uniform vec4 uOn;
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      vec3 film(vec3 x){ x = max(x, 0.0); vec3 a = clamp((x * (2.2 * x + .155)) / (x * (2.1 * x + .64) + .16), 0.0, 1.0); float l = dot(x, vec3(.2126, .7152, .0722)), fl = (l * (2.2 * l + .155)) / (l * (2.1 * l + .64) + .16); vec3 b = x * (fl / max(l, 1e-4)); b = mix(b, vec3(fl), clamp((max(b.r, max(b.g, b.b)) - 1.0) * .8, 0.0, 1.0)); return clamp(mix(a, b, .35), 0.0, 1.0); }
      void main(){ vec2 u = vUv * uS; vec3 c = texture(tC, u).rgb; float d = lin(texture(tD, u).r);
        if (uOn.x > .5) { float cc = max(cocF(d), cocN(d)); vec4 f = texture(tF, clamp(u, uP, uS - uP)); c = mix(c, f.rgb / max(f.a, 1e-4), smoothstep(.02, .3, cc) * step(2e-3, f.a)); }
        vec3 b = texture(tB, clamp(u, uP, uS - uP)).rgb; c += b * uK.y;
        if (uOn.y > .5) c += texture(tR, clamp(u, uP * 2., uS - uP * 2.)).rgb * uK.z;
        vec2 q = vUv - .5; c *= 1.0 - uK.x * smoothstep(.22, .86, length(q * vec2(1.05, 1.0))) ;
        c = mix(c, uVeilC, uVeil);
        c = film(c * uG.x);
        float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, uG.y); c = clamp((c - .5) * uG.z + .5, 0.0, 1.0);
        c = pow(c, vec3(1.0)); c += uLift * (1.0 - l) * (1.0 - l); c *= mix(vec3(1.0), uGain, smoothstep(.15, .9, l));
        c = clamp(c, 0.0, 1.0); c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1.0 / 2.4)) - .055, step(.0031308, c));
        float n = h(gl_FragCoord.xy + fract(uT) * 517.0) - .5; c += n * (uK.w * (1.0 - .5 * l) + 1.0 / 255.0);
        o = vec4(c * uFade, 1.0); }`, {
      tC: T(), tD: T(), tB: T(), tF: T(), tR: T(), uS: { value: new THREE.Vector2(1, 1) }, uP: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(.1, 900) }, uD: { value: new THREE.Vector4(5, 1, 0, 0) }, uG: { value: new THREE.Vector4(1, 1, 1, 1) }, uLift: { value: new THREE.Vector3() }, uGain: { value: new THREE.Vector3(1, 1, 1) }, uK: { value: new THREE.Vector4(.3, .6, 0, .02) }, uT: { value: 0 }, uFade: { value: 1 }, uVeil: { value: 0 }, uVeilC: { value: new THREE.Vector3() }, uOn: { value: new THREE.Vector4() },
    }); void S;
    this.q = new THREE.Mesh(tri, this.mO); this.q.frustumCulled = false; this.sc.add(this.q); this.scale(1);
  }
  /** ішкі ажыратымдылық үлесі: жад қайта бөлінбейді */
  scale(s: number) { this.s = clamp(s, .35, 1); this.w = Math.round(this.W * this.s / 2) * 2; this.h = Math.round(this.H * this.s / 2) * 2; }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null, w = this.W, h = this.H) { if (to) to.viewport.set(0, 0, Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); else this.r.setViewport(0, 0, w, h); this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  private src(m: THREE.ShaderMaterial, t: THREE.WebGLRenderTarget, w: number, h: number) { m.uniforms.t.value = t.texture; m.uniforms.px.value.set(1 / t.width, 1 / t.height); m.uniforms.uS.value.set(Math.round(w) / t.width, Math.round(h) / t.height); }
  compile() { for (const m of [this.mB, this.mD, this.mU, this.mF, this.mF2, this.mR0, this.mR, this.mO]) { this.q.material = m; this.r.compile(this.sc, this.cam); } }
  begin() { this.r.info.reset(); this.rt.viewport.set(0, 0, this.w, this.h); this.r.setRenderTarget(this.rt); this.r.clear(true, true, false); }
  end(cam: THREE.PerspectiveCamera, g: Grade, d: Dof, t: number, sun: THREE.Vector3 | null, fade = 1, veil = 0, out: THREE.WebGLRenderTarget | null = null) {
    const { w, h } = this, D = this.down, Up = this.up, n = D.length;
    this.src(this.mB, this.rt, w, h); this.pass(this.mB, D[0], w / 2, h / 2);
    for (let i = 1; i < n; i++) { this.src(this.mD, D[i - 1], w / 2 ** i, h / 2 ** i); this.pass(this.mD, D[i], w / 2 ** (i + 1), h / 2 ** (i + 1)); }
    let last = D[n - 1]; for (let i = n - 2; i >= 0; i--) { this.src(this.mU, last, w / 2 ** (i + 2), h / 2 ** (i + 2)); this.mU.uniforms.b.value = D[i].texture; this.mU.uniforms.k.value = .62; this.pass(this.mU, Up[i], w / 2 ** (i + 1), h / 2 ** (i + 1)); last = Up[i]; }
    const dof = this.useDof && (d.far > .01 || d.near > .01), O = this.mO.uniforms;
    if (dof) {
      this.src(this.mF, this.rt, w, h); const F = this.mF.uniforms; F.tD.value = this.rt.depthTexture; F.nf.value.set(cam.near, cam.far); F.uD.value.set(d.f, d.far, d.near, 0); this.pass(this.mF, this.far[0], w / 2, h / 2);
      this.src(this.mF2, this.far[0], w / 2, h / 2); this.mF2.uniforms.R.value = 11 * h / 1080; this.pass(this.mF2, this.far[1], w / 2, h / 2);
    }
    let rays = 0;
    if (this.useRays && sun && g.rays > .01) {
      const p = sun.clone().multiplyScalar(500).add(cam.position).project(cam), f = new THREE.Vector3(); cam.getWorldDirection(f); const k = clamp((f.dot(sun) - .25) / .35); rays = g.rays * k;
      if (rays > .01) { const sx = p.x * .5 + .5, sy = p.y * .5 + .5; this.src(this.mR0, this.rt, w, h); this.mR0.uniforms.tD.value = this.rt.depthTexture; this.mR0.uniforms.sun.value.set(sx, sy); this.pass(this.mR0, this.ray[0], w / 4, h / 4); this.src(this.mR, this.ray[0], w / 4, h / 4); this.mR.uniforms.sun.value.set(sx, sy); this.pass(this.mR, this.ray[1], w / 4, h / 4); }
    }
    O.tC.value = this.rt.texture; O.tD.value = this.rt.depthTexture; O.tB.value = last.texture; O.tF.value = this.far[1].texture; O.tR.value = this.ray[1].texture; O.uS.value.set(w / this.W, h / this.H); O.uP.value.set(1 / this.W, 1 / this.H); O.nf.value.set(cam.near, cam.far); O.uD.value.set(d.f, d.far, d.near, 0);
    O.uG.value.set(g.exp, g.sat, g.con, 1); O.uLift.value.set(g.lift.r, g.lift.g, g.lift.b); O.uGain.value.set(g.gain.r, g.gain.g, g.gain.b); O.uK.value.set(g.vig, g.bloom, rays, g.grain); O.uT.value = t; O.uFade.value = fade; O.uVeil.value = veil; O.uOn.value.set(dof ? 1 : 0, rays > .01 ? 1 : 0, 0, 0);
    this.pass(this.mO, out, out ? out.width : this.W, out ? out.height : this.H); this.r.setRenderTarget(null);
  }
  /** бұлыңғыр фон (дәйексөз тақтасы үшін) */
  get blurTex() { return this.up[2].texture; }
}
