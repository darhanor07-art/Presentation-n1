// World: moonlit dunes, the soil cut-away chamber (open at z = +2.5), water table.
// Layout: upper desert (y ~ 0) lies behind the cut (z < 2.5); in front of it the desert is lowered to the
// chamber floor (y = -8) so the camera can look into the open chamber at every height.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Smooth, clamp, smoothstep } from './util.js';

export const CUT_Z = 2.5;
export const BOX = { x0: -9, x1: 9, y0: -8, y1: 0, z0: -4.5, z1: CUT_Z };
const FLOOR_Y = -8;

// ---- dune height field (shared by JS geometry and nothing else) ----
function duneRaw(x, z) {
  let h = 0;
  h += Math.sin(x * 0.055 + 0.9 * Math.sin(z * 0.035 + 1.2)) * 2.7;
  h += Math.sin((x * 0.55 + z) * 0.04 + 1.7) * 2.2;
  h += Math.sin(x * 0.12 - z * 0.1 + 0.4) * 0.9;
  h += Math.sin(z * 0.07 + x * 0.02 + 2.0) * 1.6;
  return h;
}
function upperH(x, z) {
  const r = Math.hypot(x, z * 1.0);
  const amp = smoothstep(16, 46, r) * (1 + 0.8 * smoothstep(46, 90, r));
  const edge = smoothstep(0.0, 16.0, Math.abs(z - CUT_Z)); // calm the desert along the cut
  return amp * duneRaw(x, z) * (0.35 + 0.65 * edge) + 0.0;
}
function lowerH(x, z) {
  const amp = smoothstep(14, 60, z) * 0.9 + smoothstep(30, 90, Math.abs(x)) * 0.6;
  return FLOOR_Y + amp * (duneRaw(x * 1.3 + 40, z * 1.1) * 0.7 + 2.0);
}

function gridGeometry(x0, x1, z0, z1, nx, nz, hf) {
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
  const idx = [];
  let k = 0;
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz;
      pos[k++] = x; pos[k++] = hf(x, z); pos[k++] = z;
    }
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const SAND_VS_PARS = 'varying vec3 vWPos;\n';
const NOISE2 = /* glsl */ `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float ripH(vec2 p){
  float warp = vn2(p * 0.22) * 2.2 + vn2(p * 0.9) * 0.45;
  float r = sin(dot(p, vec2(0.93, 0.36)) * 6.2 + warp * 3.0);
  r = 1.0 - abs(r);
  return r * (0.55 + 0.45 * vn2(p * 0.5)) + vn2(p * 6.0) * 0.18;
}`;

function sandMaterial(lower) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x8c7650, roughness: 0.96, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + SAND_VS_PARS)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${SAND_VS_PARS}${NOISE2}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         { float bl = vn2(vWPos.xz * 0.06) * 0.35 + vn2(vWPos.xz * 0.6) * 0.15;
           diffuseColor.rgb *= 0.78 + bl;
           diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 0.97, 0.88), vn2(vWPos.xz * 0.03));
           ${lower ? 'diffuseColor.rgb *= mix(0.40, 0.025, smoothstep(2.5, 16.0, vWPos.z));' : ''} }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         { vec2 q = vWPos.xz; float e = 0.12;
           float h0 = ripH(q); float hx = ripH(q + vec2(e, 0.0)); float hz = ripH(q + vec2(0.0, e));
           vec3 pert = vec3(-(hx - h0), 0.0, -(hz - h0)) / e * 0.075;
           float fadeD = 1.0 - smoothstep(12.0, 42.0, length(vWPos - cameraPosition));
           normal = normalize(normal + (viewMatrix * vec4(pert * fadeD, 0.0)).xyz); }`,
      );
  };
  mat.customProgramCacheKey = () => 'sand-' + (lower ? 'L' : 'U');
  return mat;
}

const SOIL_VS = /* glsl */ `
varying vec3 vW;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const SOIL_FS = /* glsl */ `
precision highp float;
uniform float uTime;
uniform vec3 uFillPos;
uniform float uFill;
uniform float uNur;
uniform float uWet;
varying vec3 vW;
float hash13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  float a = hash13(i), b = hash13(i+vec3(1,0,0)), c = hash13(i+vec3(0,1,0)), d = hash13(i+vec3(1,1,0));
  float e = hash13(i+vec3(0,0,1)), g = hash13(i+vec3(1,0,1)), h = hash13(i+vec3(0,1,1)), k = hash13(i+vec3(1,1,1));
  return mix(mix(mix(a,b,f.x), mix(c,d,f.x), f.y), mix(mix(e,g,f.x), mix(h,k,f.x), f.y), f.z);
}
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.07 + 5.3; a *= 0.5; } return s; }
void main(){
  vec3 p = vW;
  float warp = (fbm(vec3(p.x * 0.33, p.y * 0.5, p.z * 0.33)) - 0.5) * 0.7 + 0.1 * sin(p.x * 1.3 + p.z * 0.9);
  float y = p.y + warp;
  vec3 cSand = vec3(0.60, 0.46, 0.28);
  vec3 cLoam = vec3(0.30, 0.20, 0.13);
  vec3 cClay = vec3(0.44, 0.24, 0.16);
  vec3 cGrav = vec3(0.36, 0.34, 0.33);
  vec3 cWet  = vec3(0.10, 0.15, 0.21);
  vec3 c = cWet;
  c = mix(c, cGrav, smoothstep(-7.0, -6.6, y));
  c = mix(c, cClay, smoothstep(-5.3, -4.8, y));
  c = mix(c, cLoam, smoothstep(-2.8, -2.3, y));
  c = mix(c, cSand, smoothstep(-0.75, -0.45, y));
  // thin laminations
  c *= 0.92 + 0.08 * sin(y * 22.0 + fbm(p * 1.5) * 6.0);
  // pebbles (clay & gravel)
  vec3 q = p * 6.5;
  vec3 id = floor(q); vec3 f = fract(q) - 0.5;
  float hh = hash13(id);
  float peb = step(0.80, hh) * smoothstep(0.36, 0.26, length(f)) * smoothstep(-2.4, -3.4, p.y);
  vec3 pc = mix(vec3(0.55, 0.52, 0.48), vec3(0.28, 0.25, 0.23), hash13(id + 7.0));
  c = mix(c, pc, peb);
  c *= 0.74 + 0.5 * fbm(p * 11.0);
  float depthK = smoothstep(0.0, -7.5, min(p.y, 0.0));
  c *= mix(1.0, 0.55, depthK);
  // lighting: cool ambient + warm fill + nur glow
  float d = length(uFillPos - p);
  float att = 1.0 / (1.0 + 0.030 * d * d);
  vec3 fill = vec3(1.0, 0.70, 0.40) * uFill * att;
  float inside = step(abs(vW.x), 9.03) * step(vW.z, 2.48) * step(-4.55, vW.z);
  vec3 amb = mix(vec3(0.15, 0.19, 0.31), vec3(0.075, 0.095, 0.17), inside);
  vec3 col = c * (amb + fill + vec3(1.0, 0.8, 0.5) * uNur * 0.10);
  // wet glow near water table
  col += vec3(0.03, 0.09, 0.13) * smoothstep(-6.2, -7.6, p.y) * uWet * 0.5;
  gl_FragColor = vec4(col, 1.0);
}`;

const WATER_VS = /* glsl */ `
varying vec3 vW;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const WATER_FS = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uBright;
uniform vec3 uColor;
varying vec3 vW;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
void main(){
  vec3 nn = normalize(cross(dFdx(vW), dFdy(vW)));
  float top = step(0.5, abs(nn.y));
  vec2 p = top > 0.5 ? vW.xz : vW.xy;
  float t = uTime * 0.25;
  float w1 = vn(p * 1.4 + vec2(t, -t * 0.7));
  float w2 = vn(p * 2.9 - vec2(t * 0.8, t));
  float caustic = pow(1.0 - abs(sin((w1 + w2) * 7.0 + t * 2.0)), 14.0);
  float shimmer = 0.5 + 0.5 * sin(p.x * 3.1 + p.y * 2.3 + t * 3.0 + w1 * 6.0);
  // sparkle concentrated along the top edge of the band
  float edgeK = top > 0.5 ? 0.55 : exp(-abs(vW.y + 6.8) * 2.6);
  float rr = length(vW.xz - vec2(0.0, 0.1));
  float ph = fract(uTime * 0.16);
  float ring = top * smoothstep(0.28, 0.0, abs(rr - ph * 6.0)) * (1.0 - ph) * uBright;
  float glow = top * exp(-rr * rr * 0.35) * uBright;
  vec3 deep = vec3(0.010, 0.026, 0.040);
  vec3 col = deep + uColor * (0.020 * shimmer + 0.55 * caustic * edgeK * (0.6 + 0.8 * uBright) + 0.9 * ring + 0.16 * glow);
  float a = top > 0.5 ? 0.62 : 0.50 * smoothstep(-8.1, -6.7, vW.y);
  gl_FragColor = vec4(col, clamp(a + 0.2 * glow, 0.0, 0.85));
}`;

export function createGround(opts = {}) {
  const reduced = !!opts.reducedMotion;
  const group = new THREE.Group();
  group.name = 'Ground';
  const disposables = [];

  // desert surfaces
  const upGeo = gridGeometry(-95, 95, -95, 100, 126, 130, upperH);
  const loGeo = gridGeometry(-95, 95, CUT_Z, 100, 80, 54, lowerH);
  const upMat = sandMaterial(false), loMat = sandMaterial(true);
  const upper = new THREE.Mesh(upGeo, upMat), lower = new THREE.Mesh(loGeo, loMat);
  upper.receiveShadow = true;
  lower.receiveShadow = true;
  upper.frustumCulled = lower.frustumCulled = false;
  group.add(upper, lower);
  disposables.push(upGeo, loGeo, upMat, loMat);

  // soil chamber + cliff face (one merged mesh)
  const parts = [];
  const plane = (w, h, fn) => {
    const g = new THREE.PlaneGeometry(w, h);
    fn(g);
    parts.push(g.toNonIndexed ? g.toNonIndexed() : g);
  };
  const cx = (BOX.x0 + BOX.x1) / 2, cy = (BOX.y0 + BOX.y1) / 2, cz = (BOX.z0 + BOX.z1) / 2;
  const W = BOX.x1 - BOX.x0, Hh = BOX.y1 - BOX.y0, D = BOX.z1 - BOX.z0;
  plane(W, Hh, (g) => g.translate(cx, cy, BOX.z0)); // back wall (faces +z)
  plane(D, Hh, (g) => { g.rotateY(Math.PI / 2); g.translate(BOX.x0, cy, cz); }); // left wall (faces +x)
  plane(D, Hh, (g) => { g.rotateY(-Math.PI / 2); g.translate(BOX.x1, cy, cz); }); // right wall
  plane(W, D, (g) => { g.rotateX(-Math.PI / 2); g.translate(cx, BOX.y0 + 0.01, cz); }); // floor
  plane(W, D, (g) => { g.rotateX(Math.PI / 2); g.translate(cx, BOX.y1 - 0.03, cz); }); // ceiling (faces down)
  // cliff skirts left/right of the opening, following the desert edge height
  const skirt = (xa, xb) => {
    const n = Math.max(2, Math.round(Math.abs(xb - xa) / 2));
    const pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const x = xa + ((xb - xa) * i) / n;
      pos.push(x, upperH(x, CUT_Z) + 0.02, CUT_Z, x, FLOOR_Y, CUT_Z);
    }
    for (let i = 0; i < n; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      if (xb > xa) idx.push(a, b, c, c, b, d); else idx.push(a, c, b, c, d, b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    parts.push(g.toNonIndexed());
  };
  skirt(-95, BOX.x0);
  skirt(BOX.x1, 95);
  const soilGeo = mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); return g; }));
  const soilU = {
    uTime: { value: 0 }, uFillPos: { value: new THREE.Vector3(0, -2.6, 2.8) }, uFill: { value: 1.3 }, uNur: { value: 0 }, uWet: { value: 1 },
  };
  const soilMat = new THREE.ShaderMaterial({ vertexShader: SOIL_VS, fragmentShader: SOIL_FS, uniforms: soilU, side: THREE.DoubleSide });
  const soil = new THREE.Mesh(soilGeo, soilMat);
  soil.frustumCulled = false;
  group.add(soil);
  disposables.push(soilGeo, soilMat);
  parts.forEach((g) => g.dispose());

  // cut rim (lighter strip around the opening)
  {
    const rimParts = [];
    const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); rimParts.push(g); };
    box(W + 0.5, 0.22, 0.14, cx, -0.15, CUT_Z + 0.02);
    box(W + 0.5, 0.2, 0.14, cx, FLOOR_Y + 0.05, CUT_Z + 0.02);
    box(0.2, Hh, 0.14, BOX.x0 - 0.05, cy, CUT_Z + 0.02);
    box(0.2, Hh, 0.14, BOX.x1 + 0.05, cy, CUT_Z + 0.02);
    const rimGeo = mergeGeometries(rimParts);
    rimParts.forEach((g) => g.dispose());
    const rimMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.27, 0.2, 0.13) });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.frustumCulled = false;
    rim.receiveShadow = false;
    group.add(rim);
    disposables.push(rimGeo, rimMat);
  }

  // water table
  const waterU = { uTime: { value: 0 }, uBright: { value: 0.0 }, uColor: { value: new THREE.Color('#6cc4e0') } };
  const wGeos = [];
  {
    const top = new THREE.PlaneGeometry(W, D);
    top.rotateX(-Math.PI / 2);
    top.translate(cx, -6.8, cz);
    const front = new THREE.PlaneGeometry(W, 1.2);
    front.translate(cx, -7.4, CUT_Z - 0.06);
    wGeos.push(top.toNonIndexed(), front.toNonIndexed());
    top.dispose(); front.dispose();
    for (const g of wGeos) { g.deleteAttribute('uv'); g.deleteAttribute('normal'); }
  }
  const waterGeo = mergeGeometries(wGeos);
  wGeos.forEach((g) => g.dispose());
  const waterMat = new THREE.ShaderMaterial({
    vertexShader: WATER_VS, fragmentShader: WATER_FS, uniforms: waterU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.renderOrder = 5;
  water.frustumCulled = false;
  group.add(water);
  disposables.push(waterGeo, waterMat);

  const bright = new Smooth(0, reduced ? 0.001 : 1.2);
  const dryBand = new Smooth(1, 1.2);
  function setQuran(p, instant) {
    bright.set(p >= 0.98 ? 1 : 0, instant);
  }
  function setNur(v) { soilU.uNur.value = v; }
  function update(dt, t) {
    soilU.uTime.value = t;
    waterU.uTime.value = reduced ? 0 : t;
    const m = bright.update(dt);
    waterU.uBright.value = bright.v;
    dryBand.update(dt);
    return m;
  }
  function dispose() {
    disposables.forEach((d) => d.dispose());
  }
  return { group, setQuran, setNur, update, dispose, soilU };
}
