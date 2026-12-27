// The painted cards as textures. A card is a new drawing whenever its spec changes (a near rider: every frame), so canvases and textures are
// kept by key, reused at the same size when a key goes out of use, and the total is bounded.
import * as THREE from 'three';
import { makeTexture } from './card';

export interface CardTex { t: THREE.Texture; cv: HTMLCanvasElement; used: number; bounds: [number, number, number, number] | null }
const BUDGET = 150e6;                   // canvas bytes (the GPU copy with its mips is about 1.3 x more)

export class CardCache {
  private map = new Map<string, CardTex>();         // oldest first
  private free: CardTex[] = [];
  private bytes = 0;
  get(key: string, frame: number, draw: () => HTMLCanvasElement): CardTex {
    let e = this.map.get(key);
    if (e) this.map.delete(key);
    else {
      const src = draw(), i = this.free.findIndex(f => f.cv.width === src.width && f.cv.height === src.height);
      if (i >= 0) { e = this.free.splice(i, 1)[0]; e.bounds = null; }
      else {
        const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height;
        e = { t: makeTexture(cv), cv, used: 0, bounds: null }; this.bytes += cv.width * cv.height * 4;
      }
      const g = e.cv.getContext('2d')!; g.clearRect(0, 0, e.cv.width, e.cv.height); g.drawImage(src, 0, 0); e.t.needsUpdate = true;     // our own copy: the painter may reuse its canvas
    }
    e.used = frame; this.map.set(key, e);
    return e;
  }
  /** after a frame: retire what it did not use until the total fits */
  trim(frame: number) {
    const drop = (e: CardTex) => { e.t.dispose(); this.bytes -= e.cv.width * e.cv.height * 4; e.cv.width = e.cv.height = 1; };
    while (this.bytes > BUDGET && this.free.length) drop(this.free.shift()!);
    for (const [k, e] of this.map) {
      if (this.bytes <= BUDGET * 0.75) break;
      if (e.used >= frame) continue;
      this.map.delete(k); this.free.push(e);
      if (this.free.length > 12) drop(this.free.shift()!);
    }
    while (this.bytes > BUDGET && this.free.length) drop(this.free.shift()!);
  }
}
/** where the paint is, as fractions of the card [x0, y0, x1, y1] from its upper left: for proj.box, worked out only when asked */
export function paintBounds(e: CardTex): [number, number, number, number] {
  if (e.bounds) return e.bounds;
  const sm = document.createElement('canvas'); sm.width = 105; sm.height = 115;
  const g = sm.getContext('2d', { willReadFrequently: true })!; g.drawImage(e.cv, 0, 0, 105, 115);
  const d = g.getImageData(0, 0, 105, 115).data;
  let x0 = 105, x1 = 0, y0 = 115, y1 = 0;
  for (let y = 0; y < 115; y++) for (let x = 0; x < 105; x++) if (d[(y * 105 + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  return (e.bounds = [x0 / 105, y0 / 115, x1 / 105, y1 / 115]);
}
