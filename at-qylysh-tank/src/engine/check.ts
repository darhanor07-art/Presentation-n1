// The numbers of the film, checked without drawing: every frame's spec is evaluated, sets and horses are built, and what must never happen is named.
import * as THREE from 'three';
import { makeHorse, type AnchorName, type HorseLike } from './beasts';
import type { FrameSpec, ItemBuilder, SetBuilder, SetHandle, V3 } from '../types';

export interface CheckReg { sets: Record<string, SetBuilder>; items: Record<string, ItemBuilder>; crowd?: { CELLS: Record<string, unknown> } | null }

/** the first path inside o that holds a number that is not finite */
function nan(o: any, path: string): string | null {
  if (typeof o === 'number') return Number.isFinite(o) ? null : path;
  if (!o || typeof o !== 'object') return null;
  for (const k in o) { const r = nan(o[k], `${path}.${Array.isArray(o) ? o[k]?.id ?? k : k}`); if (r) return r; }
  return null;
}

export function makeChecker(reg: CheckReg) {
  const sets = new Map<string, SetHandle>(), horses = new Map<string, HorseLike>();
  return (spec: FrameSpec): string[] => {
    const out: string[] = [], bad = nan(spec, 'spec');
    if (bad) out.push('not a number: ' + bad);
    if (!reg.sets[spec.set]) return [...out, `unknown set "${spec.set}"`];
    let set = sets.get(spec.set);
    if (!set) { set = reg.sets[spec.set](); sets.set(spec.set, set); }
    for (const p of spec.props ?? []) if (!reg.items[p.item]) out.push(`unknown item "${p.item}"`);
    for (const c of spec.crowd ?? []) if (!reg.crowd?.CELLS[c.cell]) out.push(`unknown crowd cell "${c.cell}"`);
    set.update?.({ ...(spec.state ?? {}), t: spec.state?.t ?? 0 }, new THREE.PerspectiveCamera());
    const lens = new THREE.Vector3(...spec.cam.p), ground = (p: V3 | THREE.Vector3) => (Array.isArray(p) ? set!.ground(p[0], p[2]) : set!.ground(p.x, p.z));
    if (lens.y < ground(lens) + 0.05) out.push('lens below the ground');
    for (const s of set.solids ?? []) if ([0, 1, 2].every(i => spec.cam.p[i] > s.min[i] && spec.cam.p[i] < s.max[i])) out.push(`lens inside solid "${s.name}"`);
    for (const b of spec.beasts ?? []) {
      const key = `${b.id}:${b.lod ?? 0}`, s = b.s ?? 1;
      let h = horses.get(key);
      if (!h) { h = makeHorse(b.lod ?? 0); horses.set(key, h); }
      h.update(b); h.group.updateMatrixWorld(true);
      const q = lens.clone().applyMatrix4(h.group.matrixWorld.clone().invert());     // the lens in the horse's own frame
      const head = (['poll', 'bit'] as AnchorName[]).some(n => new THREE.Vector3().setFromMatrixPosition(h!.anchor(n)).distanceTo(lens) < 0.2 * s);
      if (head || (Math.abs(q.x) < 0.33 && q.y > 0.7 && q.y < 1.6 && Math.abs(q.z) < 0.85)) out.push(`lens inside horse ${b.id}`);
      const up = [0, 1, 2, 3].map(i => { const p = new THREE.Vector3().setFromMatrixPosition(h!.anchor(('hoof' + i) as AnchorName)); return p.y - ground(p); });
      if (Math.min(...up) < -0.03) out.push(`hoof of ${b.id} below the ground`);
      else if (b.clip === 'stand' ? Math.max(...up) > 0.03 : b.clip === 'walk' && Math.min(...up) > 0.03) out.push(`hoof of ${b.id} off the ground`);
      if (b.rider) {
        const seat = new THREE.Vector3().setFromMatrixPosition(h.anchor('seat'));
        if (Math.hypot(lens.x - seat.x, lens.z - seat.z) < 0.2 * s && lens.y > seat.y && lens.y < seat.y + 1.4 * s) out.push(`lens inside the rider of ${b.id}`);
      }
    }
    for (const a of spec.actors ?? []) {
      if (a.on || a.spec.who === 'hand' || a.spec.seat) continue;
      const s = a.s ?? 1, half = 0.22 * s, off = a.pos[1] - ground(a.pos);
      if (Math.abs(off) > 0.03) out.push(`feet of ${a.id} ${off > 0 ? 'above' : 'below'} the ground`);
      if (Math.hypot(lens.x - a.pos[0], lens.z - a.pos[2]) < half && lens.y > a.pos[1] && lens.y < a.pos[1] + 1.85 * s) out.push(`lens inside ${a.id}`);
      for (const b of spec.beasts ?? []) {
        const k = b.s ?? 1, fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), dx = a.pos[0] - b.pos[0], dz = a.pos[2] - b.pos[2];
        const u = Math.max(-0.9 * k, Math.min(1.1 * k, dx * fx + dz * fz));
        if (Math.hypot(dx - u * fx, dz - u * fz) < half) out.push(`${a.id} stands in horse ${b.id}`);
      }
    }
    return out;
  };
}
