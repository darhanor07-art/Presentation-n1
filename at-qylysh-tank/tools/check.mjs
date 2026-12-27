// What must never happen, over every frame, without drawing:  node tools/check.mjs [--from 0 --to 2172] [--seg id]
// lens inside a solid, a horse or a person or under the ground; feet and hooves off the ground; standing people inside a horse;
// unknown sets, items, cells; numbers that are not numbers. Prints the problems with their frame ranges.
import { TL, args, bundleFrames, launch, openPage } from './lib.mjs';

const a = args(process.argv.slice(2), []);
const from = Number(a.from ?? 0), to = Number(a.to ?? TL.frames);
const frames = Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);
const script = await bundleFrames(frames, a.seg);
const browser = await launch(), found = new Map();
let code = 1;
try {
  const page = await openPage(browser, script);
  for (let f = from; f < to; f += 100) {
    for (const [F, m] of await page.evaluate(([x, y, s]) => window.kamp.check(x, y, s), [f, Math.min(to, f + 100), a.seg])) {
      const r = found.get(m) ?? found.set(m, []).get(m), last = r[r.length - 1];
      if (last && F - last[1] <= 1) last[1] = F; else r.push([F, F]);
    }
  }
  for (const [m, r] of [...found].sort((x, y) => x[1][0][0] - y[1][0][0])) console.log(`${r.slice(0, 6).map(([x, y]) => (x === y ? x : `${x}-${y}`)).join(' ')}${r.length > 6 ? ` (+${r.length - 6} ranges)` : ''}\t${m}`);
  console.log(found.size ? `${found.size} problem(s)` : `frames ${from}-${to - 1}: all good`);
  code = found.size ? 1 : 0;
} finally { await browser.close(); }
process.exit(code);
