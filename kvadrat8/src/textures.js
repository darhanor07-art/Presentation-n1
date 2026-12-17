import * as THREE from 'three';

/* Регистр текстур: window.__TEX[id] = dataURI (в сборке). Нет текстуры -> нейтральный цвет. */
export const FALLBACK = {
  grass: '#5b8c3e', soil: '#4a3426', flowers: '#c0507a', vegbeds: '#4b6b34', paving: '#a39d94', deckstone: '#c9c2b4',
  asphalt: '#3a3d42', sand: '#d8c497', water_pool: '#3aa6c9', water_pond: '#2f6f78', parquet: '#a8743f', gymfloor: '#c98d4a',
  wood_light: '#c99a62', wood_dark: '#5a3a22', fence_wood: '#b78a55', brick: '#a8523a', roof: '#6b3a2e', wallpaper: '#e6dcc8',
  bark: '#5a4332', hay: '#d6b85a', rope: '#cdb88a', giftwrap: '#c0392b', paper: '#f4f1ea', fabric_dots: '#d94f5c',
  fabric_ornament: '#2e6fa8', fabric_stripes: '#e8a33a', sailcloth: '#f2eee2', dough: '#efe6d2', track: '#b5543a',
  facade: '#cfc4b0', tile_orn: '#6fa3c4', rug: '#8a6bb0', napkin: '#f6f1e6', photo_lake: '#4f89b0', photo_steppe: '#b9a45a',
  photo_canyon: '#c0693c', photo_dunes: '#d9b36a', photo_apples: '#b03a35', cake_top: '#f1d9c0', cookie_top: '#c9953f',
  gravel: '#8a8780', concrete: '#a9adb0', stair_tiles: '#cdbfa6', kitchen_tiles: '#e8ecee', dirt_road: '#a98a62',
  waffle_top: '#d9a24a', stump_rings: '#c9a26a', book_cover: '#6b3d2a',
  chalkboard: '#2f5a49', wall_plaster: '#d9cfe6', corkboard: '#b98a55', space: '#0a0820', sun: '#ffb12a', mercury: '#9a948f',
  venus: '#e3c78a', earth: '#3f78b8', mars: '#c0603a', jupiter: '#c9a27a', saturn: '#d9c38a',
};

const base = new Map();
const cache = new Map();
let aniso = 4;
export function setAnisotropy(a) { aniso = Math.min(8, a); }

export function preload() {
  const src = (typeof window !== 'undefined' && window.__TEX) || {};
  const jobs = Object.keys(src).map((id) => new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const t = new THREE.Texture(img);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = aniso;
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.needsUpdate = true;
      base.set(id, t);
      res();
    };
    img.onerror = () => res();
    img.src = src[id];
  }));
  return Promise.all(jobs);
}

export const hasTex = (id) => base.has(id);

/** tex(id, {repeat: n | [u,v], rotation, offset:[u,v]}) -> Texture | null (если файла ещё нет) */
export function tex(id, opts = {}) {
  const b = base.get(id);
  if (!b) return null;
  const r = opts.repeat == null ? [1, 1] : Array.isArray(opts.repeat) ? opts.repeat : [opts.repeat, opts.repeat];
  const rot = opts.rotation || 0, off = opts.offset || [0, 0];
  const key = id + '|' + r[0] + '|' + r[1] + '|' + rot + '|' + off[0] + '|' + off[1];
  let t = cache.get(key);
  if (!t) {
    t = b.clone();
    t.repeat.set(r[0], r[1]);
    t.rotation = rot; t.offset.set(off[0], off[1]);
    t.center.set(rot ? 0.5 : 0, rot ? 0.5 : 0);
    t.anisotropy = aniso;
    t.needsUpdate = true;
    cache.set(key, t);
  }
  return t;
}

/** все исходные текстуры (для прогрева загрузки в GPU) */
export const allBase = () => [...base.values()];
