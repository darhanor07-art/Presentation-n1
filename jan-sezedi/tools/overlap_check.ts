// node tools/run-ts.mjs tools/overlap_check.ts -> every frame, every actor's FILTERED pose (castLook, what the picture renders): feet on the ground
// (pavement 0.15 m, road 0.0; the corridor floor 0), nobody inside a car / bench / lamp pole / tree / bus shelter / the body, and nobody standing
// inside another person. The picture audit (tools/audit.mjs) catches arms and held props; this one catches feet and footprints.
import { castLook } from '../src/lookmotion';
import { camAt, DURATION, FPS, st, carsOn, shotOfT, BODY, V3 } from '../src/cues';
import { streetColliders } from '../src/street';
import { groundY } from '../src/layout';

const bad = new Map<string, number[]>(), frames = Math.round(DURATION * FPS);
const issue = (label: string, f: number) => { if (!bad.has(label)) bad.set(label, []); bad.get(label)!.push(f); };
let samples = 0;
for (let f = 0; f < frames; f++) {
  const t = f / FPS, cam = camAt(t).p, sh = shotOfT(t);
  const acts = castLook(t, cam).filter((a) => !a.lie);
  const boxes = sh.set === 'street' ? streetColliders(st(t), sh.pal).filter((b) => !((b.id === 'police' || b.id === 'ambulance') && !carsOn(t))) : [];
  acts.forEach((a, i) => {
    samples++; const [x, y, z] = a.pos, s = (a.s ?? 1) / 1.18, hw = a.who === 'Z' ? 0.55 : 0.32 * s;
    const floor = sh.set === 'corridor' ? 0 : groundY(x, z);
    if (Math.abs(y - floor) > 0.012) issue(`${a.id} / feet off the ground (y ${y.toFixed(3)} vs ${floor})`, f);
    for (const b of boxes) {
      if (b.id.startsWith('block')) { if (x + hw > b.min[0] && x - hw < b.max[0] && z > b.min[2] && z < b.max[2]) issue(`${a.id} / inside ${b.id}`, f); continue; }
      if (x + hw > b.min[0] && x - hw < b.max[0] && z + 0.12 > b.min[2] && z - 0.12 < b.max[2] && b.min[1] < y + 1.2) issue(`${a.id} / inside ${b.id}`, f);
    }
    if (sh.set === 'street' && x + hw > BODY.x - 0.42 && x - hw < BODY.x + 0.42 && z + 0.1 > BODY.z1 && z - 0.1 < BODY.z0 && t >= 7.6 && t < 59.6) issue(`${a.id} / standing on the body`, f);
    for (let j = i + 1; j < acts.length; j++) {
      const b = acts[j], hb = b.who === 'Z' ? 0.55 : 0.32 * ((b.s ?? 1) / 1.18);
      if (Math.abs(x - b.pos[0]) < hw + hb && Math.abs(z - b.pos[2]) < 0.35) issue(`${a.id} / overlaps ${b.id}`, f);
    }
  });
}
for (const [label, fs] of bad) console.error(label + ' at frame ' + fs[0] + '..' + fs[fs.length - 1] + ' (' + fs.length + ')');
console.log(frames + ' frames, ' + samples + ' actor poses. ' + (bad.size ? bad.size + ' failures.' : 'CLEAN.'));
if (bad.size) process.exitCode = 1;
