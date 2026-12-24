// The set `earth`: the painted planet from space with the radio signals on it (PLAN, part T). R = 10 at the origin, 48 N 67 E faces +z.
// PARTS: the globe (day face, night lights, sea glint, cloud shadows, haze at the rim), a drifting cloud shell, the atmosphere's rim,
// the sun at the upper right edge, a sky with a faint milky way, stars of three sizes, and the signals (earth_signals.ts).
// States: sig 0..1 (the signals light one after another: sig0..sig13, then ours0, ours1), others 0..1, lock 0..1, amp 0..1, run 0..1 (how far our two waves have run toward each other), ph, T.
import * as THREE from 'three';
import type { SetHandle, State, V3 } from '../types';
import { clock, drift, turns } from '../lib/loop';
import { rng } from '../lib/geo';
import { soft } from '../lib/tex';
import { ll, marks, norm, OURS0, OURS1, R } from './earth_geo';
import { cloudTex, dataTex, dayTex, skyTex } from './earth_paint';
import { signals } from './earth_signals';

const SUN = new THREE.Vector3(0.7, 0.56, 0.12).normalize();   // upper right: the terminator runs from the upper left to the lower right
const RAD = Math.PI / 180;

/** a sphere whose uv is the map's own: u = (lon + 180) / 360, v = (lat + 90) / 180 */
function globe(r: number, nx = 180, ny = 90) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const p = ll(-90 + j / ny * 180, -180 + i / nx * 360);
    pos.push(p[0] * r, p[1] * r, p[2] * r); uv.push(i / nx, j / ny);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

const COMMON = `
uniform vec3 uSun, uG0, uG1; uniform float uGold; uniform sampler2D tCloud; uniform vec4 uDrift;
float cloudAt(vec2 uv){
  float a = texture2D(tCloud, uv + vec2(uDrift.x, 0.0)).r, b = texture2D(tCloud, uv + vec2(uDrift.y, 0.0)).r;
  return a * uDrift.z + b * uDrift.w;
}
/* how much of the golden light of the joined wave falls on the place n */
float goldAt(vec3 n){ vec3 ab = uG1 - uG0; float t = clamp(dot(n - uG0, ab) / dot(ab, ab), 0.0, 1.0); vec3 d = n - uG0 - ab * t; return uGold * exp(-dot(d, d) * 18.0); }
`;
const VERT = `varying vec3 vP; varying vec2 vUv; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;

export default function earth(): SetHandle {
  const root = new THREE.Group();
  const U = {
    tDay: { value: dayTex() }, tData: { value: dataTex() }, tCloud: { value: cloudTex() }, uSun: { value: SUN }, uGold: { value: 0 },
    uG0: { value: new THREE.Vector3(...OURS0) }, uG1: { value: new THREE.Vector3(...OURS1) }, uDrift: { value: new THREE.Vector4() },
    uGlint: { value: new THREE.Vector3(...ll(12, 88)) },
  };
  const put = (m: THREE.Mesh, order: number) => { m.renderOrder = order; m.castShadow = m.receiveShadow = false; m.frustumCulled = false; root.add(m); return m; };

  put(new THREE.Mesh(globe(R), new THREE.ShaderMaterial({
    uniforms: U, vertexShader: VERT,
    fragmentShader: COMMON + `
      uniform sampler2D tDay, tData; uniform vec3 uGlint; varying vec3 vP; varying vec2 vUv;
      float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        vec3 n = normalize(vP), v = normalize(cameraPosition - vP);
        vec3 alb = texture2D(tDay, vUv).rgb; vec4 dat = texture2D(tData, vUv);
        float water = dat.g, ndl = dot(n, uSun), day = smoothstep(-0.16, 0.34, ndl);
        float fine = n3(vP * 7.0) * 0.65 + n3(vP * 17.0) * 0.35;
        alb *= 1.0 + (fine - 0.5) * mix(0.42, 0.14, water);
        vec2 toSun = vec2(0.004, 0.005);
        float shadow = cloudAt(vUv + toSun);
        vec3 lit = vec3(1.12, 1.02, 0.9) * (0.5 + 0.85 * max(ndl, 0.0));
        vec3 dark = vec3(0.07, 0.095, 0.24);
        vec3 col = alb * mix(dark, lit, day) * (1.0 - 0.5 * shadow * (0.35 + 0.65 * day));
        col += vec3(0.010, 0.012, 0.042) * (1.0 - day);
        col += alb * vec3(0.55, 0.2, 0.12) * exp(-ndl * ndl * 26.0);
        float glint = pow(max(dot(n, uGlint), 0.0), 90.0);
        float ripple = n3(vP * 12.0);
        col += vec3(1.0, 0.78, 0.45) * water * day * (1.0 - shadow) * (glint * (0.3 + 0.45 * ripple) + 0.06 * pow(max(dot(n, uGlint), 0.0), 9.0));
        // the towns at night
        float night = 1.0 - smoothstep(-0.12, 0.2, ndl);
        col += vec3(1.0, 0.56, 0.16) * pow(dat.r, 1.7) * night * 1.9 * (1.0 - 0.75 * shadow);
        col += vec3(1.0, 0.6, 0.16) * goldAt(n) * (0.2 + alb * 1.9);
        float f = pow(1.0 - max(dot(n, v), 0.0), 2.6);
        col = mix(col, mix(vec3(0.035, 0.045, 0.17), vec3(0.22, 0.52, 1.0), day), f * 0.9);
        gl_FragColor = vec4(col, 1.0);
      }`,
  })), 0);

  put(new THREE.Mesh(globe(R * 1.012), new THREE.ShaderMaterial({
    uniforms: U, vertexShader: VERT, transparent: true, depthWrite: false,
    fragmentShader: COMMON + `
      varying vec3 vP; varying vec2 vUv;
      void main(){
        vec3 n = normalize(vP), v = normalize(cameraPosition - vP);
        float c = cloudAt(vUv); if (c < 0.01) discard;
        float away = cloudAt(vUv - vec2(0.0025, 0.0035));
        float relief = clamp((c - away) * 1.6, -0.3, 0.35);
        float ndl = dot(n, uSun), day = smoothstep(-0.16, 0.34, ndl);
        vec3 col = mix(vec3(0.045, 0.06, 0.15), vec3(1.0, 0.97, 0.98) * (0.55 + 0.5 * max(ndl, 0.0)) - relief * 0.5, day);
        col += vec3(0.7, 0.22, 0.16) * exp(-pow(ndl - 0.02, 2.0) * 30.0) * 0.65;
        col += vec3(1.0, 0.64, 0.2) * goldAt(n) * 1.1;
        float f = pow(1.0 - max(dot(n, v), 0.0), 2.2);
        col = mix(col, mix(vec3(0.05, 0.07, 0.22), vec3(0.4, 0.66, 1.0), day), f * 0.75);
        gl_FragColor = vec4(col, min(1.0, c) * 0.74 * (1.0 - 0.45 * f));
      }`,
  })), 1);

  // the atmosphere's rim: by how close the ray from the lens passes the planet
  put(new THREE.Mesh(new THREE.SphereGeometry(R * 1.14, 96, 64), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    vertexShader: VERT,
    fragmentShader: COMMON + `
      varying vec3 vP;
      void main(){
        vec3 d = normalize(vP - cameraPosition);
        vec3 c = cameraPosition - d * dot(cameraPosition, d);
        float h = length(c) - ${R.toFixed(1)}; vec3 n = normalize(c);
        float ndl = dot(n, uSun), day = smoothstep(-0.35, 0.4, ndl);
        float thin = exp(-max(h, 0.0) / 0.13), wide = exp(-max(h, 0.0) / 0.45);
        vec3 col = mix(vec3(0.10, 0.11, 0.42), vec3(0.22, 0.58, 1.0), day);
        col = col * (thin * 0.9 + wide * 0.32) + vec3(0.62, 0.9, 1.0) * thin * thin * thin * day * 0.55;
        col += vec3(1.0, 0.36, 0.14) * exp(-pow(ndl - 0.0, 2.0) * 18.0) * thin * 0.55;
        col += vec3(1.0, 0.75, 0.45) * pow(max(ndl, 0.0), 14.0) * wide * 1.3;
        float edge = 1.0 - smoothstep(0.7, 1.35, h);
        gl_FragColor = vec4(col * edge, 1.0);
      }`,
  })), 2);

  // the sky far behind
  const sky = new THREE.Mesh(new THREE.SphereGeometry(190, 48, 32), new THREE.MeshBasicMaterial({ map: skyTex(), side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.rotation.set(0.3, 1.2, 0.2); put(sky, -3);

  // stars of three sizes
  const starM = new THREE.ShaderMaterial({
    uniforms: { uPh: { value: 0 }, uN: { value: 3 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aCol; attribute vec2 aQ; attribute float aPh; uniform float uPh, uN; varying vec2 vQ; varying vec3 vC;
      void main(){ vQ = aQ; vC = aCol * (0.82 + 0.3 * sin(6.2831853 * (uPh * uN * (1.0 + floor(aPh * 2.0)) + aPh * 7.0))); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC;
      void main(){ float d = length(vQ); float a = smoothstep(1.0, 0.15, d); float ray = max(0.0, 1.0 - abs(vQ.x * vQ.y) * 30.0) * max(0.0, 1.0 - d) * 0.0; gl_FragColor = vec4(vC * (a + ray), 1.0); }`,
  });
  {
    const rnd = rng(4242), pos: number[] = [], cols: number[] = [], q: number[] = [], ph: number[] = [], idx: number[] = [];
    for (let i = 0; i < 1500; i++) {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u), n: V3 = [s * Math.cos(a), u, s * Math.sin(a)];
      const k = rnd(), size = k < 0.82 ? 0.14 : k < 0.975 ? 0.25 : 0.46, lum = k < 0.82 ? 0.45 + rnd() * 0.45 : k < 0.975 ? 0.9 : 1.6;
      const tint = [[1, 0.93, 0.8], [0.8, 0.88, 1], [1, 1, 1], [1, 0.82, 0.7]][(rnd() * 4) | 0], p = rnd();
      const e1 = norm(Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [0, -n[2], n[1]]), e2: V3 = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]];
      const base = pos.length / 3;
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        pos.push(...[0, 1, 2].map(j => n[j] * 165 + (e1[j] * x + e2[j] * y) * size));
        cols.push(tint[0] * lum, tint[1] * lum, tint[2] * lum); q.push(x, y); ph.push(p);
      }
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(cols, 3));
    g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 2)); g.setAttribute('aPh', new THREE.Float32BufferAttribute(ph, 1)); g.setIndex(idx);
    starM.side = THREE.DoubleSide;
    put(new THREE.Mesh(g, starM), -2);
  }

  // the edge of the sun, peeping round the planet at the upper right
  const sun = ([[1.3, '#fff2d0', 1], [4.2, '#ffb864', 0.55], [11, '#ff7a50', 0.2]] as [number, string, number][]).map(([size, c, op], i) => {
    const s = new THREE.Sprite(soft('earth:sun' + i, c, op, true)); s.material.fog = false;
    s.position.set(8.6, 6.6, -3); s.scale.setScalar(size); s.renderOrder = -1; root.add(s); return { s, size };
  });

  const sig = signals();
  root.add(sig.root);

  return {
    root, marks, lights: [],
    pal: { bg: '#060a1c', hemiTop: '#8fa3d6', hemiBot: '#3a3350', hemi: 1, amb: '#7d86b8', ambI: 0.4, level: 0.9, expo: 1, bloom: 0.55 },
    update(s: State) {
      const c = clock(s), d = drift(c);
      // the clouds creep east at a steady pace whatever the length of the loop
      const k = c.T * 0.0016;
      U.uDrift.value.set(-d.d0 * k, -d.d1 * k, d.w0, d.w1);
      starM.uniforms.uPh.value = c.ph; starM.uniforms.uN.value = turns(c, 2);
      const o = sig.update(s);
      U.uGold.value = o.g * (0.05 + 0.85 * o.q * o.amp);
      sun.forEach(({ s: sp, size }, i) => sp.scale.setScalar(size * (1 + (i ? 0.04 : 0.02) * Math.sin(Math.PI * 2 * (c.ph * turns(c, 2) + i * 0.3)))));
    },
  };
}
