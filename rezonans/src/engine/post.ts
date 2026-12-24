// The picture after the 3D pass: motion blur (only when the lens is fast), half-resolution depth of field, bloom, grade.
import * as THREE from 'three';

const VERT = `varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
function pass(frag: string, uniforms: Record<string, any>) {
  const u: Record<string, THREE.IUniform> = {};
  for (const k in uniforms) u[k] = { value: uniforms[k] };
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'precision highp float; varying vec2 vUv;\n' + frag, uniforms: u, depthTest: false, depthWrite: false });
}
const COC = `
uniform float near, far, fd, ap;
float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
float coc(float z){ float c = ap * (z - fd) / max(z, 1e-4); return clamp(c, -ap * 1.35, ap * 1.35); }`;

const MOTION = `uniform sampler2D tCol, tDep; uniform mat4 invVP, prevVP; uniform vec2 res;
void main(){
  float d = texture2D(tDep, vUv).x;
  vec4 w = invVP * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); w /= w.w;
  vec4 q = prevVP * w; vec2 v = vUv - (q.xy / q.w * 0.5 + 0.5);
  float l = length(v * res); float mx = res.y * 0.06; if (l > mx) v *= mx / l;
  vec3 c = vec3(0.0); float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  for (int i = 0; i < 9; i++) c += texture2D(tCol, vUv + v * ((float(i) + j) / 8.0 - 0.5)).rgb;
  gl_FragColor = vec4(c / 9.0, 1.0);
}`;

// half size: colour in rgb, circle of confusion (half-buffer texels, signed) in alpha; the strongest near one wins
const DOWN = `uniform sampler2D tCol, tDep; uniform vec2 px; ${COC}
vec3 cap(vec3 c){ float m = max(c.r, max(c.g, c.b)); return m > 12.0 ? c * 12.0 / m : c; }
void main(){ vec3 c = vec3(0.0); float mn = 1e9, mx = -1e9;
  for (int i = 0; i < 4; i++) { vec2 q = vUv + px * 0.5 * vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0);
    c += cap(texture2D(tCol, q).rgb); float k = coc(lin(texture2D(tDep, q).x)); mn = min(mn, k); mx = max(mx, k); }
  gl_FragColor = vec4(c * 0.25, mn < -0.5 ? mn : mx); }`;

const GATHER = `uniform sampler2D t; uniform vec2 px; uniform float R;
#define N 40
void main(){
  vec4 c0 = texture2D(t, vUv); float k0 = c0.a, a0 = abs(k0); 
  vec3 col = c0.rgb; float tot = 1.0, nr = 0.0;
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 0.9;
  float a = jit; 
  for (int i = 1; i <= N; i++) {
    float r = R * sqrt((float(i) - 0.5) / float(N)); a += 2.39996323;
    vec4 s = texture2D(t, vUv + vec2(cos(a), sin(a)) * r * px);
    float ks = s.a, as_ = abs(ks);
    if (ks > k0) as_ = min(as_, a0 * 2.0);
    float m = smoothstep(r - 1.0, r + 1.0, as_);
    col += s.rgb * m; tot += m; if (ks < -1.0 && ks < k0 - 1.0) nr += m * min(1.0, (R * R) / max(as_ * as_, 1.0));
  }
  gl_FragColor = vec4(col / tot, clamp(nr / float(N) * 1.25, 0.0, 1.0));
}`;
const TENT = `uniform sampler2D t; uniform vec2 px;
void main(){ vec2 o = px * 0.75; gl_FragColor = (texture2D(t, vUv + o) + texture2D(t, vUv - o) + texture2D(t, vUv + vec2(o.x, -o.y)) + texture2D(t, vUv + vec2(-o.x, o.y))) * 0.25; }`;

const BRIGHT = `uniform sampler2D t; uniform vec2 px; uniform float expo, thr;
void main(){ vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) { vec3 s = texture2D(t, vUv + px * vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0)).rgb * expo;
    float m = max(s.r, max(s.g, s.b)); float k = max(m - thr, 0.0); k = k * k / (k + 0.6); c += s * (min(k, 6.0) / max(m, 1e-4)); }
  gl_FragColor = vec4(c * 0.25, 1.0); }`;
const DUAL = `uniform sampler2D t; uniform vec2 px;
void main(){ vec3 c = texture2D(t, vUv).rgb * 4.0;
  c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb;
  gl_FragColor = vec4(c * 0.125, 1.0); }`;
const UP = `uniform sampler2D t, tAdd; uniform vec2 px;
void main(){ vec3 c = texture2D(t, vUv + vec2(px.x, 0.0)).rgb + texture2D(t, vUv - vec2(px.x, 0.0)).rgb + texture2D(t, vUv + vec2(0.0, px.y)).rgb + texture2D(t, vUv - vec2(0.0, px.y)).rgb;
  gl_FragColor = vec4(c * 0.25 + texture2D(tAdd, vUv).rgb, 1.0); }`;

const FINAL = `uniform sampler2D tCol, tDep, tDof, tBloom; uniform vec2 px, outRes; uniform float expo, bloom, cocPx, useDof, sharp; ${COC}
vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c)); }
void main(){
  vec3 c = texture2D(tCol, vUv).rgb;
  float blur = 0.0;
  if (useDof > 0.5) {
    vec4 d = texture2D(tDof, vUv);
    float k = abs(coc(lin(texture2D(tDep, vUv).x))) * cocPx;
    blur = max(smoothstep(0.7, 2.6, k), d.a);
  }
  if (sharp > 0.0 && blur < 0.5) {
    vec3 n = texture2D(tCol, vUv + vec2(px.x, 0.0)).rgb + texture2D(tCol, vUv - vec2(px.x, 0.0)).rgb + texture2D(tCol, vUv + vec2(0.0, px.y)).rgb + texture2D(tCol, vUv - vec2(0.0, px.y)).rgb;
    vec3 h = c - n * 0.25;
    c = max(c + clamp(h, -c * 0.25, c * 0.25) * sharp * (1.0 - blur * 2.0), 0.0);
  }
  if (useDof > 0.5) c = mix(c, texture2D(tDof, vUv).rgb, blur);
  c = c * expo + texture2D(tBloom, vUv).rgb * bloom;
  // grade: a touch of saturation, violet in the dark, warm in the light
  float Y = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(Y), c, 1.08), 0.0);
  float shade = 1.0 - smoothstep(0.0, 0.22, Y);
  c = c * mix(vec3(1.0), vec3(0.96, 0.9, 1.12), shade) + vec3(0.0050, 0.0018, 0.0125) * shade;
  // hue-keeping shoulder: identity up to the knee
  float m = max(c.r, max(c.g, c.b));
  if (m > 0.72) { float t = 0.72 + 0.28 * (1.0 - exp(-(m - 0.72) / 0.34)); c *= t / m; c = mix(c, vec3(t), 0.55 * smoothstep(1.4, 6.0, m)); }
  vec2 v = (vUv - 0.5) * vec2(outRes.x / outRes.y, 1.0);
  c *= 1.0 - 0.22 * smoothstep(0.35, 1.05, length(v));
  vec3 s = toSRGB(c);
  // lift the middle: lamp-lit rooms should read bright on a projector, black stays black, lights stay put
  float L = dot(s, vec3(0.2126, 0.7152, 0.0722)); float k = 1.0 - clamp(L, 0.0, 1.0);
  s *= 1.0 + 0.5 * k * k * k * smoothstep(0.0, 0.08, L);
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  gl_FragColor = vec4(s + (n - 0.5) / 255.0, 1.0);
}`;

const rtOpt = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false } as const;

export interface PostArgs {
  near: number; far: number; fd: number; ap: number; expo: number; bloom: number;
  dof: boolean; post: boolean;
  motion?: { invVP: THREE.Matrix4; prevVP: THREE.Matrix4 } | null;
}

export class Post {
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh;
  private half: THREE.WebGLRenderTarget; private gat: THREE.WebGLRenderTarget; private tent: THREE.WebGLRenderTarget;
  private moved: THREE.WebGLRenderTarget | null = null;
  private down: THREE.WebGLRenderTarget[] = []; private up: THREE.WebGLRenderTarget[] = [];
  private m: Record<string, THREE.ShaderMaterial>;
  /** milliseconds of each pass when timing is on */
  timing: ((name: string) => void) | null = null;

  constructor(private r: THREE.WebGLRenderer, private w: number, private h: number, private sw: number, private sh: number) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(g, undefined); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const hw = Math.max(2, sw >> 1), hh = Math.max(2, sh >> 1);
    this.half = new THREE.WebGLRenderTarget(hw, hh, rtOpt); this.gat = new THREE.WebGLRenderTarget(hw, hh, rtOpt); this.tent = new THREE.WebGLRenderTarget(hw, hh, rtOpt);
    for (let i = 0; i < 4; i++) { const o = [Math.max(2, hw >> (i + 1)), Math.max(2, hh >> (i + 1))]; this.down.push(new THREE.WebGLRenderTarget(o[0], o[1], rtOpt)); if (i < 3) this.up.push(new THREE.WebGLRenderTarget(o[0], o[1], rtOpt)); }
    const V = () => new THREE.Vector2(), c = { near: 0.1, far: 100, fd: 1, ap: 1 };
    this.m = {
      motion: pass(MOTION, { tCol: null, tDep: null, invVP: new THREE.Matrix4(), prevVP: new THREE.Matrix4(), res: V() }),
      down: pass(DOWN, { tCol: null, tDep: null, px: V(), ...c }),
      gather: pass(GATHER, { t: null, px: V(), R: 1 }),
      tent: pass(TENT, { t: null, px: V() }),
      bright: pass(BRIGHT, { t: null, px: V(), expo: 1, thr: 1.0 }),
      dual: pass(DUAL, { t: null, px: V() }),
      upm: pass(UP, { t: null, tAdd: null, px: V() }),
      final: pass(FINAL, { tCol: null, tDep: null, tDof: null, tBloom: null, px: V(), outRes: V(), expo: 1, bloom: 0, cocPx: 1, useDof: 0, sharp: 0.35, ...c }),
    };
  }
  private run(name: string, out: THREE.WebGLRenderTarget | null, u: Record<string, any>) {
    const m = this.m[name];
    for (const k in u) { const v = m.uniforms[k].value; if (v && v.isVector2) v.set(u[k][0], u[k][1]); else if (v && v.isMatrix4) v.copy(u[k]); else m.uniforms[k].value = u[k]; }
    this.quad.material = m;
    this.r.setRenderTarget(out);
    this.r.render(this.scene, this.cam);
  }
  render(rt: THREE.WebGLRenderTarget, a: PostArgs) {
    let col: THREE.Texture = rt.texture; const dep = rt.depthTexture!;
    const T = (n: string) => this.timing?.(n);
    if (a.motion && a.post) {
      this.moved ??= new THREE.WebGLRenderTarget(this.sw, this.sh, rtOpt);
      this.run('motion', this.moved, { tCol: col, tDep: dep, invVP: a.motion.invVP, prevVP: a.motion.prevVP, res: [this.sw, this.sh] });
      col = this.moved.texture; T('motion');
    }
    const hw = this.half.width, hh = this.half.height;
    const useDof = a.post && a.dof && a.ap > 0.2;
    // circle of confusion in texels of the half buffer
    const apH = a.ap * hh / 1080;
    if (a.post) {
      this.run('down', this.half, { tCol: col, tDep: dep, px: [1 / this.sw, 1 / this.sh], near: a.near, far: a.far, fd: a.fd, ap: useDof ? apH : 0 });
      T('half');
    }
    let soft = this.half;
    if (useDof) {
      this.run('gather', this.gat, { t: this.half.texture, px: [1 / hw, 1 / hh], R: apH * 1.35 });
      this.run('tent', this.tent, { t: this.gat.texture, px: [1 / hw, 1 / hh] });
      soft = this.tent; T('dof');
    }
    const bloom = a.post ? a.bloom : 0;
    if (bloom > 0) {
      this.run('bright', this.down[0], { t: soft.texture, px: [0.5 / hw, 0.5 / hh], expo: a.expo });
      for (let i = 1; i < 4; i++) this.run('dual', this.down[i], { t: this.down[i - 1].texture, px: [1 / this.down[i - 1].width, 1 / this.down[i - 1].height] });
      let low = this.down[3];
      for (let i = 2; i >= 0; i--) { this.run('upm', this.up[i], { t: low.texture, tAdd: this.down[i].texture, px: [1 / low.width, 1 / low.height] }); low = this.up[i]; }
      T('bloom');
    }
    this.run('final', null, {
      tCol: col, tDep: dep, tDof: soft.texture, tBloom: bloom > 0 ? this.up[0].texture : null, px: [1 / this.sw, 1 / this.sh], outRes: [this.w, this.h],
      expo: a.expo, bloom: bloom * 0.28, cocPx: this.h / 1080, useDof: useDof ? 1 : 0, sharp: a.post ? 0.45 : 0, near: a.near, far: a.far, fd: a.fd, ap: a.ap,
    });
    T('final');
  }
}
