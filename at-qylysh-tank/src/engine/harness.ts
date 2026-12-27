// The page side of the tools: a stage plus 2D canvases on which the finished frame is composed:
// the picture beneath (`under`) -> this picture, both with the 2D part of their Look -> the cloud passage -> titles and captions.
// Film time is global: kamp.frame(F, opts, segId?).
import { Stage, standinCanvas, type HeroMod } from './stage';
import type { CrowdMod } from './crowd';
import { ready } from './assets';
import { makeChecker } from './check';
import { tableSet, tableSpec } from './table';
import type { Cam, Clouds, FrameSpec, ItemBuilder, Look, PersonSpec, Proj, SegmentMod, SetBuilder } from '../types';

export interface Registry {
  sets: Record<string, SetBuilder>; items: Record<string, ItemBuilder>; hero?: HeroMod | null; crowd?: CrowdMod | null; segs?: Record<string, SegmentMod>;
  overlay?: {
    drawOverlay: (g: CanvasRenderingContext2D, F: number, proj: Proj, W: number, H: number) => void; loadFonts?: () => Promise<void>;
    drawClouds?: (g: CanvasRenderingContext2D, c: Clouds, W: number, H: number) => void;
  } | null;
  missing?: Record<string, string>;       // module -> why it is not there
}
export interface Opts { w: number; h: number; scale?: number; samples?: number; nopost?: boolean; nocaps?: boolean; dof?: boolean; quality?: number; shadowSize?: number; time?: boolean; safe?: boolean }
type G = CanvasRenderingContext2D;
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export function boot(reg: Registry) {
  let stage: Stage | null = null, key = '', gl: HTMLCanvasElement, out: HTMLCanvasElement, pic: HTMLCanvasElement, fonts: Promise<any> | null = null, warned = false;
  const sets = { ...reg.sets, table: tableSet };
  function get(o: Opts) {
    const k = JSON.stringify([o.w, o.h, o.scale, o.samples, o.nopost, o.dof, o.shadowSize]);
    if (stage && k === key) return stage;
    stage?.renderer.dispose();
    key = k; gl = document.createElement('canvas'); out = canvas(o.w, o.h); pic = canvas(o.w, o.h);
    stage = new Stage(gl, o.w, o.h, { scale: o.scale ?? 1, samples: o.samples ?? 4, post: !o.nopost, dof: o.dof, shadowSize: o.shadowSize, sets, items: reg.items, hero: reg.hero, crowd: reg.crowd });
    return stage;
  }
  const times: Record<string, number> = {};

  /** the finished 3D picture of one spec, with the 2D part of its look, laid on g with opacity a */
  function lay(g: G, spec: FrameSpec, F: number, o: Opts, a: number, prev?: FrameSpec | null) {
    const st = get(o), L: Look = spec.look ?? {}, k = o.w / 1080, blur = (L.blur ?? 0) * k, W = o.w, H = o.h;
    st.render(spec, F, prev);
    const p = pic.getContext('2d')!;
    p.setTransform(1, 0, 0, 1, 0, 0); p.globalAlpha = 1; p.filter = 'none'; p.globalCompositeOperation = 'source-over'; p.imageSmoothingQuality = 'high';
    const z = L.zoom ?? 1, filt = L.gray ? `grayscale(${L.gray})` : '';
    let src = gl;
    const put = () => p.drawImage(src, W / 2 - W * z / 2, H / 2 - H * z / 2, W * z, H * z);
    p.filter = filt || 'none'; put();
    if (blur > 0.25) {
      if (blur > 3) {                        // big blurs at half size: the same look for a quarter of the work
        const half = canvas(W >> 1, H >> 1), q = half.getContext('2d')!; q.drawImage(gl, 0, 0, W >> 1, H >> 1);
        q.filter = `blur(${(blur / 2).toFixed(2)}px)`; q.drawImage(half, 0, 0);
        src = half; put();
      } else { p.filter = `${filt} blur(${blur.toFixed(2)}px)`; put(); }
    }
    p.filter = 'none';
    const wash = (alpha: number, col: string) => { p.globalAlpha = Math.min(1, alpha); p.fillStyle = col; p.fillRect(0, 0, W, H); };
    if (L.tint) wash(L.tint[1], L.tint[0]);
    if (L.dim) wash(L.dim, '#0E0819');
    if (L.white) wash(L.white, '#EAF0FF');
    p.globalAlpha = 1;
    g.globalAlpha = a; g.drawImage(pic, 0, 0); g.globalAlpha = 1;
  }

  async function compose(spec: FrameSpec, F: number, o: Opts, caps: boolean, prev?: FrameSpec | null, prevUnder?: FrameSpec | null): Promise<string> {
    const st = get(o);
    st.prepare(spec); await ready();
    const g = out.getContext('2d')!;
    let last = performance.now();
    st.timing = null;
    if (o.time) {
      // reading one pixel of the current target makes the software GPU finish the pass, so that passes can be told apart
      st.timing = n => {
        const r = st.renderer, rt = r.getRenderTarget() as any;
        if (rt && !rt.samples) r.readRenderTargetPixels(rt, 0, 0, 1, 1, new Uint16Array(4));
        else { const c = r.getContext(); if (rt) r.setRenderTarget(null); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, new Uint8Array(4)); c.finish(); }
        const now = performance.now(); times[n] = (times[n] ?? 0) + now - last; last = now;
      };
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = 'none';
    const k = spec.under?.k ?? 0, both = !!spec.under && k > 0.002;
    if (both) lay(g, spec.under!.spec, F, o, 1, prevUnder);
    if (k < 0.998) lay(g, spec, F, o, both ? 1 - k : 1, prev);
    const over = !o.nocaps && caps ? reg.overlay : null;
    if (spec.clouds && reg.overlay?.drawClouds) { g.save(); reg.overlay.drawClouds(g, spec.clouds, o.w, o.h); g.restore(); }
    if (over) { g.save(); g.scale(o.w / 1080, o.h / 1920); over.drawOverlay(g, F, st.proj, 1080, 1920); g.restore(); }
    if (o.safe) { const s = o.w / 1080; g.strokeStyle = 'rgba(80,255,160,0.8)'; g.lineWidth = 1; g.strokeRect(90 * s, 230 * s, 900 * s, 1330 * s); g.beginPath(); g.moveTo(90 * s, 1150 * s); g.lineTo(990 * s, 1150 * s); g.stroke(); }
    const url = out.toDataURL('image/jpeg', o.quality ?? 0.95);
    if (o.time) { const now = performance.now(); times['compose+jpeg'] = (times['compose+jpeg'] ?? 0) + now - last; }
    return url.slice(url.indexOf(',') + 1);
  }

  /** the segment of frame F: from <= F < to; where two overlap, the later one */
  function segAt(F: number, id?: string): SegmentMod {
    const all = Object.values(reg.segs ?? {});
    const s = id ? reg.segs?.[id] : all.filter(q => F >= q.from && F < q.to).sort((a, b) => b.from - a.from)[0];
    if (!s) throw new Error(id ? `segment ${id} is not available: ${reg.missing?.['seg/' + id] ?? 'src/seg/' + id + '.ts is missing'}` : `no segment for frame ${F} (have ${all.map(q => q.id).join(' ') || 'none'})`);
    return s;
  }
  /** a jump of the lens inside one set is a cut: no motion blur across it */
  const isCut = (a: Cam, b: Cam, c: Cam) => {
    const d = (p: Cam, q: Cam) => Math.hypot(...[0, 1, 2].map(i => p.p[i] - q.p[i])) + Math.hypot(...[0, 1, 2].map(i => p.l[i] - q.l[i]));
    return d(a, b) > 0.12 + 4 * d(b, c);
  };
  /** the spec of half a frame ago, unless the picture was cut */
  const before = (a?: FrameSpec | null, b?: FrameSpec | null, c?: FrameSpec | null) => (a && b && c && a.set === b.set && c.set === b.set && !isCut(a.cam, b.cam, c.cam) ? a : null);
  async function frame(F: number, o: Opts, segId?: string) {
    if (reg.overlay?.loadFonts) await (fonts ??= reg.overlay.loadFonts());
    if (!reg.overlay && !o.nocaps && !warned) { warned = true; console.warn('no captions: ' + (reg.missing?.overlay ?? 'src/overlay is missing')); }
    const seg = segAt(F, segId), spec = seg.frame(F), prev = F >= 0.5 ? seg.frame(F - 0.5) : null, next = seg.frame(F + 0.5);
    return compose(spec, F, o, true, before(prev, spec, next), before(prev?.under?.spec, spec.under?.spec, next.under?.spec));
  }
  /** the tools also take a pose by name and a face by name: {"pose":"walk:0.5","face":"smile"} */
  const named = (s: any) => {
    const o = { ...s };
    if (typeof o.pose === 'string') {
      const m = /^(\w+):([\d.]+)(?::(-?1))?$/.exec(o.pose), P: any = reg.hero?.poses;
      const p = m && P?.[m[1]] ? P[m[1]](Number(m[2]), Number(m[3] ?? 1)) : P?.[o.pose];
      if (!p) console.warn(`no pose "${o.pose}"`); o.pose = p;
    }
    if (typeof o.face === 'string') o.face = { name: o.face };
    if (o.pose === undefined) delete o.pose;
    return o;
  };
  const fixed = (spec: FrameSpec): FrameSpec => ({ ...spec, actors: spec.actors?.map(a => ({ ...a, spec: named(a.spec) })), beasts: spec.beasts?.map(b => (b.rider ? { ...b, rider: { ...b.rider, spec: named(b.rider.spec) } } : b)) });
  /** cells of equal shape that fill w x h as large as possible */
  const grid = (n: number, w: number, h: number) => {
    let cols = 1, best = 0;
    for (let c = 1; c <= n; c++) { const s = Math.min(w / c / 420, h / Math.ceil(n / c) / 460); if (s > best) { best = s; cols = c; } }
    return { cols, rows: Math.ceil(n / cols), s: best };
  };
  let checker: ReturnType<typeof makeChecker> | null = null;
  const api = {
    frame, times, renders: () => stage?.renders ?? 0,
    /** problems of whole frames from..to-1 as [frame, text] pairs, without drawing */
    check(from: number, to: number, segId?: string) {
      checker ??= makeChecker({ sets, items: reg.items, crowd: reg.crowd });
      const out: [number, string][] = [];
      for (let F = from; F < to; F++) {
        try {
          const spec = segAt(F, segId).frame(F);
          for (const m of checker(spec)) out.push([F, m]);
          if (spec.under && spec.under.k > 0.002) for (const m of checker(spec.under.spec)) out.push([F, 'under: ' + m]);
        } catch (e: any) { out.push([F, String(e?.message ?? e).split('\n')[0]]); }
      }
      return out;
    },
    /** a spec without a segment. F matters only for grain and world time; prev = the spec half a frame before, for motion blur */
    async still(spec: FrameSpec, o: Opts, F = 0, prev?: FrameSpec) { return compose(fixed(spec), F, o, false, prev ? fixed(prev) : null); },
    table(names: string[], state: any, o: Opts, cam?: any) {
      const spec = tableSpec(names, reg.items, state, o.w / o.h);
      if (cam) spec.cam = cam;
      return compose(spec, 0, o, false);
    },
    /** 2D contact sheet of person cards */
    peopleSheet(specs: Partial<PersonSpec>[], w: number, h: number) {
      const cv = canvas(w, h), n = specs.length, { cols, rows, s: best } = grid(n, w, h);
      const g = cv.getContext('2d')!, cw = 420 * best, ch = 460 * best;
      g.fillStyle = '#8f7d8c'; g.fillRect(0, 0, w, h);
      specs.map(named).forEach((s: any, i) => {
        const x = (w - cols * cw) / 2 + (i % cols) * cw, y = (h - rows * ch) / 2 + Math.floor(i / cols) * ch;
        g.fillStyle = (i % cols + Math.floor(i / cols)) % 2 ? '#948393' : '#897686'; g.fillRect(x, y, cw, ch);
        g.fillStyle = 'rgba(30,10,40,0.25)'; g.fillRect(x, y + ch * (1 - 30 / 460), cw, 2);
        g.drawImage(reg.hero ? reg.hero.draw({ ...s, res: s.res ?? Math.max(1, Math.min(5, Math.ceil(best))) }) : standinCanvas(), x, y, cw, ch);
      });
      return cv.toDataURL('image/jpeg', 0.95).split(',')[1];
    },
    /** the crowd's cells as a sheet */
    crowdSheet(w: number, h: number, only?: string[]) {
      const cells = reg.crowd?.CELLS ?? {}, names = only?.length ? only : Object.keys(cells), { cols, s: best } = grid(names.length, w, h);
      const cv = canvas(w, h), g = cv.getContext('2d')!, cw = 420 * best, ch = 460 * best;
      g.fillStyle = '#8f7d8c'; g.fillRect(0, 0, w, h); g.font = '11px sans-serif';
      names.forEach((nm, i) => { const x = (i % cols) * cw, y = Math.floor(i / cols) * ch; if (reg.hero && cells[nm]) g.drawImage(reg.hero.draw({ ...named(cells[nm]), res: Math.max(1, best) }), x, y, cw, ch); g.fillStyle = '#fff'; g.fillText(nm, x + 3, y + 11); });
      return cv.toDataURL('image/jpeg', 0.95).split(',')[1];
    },
  };
  (window as any).kamp = api;
  return api;
}
