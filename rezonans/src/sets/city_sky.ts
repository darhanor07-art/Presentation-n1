// THE SKY AND THE CITY BEHIND: a deep blue dome with a milky way, stars that twinkle, the moon with its halo, thin clouds that drift, a hill with lights,
// towers and domes, and row after row of roofs out to 130 m whose windows answer too; smoke from the chimneys.
import * as THREE from 'three';
import { cyl, hash, lathe, rng } from '../lib/geo';
import { drift } from '../lib/loop';
import type { State, V3 } from '../types';
import { Bin, M4, U, instanced, waved } from './city_kit';
import { mat } from '../lib/tex';
import { cloudTex, moonTex, softTex } from './city_tex';

export function buildSky(root: THREE.Group, bin: Bin, chimneys: V3[]) {
  // ---- the dome
  const sm = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uWave; varying vec3 vD;
      float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        float e = vD.y;
        vec3 c = mix(vec3(0.075, 0.12, 0.34), vec3(0.028, 0.05, 0.19), smoothstep(0.0, 0.2, e));
        c = mix(c, vec3(0.006, 0.01, 0.06), smoothstep(0.2, 0.85, e));
        c += vec3(0.07, 0.045, 0.12) * exp(-max(e, 0.0) * 22.0);
        c += vec3(0.16, 0.07, 0.015) * uWave * uWave * exp(-max(e, 0.0) * 16.0);     // the glow the woken city throws up
        // the milky way
        vec3 ax = normalize(vec3(0.62, 0.55, 0.56));
        float b = exp(-pow(dot(vD, ax) / 0.2, 2.0));
        float cl = n(vD * 7.0) * 0.55 + n(vD * 17.0) * 0.3 + n(vD * 41.0) * 0.15;
        c += b * smoothstep(0.28, 0.8, cl) * vec3(0.06, 0.055, 0.14) * smoothstep(0.03, 0.3, e);
        c += b * smoothstep(0.55, 0.85, n(vD * 24.0 + 3.0)) * vec3(0.04, 0.02, 0.06) * smoothstep(0.05, 0.3, e);
        c *= mix(1.0, 0.5, smoothstep(0.05, 0.5, e));
        gl_FragColor = vec4(c, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(240, 40, 24), sm); dome.renderOrder = -20; dome.matrixAutoUpdate = false; root.add(dome);

  // ---- stars
  const rnd = rng(5), pos: number[] = [], dat: number[] = [];
  const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position;
  for (let i = 0; i < 1500; i++) {
    const a = rnd() * 6.283, u = 0.015 + Math.pow(rnd(), 1.3) * 0.96, q = Math.sqrt(1 - u * u), R = 232;
    const big = i % 60 === 0, s = big ? 0.95 + rnd() * 0.5 : 0.24 + rnd() * rnd() * 0.45, ph = rnd(), tone = rnd();
    for (let k = 0; k < oct.count; k++) { pos.push(Math.cos(a) * q * R + oct.getX(k) * s, u * R + oct.getY(k) * s, Math.sin(a) * q * R + oct.getZ(k) * s); dat.push(ph, tone, big ? 1.6 : 0.55 + rnd() * 0.02); }
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('aS', new THREE.Float32BufferAttribute(dat, 3));
  const stm = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute vec3 aS; uniform float uPh; uniform vec4 uN; varying vec3 vC; void main(){
      float t = 0.72 + 0.28 * sin(6.2831 * ((aS.x > 0.5 ? uN.y : uN.x) * uPh + aS.x * 7.0)) + 0.14 * sin(6.2831 * (uN.w * uPh + aS.x * 13.0));
      vC = (aS.y < 0.3 ? vec3(0.65, 0.75, 1.0) : (aS.y > 0.82 ? vec3(1.0, 0.82, 0.6) : vec3(0.95, 0.96, 1.0))) * aS.z * t;
      gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
    fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }',
  });
  const stars = new THREE.Mesh(sg, stm); stars.frustumCulled = false; stars.renderOrder = -19; stars.matrixAutoUpdate = false; root.add(stars);

  // ---- the moon, low over the roofs on the right
  const md = new THREE.Vector3(0.552, 0.078, -1.08).normalize().multiplyScalar(200).add(new THREE.Vector3(3, 17, 31));
  const flat = (map: THREE.Texture, col: string, k: number, size: number, p: THREE.Vector3, add: boolean, order: number) => {
    const m = new THREE.MeshBasicMaterial({ map, color: new THREE.Color(col).multiplyScalar(k), transparent: true, depthWrite: false, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m); q.position.copy(p); q.lookAt(3, 17, 31); q.renderOrder = order; q.updateMatrix(); q.matrixAutoUpdate = false; root.add(q); return m;
  };
  flat(moonTex(), '#fff6e0', 1.25, 9.5, md, false, -17);
  flat(softTex('city_moonhalo', [[0, 0.85], [0.1, 0.5], [0.35, 0.14], [1, 0]]), '#8ea4ff', 0.75, 46, md.clone().multiplyScalar(0.999), true, -16);

  // ---- thin clouds: each drawn twice, half a loop apart
  const ct = cloudTex();
  const clouds: { m: [THREE.Mesh, THREE.Mesh]; x: number; op: number; mats: THREE.MeshBasicMaterial[] }[] = [];
  for (const [x, y, z, w, h, col, op] of [[46, 27, -168, 90, 14, '#8890d8', 0.55], [-78, 18, -170, 110, 14, '#6a5ca8', 0.6], [-30, 58, -180, 130, 22, '#5a68b8', 0.45], [88, 74, -150, 100, 22, '#6a78c8', 0.4]] as [number, number, number, number, number, string, number][]) {
    const mats = [0, 1].map(() => new THREE.MeshBasicMaterial({ color: col, alphaMap: ct, transparent: true, depthWrite: false, fog: false, opacity: op }));
    const m = mats.map(mm => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mm); q.position.set(x, y, z); q.renderOrder = -15; root.add(q); return q; }) as unknown as [THREE.Mesh, THREE.Mesh];
    clouds.push({ m, x, op, mats });
  }

  // ---- the hill with its lights
  const shape = new THREE.Shape(); shape.moveTo(-200, -2);
  const ridge = (x: number) => 9 + 11 * Math.exp(-(((x + 62) / 40) ** 2)) + 7 * Math.exp(-(((x - 80) / 34) ** 2)) + Math.sin(x * 0.11) * 1.2 + Math.sin(x * 0.29) * 0.5;
  for (let x = -200; x <= 200; x += 5) shape.lineTo(x, ridge(x));
  shape.lineTo(200, -2);
  const hill = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: '#141a4c', fog: false })); hill.position.z = -132; hill.updateMatrix(); hill.matrixAutoUpdate = false; root.add(hill);

  // ---- the city behind: blocks, roofs, windows
  const bodyM = waved(mat('city_far', { rough: 0.9 }), 0.55), roofM = waved(mat('city_farroof', { rough: 0.8 }), 0.45);
  const bodies: { m: THREE.Matrix4; c: string }[] = [], roofs: { m: THREE.Matrix4; c: string }[] = [], wins: any[] = [], glints: any[] = [];
  const R = rng(91);
  const block = (x: number, z: number, w: number, h: number, d: number, ry: number) => {
    bodies.push({ m: M4([x, 0, z], ry, w, h, d), c: ['#5a5484', '#6a5a7c', '#4c5080', '#74607a', '#545c8a'][Math.floor(R() * 5)] });
    const flatR = R() < 0.25;
    if (!flatR) roofs.push({ m: M4([x, h, z], ry, w * 1.04, 1.2 + R() * 1.6, d * 1.06), c: ['#6a3c58', '#44406e', '#7a4652', '#35507a'][Math.floor(R() * 4)] });
    else bodies.push({ m: M4([x, h, z], ry, w * 0.4, 1.1, d * 0.4), c: '#3c3c66' });
    // windows on the face toward the square
    const n: V3 = [Math.sin(ry), 0, Math.cos(ry)], r: V3 = [Math.cos(ry), 0, -Math.sin(ry)];
    const cols = Math.max(2, Math.floor(w / 1.9)), rows = Math.floor((h - 2) / 2.7);
    for (let i = 0; i < cols; i++) for (let j = Math.max(0, rows - 4); j < rows; j++) {
      const u = (i + 0.5) / cols * w - w / 2, y = 2.6 + j * 2.7, keep = R();
      if (keep > 0.86) continue;
      const dist = Math.hypot(x, z), wv = 0.5 + 0.44 * Math.min(1, Math.max(0, (dist - 18) / 110)) + (R() - 0.5) * 0.08;
      const p: V3 = [x + n[0] * (d / 2 + 0.06) + r[0] * u, y, z + n[2] * (d / 2 + 0.06) + r[2] * u];
      wins.push({ m: M4(p, ry, 0.85, 1.25, 1), a: [R(), Math.min(0.955, wv), R() < 0.05 ? 1 : 0, R()] });
    }
  };
  // second row right behind the square's fronts, then farther rows
  for (const [x, z, w, h] of [[-19, -23, 8, 17], [-10.5, -24, 7, 14], [-2.5, -25, 8, 12.5], [6.5, -23.5, 7.5, 15.5], [15, -24, 8, 13], [23, -21, 7, 16]]) block(x, z, w, h, 6, 0);
  for (const s of [-1, 1]) for (let z = -16; z < 20; z += 9.2) block(s * (24.5 + R() * 2), z, 8, 10 + R() * 5, 7, -s * 1.45);
  for (let row = 0; row < 9; row++) {
    const z = -36 - row * 10.5;
    for (let x = -100 + R() * 6; x < 100; x += 9 + R() * 4) block(x, z + (R() - 0.5) * 4, 6 + R() * 4, 6 + R() * 7 + (row > 5 ? 2 : 0), 5 + R() * 3, (R() - 0.5) * 0.4);
  }
  for (const s of [-1, 1]) for (let row = 0; row < 4; row++) for (let z = -18; z < 14; z += 10 + R() * 3) block(s * (35 + row * 12 + R() * 4), z, 8, 7 + R() * 6, 7, -s * 1.4);
  const unit = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const tri = new THREE.Shape(); tri.moveTo(-0.5, 0); tri.lineTo(0, 1); tri.lineTo(0.5, 0);
  const gable = new THREE.ExtrudeGeometry(tri, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
  for (const [geo, m, list] of [[unit, bodyM, bodies], [gable, roofM, roofs]] as [THREE.BufferGeometry, THREE.Material, { m: THREE.Matrix4; c: string }[]][]) {
    const im = new THREE.InstancedMesh(geo, m, list.length), c = new THREE.Color();
    list.forEach((q, i) => { im.setMatrixAt(i, q.m); im.setColorAt(i, c.set(q.c)); });
    im.frustumCulled = false; im.matrixAutoUpdate = false; im.receiveShadow = false; root.add(im);
  }

  // ---- towers, a dome, spires
  const tm = waved(mat('city_tower', { vc: true, rough: 0.8 }), 0.55);
  const tower = (x: number, z: number, h: number, r: number, kind: number) => {
    bin.add(tm, cyl(r, r * 0.9, h, 10).translate(x, 0, z), '#575088');
    bin.add(tm, cyl(r * 1.25, r * 1.25, 0.6, 10).translate(x, h, z), '#7a689c');
    if (kind === 0) bin.add(tm, lathe([[r * 1.05, 0], [r * 1.12, r * 0.5], [r * 0.95, r * 1.05], [r * 0.5, r * 1.5], [r * 0.12, r * 1.75], [r * 0.05, r * 2.5]], 14).translate(x, h + 0.6, z), '#3f8a94');
    else bin.add(tm, cyl(r * 1.1, 0.04, r * 3.6, 8).translate(x, h + 0.6, z), '#8a4a68');
    bin.add(tm, new THREE.SphereGeometry(r * 0.14, 8, 6).translate(x, h + 0.6 + (kind ? r * 3.6 : r * 2.55), z), '#e8c070');
    for (let i = -1; i <= 1; i++) wins.push({ m: M4([x + i * r * 0.55, h - 1.6, z + r + 0.05], 0, r * 0.28, 1.2, 1), a: [R(), 0.62 + R() * 0.2, 0, R()] });
  };
  tower(-27, -52, 17, 1.7, 0); tower(-38, -74, 20, 1.3, 1); tower(19, -66, 14, 3.2, 0); tower(33, -90, 22, 1.6, 1); tower(-4, -105, 17, 2.2, 0); tower(56, -60, 15, 1.4, 1); tower(-62, -96, 19, 2.6, 0);
  // lights on the hill
  for (let i = 0; i < 520; i++) {
    const x = -130 + R() * 260, y = ridge(x) - 0.6 - R() * R() * 9;
    glints.push({ m: M4([x, y, -131.5], 0, 0.45 + R() * 0.5, 0.45 + R() * 0.4, 1), a: [R(), 0.72 + R() * 0.23, R() < 0.12 ? 3 : 0, R()] });
  }
  const farM = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'attribute vec4 aA; varying vec2 vUv; varying vec4 vA; varying float vD; void main(){ vUv = uv; vA = aA; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vD = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uWave, uPh; uniform vec4 uN; uniform vec3 uFog; varying vec2 vUv; varying vec4 vA; varying float vD;
      void main(){
        float l = smoothstep(0.0, 0.04, uWave - vA.y);
        float tw = 1.0 + 0.16 * sin(6.2831 * (uN.x * uPh + vA.x * 11.0)) * step(0.4, vA.w) + 0.1 * sin(6.2831 * (uN.z * uPh + vA.x * 29.0));
        vec3 dark = vec3(0.02, 0.03, 0.11);
        if (vA.z > 0.5 && vA.z < 1.5) dark = vec3(0.07, 0.17, 0.36);
        if (vA.z > 2.5) dark = vec3(0.3, 0.22, 0.14);
        vec3 on = (vA.w < 0.25 ? vec3(1.0, 0.45, 0.14) : (vA.w > 0.82 ? vec3(1.0, 0.85, 0.55) : vec3(1.0, 0.62, 0.18))) * (0.85 + 0.6 * fract(vA.x * 5.0)) * tw;
        float bar = step(0.07, abs(vUv.x - 0.5));
        vec3 c = mix(dark, on * mix(0.55, 1.0, bar), l);
        gl_FragColor = vec4(mix(c, uFog, 0.62 * smoothstep(45.0, 200.0, vD)), 1.0);
      }`,
  });
  root.add(instanced(new THREE.PlaneGeometry(1, 1), farM, wins.concat(glints)));

  // ---- smoke from the chimneys
  const smoke = new THREE.ShaderMaterial({
    uniforms: { ...U, map: { value: softTex('city_puff', [[0, 0.85], [0.45, 0.5], [1, 0]]) } },
    vertexShader: `attribute vec4 aA; uniform float uPh; uniform vec4 uN; varying vec2 vUv; varying float vO;
      void main(){ vUv = uv; float u = fract(uN.x * uPh * 0.999999 + aA.x);
        vec3 c = instanceMatrix[3].xyz + vec3(u * u * 2.2 + 0.2 * sin(u * 7.0 + aA.y * 6.0) * u, u * 2.9, 0.0);
        float s = (0.3 + 1.3 * u) * aA.z; vO = smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.55, 1.0, u));
        vec4 mv = viewMatrix * vec4(c, 1.0); mv.xy += position.xy * s; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'uniform sampler2D map; varying vec2 vUv; varying float vO; void main(){ float a = texture2D(map, vUv).a * vO * 0.3; gl_FragColor = vec4(vec3(0.2, 0.19, 0.42), a); }',
    transparent: true, depthWrite: false,
  });
  const puffs: any[] = [];
  chimneys.forEach((p, k) => { for (let i = 0; i < 7; i++) puffs.push({ m: M4(p), a: [i / 7 + hash(k, 3), hash(k, i), 0.85 + 0.3 * hash(k, 9), 0] }); });
  if (puffs.length) { const s = instanced(new THREE.PlaneGeometry(1, 1), smoke, puffs); s.renderOrder = 40; root.add(s); }

  return {
    update(s: State) {
      const d = drift({ ph: s.ph ?? 0, T: s.T ?? 4 });
      for (const c of clouds) {
        c.m[0].position.x = c.x + d.d0 * 5; c.m[1].position.x = c.x + d.d1 * 5;
        c.mats[0].opacity = c.op * d.w0; c.mats[1].opacity = c.op * d.w1;
      }
    },
  };
}
