// The page side of the tools: a stage plus 2D canvases on which the finished frame is composed:
// the picture of the slide before (under) -> this picture -> cloud passage -> the old captions fading out -> the captions.
import { Stage, standinCanvas, type HeroMod } from './stage';
import type { CrowdMod } from './crowd';
import { tableSet, tableSpec } from './table';
import type { Cam, Clouds, ItemBuilder, Look, SegmentMod, SetBuilder, FrameSpec, HeroSpec } from '../types';

export interface Registry {
  sets: Record<string, SetBuilder>; items: Record<string, ItemBuilder>; hero?: HeroMod | null; crowd?: CrowdMod | null; segs?: Record<string, SegmentMod>;
  overlay?: {
    drawOverlay: (g: CanvasRenderingContext2D, seg: any, f: number, proj: any, W: number, H: number, skip?: string[]) => void; loadFonts?: () => Promise<void>;
    drawClouds?: (g: CanvasRenderingContext2D, c: Clouds, W: number, H: number) => void;
  } | null;
  missing?: Record<string, string>;       // module -> why it is not there
}
export interface Opts { w: number; h: number; scale?: number; samples?: number; nopost?: boolean; nocaps?: boolean; dof?: boolean; quality?: number; shadowSize?: number; time?: boolean }
type G = CanvasRenderingContext2D;
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export function boot(reg: Registry) {
  let stage: Stage | null = null, key = '', gl: HTMLCanvasElement, out: HTMLCanvasElement, layer: HTMLCanvasElement, pic: HTMLCanvasElement, fonts: Promise<any> | null = null;
  const sets = { ...reg.sets, table: tableSet };
  const soft = new Map<string, HTMLCanvasElement>();      // half-size copies of pictures that are only ever shown out of focus
  function get(o: Opts) {
    const k = JSON.stringify([o.w, o.h, o.scale, o.samples, o.nopost, o.dof, o.shadowSize]);
    if (stage && k === key) return stage;
    stage?.renderer.dispose();
    key = k; gl = document.createElement('canvas'); out = canvas(o.w, o.h); layer = canvas(o.w, o.h); pic = canvas(o.w, o.h); soft.clear();
    stage = new Stage(gl, o.w, o.h, { scale: o.scale ?? 1, samples: o.samples ?? 4, post: !o.nopost, dof: o.dof, shadowSize: o.shadowSize, sets, items: reg.items, hero: reg.hero, crowd: reg.crowd });
    return stage;
  }
  const times: Record<string, number> = {};

  /** the finished 3D picture of one spec, with its look, laid on g with opacity a */
  function lay(g: G, spec: FrameSpec, f: number, o: Opts, a: number, prevCam?: Cam | null) {
    const st = get(o), L: Look = spec.look ?? {}, k = o.w / 1920, blur = (L.blur ?? 0) * k, W = o.w, H = o.h;
    let src: HTMLCanvasElement = gl;
    if ((L.blur ?? 0) >= 6) {
      const id = JSON.stringify([spec.set, spec.state, spec.cam, spec.pal, spec.lights, spec.actors, spec.props, spec.fx, spec.crowd, spec.extra]);
      let c = soft.get(id);
      if (!c) {
        st.render(spec, f, null);
        c = canvas(W >> 1, H >> 1); const q = c.getContext('2d')!; q.imageSmoothingQuality = 'high'; q.drawImage(gl, 0, 0, W >> 1, H >> 1);
        soft.set(id, c); if (soft.size > 260) soft.delete(soft.keys().next().value!);
      }
      src = c;
    } else st.render(spec, f, prevCam);
    const p = pic.getContext('2d')!;
    p.setTransform(1, 0, 0, 1, 0, 0); p.globalAlpha = 1; p.filter = 'none'; p.globalCompositeOperation = 'source-over'; p.imageSmoothingQuality = 'high';
    const z = L.zoom ?? 1, put = () => p.drawImage(src, W / 2 - W * z / 2, H / 2 - H * z / 2, W * z, H * z);
    const filt = L.gray ? `grayscale(${L.gray})` : '';
    p.filter = filt || 'none'; put();
    if (blur > 0.25) {
      if (src !== gl || blur > 3) {                        // big blurs at half size: the same look for a quarter of the work
        const h = src !== gl ? src : (() => { const c = canvas(W >> 1, H >> 1), q = c.getContext('2d')!; q.drawImage(gl, 0, 0, W >> 1, H >> 1); return c; })();
        const b = canvas(W >> 1, H >> 1), q = b.getContext('2d')!; q.drawImage(h, 0, 0); q.filter = `blur(${(blur / 2).toFixed(2)}px)`; q.drawImage(h, 0, 0);
        src = b; put();
      } else { p.filter = `${filt} blur(${blur.toFixed(2)}px)`; put(); }
    }
    p.filter = 'none';
    if (L.tint) { p.globalAlpha = L.tint[1]; p.fillStyle = L.tint[0]; p.fillRect(0, 0, W, H); }
    if (L.dim) { p.globalAlpha = L.dim; p.fillStyle = '#0E0819'; p.fillRect(0, 0, W, H); }
    if (L.white) { p.globalAlpha = Math.min(1, L.white); p.fillStyle = '#EAF0FF'; p.fillRect(0, 0, W, H); }
    p.globalAlpha = 1;
    g.globalAlpha = a; g.drawImage(pic, 0, 0); g.globalAlpha = 1;
  }

  function compose(spec: FrameSpec, f: number, o: Opts, seg?: string, prevCam?: Cam | null, prevUnder?: Cam | null): string {
    const st = get(o), g = out.getContext('2d')!, lg = layer.getContext('2d')!;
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
    const caps = !o.nocaps && reg.overlay ? reg.overlay : null, old = caps ? spec.caps ?? [] : [];
    const drawOld = () => {
      if (!old.length) return;
      lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, o.w, o.h);
      for (const c of old) if (c.a > 0.003) { lg.save(); lg.globalAlpha = 1; caps!.drawOverlay(lg, c.id, c.f, st.proj, o.w, o.h, c.skip); lg.restore(); }
    };
    const k = spec.under?.k ?? 0;
    if (spec.under && k > 0.002) { lay(g, spec.under.spec, f, o, 1, prevUnder); drawOld(); }
    if (k < 0.998) { lay(g, spec, f, o, spec.under && k > 0.002 ? 1 - k : 1, prevCam); if (!(spec.under && k > 0.002)) drawOld(); }
    if (spec.clouds && reg.overlay?.drawClouds) { g.save(); reg.overlay.drawClouds(g, spec.clouds, o.w, o.h); g.restore(); }
    if (old.length) { g.globalAlpha = Math.max(...old.map(c => c.a)); g.drawImage(layer, 0, 0); g.globalAlpha = 1; }
    if (seg && caps) { g.save(); caps.drawOverlay(g, seg, f, st.proj, o.w, o.h); g.restore(); }
    const url = out.toDataURL('image/jpeg', o.quality ?? 0.95);
    if (o.time) { const now = performance.now(); times['compose+jpeg'] = (times['compose+jpeg'] ?? 0) + now - last; }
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
    const spec = seg.frame(f), prev = f > 0 ? seg.frame(f - 0.5) : null, next = seg.frame(f + 0.5);
    const cam = (a?: FrameSpec | null, b?: FrameSpec | null, c?: FrameSpec | null) => (a && b && c && a.set === b.set && c.set === b.set && !isCut(a.cam, b.cam, c.cam) ? a.cam : null);
    return compose(spec, f, o, segId, cam(prev, spec, next), cam(prev?.under?.spec, spec.under?.spec, next.under?.spec));
  }
  /** the harness also takes a pose by name and a face by name: {"pose":"pant","face":"smile"} */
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
  const api = {
    frame, times, compose, renders: () => stage?.renders ?? 0,
    async still(spec: FrameSpec, o: Opts, f = 0) { return compose({ ...spec, actors: spec.actors?.map(a => ({ ...a, spec: named(a.spec) })) }, f, o); },
    table(names: string[], state: any, o: Opts, cam?: any) {
      const spec = tableSpec(names, reg.items, state, o.w / o.h);
      if (cam) spec.cam = cam;
      return compose(spec, 0, o);
    },
    markInfo(set: string) { const h = reg.sets[set](); return { marks: h.marks }; },
    /** captions alone, or the cloud passage alone, over a plain ground: for the caption tools */
    async caps(segId: string, f: number, o: Opts, clouds?: Clouds) {
      if (reg.overlay?.loadFonts) await (fonts ??= reg.overlay.loadFonts());
      const c = canvas(o.w, o.h), g = c.getContext('2d')!, r = g.createLinearGradient(0, 0, 0, o.h);
      r.addColorStop(0, '#3a3f6b'); r.addColorStop(0.6, '#5b5478'); r.addColorStop(1, '#2a2440'); g.fillStyle = r; g.fillRect(0, 0, o.w, o.h);
      const proj = { point: (at: any) => (typeof at === 'string' ? [({ labL: 560, labR: 1360, rope0: 700, rope1: 760 } as any)[at] ?? 960, ({ labL: 900, labR: 900, rope0: 160, rope1: 760 } as any)[at] ?? 540] : [960, 540]), box: () => ({ x: 860, y: 440, w: 200, h: 200 }) };
      if (clouds) reg.overlay!.drawClouds?.(g, clouds, o.w, o.h); else reg.overlay!.drawOverlay(g, segId, f, proj, o.w, o.h);
      return c.toDataURL('image/jpeg', 0.95).split(',')[1];
    },
    /** 2D contact sheet of character cards */
    heroSheet(specs: Partial<HeroSpec>[], w: number, h: number) {
      const cv = canvas(w, h), n = specs.length;
      let cols = 1, best = 0;
      for (let c = 1; c <= n; c++) { const s = Math.min(w / c / 420, h / Math.ceil(n / c) / 460); if (s > best) { best = s; cols = c; } }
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
    /** the crowd's atlas as a sheet */
    crowdSheet(w: number, h: number, only?: string[]) {
      const cells = reg.crowd?.CELLS ?? {}, names = only?.length ? only : Object.keys(cells), n = names.length;
      let cols = 1, best = 0;
      for (let c = 1; c <= n; c++) { const s = Math.min(w / c / 420, h / Math.ceil(n / c) / 460); if (s > best) { best = s; cols = c; } }
      const cv = canvas(w, h), g = cv.getContext('2d')!, cw = 420 * best, ch = 460 * best;
      g.fillStyle = '#8f7d8c'; g.fillRect(0, 0, w, h); g.font = '11px sans-serif';
      names.forEach((nm, i) => { const x = (i % cols) * cw, y = Math.floor(i / cols) * ch; g.drawImage(reg.hero!.draw({ ...named(cells[nm]), res: Math.max(1, best) }), x, y, cw, ch); g.fillStyle = '#fff'; g.fillText(nm, x + 3, y + 11); });
      return cv.toDataURL('image/jpeg', 0.95).split(',')[1];
    },
  };
  (window as any).kamp = api;
  return api;
}
