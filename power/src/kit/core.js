import * as THREE from 'three';
import { tex, hasTex, FALLBACK } from '../textures.js';

/* Текущий контекст сцены (ставится deck перед построением). Нужен kit для учёта ресурсов. */
export let CUR = null;
export function setCurrent(ctx) { CUR = ctx; }

export const hide = (o) => { o.userData.bp = 'hide'; return o; };
export const fill = (o) => { o.userData.bp = 'fill'; return o; };
export function shadows(o, cast = true, receive = true) {
  o.traverse((m) => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = receive; } });
  return o;
}
export function setBp(o, v) { o.traverse((m) => { if (m.isMesh || m.isInstancedMesh) m.userData.bp = v; }); return o; }
export function track(x) { if (CUR) CUR.track(x); return x; }

/** canvasTex(draw(ctx2d,w,h), w, h, {repeat}) — процедурная текстура (освобождается вместе со сценой) */
export function canvasTex(draw, w = 512, h = 512, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(opts.repeat[0] ?? opts.repeat, opts.repeat[1] ?? opts.repeat); }
  return track(t);
}

/* Анти-тайлинг: второй сэмпл карты (повёрнутый, 0.37×) + низкочастотный шум яркости в мировых координатах */
function antiTile(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAtW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAtW = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vAtW;
float atH(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float atN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(atH(i),atH(i+vec2(1,0)),f.x), mix(atH(i+vec2(0,1)),atH(i+vec2(1,1)),f.x), f.y); }`)
      .replace('#include <map_fragment>', `
#ifdef USE_MAP
  vec2 uvA = vMapUv;
  vec2 cc = vec2(0.5);
  vec2 d = (vMapUv - cc) * 0.37;
  const float cs = 0.8, sn = 0.6;
  vec2 uvB = cc + vec2(d.x*cs - d.y*sn, d.x*sn + d.y*cs) + vec2(0.31, 0.17);
  vec4 sA = texture2D(map, uvA);
  vec4 sB = texture2D(map, uvB);
  vec4 sampledDiffuseColor = mix(sA, sB, 0.5);
  float lf = atN(vAtW.xz * 0.045 + vAtW.y * 0.02) ;
  sampledDiffuseColor.rgb *= 0.92 + 0.16 * lf;
  diffuseColor *= sampledDiffuseColor;
#endif`);
  };
  m.customProgramCacheKey = () => 'antitile';
}

/** mat(texId | '#hex' | number, {repeat, rotation, rough, metal, emissive, emissiveIntensity, tint, color, side,
 *  transparent, opacity, antiTile, flat, basic, env}) */
export function mat(spec, o = {}) {
  const isColor = typeof spec === 'number' || (typeof spec === 'string' && spec[0] === '#');
  const p = {
    roughness: o.rough ?? 0.85, metalness: o.metal ?? 0,
  };
  if (o.side != null) p.side = o.side;
  if (o.transparent) { p.transparent = true; p.opacity = o.opacity ?? 1; }
  if (o.alphaTest) p.alphaTest = o.alphaTest;
  if (o.emissive != null) { p.emissive = new THREE.Color(o.emissive); p.emissiveIntensity = o.emissiveIntensity ?? 1; }
  if (o.flatShading) p.flatShading = true;
  let useAT = false;
  if (isColor) p.color = new THREE.Color(spec);
  else {
    const t = hasTex(spec) ? tex(spec, { repeat: o.repeat, rotation: o.rotation, offset: o.offset }) : null;
    if (t) { p.map = t; p.color = new THREE.Color(o.tint ?? '#ffffff'); useAT = !!o.antiTile; }
    else p.color = new THREE.Color(o.color ?? FALLBACK[spec] ?? '#999999').multiply(new THREE.Color(o.tint ?? '#ffffff'));
  }
  if (o.map) p.map = o.map;
  let m;
  if (o.basic) { delete p.roughness; delete p.metalness; m = new THREE.MeshBasicMaterial(p); }
  else if (o.phys) { Object.assign(p, o.phys); m = new THREE.MeshPhysicalMaterial(p); }
  else m = new THREE.MeshStandardMaterial(p);
  if (useAT) antiTile(m);
  return m;
}

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function mesh(geo, material, { cast = true, receive = true, pos, rot, bp } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = cast; m.receiveShadow = receive;
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  if (bp) m.userData.bp = bp;
  return m;
}
