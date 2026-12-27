// The far world: a ridge all round, a nearer swell with wood edges, groves and lone trees, a village with a windmill, thin smoke of far fires.
// It goes with the lens (85 %), so it is always there and always inside the far plane, with a little parallax. Three fixed steps of haze.
import * as THREE from 'three';
import { canvasTex } from '../tex';
import { at, hash, merge, rng, smooth } from '../geo';
import { vnoise } from './land';
import { HAZE, U, lambert, v3 } from './shared';

type G = THREE.BufferGeometry;
function farMat(haze: number, cap: number) {
  return lambert({
    key: 'far' + haze,
    vHead: 'varying float vUp; varying vec3 vW;\n',
    vBegin: 'vec3 transformed = vec3(position); vUp = normal.y; vW = (modelMatrix * vec4(position, 1.0)).xyz;',
    fHead: 'varying float vUp; varying vec3 vW;\n',
    fColor: `diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(1.0), vec3(0.8, 1.5, 0.75), uGreen), 0.8);
      diffuseColor.rgb = mix(diffuseColor.rgb, ${v3('#d5ddf6')}, smoothstep(-0.15, 0.6, vUp + uSnow - 1.0) * uSnow * 0.55);`,
    fLight: `reflectedLight.directDiffuse *= cloudSun(vW.xz);
      #if NUM_DIR_LIGHTS > 0
        reflectedLight.indirectDiffuse += diffuseColor.rgb * directionalLights[0].color * 0.045;
      #endif`,
    fFog: `#ifdef USE_FOG
      // the haze lies thick and bright on the ground and thins out toward the crest, so that whatever stands before it is a clear dark shape
      float low = 1.0 - smoothstep(-1.0, 8.5, vW.y);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, ${HAZE} * mix(vec3(0.74, 0.7, 0.84), vec3(1.0, 0.95, 0.92), low), clamp(max(${haze.toFixed(2)} + 0.42 * low, min(smoothstep(fogNear, fogFar, vFogDepth), ${cap.toFixed(2)} + 0.12 * low)), 0.0, 0.97));
    #endif`,
  }, { vertexColors: true, side: THREE.DoubleSide });
}
/** azimuth a: 0 = straight ahead (-z), + toward +x */
const dir = (a: number): [number, number] => [Math.sin(a), -Math.cos(a)];
const ahead = (a: number) => smooth((Math.cos(a) - 0.2) / 0.8);

function ridge(R: number, h0: number, h1: number, seed: number, cols: string[]): G {
  const N = 480, rows: [number, number][] = [[-34, -1], [-22, 0.3], [-11, 0.72], [0, 1], [10, 0.6]];
  const pos: number[] = [], col: number[] = [], idx: number[] = [], C = cols.map(c => new THREE.Color(c));
  for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI * 2, [dx, dz] = dir(a);
    // f cells of noise round the whole circle, sampled on a circle: no seam (it stood as a cliff straight ahead)
    const P = (f: number, y: number, sd: number) => vnoise(dx * f / 6.2832 + 60 + y * 3.1, dz * f / 6.2832 + 60 + y * 5.7, sd);
    const H = h0 * (0.55 + 0.9 * P(16, seed, seed)) + h1 * ahead(a) + 2.6 * P(52, seed + 2, seed) * P(23, seed + 3, seed) + 0.5 * P(240, seed + 4, seed);
    rows.forEach(([dr, k], j) => {
      const r = R + dr + (P(90, j * 3, seed + 7) - 0.5) * 7;
      pos.push(dx * r, k < 0 ? -5 : H * k, dz * r);
      // fields and fallow in slanting strips
      const c = C[Math.min(C.length - 1, Math.floor(Math.max(0, P(70, j * 1.7, seed + 9) * C.length * 1.3 - 0.15)))];
      const sh = 0.85 + 0.3 * hash(i, j + seed);
      col.push(c.r * sh, c.g * sh, c.b * sh);
    });
  }
  const M = rows.length;
  for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; idx.push(a, b, b + 1, a, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** a painted crown: a lumpy ball, pale on top, violet underneath */
function blob(r: () => number, x: number, y: number, z: number, sx: number, sy: number, top: string, bot: string): G {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position as THREE.BufferAttribute, T = new THREE.Color(top), B = new THREE.Color(bot), C = new THREE.Color(), col = new Float32Array(p.count * 3), s = r() * 90;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = 0.7 + 0.62 * vnoise(a * 2.6 + s, c * 2.6 + b * 2.1, 5);
    C.copy(B).lerp(T, smooth((b + 0.35) / 1.1 + (vnoise(a * 4 + s, b * 4 + c * 3, 6) - 0.5) * 0.7));
    col.set([C.r, C.g, C.b], i * 3);
    p.setXYZ(i, x + a * sx * k, y + b * sy * k, z + c * sx * k);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
const paint = (g: G, c: string): G => merge([[g, c]]);
function tree(r: () => number, out: G[], x: number, z: number, h: number, poplar: boolean) {
  const top = r() < 0.3 ? '#a89a4a' : '#7c8a44', bot = '#3a2e50';
  out.push(paint(at(new THREE.CylinderGeometry(h * 0.025, h * 0.045, h * 0.5, 5), x, h * 0.2, z), '#4a3040'));
  if (poplar) out.push(blob(r, x, h * 0.62, z, h * 0.14, h * 0.45, top, bot));
  else for (let i = 0; i < 6; i++) out.push(blob(r, x + (r() - 0.5) * h * 0.55, h * (0.55 + r() * 0.35), z + (r() - 0.5) * h * 0.4, h * (0.17 + r() * 0.13), h * (0.14 + r() * 0.1), top, bot));
}

export function makeFar() {
  const root = new THREE.Group(), r = rng(555);
  const layer = (parts: G[], haze: number, cap: number) => { const m = new THREE.Mesh(merge(parts), farMat(haze, cap)); m.frustumCulled = false; root.add(m); return m; };

  // step 3: the last ridge
  layer([ridge(258, 4.6, 6.5, 3, ['#7a5a52', '#9c7c50', '#5c5250', '#b0925c', '#6a6048'])], 0.5, 0.86);
  // step 2: a lower swell with wood edges along its crest
  const mid: G[] = [ridge(222, 1.9, 1.2, 13, ['#8a6248', '#b8934e', '#6c6840', '#c4a464', '#7c5040'])];
  for (let n = 0; n < 26; n++) {
    const a0 = n / 26 * Math.PI * 2 + (r() - 0.5) * 0.2;
    if (Math.abs(Math.atan2(Math.sin(a0), Math.cos(a0))) < 0.16) continue;
    const len = 4 + Math.floor(r() * 16), R = 207 + r() * 14;
    for (let i = 0; i < len; i++) {
      const a = a0 + i * 0.0105, [dx, dz] = dir(a), s = 1.3 + r() * 1.8, q = R + (r() - 0.5) * 6;
      mid.push(blob(r, dx * q, 1.2 + s * 0.7 + r(), dz * q, s * 1.15, s * (0.9 + r() * 0.6), '#6e7a42', '#382c4c'));
    }
  }
  layer(mid, 0.33, 0.82);
  // step 1: lone trees, groves, the village. The sector straight ahead stays open for the row of tanks
  const near: G[] = [];
  for (let n = 0; n < 34; n++) {
    const a = r() * Math.PI * 2;
    if (Math.cos(a) > 0.86) continue;
    const R = 148 + r() * 45, k = r() < 0.4 ? 2 + Math.floor(r() * 5) : 1;
    for (let i = 0; i < k; i++) { const [dx, dz] = dir(a + i * 0.017 + (r() - 0.5) * 0.01); tree(r, near, dx * (R + r() * 6), dz * (R + r() * 6), 4 + r() * 5, r() < 0.22); }
  }
  const V = 0.98;
  for (let i = 0; i < 15; i++) {
    const a = V + (i - 7) * 0.022 + (r() - 0.5) * 0.012, R = 160 + r() * 26, [dx, dz] = dir(a), w = 4 + r() * 3.5, h = 2 + r() * 0.8, d = 3.6, ry = -a + (r() - 0.5) * 0.9;
    const roof = new THREE.CylinderGeometry(d * 0.66, d * 0.66, w * 1.08, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
    near.push(paint(at(new THREE.BoxGeometry(w, h, d), dx * R, h / 2, dz * R, 0, ry), r() < 0.7 ? '#e8d8be' : '#a87860'), paint(at(roof, dx * R, h + d * 0.3, dz * R, 0, ry), ['#8a4a34', '#b08a4c', '#6a4a58'][Math.floor(r() * 3)]));
    for (const k of [-0.22, 0.22]) near.push(paint(at(new THREE.BoxGeometry(0.6, 0.8, 0.12).translate(k * w, 0, d / 2), dx * R, h * 0.55, dz * R, 0, ry), '#3a2440'));
    if (i % 3 === 1) tree(r, near, dx * (R - 5) + 2, dz * (R - 5), 5 + r() * 3, i % 2 === 0);
  }
  { // the windmill
    const a = V + 0.21, [dx, dz] = dir(a), R = 152, x = dx * R, z = dz * R;
    near.push(paint(at(new THREE.CylinderGeometry(1.5, 2.7, 7.5, 8), x, 3.75, z), '#8c6c58'), paint(at(new THREE.ConeGeometry(2.1, 2, 8), x, 8.4, z), '#5a3a44'));
    for (let i = 0; i < 4; i++) {
      const sail = merge([[at(new THREE.BoxGeometry(0.22, 7, 0.15), 0, 3.5, 0), '#4a3038'], [at(new THREE.BoxGeometry(1.2, 4.6, 0.08), 0.62, 4.4, 0), '#c8b498']]);
      near.push(at(at(sail, 0, 0, 0, 0, 0, i * Math.PI / 2 + 0.4).translate(0, 0, 2.3), x, 7.4, z, 0, -a));
    }
  }
  layer(near, 0.16, 0.78);

  // far fires: soft standing plumes
  const tex = canvasTex('steppe:plume', 128, 512, g => {
    const q = rng(9);
    for (let i = 0; i < 150; i++) {
      const u = i / 150, y = 505 - u * 480, x = 40 + u * u * 55 + (q() - 0.5) * (10 + u * 34), rr = 6 + u * 24 + q() * 8, gr = g.createRadialGradient(x, y, 0, x, y, rr);
      gr.addColorStop(0, `rgba(255,255,255,${0.2 * (1 - u * 0.7)})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
  });
  const uS = { uOp: { value: 0.6 } };
  const sm = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]), transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D t; uniform float uOp, uT; uniform vec3 fogColor; varying vec2 vUv;
      void main(){ float a = texture2D(t, vUv + vec2(sin(vUv.y * 9.0 - uT * 0.12) * 0.03, 0.0)).a; gl_FragColor = vec4(mix(${v3('#3a2a40')}, fogColor, 0.42 + 0.3 * vUv.y), a * uOp); }`,
  });
  Object.assign(sm.uniforms, { t: { value: tex }, uOp: uS.uOp, uT: U.uT });
  const plumes: G[] = ([[-0.62, 238, 46], [0.34, 248, 34], [-2.2, 236, 30], [2.75, 242, 38]] as const).map(([a, R, h]) => { const [dx, dz] = dir(a); return at(new THREE.PlaneGeometry(h * 0.42, h), dx * R, h / 2 + 2, dz * R, 0, -a); });
  const smoke = new THREE.Mesh(merge(plumes), sm); smoke.frustumCulled = false; smoke.renderOrder = -2; root.add(smoke);

  return {
    root,
    update(cam: THREE.Camera, smokes: number) { root.position.set(cam.position.x * 0.85, 0, cam.position.z * 0.85); uS.uOp.value = smokes; smoke.visible = smokes > 0.01; },
  };
}
