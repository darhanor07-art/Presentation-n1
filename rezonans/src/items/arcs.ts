// The yard's own light things: the arcs a swing seat has swept (s08), and the fireflies that gather round the writing (s06).
// yardArcGold / yardArcGrey: pos = the pivot; state from, to = the swept angles (radians from the vertical), head = where the seat is, k = opacity.
// yardFlies: pos = the middle of the cloud; state k = 0..1, ph.
import * as THREE from 'three';
import { canvasTex } from '../lib/tex';
import { hash } from '../lib/geo';
import type { ItemBuilder, State } from '../types';

function arc(r: number, w: number, col: string, additive: boolean) {
  return () => {
    const N = 96, MAX = 0.9, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const a = -MAX + 2 * MAX * i / N;
      for (const s of [-1, 1]) { const q = r + s * w / 2; pos.push(Math.sin(a) * q, -Math.cos(a) * q, 0); uv.push(a, s); }
      if (i < N) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const u = { uFrom: { value: 0 }, uTo: { value: 0 }, uHead: { value: 0 }, uK: { value: 0 }, uCol: { value: new THREE.Color(col) }, uR: { value: r }, uW: { value: w } };
    const m = new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 v; uniform float uFrom, uTo, uHead, uK, uR, uW; uniform vec3 uCol;
        void main(){
          float past = max(max(uFrom - v.x, v.x - uTo), 0.0) * uR;                       // metres beyond the swept ends
          float d = length(vec2(past, v.y * uW * 0.5)) / (uW * 0.5);                      // round ends
          if (d > 1.0) discard;
          float core = 1.0 - smoothstep(0.35, 0.6, d), soft = 1.0 - smoothstep(0.4, 1.0, d);
          float head = exp(-pow((v.x - uHead) * uR / 0.22, 2.0));
          vec3 c = uCol * (0.85 + 0.9 * head) + vec3(1.0, 0.95, 0.8) * core * head * ${additive ? '0.9' : '0.15'};
          gl_FragColor = vec4(c, uK * (soft * ${additive ? '0.55' : '0.6'} + core * 0.4));
        }`,
    });
    m.name = 'yardArc' + col;
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -1;
    const root = new THREE.Group(); root.add(mesh);
    return { root, set: (s: State) => { u.uFrom.value = s.from ?? 0; u.uTo.value = s.to ?? 0; u.uHead.value = s.head ?? 0; u.uK.value = s.k ?? 0; mesh.visible = (s.k ?? 0) > 0.003; } };
  };
}

const flies: ItemBuilder = () => {
  const map = canvasTex('yard:fly', 64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,230,1)'); r.addColorStop(0.2, 'rgba(255,230,120,0.95)'); r.addColorStop(0.5, 'rgba(255,190,60,0.3)'); r.addColorStop(1, 'rgba(255,190,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const root = new THREE.Group();
  const list = Array.from({ length: 36 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    root.add(s); return s;
  });
  return {
    root,
    set: s => {
      const k = s.k ?? 0, ph = s.ph ?? 0, T = 2 * Math.PI;
      list.forEach((sp, i) => {
        const H = (j: number) => hash(i * 13 + j, 77);
        // they come in from around and settle in a loose oval about the writing
        const a = T * (i / list.length + 0.02 * H(1)), in1 = Math.min(1, Math.max(0, k * 1.6 - H(2) * 0.6)), far = 1 + 1.3 * (1 - in1) ** 2;
        const x = Math.cos(a) * (1.45 + 0.3 * H(3)) * far + 0.09 * Math.sin(T * (ph * 2 + H(4)));
        const y = Math.sin(a) * (0.98 + 0.25 * H(5)) * far + 0.08 * Math.sin(T * (ph * 3 + H(6)));
        sp.position.set(x, y, (H(7) - 0.5) * 0.5);
        const tw = 0.55 + 0.45 * Math.sin(T * (ph * (3 + (i % 4)) + H(8)));
        sp.scale.setScalar((0.08 + 0.1 * H(9)) * (0.7 + 0.5 * tw));
        sp.material.opacity = in1 * tw; sp.visible = in1 > 0.01;
      });
    },
  };
};

export const items: Record<string, ItemBuilder> = {
  yardArcGold: arc(2.74, 0.24, '#ffb41e', true),
  yardArcGrey: arc(2.95, 0.24, '#c6d2f4', false),
  yardFlies: flies,
};
