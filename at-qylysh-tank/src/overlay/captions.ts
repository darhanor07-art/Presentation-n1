// The voice, one word at a time: Inter 900, white in a black stroke, the top of the word at y 1150.
// The timings live in a private, git-ignored file; without it there are simply no captions.
import { type G, art, capHeight, clamp, inter, stamp } from './text';

declare const require: (path: string) => any;
interface Cue { a: number; b: number; w: string }
function load(): Cue[] {
  try {
    // inside try, esbuild lets a missing file pass the build
    const data = require('../../assets/voice/words.json') as { lines: [number, number, string][][] };
    return data.lines.flat()
      .map(([a, b, w]) => ({ a: a * 30, b: b * 30, w: w.replace(/[.,!?…:;«»"“”„‘’'()]/g, '').replace(/^[\s–—-]+|[\s–—-]+$/g, '') }))
      .filter(c => c.w)
      .sort((p, q) => p.a - q.a);
  } catch { return []; }
}
const CUES = load();

export function drawCaption(g: G, F: number) {
  let c: Cue | null = null;
  for (const q of CUES) { if (q.a > F) break; c = q; }
  if (!c || F >= c.b + 0.35 * 30) return;
  let f = inter(900, 66);
  let a = art(f, c.w, '#FFFFFF', 11);
  if (a.w > 876) { f = inter(900, (66 * 876) / a.w); a = art(f, c.w, '#FFFFFF', 11); }
  const base = 1150 + capHeight(f);
  stamp(g, a, 540 - a.w / 2, base, { s: 0.86 + 0.14 * clamp((F - c.a + 1) / 2), cx: 540, cy: base - capHeight(f) / 2 });
}
