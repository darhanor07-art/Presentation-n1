// The date palm: loads assets/palm.glb + assets/palm.json (contract: PLAN §7) or, when they are
// missing, a procedural placeholder with the same node names. Implements all part behaviours (§6.4).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { buildPlaceholder } from './placeholder.js';
import { Sparkles } from './fx.js';
import { MOON_DIR } from './sky.js';
import { GROWTH_KEYS, Smooth, clamp, smoothstep, easeOut, easeInOut, mulberry32 } from './util.js';

const ASSET_BASE = new URL('../../assets/', import.meta.url);

/** GLB мекенжайы: claude.ai артефактінде модель «asset» ретінде жүктелген (.glb файл ретінде
 *  жарияланбайды), сондықтан index.html-дегі <meta name="palm-glb"> оны көрсетеді;
 *  жергілікті нұсқада — assets/palm.glb. */
function glbURL() {
  const m = typeof document !== 'undefined' && document.querySelector('meta[name="palm-glb"]');
  const v = m && m.getAttribute('content');
  if (v && (v.startsWith('/_blob/') || v.startsWith('https://'))) return new URL(v, document.baseURI).href;
  return new URL('palm.glb', ASSET_BASE).href;
}

/** norm -> pulse group */
const NORM_GROUP = {
  quran: 'taproot', kitap: 'kitap', kitap2: 'kitap2', rnk: 'rnk', jawshan: 'armor', tawhid: 'sky', oraza: 'dates',
  tahajjud: 'fronds', duha: 'fronds', sunnah: 'fronds', tarawih: 'fronds', qaza: 'dry', salawat: 'flowers', names99: 'sky',
};
/** norm -> public part id (labels / focus) */
export const NORM_PART = {
  quran: 'taproot', kitap: 'laterals', kitap2: 'laterals', rnk: 'laterals', jawshan: 'armor', tawhid: 'sky', oraza: 'dates',
  tahajjud: 'fronds', duha: 'fronds', sunnah: 'fronds', tarawih: 'fronds', qaza: 'dry', salawat: 'flowers', names99: 'sky',
};
const FROND_K = { tahajjud: 4, duha: 3, sunnah: 3, tarawih: 3 };
const GROUPS = ['taproot', 'kitap', 'kitap2', 'rnk', 'fronds', 'crown', 'dry', 'armor', 'flowers', 'dates'];
const ATTR_RENAME = [['_grow', 'aGrow'], ['_rad', 'aRad'], ['_along', 'aAlong'], ['_frond', 'aFrond']];

// ------------------------------------------------------------------------------------------------
async function loadReal(onProgress) {
  const jsonRes = await fetch(new URL('palm.json', ASSET_BASE));
  if (!jsonRes.ok) throw new Error('palm.json ' + jsonRes.status);
  const json = await jsonRes.json();
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const prog = (e) => { if (onProgress) onProgress(e.loaded, e.total || e.loaded); };
  const primary = glbURL();
  const local = new URL('palm.glb', ASSET_BASE).href;
  let gltf;
  try {
    gltf = await loader.loadAsync(primary, prog);
  } catch (err) {
    if (primary === local) throw err;
    gltf = await loader.loadAsync(local, prog); // asset мекенжайы жоқ ортада (жергілікті сервер)
  }
  return { root: gltf.scene, json };
}

const GOLD = new THREE.Color(1.0, 0.72, 0.25);

/** Patch a MeshStandardMaterial with: desaturation (health), gold pulse emissive, root growth, frond wind. */
function patchMaterial(mat, o) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSat = o.U.uSat;
    sh.uniforms.uPulse = o.U.uPulse;
    let vp = '';
    let vc = '';
    let fp = 'uniform float uSat;\nuniform float uPulse;\n';
    let fc = '';
    let cc = '';
    if (o.kind === 'root') {
      sh.uniforms.uGrowth = o.grow;
      sh.uniforms.uGlow = o.glow;
      vp += 'attribute float aGrow;\nattribute float aRad;\nuniform float uGrowth;\nvarying float vTip;\n';
      vc += `
        float pg = uGrowth * 1.02;
        float dg = pg - aGrow;
        vTip = (dg > 0.0 && dg < 0.016) ? 1.0 - dg / 0.016 : 0.0;
        vec3 axisP = position - normal * aRad;
        float kk = smoothstep(0.0, 0.02, dg);
        transformed = axisP + (position - axisP) * kk;
      `;
      fp += 'uniform float uGlow;\nvarying float vTip;\n';
      fc += 'totalEmissiveRadiance += vec3(1.0, 0.74, 0.28) * vTip * uGlow * 1.9;\n';
      // light cream roots with a soft rim so they stand out against the dark soil
      cc += 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.68, 0.48), 0.8);\n';
      fc += '{ float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.0); totalEmissiveRadiance += vec3(0.95, 0.80, 0.5) * (rim * 0.5 + 0.12); }\n';
    }
    if (o.kind === 'frond') {
      // two-tone leaflets: the underside is lighter and silvery, the crown stays a cool grey-green at night
      cc += `
        {
          float l0 = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb = mix(vec3(l0), diffuseColor.rgb, 0.8) * vec3(0.97, 1.0, 0.97);
          if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l0) * vec3(1.0, 1.1, 1.12) * 1.55 + 0.03, 0.5);
        }
      `;
      // soft translucency when the leaf is backlit by the moon (light and camera on opposite sides)
      fc += `
        {
          vec3 vv = normalize(vViewPosition);
          float back = pow(clamp(-dot(vv, uMoonV), 0.0, 1.0), 2.0);
          float tr = back * (0.35 + 0.65 * abs(dot(normalize(normal), uMoonV)));
          totalEmissiveRadiance += diffuseColor.rgb * vec3(0.55, 0.85, 0.75) * tr * 0.55;
        }
      `;
      sh.uniforms.uTime = o.time;
      sh.uniforms.uWind = o.wind;
      sh.uniforms.uDroop = o.U.uDroop;
      sh.uniforms.uMoonV = o.moonV;
      fp += 'uniform vec3 uMoonV;\n';
      vp += 'attribute float aAlong;\nattribute float aFrond;\nuniform float uTime;\nuniform float uWind;\nuniform float uDroop;\n';
      vc += `
        float a2 = aAlong * aAlong;
        float ph = aFrond * 6.2831853;
        float gust = sin(uTime * 0.9 + ph) * 0.6 + sin(uTime * 2.1 + ph * 3.1 + aAlong * 2.5) * 0.28;
        transformed.x += gust * a2 * 0.20 * uWind;
        transformed.z += cos(uTime * 0.7 + ph * 1.7) * a2 * 0.12 * uWind;
        transformed.y -= a2 * (0.10 * abs(gust) * uWind + uDroop);
      `;
    }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + vp)
      .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + vc);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + fp)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         ${cc}
         { float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)); diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, uSat); }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         totalEmissiveRadiance += vec3(1.0, 0.72, 0.25) * (uPulse * uPulse) * 0.42;
         ${fc}`,
      );
  };
  mat.customProgramCacheKey = () => 'palm-' + o.kind + '-' + mat.type;
  mat.needsUpdate = true;
  return mat;
}

function textureIsBlack(tex) {
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(tex.image, 0, 0, 16, 16);
    const d = x.getImageData(0, 0, 16, 16).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
    return s / (256 * 3) < 3;
  } catch (e) {
    return false;
  }
}

const meshesOf = (obj) => {
  if (!obj) return [];
  if (obj.isMesh) return [obj];
  const out = [];
  obj.traverse((c) => c.isMesh && out.push(c));
  return out;
};

function sampleSorted(arr, t) {
  // arr: [[x,y,z,t],...] with ascending t
  if (!arr || !arr.length) return null;
  if (t <= arr[0][3]) return arr[0];
  for (let i = 1; i < arr.length; i++) {
    if (arr[i][3] >= t) {
      const a = arr[i - 1], b = arr[i];
      const k = (t - a[3]) / Math.max(1e-6, b[3] - a[3]);
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, t];
    }
  }
  return arr[arr.length - 1];
}

const RIPE = [
  [0.0, new THREE.Color('#6f8f3a')], [0.5, new THREE.Color('#dcb23a')], [0.75, new THREE.Color('#bf6a22')], [1.0, new THREE.Color('#6a3414')],
];
function ripeColor(p, out) {
  for (let i = 1; i < RIPE.length; i++) {
    if (p <= RIPE[i][0]) {
      const a = RIPE[i - 1], b = RIPE[i];
      return out.copy(a[1]).lerp(b[1], (p - a[0]) / (b[0] - a[0]));
    }
  }
  return out.copy(RIPE[RIPE.length - 1][1]);
}

// ------------------------------------------------------------------------------------------------
export async function createPalm(ctx = {}) {
  const { onProgress, reducedMotion = false, bursts = null } = ctx;
  let src;
  const status = { source: 'glb', error: null, missing: [], warnings: [] };
  try {
    src = await loadReal(onProgress);
    if (!src.root.getObjectByName('Trunk') && !src.root.getObjectByName('Fronds')) throw new Error('palm.glb has no Trunk/Fronds');
  } catch (e) {
    status.source = 'placeholder';
    status.error = String((e && e.message) || e);
    src = buildPlaceholder();
  }
  const root = src.root;
  const json = src.json || {};
  root.name = 'Palm';
  root.updateMatrixWorld(true);

  const get = (name) => {
    const o = root.getObjectByName(name);
    if (!o && !status.missing.includes(name)) status.missing.push(name);
    return o || null;
  };

  // attribute renames (GLTFLoader lowercases custom attributes: _GROW -> _grow)
  root.traverse((m) => {
    if (!m.isMesh) return;
    m.frustumCulled = false;
    const g = m.geometry;
    for (const [from, to] of ATTR_RENAME) {
      const a = g.getAttribute(from);
      if (a && !g.getAttribute(to)) {
        g.setAttribute(to, a);
        g.deleteAttribute(from);
      }
    }
    if (g.getAttribute('aAlong') && !g.getAttribute('aFrond')) {
      const n = g.getAttribute('aAlong').count;
      g.setAttribute('aFrond', new THREE.BufferAttribute(new Float32Array(n).fill(Math.random()), 1));
    }
  });

  // ---- shared uniforms / state ----
  const timeU = { value: 0 };
  const moonV = { value: new THREE.Vector3(0, 1, 0) }; // moon direction in view space (set per draw)
  const trackMoon = (m) => { m.onBeforeRender = (r, sc, cam) => { moonV.value.copy(MOON_DIR).transformDirection(cam.matrixWorldInverse); }; };
  const windU = { value: reducedMotion ? 0 : 1 };
  const U = {};
  for (const k of GROUPS) U[k] = { uSat: { value: 1 }, uPulse: { value: 0 }, uDroop: { value: 0 } };
  const pulses = Object.fromEntries(GROUPS.map((k) => [k, 0]));
  pulses.sky = 0;
  const dur = reducedMotion ? 0.001 : 1.2;
  const G = {}, H = {};
  for (const k of GROWTH_KEYS) { G[k] = new Smooth(0, dur); H[k] = new Smooth(1, dur); }
  const growthTarget = Object.fromEntries(GROWTH_KEYS.map((k) => [k, 0]));
  let firstGrowth = true;
  const cache = {};
  const changed = (key, ...vals) => {
    const c = cache[key];
    if (c && c.length === vals.length && c.every((v, i) => v === vals[i])) return false;
    cache[key] = vals;
    return true;
  };
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };

  const setShadow = (obj, cast = true) => meshesOf(obj).forEach((m) => { m.castShadow = cast; m.receiveShadow = false; });

  // ---- trunk / crown ----
  const trunk = get('Trunk');
  setShadow(trunk);
  for (const m of meshesOf(trunk)) {
    const mat = m.material;
    if (mat.map && textureIsBlack(mat.map)) {
      // the baked bark maps came out black: fall back to a plain bark colour instead of a black trunk
      status.warnings.push('Trunk baked textures are black; using fallback bark colour');
      mat.map = mat.normalMap = mat.roughnessMap = null;
      mat.color.set('#8a6a46');
      mat.roughness = 0.95;
      mat.needsUpdate = true;
    } else mat.color.setScalar(1.7);
  }
  setShadow(get('CrownHeart'));
  if (get('RootCollar')) setShadow(root.getObjectByName('RootCollar'), false);

  // ---- mature fronds ----
  const fronds = get('Fronds');
  for (const m of meshesOf(fronds)) {
    m.material = track(patchMaterial(m.material.clone(), { kind: 'frond', U: U.crown, time: timeU, wind: windU, moonV }));
    m.material.side = THREE.DoubleSide;
    m.castShadow = true;
    m.receiveShadow = false;
    trackMoon(m);
  }

  // ---- offshoots (young palms at the base, same frond shader + wind) ----
  const offshoots = root.getObjectByName('Offshoots');
  for (const m of meshesOf(offshoots)) {
    m.material = track(patchMaterial(m.material.clone(), { kind: 'frond', U: U.crown, time: timeU, wind: windU, moonV }));
    m.material.side = THREE.DoubleSide;
    m.castShadow = false;
    m.receiveShadow = false;
    trackMoon(m);
  }
  // ---- root mass (dense fibrous ball, present from the start: no growth) ----
  const rootMass = root.getObjectByName('RootMass');
  for (const m of meshesOf(rootMass)) {
    const g = m.geometry;
    if (!g.getAttribute('aGrow')) g.setAttribute('aGrow', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count), 1));
    if (!g.getAttribute('aRad')) g.setAttribute('aRad', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count), 1));
    m.material = track(patchMaterial(m.material.clone(), { kind: 'root', U: U.taproot, grow: { value: 1 }, glow: { value: 0 } }));
    m.castShadow = false;
    m.receiveShadow = false;
  }

  // ---- roots ----
  const roots = {};
  for (const [norm, name] of [['quran', 'Root_quran'], ['kitap', 'Root_kitap'], ['kitap2', 'Root_kitap2'], ['rnk', 'Root_rnk']]) {
    const obj = get(name);
    if (!obj) continue;
    const grow = { value: 0 }, glow = { value: 0.35 };
    const group = norm === 'quran' ? 'taproot' : norm;
    for (const m of meshesOf(obj)) {
      m.material = track(patchMaterial(m.material.clone(), { kind: 'root', U: U[group], grow, glow }));
      m.castShadow = false;
      m.receiveShadow = false;
    }
    roots[norm] = { obj, grow, glow, glowV: 0.35, group };
    obj.visible = false;
  }
  const collar = root.getObjectByName('RootCollar');
  if (collar) meshesOf(collar).forEach((m) => { m.castShadow = false; });

  // ---- new fronds ----
  const newFronds = [];
  for (const [norm, K] of Object.entries(FROND_K)) {
    for (let k = 0; k < K; k++) {
      const obj = get(`NewFrond_${norm}_${k}`);
      if (!obj) continue;
      const ms = meshesOf(obj);
      for (const m of ms) {
        m.material = track(patchMaterial(m.material.clone(), { kind: 'frond', U: U.fronds, time: timeU, wind: windU, moonV }));
        m.material.side = THREE.DoubleSide;
        m.castShadow = false; // keeps the shadow pass cheap (draw-call budget)
        m.receiveShadow = false;
        trackMoon(m);
      }
      const mm = ms.find((m) => m.morphTargetDictionary && m.morphTargetDictionary.Spear !== undefined);
      newFronds.push({
        obj, norm, k, K, mats: ms.map((m) => m.material), morph: mm || null, spearIdx: mm ? mm.morphTargetDictionary.Spear : -1,
        base: obj.scale.clone(), baseColors: ms.map((m) => m.material.color.clone()),
      });
      obj.visible = false;
    }
  }
  const youngTint = new THREE.Color(1.25, 1.2, 0.55);

  // ---- dry fronds ----
  const dry = [];
  for (let i = 0; i < 10; i++) {
    const obj = get(`DryFrond_${i}`);
    if (!obj) continue;
    const box = new THREE.Box3().setFromObject(obj);
    const centre = box.getCenter(new THREE.Vector3());
    const dir = centre.clone().sub(obj.position);
    setShadow(obj, false);
    for (const m of meshesOf(obj)) {
      m.material = track(patchMaterial(m.material.clone(), { kind: 'plain', U: U.dry }));
      m.material.side = THREE.DoubleSide;
    }
    dry.push({
      obj, i, p0: obj.position.clone(), q0: obj.quaternion.clone(), s0: obj.scale.clone(), dir,
      state: 'hang', t: 0, delay: 0, ph: Math.random() * 6.28, qLand: null, out: null,
    });
  }
  let dryFallen = 0;

  // ---- armor (instanced) ----
  let armor = null;
  {
    const base = get('Armor');
    const data = json.armor || [];
    if (base && data.length) {
      const bm = meshesOf(base)[0];
      const mat = track(patchMaterial(bm.material.clone(), { kind: 'plain', U: U.armor }));
      const inst = new THREE.InstancedMesh(bm.geometry, mat, data.length);
      inst.name = 'ArmorInstances';
      inst.frustumCulled = false;
      inst.castShadow = true;
      inst.receiveShadow = false;
      base.visible = false;
      root.add(inst);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
      const p = new THREE.Vector3(), s = new THREE.Vector3();
      inst.setColorAt(0, new THREE.Color(1, 1, 1));
      const f = new Float32Array(data.length).fill(-1);
      armor = { inst, data, f, m4, q, p, s, col: new THREE.Color() };
      for (let i = 0; i < data.length; i++) { m4.makeScale(0, 0, 0); inst.setMatrixAt(i, m4); inst.setColorAt(i, armor.col.set(1, 1, 1)); }
      inst.instanceMatrix.needsUpdate = true;
      inst.instanceColor.needsUpdate = true;
      inst.visible = false;
    }
  }

  // ---- flowers ----
  const flowers = [];
  let blossoms = null;
  let sparkles = null;
  {
    const fj = json.flowers || [];
    const qL = new THREE.Quaternion();
    const rngB = mulberry32(99);
    const baseB = get('Blossom');
    const bm = baseB ? meshesOf(baseB)[0] : null;
    let total = 0;
    for (let i = 0; i < 7; i++) total += fj[i] && fj[i].blossoms ? fj[i].blossoms.length : 0;
    const sparkPts = [];
    let cur = 0;
    const bl = { entries: [], inst: null };
    for (let i = 0; i < 7; i++) {
      const L = get(`Spathe_${i}_L`), R = get(`Spathe_${i}_R`), S = get(`Strands_${i}`);
      const info = fj[i] || {};
      const hingeL = new THREE.Vector3().fromArray((info.hinge && info.hinge.L) || [0, 0, 1]).normalize();
      const hingeR = new THREE.Vector3().fromArray((info.hinge && info.hinge.R) || [0, 0, -1]).normalize();
      const fl = {
        i, L, R, S, hingeL, hingeR, angle: info.angle || 0.9,
        qL0: L ? L.quaternion.clone() : null, qR0: R ? R.quaternion.clone() : null,
        sL: L ? L.scale.clone() : null, sR: R ? R.scale.clone() : null, sS: S ? S.scale.clone() : null,
        blStart: cur, blCount: 0,
      };
      for (const o of [L, R, S]) if (o) { setShadow(o, false); }
      for (const o of [L, R]) if (o) for (const m of meshesOf(o)) m.material = track(patchMaterial(m.material.clone(), { kind: 'plain', U: U.flowers }));
      if (S) for (const m of meshesOf(S)) { m.material = track(patchMaterial(m.material.clone(), { kind: 'plain', U: U.flowers })); m.material.side = THREE.DoubleSide; }
      const arr = info.blossoms || [];
      fl.blCount = arr.length;
      for (let j = 0; j < arr.length; j++) {
        const e = arr[j];
        bl.entries.push({ unit: i, e, r: rngB() });
        if (j % 14 === 0) sparkPts.push({ p: [e[0], e[1], e[2]], unit: i });
      }
      cur += arr.length;
      flowers.push(fl);
      for (const o of [L, R, S]) if (o) o.visible = false;
    }
    if (bm && bl.entries.length) {
      const mat = track(patchMaterial(bm.material.clone(), { kind: 'plain', U: U.flowers }));
      bl.inst = new THREE.InstancedMesh(bm.geometry, mat, bl.entries.length);
      bl.inst.frustumCulled = false;
      bl.inst.castShadow = false;
      bl.inst.visible = false;
      baseB.visible = false;
      root.add(bl.inst);
      blossoms = bl;
    }
    if (sparkPts.length) {
      sparkles = new Sparkles(sparkPts, 7);
      root.add(sparkles.points);
      track(sparkles);
    }
    void qL; void total;
  }

  // ---- bunches / dates ----
  const bunches = [];
  let dates = null;
  const dateMat = track(patchMaterial(new THREE.MeshPhysicalMaterial({ color: '#6f8f3a', roughness: 0.4, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.18, specularIntensity: 1 }), { kind: 'plain', U: U.dates }));
  {
    const bj = json.bunches || [];
    const baseD = get('DateFruit');
    const dm = baseD ? meshesOf(baseD)[0] : null;
    const list = [];
    for (let i = 0; i < 8; i++) {
      const St = get(`Stalk_${i}`), Bs = get(`BunchStrands_${i}`);
      const info = bj[i] || {};
      const pivot = new THREE.Vector3().fromArray(info.pivot || (St ? St.position.toArray() : [0, 8, 0]));
      const b = { i, St, Bs, pivot, qSt: St ? St.quaternion.clone() : null, qBs: Bs ? Bs.quaternion.clone() : null, ph: i * 1.7, qs: new THREE.Quaternion(), sSt: St ? St.scale.clone() : null, sBs: Bs ? Bs.scale.clone() : null, start: list.length, count: 0 };
      for (const o of [St, Bs]) {
        if (!o) continue;
        setShadow(o, false);
        for (const m of meshesOf(o)) { m.material = track(patchMaterial(m.material.clone(), { kind: 'plain', U: U.dates })); m.material.side = THREE.DoubleSide; }
        o.visible = false;
      }
      for (const e of info.dates || []) list.push({ b: i, e });
      b.count = list.length - b.start;
      bunches.push(b);
    }
    if (dm && list.length) {
      const inst = new THREE.InstancedMesh(dm.geometry, dateMat, list.length);
      inst.frustumCulled = false;
      inst.castShadow = false;
      inst.visible = false;
      baseD.visible = false;
      const rg = mulberry32(5), c = new THREE.Color();
      for (let i = 0; i < list.length; i++) { const v = 0.82 + rg() * 0.3; inst.setColorAt(i, c.setRGB(v, v * (0.96 + rg() * 0.08), v)); }
      inst.instanceColor.needsUpdate = true;
      root.add(inst);
      dates = { inst, list };
    }
  }

  // ---- far palms ----
  {
    const far = root.getObjectByName('PalmFar');
    const fp = json.farPalms || [];
    if (far && fp.length) {
      const fm = meshesOf(far)[0];
      const inst = new THREE.InstancedMesh(fm.geometry, new THREE.MeshStandardMaterial({ color: 0x070b14, roughness: 1 }), fp.length);
      const m4 = new THREE.Matrix4();
      fp.forEach((e, i) => {
        m4.compose(new THREE.Vector3(e[0], e[1], e[2]), new THREE.Quaternion(e[3], e[4], e[5], e[6]), new THREE.Vector3(e[7], e[7], e[7]));
        inst.setMatrixAt(i, m4);
      });
      inst.frustumCulled = false;
      far.visible = false;
      root.add(inst);
    }
  }

  // ======================= apply functions =======================
  const m4 = new THREE.Matrix4(), qT = new THREE.Quaternion(), pT = new THREE.Vector3(), sT = new THREE.Vector3(), cT = new THREE.Color();
  const hMean = (...ks) => ks.reduce((a, k) => a + H[k].v, 0) / ks.length;

  function applyHealth() {
    const set = (grp, h, droop = 0) => {
      U[grp].uSat.value = 1 - 0.25 * (1 - h);
      U[grp].uDroop.value = (1 - h) * droop;
    };
    set('taproot', H.quran.v);
    set('kitap', H.kitap.v);
    set('kitap2', H.kitap2.v);
    set('rnk', H.rnk.v);
    const hf = hMean('tahajjud', 'duha', 'sunnah', 'tarawih');
    set('fronds', hf, 0.7);
    set('crown', hf, 0.7);
    set('dry', H.qaza.v);
    set('armor', H.jawshan.v);
    set('flowers', H.salawat.v);
    set('dates', H.oraza.v);
    if (armor) armor.inst.material.color.setScalar(1 - 0.2 * (1 - H.jawshan.v));
  }

  function applyRoots() {
    for (const [norm, r] of Object.entries(roots)) {
      const P = G[norm].v;
      r.grow.value = P;
      r.obj.visible = P > 0.0004;
    }
  }

  function applyNewFronds() {
    for (const f of newFronds) {
      const P = G[f.norm].v;
      const g = clamp(P * f.K - f.k, 0, 1);
      f.obj.visible = g > 0.002;
      const e = Math.max(easeOut(g), 0.001);
      f.obj.scale.copy(f.base).multiplyScalar(e);
      if (f.morph && f.spearIdx >= 0) f.morph.morphTargetInfluences[f.spearIdx] = 1 - smoothstep(0.35, 1, g);
      const t = smoothstep(0, 1, g);
      f.mats.forEach((m, i) => m.color.copy(f.baseColors[i]).multiply(cT.copy(youngTint).lerp(new THREE.Color(1, 1, 1), t)));
    }
  }

  function applyArmor() {
    if (!armor) return;
    const P = G.jawshan.v;
    armor.inst.visible = P > 0.001;
    const { data, inst, f } = armor;
    let dirtyM = false, dirtyC = false;
    for (let i = 0; i < data.length; i++) {
      const e = data[i];
      const o = e[8];
      const v = smoothstep(o - 0.04, o + 0.01, P);
      if (Math.abs(v - f[i]) < 1e-4) continue;
      f[i] = v;
      pT.set(e[0], e[1], e[2]);
      qT.set(e[3], e[4], e[5], e[6]);
      const s = Math.max(e[7] * v, 1e-4);
      m4.compose(pT, qT, sT.set(s, s, s));
      inst.setMatrixAt(i, m4);
      dirtyM = true;
      const sheen = v > 0 && v < 1 ? Math.sin(Math.PI * v) : 0;
      cT.setRGB(1 + sheen * 1.6, 1 + sheen * 1.0, 1 + sheen * 0.1);
      inst.setColorAt(i, cT);
      dirtyC = true;
    }
    if (dirtyM) inst.instanceMatrix.needsUpdate = true;
    if (dirtyC) inst.instanceColor.needsUpdate = true;
  }

  function applyFlowers() {
    const P = G.salawat.v;
    const close = 1 - 0.3 * (1 - H.salawat.v);
    let any = false;
    for (const fl of flowers) {
      const g = clamp(P * 7 - fl.i, 0, 1);
      const sp = easeOut(clamp(g / 0.3));
      const open = smoothstep(0.3, 0.55, g) * fl.angle * close;
      const vis = g > 0.001;
      if (fl.L) {
        fl.L.visible = vis;
        fl.L.scale.copy(fl.sL).multiplyScalar(Math.max(sp, 0.001));
        // rotate about the hinge axis (parent space) on top of the rest orientation
        fl.L.quaternion.setFromAxisAngle(fl.hingeL, open);
        fl.L.quaternion.multiply(fl.qL0);
      }
      if (fl.R) {
        fl.R.visible = vis;
        fl.R.scale.copy(fl.sR).multiplyScalar(Math.max(sp, 0.001));
        fl.R.quaternion.setFromAxisAngle(fl.hingeR, open);
        fl.R.quaternion.multiply(fl.qR0);
      }
      if (fl.S) {
        const st = easeOut(clamp((g - 0.45) / 0.35));
        fl.S.visible = st > 0.001;
        fl.S.scale.copy(fl.sS).multiplyScalar(Math.max(st, 0.001));
      }
      if (sparkles) sparkles.setUnit(fl.i, smoothstep(0.55, 0.8, g));
      if (vis) any = true;
    }
    if (blossoms) {
      blossoms.inst.visible = P > 0.001 && any;
      const { entries, inst } = blossoms;
      for (let k = 0; k < entries.length; k++) {
        const en = entries[k];
        const g = clamp(P * 7 - en.unit, 0, 1);
        const thr = 0.6 + 0.28 * en.r;
        const v = smoothstep(thr, thr + 0.12, g);
        const e = en.e;
        pT.set(e[0], e[1], e[2]);
        qT.set(e[3], e[4], e[5], e[6]);
        const s = Math.max(e[7] * v, 1e-4);
        m4.compose(pT, qT, sT.set(s, s, s));
        inst.setMatrixAt(k, m4);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  }

  const swayE = new THREE.Euler();
  let swayT = 0;
  function applyDates() {
    const P = G.oraza.v;
    ripeColor(P, dateMat.color);
    dateMat.emissive.copy(dateMat.color).multiplyScalar(0.16);
    dateMat.roughness = P < 0.5 ? 0.38 + P * 0.2 : 0.48 + (P - 0.5) * 0.35 + (P > 0.85 ? 0.12 : 0);
    let any = false;
    for (const b of bunches) {
      const bb = clamp(P * 8 - b.i, 0, 1);
      const st = easeOut(clamp(bb / 0.5));
      b.st = st;
      b.sw = smoothstep(0.35, 1, bb);
      const wv = windU.value;
      b.qs.setFromEuler(swayE.set(Math.sin(swayT * 0.8 + b.ph) * 0.05 * wv, 0, Math.sin(swayT * 0.6 + b.ph * 1.3) * 0.07 * wv));
      if (b.St) { b.St.visible = st > 0.001; b.St.scale.copy(b.sSt).multiplyScalar(Math.max(st, 0.001)); b.St.quaternion.copy(b.qs).multiply(b.qSt); }
      if (b.Bs) { b.Bs.visible = st > 0.001; b.Bs.scale.copy(b.sBs).multiplyScalar(Math.max(st, 0.001)); b.Bs.quaternion.copy(b.qs).multiply(b.qBs); }
      if (st > 0.001) any = true;
    }
    if (dates) {
      dates.inst.visible = any;
      const { list, inst } = dates;
      for (let k = 0; k < list.length; k++) {
        const { b: bi, e } = list[k];
        const b = bunches[bi];
        const pv = b.pivot;
        const st = b.st, sw = Math.max(b.sw * (e[7] || 1), 1e-4);
        pT.set((e[0] - pv.x) * st, (e[1] - pv.y) * st, (e[2] - pv.z) * st).applyQuaternion(b.qs).add(pv);
        qT.set(e[3], e[4], e[5], e[6]).premultiply(b.qs);
        m4.compose(pT, qT, sT.set(sw, sw, sw));
        inst.setMatrixAt(k, m4);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  }

  // ---- dry fronds (discrete falls) ----
  const SAND_Y = 0.12;
  function resetDry(d) {
    d.state = 'hang';
    d.obj.visible = true;
    d.obj.position.copy(d.p0);
    d.obj.quaternion.copy(d.q0);
    d.obj.scale.copy(d.s0);
  }
  function startFall(d, delay) {
    d.state = 'fall';
    d.t = -delay;
    const h = new THREE.Vector3(d.dir.x, 0, d.dir.z);
    if (h.lengthSq() < 0.01) h.set(Math.cos(d.ph), 0, Math.sin(d.ph));
    h.normalize();
    if (h.z > 0.2) { h.z = -h.z * 0.6; h.normalize(); } // keep clear of the cut-away front edge
    d.out = h;
    const dn = d.dir.clone().normalize();
    d.qLand = new THREE.Quaternion().setFromUnitVectors(dn, h).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (Math.random() - 0.5) * 0.6));
  }
  function setDryTarget(n, instant) {
    n = clamp(Math.floor(n + 1e-6), 0, dry.length);
    let delay = 0;
    for (const d of dry) {
      if (d.i < n) {
        if (d.state === 'hang') {
          if (instant) { d.state = 'gone'; d.obj.visible = false; }
          else { startFall(d, delay); delay += 0.35; }
        }
      } else if (d.state !== 'hang') resetDry(d);
    }
    dryFallen = n;
  }
  const T_FALL = 1.5, T_REST = 1.8, T_SINK = 1.2;
  function updateDry(dt, t) {
    let active = false;
    for (const d of dry) {
      if (d.state === 'hang') {
        if (!reducedMotion) {
          qT.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.sin(t * 0.7 + d.ph) * 0.035 * windU.value);
          d.obj.quaternion.copy(d.q0).multiply(qT);
        }
        continue;
      }
      if (d.state === 'gone') continue;
      active = true;
      d.t += dt;
      if (d.t < 0) continue;
      if (d.t < T_FALL) {
        const u = d.t / T_FALL;
        const k = u * u;
        d.obj.position.set(d.p0.x + d.out.x * 0.9 * easeInOut(u), d.p0.y + (SAND_Y - d.p0.y) * k, d.p0.z + d.out.z * 0.9 * easeInOut(u));
        qT.copy(d.q0).slerp(cQ.copy(d.qLand).multiply(d.q0), easeInOut(u));
        d.obj.quaternion.copy(qT);
      } else if (d.t < T_FALL + T_REST) {
        d.obj.position.set(d.p0.x + d.out.x * 0.9, SAND_Y, d.p0.z + d.out.z * 0.9);
        d.obj.quaternion.copy(cQ.copy(d.qLand).multiply(d.q0));
      } else if (d.t < T_FALL + T_REST + T_SINK) {
        const u = (d.t - T_FALL - T_REST) / T_SINK;
        d.obj.scale.copy(d.s0).multiplyScalar(Math.max(1 - easeInOut(u), 0.001));
        d.obj.position.y = SAND_Y - 0.08 * u;
      } else {
        d.state = 'gone';
        d.obj.visible = false;
        d.obj.scale.copy(d.s0);
      }
    }
    return active;
  }
  const cQ = new THREE.Quaternion();

  // ---- anchors ----
  const A = json.anchors || {};
  const av = (k, d = [0, 0, 0]) => A[k] || d;
  function anchor(part, out = new THREE.Vector3()) {
    switch (part) {
      case 'taproot': {
        const s = sampleSorted(json.paths && json.paths.quran, clamp(G.quran.v, 0.02, 1));
        if (s && G.quran.v > 0.02) return out.set(s[0], s[1], s[2]);
        return out.fromArray(av('taprootTop'));
      }
      case 'laterals': return out.fromArray(av('laterals_kitap2'));
      case 'fronds': return out.fromArray(av('spear'));
      case 'dry': return out.fromArray(av('dry'));
      case 'armor': {
        const y = THREE.MathUtils.lerp(av('trunkBase')[1], av('crown')[1] - 0.6, clamp(G.jawshan.v, 0.05, 1));
        return out.set(av('trunkMid')[0], y, av('trunkMid')[2] + 0.25);
      }
      case 'flowers': return out.fromArray(av('flowers'));
      case 'dates': return out.fromArray(av('dates'));
      case 'sky': return out.fromArray(av('sky', [0, 42, -60]));
      default: return out.fromArray(av('crown'));
    }
  }
  function anchorForNorm(norm, out = new THREE.Vector3()) {
    if (roots[norm] && json.paths && json.paths[norm]) {
      const s = sampleSorted(json.paths[norm], clamp(G[norm].v, 0.03, 1));
      if (s) return out.set(s[0], s[1], s[2]);
    }
    if (norm === 'kitap') return out.fromArray(av('laterals_kitap'));
    if (norm === 'kitap2') return out.fromArray(av('laterals_kitap2'));
    if (norm === 'rnk') return out.fromArray(av('laterals_rnk'));
    if (norm === 'quran') return anchor('taproot', out);
    return anchor(NORM_PART[norm] || 'fronds', out);
  }

  // ======================= public API =======================
  const needs = { roots: true, fronds: true, armor: true, flowers: true, dates: true, health: true };

  function setGrowth(vals = {}, instant = false) {
    const inst = instant || firstGrowth;
    for (const k of GROWTH_KEYS) {
      if (vals[k] === undefined) continue;
      const v = clamp(Number(vals[k]) || 0);
      growthTarget[k] = v;
      if (k !== 'names99' && k !== 'tawhid') G[k].set(v, inst);
      else G[k].set(v, inst);
    }
    if (vals.qaza !== undefined) setDryTarget(growthTarget.qaza * 10, inst);
    if (Object.keys(vals).length) firstGrowth = false;
    Object.keys(needs).forEach((k) => (needs[k] = true));
  }
  function setHealth(vals = {}, instant = false) {
    for (const k of GROWTH_KEYS) if (vals[k] !== undefined) H[k].set(clamp(Number(vals[k])), instant);
    needs.health = true;
    needs.flowers = true;
    needs.fronds = true;
  }

  function pulse(norm) {
    const grp = NORM_GROUP[norm];
    if (!grp) return null;
    pulses[grp] = 1;
    if (grp === 'fronds') pulses.crown = 0;
    const pos = anchorForNorm(norm, new THREE.Vector3());
    if (bursts && grp !== 'sky') bursts.spawn(pos, 54, grp === 'taproot' || grp === 'kitap' || grp === 'kitap2' || grp === 'rnk' ? 1.1 : 1.6);
    return { part: NORM_PART[norm], pos };
  }

  const changedKeys = (list) => list.some((k) => G[k].active || H[k].active);
  function update(dt, t) {
    timeU.value = t;
    swayT = t;
    if (dates && dates.inst.visible && windU.value > 0 && !G.oraza.active) needs.dates = true;
    let moving = false;
    for (const k of GROWTH_KEYS) {
      if (G[k].update(dt)) moving = true;
      if (H[k].update(dt)) moving = true;
    }
    if (moving) Object.keys(needs).forEach((k) => (needs[k] = true));
    if (needs.health) { applyHealth(); needs.health = false; }
    if (needs.roots) { applyRoots(); needs.roots = false; }
    if (needs.fronds) { applyNewFronds(); needs.fronds = false; }
    if (needs.armor) { applyArmor(); needs.armor = false; }
    if (needs.flowers) { applyFlowers(); needs.flowers = false; }
    if (needs.dates) { applyDates(); needs.dates = false; }
    // pulses decay
    let pulsing = false;
    for (const k of Object.keys(pulses)) {
      if (pulses[k] > 0) {
        pulses[k] = Math.max(0, pulses[k] - dt / 1.5);
        pulsing = true;
      }
      if (U[k]) U[k].uPulse.value = pulses[k];
    }
    U.crown.uPulse.value = pulses.fronds * 0.4;
    // root tip glow: bright while growing or pulsing, calm otherwise
    for (const [norm, r] of Object.entries(roots)) {
      const hot = G[norm].active || pulses[r.group] > 0;
      const target = (hot ? 1.0 : 0.16) * (0.4 + 0.6 * H[norm === 'quran' ? 'quran' : norm].v);
      r.glowV += (target - r.glowV) * Math.min(1, dt * 4);
      r.glow.value = r.glowV;
    }
    const dryActive = updateDry(dt, t);
    if (sparkles) sparkles.update(t, ctx.pxScale ? ctx.pxScale() : 600);
    return moving || pulsing || dryActive;
  }

  function dispose() {
    root.traverse((o) => {
      if (o.isMesh || o.isInstancedMesh || o.isPoints) {
        o.geometry && o.geometry.dispose();
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((m) => {
          if (!m) return;
          for (const key of Object.keys(m)) if (m[key] && m[key].isTexture) m[key].dispose();
          m.dispose();
        });
      }
      if (o.isInstancedMesh) o.dispose();
    });
    disposables.forEach((d) => d.dispose && d.dispose());
  }

  // initial state
  applyHealth();
  applyRoots();
  applyNewFronds();
  applyArmor();
  applyFlowers();
  applyDates();

  return {
    root, status, json, setGrowth, setHealth, pulse, update, anchor, anchorForNorm, dispose,
    get dryFallen() { return dryFallen; },
    growthTarget,
    value: (k) => G[k].v,
    timeU, windU,
    sparkles,
    changedKeys,
  };
}
