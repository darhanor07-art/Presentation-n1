// Pictures for sets and items. loadTex() hands the texture back at once and remembers its decoding; the harness awaits ready() after it has built
// everything a spec needs, so the first frame is never without textures. Clone a texture freely: the copy is refreshed when the picture arrives.
import * as THREE from 'three';

export interface TexOpts { srgb?: boolean; repeat?: boolean; aniso?: number; flipY?: boolean }
const cache = new Map<string, THREE.Texture>();
const pending = new Set<Promise<unknown>>();
const track = <T>(p: Promise<T>) => { pending.add(p); p.finally(() => pending.delete(p)); return p; };

export function loadTex(url: string, o: TexOpts = {}): THREE.Texture {
  const { srgb = true, repeat = false, aniso = 4, flipY = true } = o, key = `${+srgb}${+repeat}${aniso}${+flipY}|${url}`;
  let t = cache.get(key);
  if (t) return t;
  t = new THREE.Texture();
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.flipY = flipY;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const img = new Image(); img.src = url;
  const tex = t, done = track(img.decode().then(() => { tex.image = img; tex.needsUpdate = true; }, () => console.error('loadTex: cannot decode ' + url.slice(0, 80))));
  tex.clone = function () { const c = THREE.Texture.prototype.clone.call(this); track(done.then(() => { c.needsUpdate = true; })); return c; } as any;
  cache.set(key, tex);
  return tex;
}
/** resolves when nothing is being decoded */
export async function ready() { while (pending.size) await Promise.all([...pending]); }
