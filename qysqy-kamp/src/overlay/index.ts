// The captions of the deck. No voice in this film: the type carries everything.
// Bundle with --loader:.woff2=dataurl, await loadFonts() once, then call drawOverlay() on each finished frame.
import timeline from '../timeline.json';
import type { Proj } from '../types';
import { loadFonts } from './fonts';
import { Env, Rect, font, measure } from './util';
import { drawTitle } from './title';
import { drawKara } from './kara';
import { drawChecklist, drawChips, drawHead, drawNote, drawTicks, headRect, noteRect } from './cards';
import { drawCircle, drawDrops } from './marks';
import { drawRewind } from './rewind';

export { loadFonts };

export interface Cap {
  kind: string; f0: number; f1?: number; x?: number; y?: number; w?: number; h?: number; align?: string; size?: number; step?: number;
  text?: string; hl?: string; snow?: boolean; items?: string[]; col?: boolean; num?: boolean; on?: string; icon?: string; blank?: boolean;
  sections?: { title: string; items: string[] }[];
}
export interface Drop { f: number; item: string; label: string; lab?: [number, number] | { x: number; y: number } }
export interface Segment { id: string; frames: number; shots: { f0: number }[]; caps: Cap[]; drops?: Drop[] }

// a label or a circle belongs to its shot: it goes when the next shot begins
const shotEnd = (s: Segment, f: number) => Math.min(Infinity, ...s.shots.map((x) => x.f0).filter((x) => x > f));

// room that the tapes must leave to other captions of the same shot
function obstacles(s: Segment, f: number): Rect[] {
  const out: Rect[] = [];
  const drops = s.drops ?? [];
  if (!drops.length) return out;
  const from = Math.min(...drops.map((d) => d.f));
  for (const c of s.caps) {
    if ((c.f1 ?? s.frames) <= from || c.f0 >= shotEnd(s, from)) continue;
    if (c.kind === 'head') out.push(headRect(c.text!));
    if (c.kind === 'note') out.push(noteRect(c));
    if (c.kind === 'kara') {
      const lines = c.text!.replace(/\*/g, '').split('|');
      const w = Math.max(...lines.map((l) => measure(font('Inter', 900, c.size!), l))) * 1.12;
      out.push({ x: c.align === 'c' ? c.x! - w / 2 : c.x!, y: c.y! - c.size! * 0.75, w, h: c.size! * (1.5 + 1.35 * (lines.length - 1)) });
    }
  }
  return out;
}

export function drawOverlay(g: CanvasRenderingContext2D, seg: string | { id: string }, f: number, proj: Proj, W: number, H: number): void {
  const id = typeof seg === 'string' ? seg : seg.id;
  const s = (timeline.segments as unknown as Segment[]).find((x) => x.id === id);
  if (!s) return;
  const k = W / 1920;
  const env: Env = { g, k, f };
  g.save();
  g.setTransform(k, 0, 0, H / 1080, 0, 0);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.imageSmoothingQuality = 'high';
  for (const c of s.caps) if (c.kind === 'rewind') drawRewind(env, c);
  for (const c of s.caps) if (c.kind === 'circle' && f < shotEnd(s, c.f0)) drawCircle(env, c, proj);
  const drops = (s.drops ?? []).filter((d) => f < shotEnd(s, d.f));
  if (drops.length) drawDrops(env, drops, proj, obstacles(s, f));
  for (const c of s.caps) {
    if (c.kind === 'title') drawTitle(env, c);
    else if (c.kind === 'kara') drawKara(env, c);
    else if (c.kind === 'chips') drawChips(env, c);
    else if (c.kind === 'head') drawHead(env, c, id);
    else if (c.kind === 'note') drawNote(env, c);
    else if (c.kind === 'ticks') drawTicks(env, c);
    else if (c.kind === 'checklist') drawChecklist(env, c);
  }
  g.restore();
}
