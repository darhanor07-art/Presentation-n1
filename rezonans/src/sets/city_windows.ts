// The windows of the square: every pane, the light it gives, the person who comes to it, the waving hands. All instanced; each glows by itself.
import * as THREE from 'three';
import { hash } from '../lib/geo';
import type { V3 } from '../types';
import { U, instanced, M4 } from './city_kit';
import { FIG, figuresTex, roomsTex, softTex } from './city_tex';

export interface Win { p: V3; ry: number; w: number; h: number; arch: boolean; hero?: boolean; wv: number; far?: boolean }

const COMMON = `uniform float uWave, uPh; uniform vec4 uN; uniform vec3 uFog;
float lit(float w){ float x = clamp((uWave - w) / 0.04, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
vec3 fogged(vec3 c, float d){ return mix(c, uFog, 0.75 * smoothstep(45.0, 190.0, d)); }`;

function paneMat() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, map: { value: roomsTex() } },
    vertexShader: `attribute vec4 aA, aB; varying vec2 vUv; varying vec4 vA, vB; varying float vD; varying vec3 vN, vW;
      void main(){ vUv = uv; vA = aA; vB = aB; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz; vD = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D map; ${COMMON} varying vec2 vUv; varying vec4 vA, vB; varying float vD; varying vec3 vW;
      void main(){
        vec2 q = vUv - vec2(0.5);
        if (vB.x > 0.5) { float yy = (vUv.y - 0.68) / 0.32; if (yy > 0.0 && q.x * q.x * 4.0 + yy * yy > 1.0) discard; }
        float cell = floor(vA.x + 0.5), l = lit(vA.y), night = vA.z, hue = vA.w;
        vec3 room = texture2D(map, (vec2(mod(cell, 4.0), 3.0 - floor(cell / 4.0)) + 0.004 + vUv * 0.992) / 4.0).rgb;
        float lum = dot(room, vec3(0.3, 0.55, 0.15));
        // asleep: dark blue glass with the sky in it and the shapes of the curtains
        float sheen = smoothstep(0.55, 0.0, abs(vUv.x + vUv.y * 0.55 - 0.55 - 0.5 * fract(hue * 7.0)));
        vec3 dark = vec3(0.012, 0.022, 0.085) + vec3(0.02, 0.035, 0.11) * vUv.y + vec3(0.025, 0.04, 0.10) * sheen + vec3(0.012, 0.014, 0.04) * lum;
        if (night > 0.5 && night < 1.5) dark += vec3(0.04, 0.16, 0.34) * (0.3 + lum) * (0.8 + 0.2 * sin(6.2831 * (uN.y * uPh + hue)) * sin(6.2831 * (uN.w * uPh + hue * 3.0)));
        if (night > 1.5) dark += vec3(0.22, 0.09, 0.02) * room * smoothstep(0.75, 0.0, length(q - vec2(0.18, -0.2)));
        vec3 tint = mix(vec3(1.0, 0.84, 0.52), vec3(1.05, 1.0, 0.82), step(0.72, hue));
        tint = mix(tint, vec3(1.08, 0.66, 0.4), step(hue, 0.2));
        float fl = 1.0 + 0.045 * sin(6.2831 * (uN.x * uPh + hue * 9.0)) + 0.025 * sin(6.2831 * (uN.z * uPh + hue * 5.0));
        vec3 on = room * tint * (1.05 + 0.5 * fract(hue * 13.0)) * fl * (1.0 - 0.32 * vB.y);
        gl_FragColor = vec4(fogged(mix(dark, on, l), vD), 1.0);
      }`,
  });
}
function haloMat() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, map: { value: softTex('city_halo', [[0, 1], [0.3, 0.55], [0.65, 0.14], [1, 0]]) } },
    vertexShader: `attribute vec4 aA; varying vec2 vUv; varying vec4 vA; varying float vD; void main(){ vUv = uv; vA = aA; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vD = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D map; ${COMMON} varying vec2 vUv; varying vec4 vA; varying float vD;
      void main(){ float a = texture2D(map, vUv).a * lit(vA.y) * vA.z; gl_FragColor = vec4(vec3(1.0, 0.48, 0.1) * a, 0.0) * (1.0 - 0.6 * smoothstep(45.0, 190.0, vD)); }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
}
/** aA = (cell, wv, turns, phase), aB = (kind: 0 person, 1 hand, 2 always there, 3 window1, flip, sway, 0) */
export function figureMat() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, map: { value: figuresTex() } },
    vertexShader: `attribute vec4 aA, aB; uniform float uPh; uniform vec4 uN; varying vec2 vUv; varying vec4 vA, vB; varying float vD;
      void main(){
        vA = aA; vB = aB;
        float a = 6.2831853, ph = aA.w * a;
        vec3 p = position;                                    // a unit quad standing on y = 0
        if (aB.x > 0.5 && aB.x < 1.5) { float r = 0.42 * sin(a * uN.z * uPh + ph); p.xy = mat2(cos(r), sin(r), -sin(r), cos(r)) * p.xy; }
        else { float r = aB.z * (sin(a * uN.x * uPh + ph) + 0.4 * sin(a * uN.y * uPh + ph * 2.0)); p.x += r * p.y; p.y *= 1.0 + aB.z * 0.35 * sin(a * uN.y * uPh + ph); }
        float x = aB.y > 0.5 ? 1.0 - uv.x : uv.x;
        vUv = (vec2(mod(aA.x, ${FIG.cols}.0) + x, ${FIG.rows - 1}.0 - floor(aA.x / ${FIG.cols}.0) + uv.y)) / vec2(${FIG.cols}.0, ${FIG.rows}.0);
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0); vD = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D map; ${COMMON} varying vec2 vUv; varying vec4 vA, vB; varying float vD;
      void main(){
        vec4 t = texture2D(map, vUv);
        float l = vB.x > 1.5 && vB.x < 2.5 ? 1.0 : lit(vA.y + 0.012);
        float al = t.a * smoothstep(0.02, 0.6, l);
        if (al < 0.02) discard;
        vec3 c = t.rgb * vec3(0.9, 0.78, 0.66);
        if (vB.x > 1.5 && vB.x < 2.5) c = mix(t.rgb * vec3(0.16, 0.18, 0.36), t.rgb * vec3(0.75, 0.6, 0.55), lit(0.3));
        gl_FragColor = vec4(fogged(c, vD), al);
      }`,
    transparent: true, depthWrite: true, side: THREE.DoubleSide, forceSinglePass: true,
  });
}

/** the thresholds: the single first window at 0.18, ten by 0.32, all by 0.95, in the order the light reaches them */
export function order(wins: Win[]) {
  const dist = (w: Win) => Math.hypot(w.p[0], w.p[2]) + 0.7 * w.p[1];
  const hero = wins.findIndex(w => w.hero);
  wins[hero].wv = 0.18;
  // nine near neighbours that the speaker's shot can see, scattered over the fronts
  const cand = wins.map((w, i) => ({ w, i })).filter(q => q.i !== hero && !q.w.far && q.w.p[2] < -12 && q.w.p[0] > -10 && q.w.p[0] < 11 && q.w.p[1] > 3 && q.w.p[1] < 10)
    .sort((a, b) => hash(a.i, 7) - hash(b.i, 7)).slice(0, 9);
  cand.forEach((q, k) => q.w.wv = 0.236 + k * 0.0098);
  const taken = new Set([hero, ...cand.map(q => q.i)]);
  const rest = wins.map((w, i) => ({ w, i })).filter(q => !taken.has(q.i)).sort((a, b) => dist(a.w) + hash(a.i, 9) * 5 - dist(b.w) - hash(b.i, 9) * 5);
  // few at first, then a flood
  rest.forEach((q, k) => { const u = (k + 1) / rest.length; q.w.wv = 0.34 + 0.61 * Math.pow(u, 0.72); });
}

export function buildWindows(wins: Win[]) {
  const quad = new THREE.PlaneGeometry(1, 1), stand = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const panes: any[] = [], halos: any[] = [], figs: any[] = [];
  const cells = Array.from({ length: FIG.people }, (_, i) => i);
  let persons = 0;
  wins.forEach((w, i) => {
    const n: V3 = [Math.sin(w.ry), 0, Math.cos(w.ry)], r: V3 = [Math.cos(w.ry), 0, -Math.sin(w.ry)];
    const at = (out: number, along = 0, up = 0): V3 => [w.p[0] + n[0] * out + r[0] * along, w.p[1] + up, w.p[2] + n[2] * out + r[2] * along];
    const night = !w.hero && hash(i, 31) < 0.075 ? (hash(i, 32) < 0.55 ? 1 : 2) : 0;
    const cell = Math.floor(hash(i, 3) * 16);
    panes.push({ m: M4(at(0.034), w.ry, w.w, w.h), a: [w.hero ? 10 : cell, w.wv, night, w.hero ? 0.077 : hash(i, 5)], b: [w.arch ? 1 : 0, w.hero ? 1 : 0, 0, 0] });
    halos.push({ m: M4(at(w.hero ? 0.09 : 0.3), w.ry, w.w * 2.9, w.h * 2.3), a: [0, w.wv, w.hero ? 0.55 : 0.1 + 0.08 * hash(i, 41), 0] });
    const hp = hash(i, 11);
    if (w.hero) return;                                   // window1 has its own people
    if (hp > 0.44) return;
    persons++;
    let c = cells[(persons * 7) % cells.length];
    if (hp < 0.022) c = FIG.cat; else if (hp < 0.055) c = FIG.couple;
    const lean = c < FIG.people && c % 4 === 1;
    const k = Math.min(w.w * 1.08, w.h * 0.78), side = (hash(i, 13) - 0.5) * w.w * 0.22;
    const turns = [c, w.wv, 0, hash(i, 14)];
    figs.push({ m: M4(at(lean ? 0.17 : 0.075, side, -w.h / 2 + 0.02), w.ry, k, k), a: turns, b: [0, hash(i, 15) < 0.5 ? 1 : 0, c === FIG.cat ? 0.012 : 0.03, 0] });
    if (c < FIG.people && hash(i, 17) < 0.2 && !lean) figs.push({ m: M4(at(0.09, side + (hash(i, 18) < 0.5 ? -1 : 1) * k * 0.34, -w.h / 2 + k * 0.22), w.ry, k * 0.55, k * 0.66), a: [FIG.hand, w.wv, 0, hash(i, 19)], b: [1, 0, 0, 0] });
  });
  const g = new THREE.Group();
  const p = instanced(quad, paneMat(), panes); g.add(p);
  const h = instanced(quad, haloMat(), halos); h.renderOrder = 20; g.add(h);
  const f = instanced(stand, figureMat(), figs); f.renderOrder = 5; g.add(f);
  return { group: g, persons };
}
