// createScene(): renderer, quality tiers, render loop, public API (PLAN §6.6).
// Never throws for missing assets: degrades to a procedural palm, or to a no-op scene when WebGL is missing.
import * as THREE from 'three';
import { createSky, MOON_DIR } from './sky.js';
import { createGround } from './ground.js';
import { createPalm } from './palm.js';
import { CameraRig } from './camera.js';
import { createPost } from './post.js';
import { Bursts } from './fx.js';
import { GROWTH_KEYS, clamp } from './util.js';

const TIERS = {
  high: { dpr: 2, shadow: 2048, msaa: 4 },
  low: { dpr: 1.5, shadow: 1024, msaa: 0 },
  min: { dpr: 1, shadow: 1024, msaa: 0 },
};
const TIER_ORDER = ['high', 'low', 'min'];
const LABEL_PARTS = ['taproot', 'laterals', 'fronds', 'dry', 'armor', 'flowers', 'dates', 'sky'];

function noopScene(status) {
  const n = () => {};
  return {
    status, setGrowth: n, setHealth: n, setMoonDay: n, setScroll: n, setFrame: n, pulse: n, focus: n, setLabels: n, dispose: n,
    setTier: n, renderNow: n, stats: () => ({}), debug: null,
  };
}

export async function createScene(canvas, opts = {}) {
  const status = { webgl: false, palm: 'pending', palmError: null, missing: [], tier: null, firstFrame: false, error: null };
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const optQuality = opts.quality || 'auto';

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
    if (!renderer.getContext()) throw new Error('no WebGL context');
    status.webgl = true;
  } catch (e) {
    status.error = String((e && e.message) || e);
    return noopScene(status);
  }

  // ---- tier ----
  const pickTier = () => {
    if (TIERS[optQuality]) return optQuality;
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const small = innerWidth < 700;
    const cores = navigator.hardwareConcurrency || 4;
    return coarse || small || cores <= 4 ? 'low' : 'high';
  };
  let tier = pickTier();
  const autoTier = optQuality === 'auto';

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping || THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x03050c, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(new THREE.Color().setRGB(0.012, 0.017, 0.045), 55, 110);
  const camera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 1200);

  // ---- lights ----
  const moon = new THREE.DirectionalLight(0xb4c8ff, 2.7);
  moon.position.copy(MOON_DIR).multiplyScalar(70).add(new THREE.Vector3(0, 3, 0));
  moon.target.position.set(0, 3, 0);
  moon.castShadow = true;
  const sc = moon.shadow.camera;
  sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 5; sc.far = 190;
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.04;
  moon.shadow.radius = 3;
  scene.add(moon, moon.target);
  const hemi = new THREE.HemisphereLight(0x27386e, 0x2a2018, 0.6);
  scene.add(hemi);
  const front = new THREE.DirectionalLight(0x7f94d6, 0.4); // cool camera-side fill so the trunk reads
  front.position.set(10, 14, 40);
  scene.add(front);
  const fill = new THREE.PointLight(0xffb066, 32, 13, 1.5);
  fill.position.set(0, -2.6, 3.4);
  scene.add(fill);
  const fill2 = new THREE.PointLight(0xffd29a, 5, 12, 1.6);
  fill2.position.set(0, 8.5, 5.5);
  scene.add(fill2);

  // ---- world ----
  const sky = createSky({ reducedMotion: reduced });
  scene.add(sky.group);
  const ground = createGround({ reducedMotion: reduced });
  scene.add(ground.group);
  const bursts = new Bursts();
  scene.add(bursts.points);

  let pxScale = 700; // device px per metre at 1 m distance (updated on resize)
  const palm = await createPalm({ onProgress: opts.onProgress, reducedMotion: reduced, bursts, pxScale: () => pxScale });
  scene.add(palm.root);
  status.palm = palm.status.source;
  status.palmError = palm.status.error;
  status.missing = palm.status.missing;
  status.warnings = palm.status.warnings;

  const rig = new CameraRig(camera, { reducedMotion: reduced, getAnchor: (p, out) => palm.anchor(p, out) });
  const post = createPost(renderer, scene, camera, { msaa: TIERS[tier].msaa });

  // ---- sizing / tiers ----
  let width = 1, height = 1, dpr = 1;
  const applyTier = (name) => {
    tier = name;
    status.tier = name;
    const T = TIERS[name];
    moon.shadow.mapSize.set(T.shadow, T.shadow);
    if (moon.shadow.map) { moon.shadow.map.dispose(); moon.shadow.map = null; }
    post.setTier(name, width, height);
    resize();
  };
  function resize() {
    const w = Math.max(1, canvas.clientWidth || innerWidth), h = Math.max(1, canvas.clientHeight || innerHeight);
    const d = Math.min(window.devicePixelRatio || 1, TIERS[tier].dpr);
    width = w; height = h; dpr = d;
    renderer.setPixelRatio(d);
    renderer.setSize(w, h, false);
    post.setSize(w, h, d);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    rig.setSize(w, h);
    pxScale = (h * d) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    wake();
  }
  let ro = null;
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(() => resize());
    ro.observe(canvas);
  }
  const onWinResize = () => resize();
  window.addEventListener('resize', onWinResize);

  // ---- state ----
  let activeUntil = 0;
  const wake = (ms = 4000) => { activeUntil = Math.max(activeUntil, performance.now() + ms); };
  let labelsOn = false, labelCb = null;
  const growth = Object.fromEntries(GROWTH_KEYS.map((k) => [k, 0]));
  let skyFirst = true;

  function setGrowth(vals = {}) {
    for (const k of GROWTH_KEYS) if (vals[k] !== undefined) growth[k] = clamp(Number(vals[k]) || 0);
    const instant = skyFirst;
    palm.setGrowth(vals);
    if (vals.names99 !== undefined) sky.setNames(growth.names99, instant);
    if (vals.tawhid !== undefined) { sky.setNur(growth.tawhid, instant); ground.setNur(growth.tawhid); }
    if (vals.quran !== undefined) ground.setQuran(growth.quran, instant);
    skyFirst = false;
    wake();
  }
  function setHealth(vals = {}) {
    palm.setHealth(vals);
    sky.setHealth(vals.names99 ?? 1, vals.tawhid ?? 1);
    wake();
  }
  function setMoonDay(d) {
    const frac = sky.setMoonDay(d);
    moon.intensity = 1.9 + 1.0 * frac;
    wake();
  }
  setMoonDay(1);
  function setFrame(left) { rig.setFrame(Number(left) || 0); wake(); }
  function setScroll(s) { rig.setScroll(s); wake(); }
  function focus(part) { rig.focus(part || null); wake(); }
  function pulse(norm) {
    const r = palm.pulse(norm);
    if (norm === 'names99') sky.pulseNames();
    if (norm === 'tawhid') {
      sky.pulseNur();
      bursts.spawn(new THREE.Vector3(0, 11.2, 0.5), 60, 2.2);
    }
    wake(5000);
    return r;
  }
  function setLabels(on, cb) {
    labelsOn = !!on;
    labelCb = typeof cb === 'function' ? cb : null;
    wake();
    if (!labelsOn && labelCb) labelCb({});
  }
  const _v = new THREE.Vector3();
  function emitLabels() {
    if (!labelsOn || !labelCb) return;
    const out = {};
    for (const part of LABEL_PARTS) {
      palm.anchor(part, _v);
      _v.project(camera);
      out[part] = {
        x: (_v.x * 0.5 + 0.5) * width, y: (-_v.y * 0.5 + 0.5) * height,
        visible: _v.z > -1 && _v.z < 1 && Math.abs(_v.x) < 1.05 && Math.abs(_v.y) < 1.05,
      };
    }
    labelCb(out);
  }

  // ---- loop ----
  let raf = 0, last = performance.now(), dtAcc = 0, skipToggle = false, clock = 0, ft = 16, slowT = 0, running = false;
  let calls = 0, tris = 0;
  function renderFrame(dt, draw = true) {
    clock += dt;
    let moving = false;
    if (rig.update(dt)) moving = true;
    if (palm.update(dt, clock)) moving = true;
    if (sky.update(dt, clock, camera, height * dpr, dpr)) moving = true;
    if (ground.update(dt, clock)) moving = true;
    bursts.update(dt, pxScale);
    if (bursts.active) moving = true;
        if (moving) wake(1500);
    if (!draw) return;
    post.render(dt, clock);
    calls = renderer.info.render.calls;
    tris = renderer.info.render.triangles;
    if (!status.firstFrame) {
      status.firstFrame = true;
      if (typeof opts.onFirstFrame === 'function') opts.onFirstFrame();
    }
    emitLabels();
  }
  renderer.info.autoReset = false;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const raw = Math.min(0.25, (now - last) / 1000);
    last = now;
    dtAcc += raw;
    const idle = now > activeUntil;
    if (idle) {
      if (reduced) { dtAcc = 0; return; }
      skipToggle = !skipToggle;
      if (skipToggle) return;
    }
    const dt = Math.min(dtAcc, 0.1);
    dtAcc = 0;
    renderer.info.reset();
    renderFrame(dt);
    if (!idle && raw > 0) {
      ft += (raw * 1000 - ft) * 0.1;
      if (autoTier && ft > 22) {
        slowT += raw;
        if (slowT > 2) {
          slowT = 0;
          const i = TIER_ORDER.indexOf(tier);
          if (i < TIER_ORDER.length - 1) { applyTier(TIER_ORDER[i + 1]); ft = 16; }
        }
      } else slowT = 0;
    }
  }
  function start() {
    if (running) return;
    running = true;
    last = performance.now();
    dtAcc = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }
  const onVis = () => {
    if (document.hidden) stop();
    else { wake(); start(); }
  };
  document.addEventListener('visibilitychange', onVis);
  const onLost = (e) => { e.preventDefault(); stop(); };
  const onRestored = () => { wake(); start(); };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  applyTier(tier);
  wake(6000);
  renderer.info.reset();
  renderFrame(0.016);
  if (!document.hidden) start();

  function dispose() {
    stop();
    ro && ro.disconnect();
    window.removeEventListener('resize', onWinResize);
    document.removeEventListener('visibilitychange', onVis);
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    rig.dispose();
    palm.dispose();
    sky.dispose();
    ground.dispose();
    bursts.dispose();
    post.dispose();
    moon.shadow.map && moon.shadow.map.dispose();
    scene.traverse((o) => {
      if (o.geometry && o.geometry.dispose) o.geometry.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss && renderer.forceContextLoss();
  }

  return {
    status, setGrowth, setHealth, setMoonDay, setScroll, setFrame, pulse, focus, setLabels, dispose,
    setTier: (t) => TIERS[t] && applyTier(t),
    renderNow: () => { renderer.info.reset(); renderFrame(0.016); },
    /** test helper: advance the simulation `sec` seconds without drawing, then draw once */
    settle: (sec = 2.5) => { for (let t = 0; t < sec; t += 0.05) renderFrame(0.05, false); renderer.info.reset(); renderFrame(0.016); },
    stats: () => ({ calls, triangles: tris, tier, frameMs: ft, dpr, size: [width, height], geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }),
    debug: { THREE, renderer, scene, camera, palm, sky, ground, rig, post, moon },
  };
}
