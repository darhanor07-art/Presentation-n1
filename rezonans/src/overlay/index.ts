// The captions of the film. No voice in it: the type carries everything.
// Bundle with --loader:.woff2=dataurl, await loadFonts() once, then call drawOverlay() on each finished frame.
import timeline from '../timeline.json';
import type { Proj } from '../types';
import { loadFonts } from './fonts';
import type { Cap, Env } from './util';
import { drawStamp, drawTitle } from './title';
import { drawFob, drawFobGrow } from './fob';
import { drawMeasure } from './measure';
import { drawFormula } from './formula';
import { drawBeat, drawCounter, drawFreq, drawGain, drawLabel } from './widgets';
import { drawClouds } from './clouds';

export { loadFonts, drawClouds };
export type { Cap };

interface Segment { id: string; A: number; L: number; caps: Cap[] }

export function drawOverlay(g: CanvasRenderingContext2D, seg: string | { id: string }, f: number, proj: Proj, W: number, H: number, skip?: string[]): void {
  const id = typeof seg === 'string' ? seg : seg.id;
  const s = (timeline.segments as unknown as Segment[]).find((x) => x.id === id);
  if (!s) return;
  const env: Env = { g, k: W / 1920, f, A: s.A, L: s.L, proj, caps: s.caps };
  g.save();
  g.setTransform(W / 1920, 0, 0, H / 1080, 0, 0);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.imageSmoothingQuality = 'high';
  let freq = 0;
  for (const c of s.caps) {
    const n = c.kind === 'freq' ? freq++ : 0;
    if (skip?.includes(c.kind) || f < c.f0) continue;
    g.save();
    switch (c.kind) {
      case 'title': drawTitle(env, c); break;
      case 'stamp': drawStamp(env, c); break;
      case 'fob': drawFob(env, c); break;
      case 'fobGrow': drawFobGrow(env, c); break;
      case 'measure': drawMeasure(env, c); break;
      case 'formula': drawFormula(env, c, id); break;
      case 'beat': drawBeat(env, c); break;
      case 'label': drawLabel(env, c); break;
      case 'gain': drawGain(env, c); break;
      case 'counter': drawCounter(env, c); break;
      case 'freq': drawFreq(env, c, n); break;
    }
    g.restore();
  }
  g.restore();
}
