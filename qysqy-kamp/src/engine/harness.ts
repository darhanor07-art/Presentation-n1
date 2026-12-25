// The page side of the tools: a stage plus a 2D canvas on which the finished frame (picture + captions) is composed.
import { Stage, standinCanvas, type HeroMod } from './stage';
import { tableSet, tableSpec } from './table';
import type { Cam, ItemBuilder, SegmentMod, SetBuilder, FrameSpec, HeroSpec } from '../types';

export interface Registry {
  sets: Record<string, SetBuilder>; items: Record<string, ItemBuilder>; hero?: HeroMod | null; segs?: Record<string, SegmentMod>;
  overlay?: { drawOverlay: (g: CanvasRenderingContext2D, seg: any, f: number, proj: any, W: number, H: number) => void; loadFonts?: () => Promise<void> } | null;
  missing?: Record<string, string>;       // module -> why it is not there
}
export interface Opts { w: number; h: number; scale?: number; samples?: number; nopost?: boolean; nocaps?: boolean; dof?: boolean; quality?: number; shadowSize?: number; time?: boolean; cam?: Cam }   // cam (frame() only) replaces the segment's camera

export function boot(reg: Registry) {
  let stage: Stage | null = null, key = '', gl: HTMLCanvasElement, out: HTMLCanvasElement, fonts: Promise<any> | null = null;
  const sets = { ...reg.sets, table: tableSet };
  function get(o: Opts) {
    const k = JSON.stringify([o.w, o.h, o.scale, o.samples, o.nopost, o.dof, o.shadowSize]);
    if (stage && k === key) return stage;
    stage?.renderer.dispose();
    key = k; gl = document.createElement('canvas'); out = document.createElement('canvas'); out.width = o.w; out.height = o.h;
    stage = new Stage(gl, o.w, o.h, { scale: o.scale ?? 1, samples: o.samples ?? 4, post: !o.nopost, dof: o.dof, shadowSize: o.shadowSize, sets, items: reg.items, hero: reg.hero });
    return stage;
  }
  const times: Record<string, number> = {};
  function compose(spec: FrameSpec, f: number, o: Opts, seg?: string, prevCam?: any): string {
    const st = get(o), g = out.getContext('2d')!;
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
    const drew = st.render(spec, f, prevCam);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(gl, 0, 0);
    if (seg && !o.nocaps && reg.overlay) { g.save(); reg.overlay.drawOverlay(g, seg, f, st.proj, o.w, o.h); g.restore(); }
    const url = out.toDataURL('image/jpeg', o.quality ?? 0.95);
    if (o.time) { const now = performance.now(); const n = drew ? 'compose+jpeg' : 'reused frame'; times[n] = (times[n] ?? 0) + now - last; }
    return url.slice(url.indexOf(',') + 1);
  }
  /** a jump of the lens inside one set is a cut: no motion blur across it */
  const isCut = (a: Cam, b: Cam, c: Cam) => {
    const d = (p: Cam, q: Cam) => Math.hypot(...[0, 1, 2].map(i => p.p[i] - q.p[i])) + Math.hypot(...[0, 1, 2].map(i => p.l[i] - q.l[i]));
    return d(a, b) > 0.12 + 4 * d(b, c);
  };
  async function frame(segId: string, f: number, o: Opts) {
    if (reg.overlay?.loadFonts) await (fonts ??= reg.overlay.loadFonts());
    const seg = reg.segs?.[segId];
    if (!seg) throw new Error(`segment ${segId} is not available: ${reg.missing?.['seg/' + segId] ?? 'src/seg/' + segId + '.ts is missing'}`);
    if (!reg.overlay && !o.nocaps) console.warn('no captions: ' + (reg.missing?.overlay ?? 'src/overlay is missing'));
    if (o.cam) return compose({ ...seg.frame(f), cam: o.cam }, f, o, segId);        // a still from another lens: no motion blur
    const spec = seg.frame(f), prev = f > 0 ? seg.frame(f - 0.5) : null;
    return compose(spec, f, o, segId, prev && prev.set === spec.set && !isCut(prev.cam, spec.cam, seg.frame(f + 0.5).cam) ? prev.cam : null);
  }
  /** the harness also takes a pose by name and a face by name: {"pose":"pant","face":"smile"} */
  const named = (s: any) => {
    const o = { ...s };
    if (typeof o.pose === 'string') { const p = reg.hero?.poses?.[o.pose]; if (!p) console.warn(`no pose "${o.pose}"`); o.pose = p; }
    if (typeof o.face === 'string') o.face = { name: o.face };
    if (o.pose === undefined) delete o.pose;
    return o;
  };
  const api = {
    frame, times, compose,
    async still(spec: FrameSpec, o: Opts, f = 0) { return compose({ ...spec, actors: spec.actors?.map(a => ({ ...a, spec: named(a.spec) })) }, f, o); },
    table(names: string[], state: any, o: Opts, cam?: any) {
      const spec = tableSpec(names, reg.items, state, o.w / o.h);
      if (cam) spec.cam = cam;
      return compose(spec, 0, o);
    },
    markInfo(set: string) { const h = reg.sets[set](); return { marks: h.marks }; },
    /** 2D contact sheet of character cards */
    heroSheet(specs: Partial<HeroSpec>[], w: number, h: number) {
      const cv = document.createElement('canvas'), n = specs.length;
      let cols = 1, best = 0;
      for (let c = 1; c <= n; c++) { const s = Math.min(w / c / 420, h / Math.ceil(n / c) / 460); if (s > best) { best = s; cols = c; } }
      cv.width = w; cv.height = h;
      const g = cv.getContext('2d')!, cw = 420 * best, ch = 460 * best, rows = Math.ceil(n / cols);
      g.fillStyle = '#8f7d8c'; g.fillRect(0, 0, w, h);
      specs.map(named).forEach((s: any, i) => {
        const x = (w - cols * cw) / 2 + (i % cols) * cw, y = (h - rows * ch) / 2 + Math.floor(i / cols) * ch;
        g.fillStyle = (i % cols + Math.floor(i / cols)) % 2 ? '#948393' : '#897686'; g.fillRect(x, y, cw, ch);
        g.fillStyle = 'rgba(30,10,40,0.25)'; g.fillRect(x, y + ch * (1 - 30 / 460), cw, 2);
        g.drawImage(reg.hero ? reg.hero.draw({ ...s, res: s.res ?? Math.max(2, Math.min(5, Math.ceil(best))) }) : standinCanvas(), x, y, cw, ch);
      });
      return cv.toDataURL('image/jpeg', 0.95).split(',')[1];
    },
  };
  (window as any).kamp = api;
  return api;
}
