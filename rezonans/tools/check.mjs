// The two promises of this film, checked on the numbers (no pictures):  node tools/check.mjs [s01 s02 ...]
//   1. the loop closes: frame(A + n) = frame(A + L + n), so the living picture never jumps
//   2. a slide begins as the last picture of the slide before: frame(0) shows it through `under` (k = 1), or is itself equal to it
// It also lists what moves most inside the loop, measured from the loop's first frame (where the next slide picks the picture up): keep it small.
import * as esbuild from 'esbuild';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { ROOT, SEGS, TL } from './lib.mjs';

const want = process.argv.slice(2).length ? process.argv.slice(2) : SEGS;
const have = SEGS.filter(s => existsSync(path.join(ROOT, 'src/seg', s + '.ts')));
const code = have.map(s => `import ${s} from './src/seg/${s}';`).join('\n') + `\nexport default {${have.join(',')}};`;
const r = await esbuild.build({ stdin: { contents: code, resolveDir: ROOT, loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'error', loader: { '.woff2': 'empty' } });
const segs = (await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'))).default;

const flat = (o, p = '', out = {}) => {
  if (o === null || typeof o !== 'object') { if (o !== undefined && !(typeof o === 'number' && /state\.(t|ph)$/.test(p))) out[p] = o; return out; }
  if (Array.isArray(o) && o.length && o[0] && typeof o[0] === 'object' && ('id' in o[0])) o.forEach(x => flat(x, `${p}[${x.id}]`, out)); else for (const k in o) flat(o[k], p ? `${p}.${k}` : k, out);
  return out;
};
const diff = (a, b) => { const A = flat(a), B = flat(b), out = []; for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) { const none = /zoom$/.test(k) ? 1 : 0, x = A[k] ?? (typeof B[k] === 'number' ? none : undefined), y = B[k] ?? (typeof A[k] === 'number' ? none : undefined); if (typeof x === 'number' && typeof y === 'number') { if (Math.abs(x - y) > 1e-5) out.push([k, Math.abs(x - y)]); } else if (x !== y) out.push([k, Infinity]); } return out.sort((p, q) => q[1] - p[1]); };
const bare = s => ({ ...s, under: undefined, caps: undefined });
const show = l => l.slice(0, 4).map(([k, v]) => `${k} ${v === Infinity ? 'changes' : v.toFixed(3)}`).join(' | ');
let bad = 0;
const fail = m => { bad++; console.log('  FAIL ' + m); };
for (const id of want) {
  const s = TL.segments.find(q => q.id === id), i = TL.segments.indexOf(s), seg = segs[id];
  if (!seg) { console.log(`${id}: no file`); continue; }
  console.log(`${id} (A ${s.A}, L ${s.L})`);
  try {
    for (const n of [0, 7, Math.floor(s.L / 2)]) { const d = diff(seg.frame(s.A + n), seg.frame(s.A + s.L + n)); if (d.length) { fail(`the loop does not close at +${n}: ${show(d)}`); break; } }
    if (seg.frame(s.A).under || seg.frame(s.A).caps) fail('the picture of the slide before is still there when the loop starts');
    const jump = diff(seg.frame(s.A - 1), seg.frame(s.A + s.L - 1)); if (jump.length && jump[0][1] > 0.02) console.log(`  note: the last frame of the action is not the last frame of the loop: ${show(jump)}`);
    if (i > 0 && TL.segments[i - 1].set !== 'logo') {      // after the logo film there is no 3D scene to compare with: qa.py compares the pictures
      const p = segs[TL.segments[i - 1].id], a = TL.segments[i - 1].A, first = seg.frame(0);
      if (!p) console.log('  (the slide before is missing)');
      else {
        const pic = first.under ? (first.under.k > 0.999 ? first.under.spec : null) : first;
        const d = pic ? diff(bare(pic), bare(p.frame(a))) : [['under.k', first.under.k]];
        if (d.length && d[0][1] > 0.02) fail(`does not begin as the end of ${p.id}: ${show(d)}`);
        if (TL.segments[i - 1].caps.length && !(first.caps ?? []).some(c => c.id === p.id && c.a > 0.99)) fail(`the captions of ${p.id} vanish at once (caps)`);
      }
    }
    const most = {}; for (let n = 0; n < s.L; n += 6) for (const [k, v] of diff(seg.frame(s.A), seg.frame(s.A + n))) if (v !== Infinity && !/^crowd|^fx/.test(k)) most[k] = Math.max(most[k] ?? 0, v);
    const top = Object.entries(most).sort((x, y) => y[1] - x[1]); if (top.length) console.log('  moves most in the loop: ' + show(top));
  } catch (e) { fail(String(e.stack ?? e).split('\n').slice(0, 3).join(' ')); }
}
console.log(bad ? `${bad} problem(s)` : 'all good');
process.exit(bad ? 1 : 0);
