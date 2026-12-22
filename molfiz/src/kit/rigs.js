import * as THREE from 'three';
import { mat } from './core.js';
import { box, cyl } from './geom.js';
import { gas, glassBox, gauge, thermometer, pipe, phaseOf, METAL, clamp, lerp } from './mol.js';

const P3 = (x, y, z) => new THREE.Vector3(x, y, z);

/** bunsen(x, z, flameFn) — газ оттығы: flame(t) ∈ [0,1] жалын қарқыны */
export function bunsen(x = 0, z = 0, flameFn = () => 1, o = {}) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.userData.bp = 'hide';
  const base = cyl(0.7, 0.8, 0.18, METAL('#4c5560', 0.5), { seg: 28 }); g.add(base);
  const tube = cyl(0.14, 0.14, 1.0, METAL('#9aa3ae', 0.3), { seg: 14 }); tube.position.y = 0.18; g.add(tube);
  const mt = new THREE.MeshBasicMaterial({ color: '#ff9a2e', transparent: true, opacity: 0.85, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });
  const fl = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.5, 18).translate(0, 0.75, 0), mt); fl.position.y = 1.2; g.add(fl);
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.9, 14).translate(0, 0.45, 0), new THREE.MeshBasicMaterial({ color: '#7fc0ff', transparent: true, opacity: 0.85, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false })); core.position.y = 1.2; g.add(core);
  g.tick = (t) => { const k = clamp(flameFn(t)); const fk = 0.8 + 0.12 * Math.sin(t * 17) + 0.06 * Math.sin(t * 31); fl.visible = core.visible = k > 0.02; fl.scale.set(0.5 + 0.5 * k, fk * k * (o.big ?? 1), 0.5 + 0.5 * k); core.scale.set(1, fk * k * (o.big ?? 1), 1); };
  g.tick(0);
  return g;
}

/**
 * pvt(ctx, {x, W, D, T(t)K, h(t), species, n, s, speed, Tref, gaugeMax, gaugeUnit, pRef, tLo, tHi, tStep, closed, flame})
 * — ыдыс + поршень + манометр + термометр. p ~ T/h; молекулалар жылдамдығы ~ √T.
 */
export function pvt(ctx, o = {}) {
  const x = o.x ?? 0, W = o.W ?? 4.4, D = o.D ?? 3.2, HM = o.HM ?? 3.8, R = ctx.root;
  const T = o.T || (() => 300), hf = o.h || (() => 2.4), Tref = o.Tref ?? 300, href = o.href ?? 2.4, pRef = o.pRef ?? 1;
  const vessel = glassBox(W, HM, D, { open: !o.closed }); vessel.position.set(x, 0.2, 0); R.add(vessel);
  const plate = box(W + 0.7, 0.2, D + 0.7, METAL('#7e8896', 0.45)); plate.position.set(x, 0, 0); plate.userData.bp = 'hide'; R.add(plate);
  let piston = null;
  if (!o.closed) {
    piston = new THREE.Group(); piston.userData.bp = 'hide';
    const pl = box(W - 0.12, 0.26, D - 0.12, METAL('#5d6673', 0.4), { center: true }); piston.add(pl);
    const rod = cyl(0.1, 0.1, 1.9, METAL('#d5dae1', 0.25), { seg: 12 }); rod.position.y = 0.1; piston.add(rod);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 12), METAL('#c0392b', 0.4)); hd.position.y = 2.1; piston.add(hd);
    R.add(piston);
  }
  const speedK = o.speed ?? 1.5;
  const phase = phaseOf((t) => speedK * Math.sqrt(T(t) / Tref));
  const hy = (t) => (o.closed ? HM - 0.05 : hf(t) + 0.2);
  const g = gas({ species: o.species || 'He', n: o.n ?? 34, s: o.s ?? 0.16, seed: o.seed ?? 4, phase, speed: 1.0, color: o.color,
    box: (t) => [x - W / 2 + 0.06, x + W / 2 - 0.06, 0.34, Math.max(0.9, hy(t) - 0.12), -D / 2 + 0.06, D / 2 - 0.06] });
  R.add(g.group);
  // манометр
  const gx = x + W / 2 + 1.9, gy = o.gaugeY ?? 2.4, gr = o.gaugeR ?? 1.0;
  const ga = gauge(gr, { min: 0, max: o.gaugeMax ?? 2, major: o.gMajor ?? 4, minor: o.gMinor ?? 5, title: o.gaugeTitle ?? 'p', unit: o.gaugeUnit ?? '×10⁵ Па', fmt: o.gFmt, value: (t) => pRef * (T(t) / Tref) / (hf(t) / href), zone: o.zone });
  ga.position.set(gx, gy + 1.0, 0.2); R.add(ga);
  R.add(pipe(P3(x + W / 2 - 0.1, 1.2, 0), P3(gx, 1.2, 0), 0.07), pipe(P3(gx, 1.2, 0), P3(gx, gy - 0.1, 0.1), 0.07));
  // термометр
  const th = thermometer({ h: o.thH ?? 4.8, w: 2.0, lo: o.tLo ?? 0, hi: o.tHi ?? 500, step: o.tStep ?? 100, unit: 'К', value: (t) => T(t) });
  th.position.set(x - W / 2 - 2.0, 0, 0.2); R.add(th);
  const base = cyl(1.0, 1.0, 0.12, METAL('#4c5560', 0.5), { seg: 24 }); base.position.set(x - W / 2 - 2.0, 0, 0.2); base.userData.bp = 'hide'; R.add(base);
  if (o.flame) plate.material = new THREE.MeshStandardMaterial({ color: '#7e8896', roughness: 0.45, metalness: 0.7, emissive: '#ff5a1e', emissiveIntensity: 0 });
  ctx.update((dt, t) => {
    g.update(t); ga.tick(t); th.tick(t);
    if (piston) piston.position.set(x, hy(t), 0);
    if (o.flame) plate.material.emissiveIntensity = 1.4 * clamp(o.flame(t));
  });
  return { vessel, gas: g, gauge: ga, thermo: th, piston, gx, gy, gr, W, D, x, hy, T,
    gaugeAt: () => P3(gx, gy + 2.3, 0.3), thermoTop: (v) => P3(x - W / 2 - 2.0, th.y(v), 0.5), pistonAt: (t) => P3(x, hy(t) + 2.4, 0) };
}
