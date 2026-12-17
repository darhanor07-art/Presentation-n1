// node tools/run-ts.mjs tools/frame_check.ts [t ...]  -> where every actor's head, feet and the body land on the frame (0..1, y down), per time.
// A planning aid for the camera/cast: flags a head centre outside 0.08..0.92 x or a head cut by the edge.
import * as THREE from 'three';
import { camAt, shotNo, CUTS, DURATION, FPS, BODY_MID } from '../src/cues';
import { castAt } from '../src/cast';
const cam = new THREE.PerspectiveCamera(40, 9 / 16, 0.05, 500);
const proj = (t: number, w: [number, number, number]) => {
  const c = camAt(t); cam.position.set(...c.p); cam.up.set(0, 1, 0); cam.lookAt(...c.l); cam.rotateZ(c.r); cam.fov = c.f; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const v = new THREE.Vector3(...w).project(cam), d = new THREE.Vector3(...w).distanceTo(cam.position);
  return [(v.x + 1) / 2, (1 - v.y) / 2, d, v.z] as const;
};
const args = process.argv.slice(3).map(Number);
const times = args.length ? args : (() => { const out: number[] = []; const c = CUTS(); for (let i = 0; i < c.length; i++) { const a = c[i], b = i + 1 < c.length ? c[i + 1] : DURATION; out.push(a + 0.02, (a + b) / 2, b - 0.04); } return out; })();
for (const t of times) {
  const c = camAt(t); const acts = castAt(t, c.p);
  console.log(`--- t=${t.toFixed(2)} S${shotNo(t)} cam [${c.p.map((x) => x.toFixed(1))}] f${c.f.toFixed(0)}`);
  for (const a of acts) {
    const s = (a.s ?? 1) / 1.18;
    if (a.lie) { const [x, y, d] = proj(t, BODY_MID); console.log(`  ${a.id.padEnd(8)} body mid u${x.toFixed(2)} v${y.toFixed(2)} d${d.toFixed(1)}`); continue; }
    const head = proj(t, [a.pos[0], a.pos[1] + 1.72 * s, a.pos[2]]), top = proj(t, [a.pos[0], a.pos[1] + 2.15 * s, a.pos[2]]), feet = proj(t, a.pos);
    const hr = Math.abs(top[1] - head[1]) * 0.9 * (9 / 16 * 1920 / 1920);   // head radius ~ in v units
    const wHalf = Math.abs(top[1] - head[1]) * (1920 / 1080) * 0.95;          // head half width in u units (approx)
    const bad = head[3] > 1 || head[0] - wHalf < 0.02 || head[0] + wHalf > 0.98 || top[1] < 0.01 ? '  <-- HEAD CUT/OUT' : '';
    void hr;
    console.log(`  ${a.id.padEnd(8)} head u${head[0].toFixed(2)} v${head[1].toFixed(2)} top v${top[1].toFixed(2)} feet v${feet[1].toFixed(2)} d${head[2].toFixed(1)}${bad}`);
  }
}
