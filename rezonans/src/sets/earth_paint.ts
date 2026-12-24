// The planet's painted maps (equirectangular): the day face (2048x1024), a data map with city lights (R) and water (G), the clouds and
// the sky behind with its milky way. Painted once, from public/geo/land.json and seeded noise. No borders, no names.
import * as THREE from 'three';
import data from '../../public/geo/land.json';
import { canvasTex } from '../lib/tex';
import { rng } from '../lib/geo';

type G = CanvasRenderingContext2D;
type P2 = [number, number];
const LAND = (data as { land: number[][][] }).land;

function hash3(x: number, y: number, z: number) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1103515245);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), l(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v),
    l(l(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), l(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v), w);
}
function fbm3(x: number, y: number, z: number, oct: number) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise3(x, y, z); n += a; a *= 0.55; x = x * 2.03 + 11; y = y * 2.03 + 5; z = z * 2.03 + 7; }
  return s / n;
}
const RAD = Math.PI / 180;
const dirOf = (lat: number, lon: number): [number, number, number] => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD)];

const cv = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })!] as const; };
const toXY = (lon: number, lat: number, w: number, h: number): P2 => [(lon + 180) / 360 * w, (90 - lat) / 180 * h];

/** the outlines in degrees, unwrapped: no step jumps across the 180th meridian (a ring that goes round the pole is closed along it) */
const RINGS: P2[][][] = LAND.map(poly => poly.map(ring => {
  const out: P2[] = [];
  let shift = 0;
  for (let i = 0; i < ring.length; i += 2) {
    let lon = ring[i] / 20 + shift;
    const prev = out.length ? out[out.length - 1][0] : lon;
    if (lon - prev > 180) { shift -= 360; lon -= 360; } else if (lon - prev < -180) { shift += 360; lon += 360; }
    out.push([lon, ring[i + 1] / 20]);
  }
  const first = out[0], last = out[out.length - 1];
  if (Math.abs(last[0] - first[0]) > 180) out.push([last[0], -90], [first[0], -90]);
  return out;
}));
/** filled three times, a turn apart, so that what runs past one side of the map comes back in at the other */
function landPath(g: G, w: number, h: number) {
  for (const poly of RINGS) for (const turn of [-360, 0, 360]) {
    g.beginPath();
    for (const ring of poly) {
      ring.forEach(([lon, lat], i) => { const [x, y] = toXY(lon + turn, lat, w, h); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.closePath();
    }
    g.fill('evenodd');
  }
}
function stroke(g: G, pts: number[], w: number, h: number) {
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) { const [x, y] = toXY(pts[i + 1], pts[i], w, h); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
  g.stroke();
}
// [lat, lon, lat, lon ...], then height 0..1 and width in degrees
const RIDGES: [number[], number, number][] = [
  [[36, 71, 34, 77, 31, 80, 28, 85, 27.5, 92, 29, 97], 1, 3.4], [[39, 71, 41, 76, 43, 82, 43, 90], 0.9, 2.6], [[46, 90, 49, 87, 52, 94, 51, 100], 0.75, 2.4],
  [[66, 62, 60, 59, 54, 59, 51, 58], 0.45, 1.6], [[43.5, 40, 42.5, 45, 41, 48], 0.85, 1.6], [[38, 44, 33, 49, 29, 53, 27, 57], 0.65, 2.4], [[36, 50, 37, 57, 35, 64, 36, 70], 0.7, 2.4],
  [[44, 6, 46, 8, 47, 13], 0.8, 1.6], [[49, 19, 47, 25, 45, 24], 0.5, 1.3], [[31, -8, 34, -1, 36, 7], 0.55, 1.6], [[40, 30, 39, 36, 39, 42], 0.55, 2.6],
  [[62, 130, 66, 134, 68, 140, 63, 143], 0.55, 3], [[56, 108, 57, 118, 56, 130], 0.55, 3], [[34, 100, 30, 101, 25, 100], 0.65, 3],
  [[60, -140, 50, -122, 40, -108, 32, -106, 22, -101], 0.85, 4.5], [[10, -74, -5, -78, -18, -68, -33, -70, -52, -72], 1, 2.4], [[12, 39, 4, 36, -8, 34], 0.55, 3],
];
const RIVERS: number[][] = [
  [57, 33, 56.3, 44, 55.8, 49, 53.2, 50, 51.5, 46, 48.7, 44.5, 46.3, 48], [52, 85, 55, 82, 60, 77, 61, 69, 66, 66], [48, 85, 51, 78, 55, 73, 58, 68, 61, 69], [51.7, 94, 56, 92, 61, 89, 66, 87, 71, 83],
  [54, 108, 58, 113, 62, 130, 68, 123, 72, 127], [37, 68, 39, 63, 42, 60, 44, 59], [41, 71, 42, 68, 44, 65, 46, 61], [35, 76, 32, 71.5, 28, 69, 24, 67.5], [30, 78, 27, 80, 25.5, 84, 24, 89],
  [30, 91, 29, 95, 26, 91, 24, 90], [31, 92, 28, 99, 27, 104, 30, 108, 30.5, 114, 32, 119], [36, 101, 40, 107, 35, 110, 36, 115, 37.5, 119], [48, 17, 45, 19, 44, 23, 45, 29],
  [4, 32, 16, 33, 22, 31.5, 26, 32.5, 31, 31], [48, 30, 46.5, 33], [38, 40, 33, 43, 30.5, 48], [-3, -70, -3, -60, -1, -50], [46, -94, 35, -90, 29, -90], [8, -5, 14, -2, 17, 0, 12, 4, 5, 6],
];

// lat, lon, radius lat, radius lon, strength
const DESERTS: number[][] = [
  [23, 8, 10, 24, 1], [24, 29, 9, 10, 1], [22, 47, 10, 11, 1], [32, 55, 6, 8, 0.9], [40, 60, 4.5, 8, 0.85], [45.5, 66, 3.5, 13, 0.6], [39.5, 83, 3.5, 9, 1], [43, 104, 4.5, 13, 0.85], [29, 70, 4, 4, 0.8],
  [31, 40, 6, 9, 0.85], [-24, 133, 10, 17, 0.9], [-22, 20, 7, 7, 0.75], [34, -112, 7, 8, 0.7], [-23, -69, 9, 2.5, 0.9], [8, 45, 6, 6, 0.6], [-45, -68, 7, 4, 0.6],
];

type RGB = [number, number, number];
const hex = (s: string): RGB => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)) as RGB;
const mix = (a: RGB, b: RGB, u: number): RGB => u <= 0 ? a : u >= 1 ? b : [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const smooth = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

export function dayTex(): THREE.CanvasTexture {
  return canvasTex('earth:day', 2048, 1024, g => {
    const W = 2048, H = 1024;
    const [mask, mg] = cv(W, H);
    mg.fillStyle = '#000'; mg.fillRect(0, 0, W, H); mg.fillStyle = '#fff'; landPath(mg, W, H);
    const blurred = (src: HTMLCanvasElement, px: number) => { const [, c] = cv(W, H); c.filter = `blur(${px}px)`; for (const x of [-W, 0, W]) c.drawImage(src, x, 0); return c.getImageData(0, 0, W, H).data; };
    const M = mg.getImageData(0, 0, W, H).data, B4 = blurred(mask, 4), B18 = blurred(mask, 18);
    const [ridge, rg] = cv(W, H);
    rg.fillStyle = '#000'; rg.fillRect(0, 0, W, H); rg.lineCap = rg.lineJoin = 'round'; rg.globalCompositeOperation = 'lighten';
    for (const [pts, h, wd] of RIDGES) { const v = Math.round(h * 255); rg.strokeStyle = `rgb(${v},${v},${v})`; rg.lineWidth = wd * W / 360; stroke(rg, pts, W, H); }
    rg.fillStyle = 'rgb(150,150,150)'; { const [x, y] = toXY(89, 33, W, H); rg.beginPath(); rg.ellipse(x, y, 11 * W / 360, 4.5 * W / 360, 0.1, 0, 7); rg.fill(); }
    const RD = blurred(ridge, 6);
    // noise on a half grid: large shapes, fine grain, ridged
    const nw = 1024, nh = 512, N1 = new Float32Array(nw * nh), N2 = new Float32Array(nw * nh), N3 = new Float32Array(nw * nh);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
      const [px, py, pz] = dirOf(90 - y / nh * 180, x / nw * 360 - 180), i = y * nw + x;
      N1[i] = fbm3(px * 9, py * 9, pz * 9, 4); N2[i] = fbm3(px * 38 + 9, py * 38, pz * 38, 3); N3[i] = 1 - Math.abs(2 * fbm3(px * 30, py * 30 + 4, pz * 30, 4) - 1);
    }
    const bil = (A: Float32Array, x: number, y: number) => {
      const fx = x / 2, fy = Math.min(nh - 1.001, y / 2), xi = Math.floor(fx), yi = Math.floor(fy), u = fx - xi, v = fy - yi;
      const a = A[yi * nw + xi % nw], b = A[yi * nw + (xi + 1) % nw], c = A[(yi + 1) * nw + xi % nw], d = A[(yi + 1) * nw + (xi + 1) % nw];
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
    const H_ = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, rd = RD[i * 4] / 255;
      H_[i] = rd * (0.35 + 0.95 * bil(N3, x, y) ** 2) + 0.16 * bil(N2, x, y) * (0.4 + bil(N1, x, y));
    }
    // latitude bands (|lat|, colour), northern then southern
    const bandN: [number, string][] = [[0, '#2f7a34'], [10, '#4d8a36'], [17, '#a39a4a'], [25, '#b9a05a'], [33, '#8f9446'], [39, '#7f9a45'], [45, '#a3a552'], [50, '#789a48'], [55, '#3f7a44'], [62, '#2f6a48'], [66, '#647a55'], [70, '#96907a'], [76, '#c8d0d4'], [90, '#eef4fa']];
    const bandS: [number, string][] = [[0, '#2f7a34'], [12, '#4c8a3a'], [22, '#a6a050'], [34, '#8e9648'], [45, '#5c8a46'], [58, '#8a9078'], [66, '#e8f0f8'], [90, '#f4f8fc']];
    const bN = bandN.map(([a, c]) => [a, hex(c)] as [number, RGB]), bS = bandS.map(([a, c]) => [a, hex(c)] as [number, RGB]);
    const band = (lat: number) => {
      const t = lat >= 0 ? bN : bS, a = Math.abs(lat);
      let i = 0; while (i < t.length - 2 && t[i + 1][0] < a) i++;
      return mix(t[i][1], t[i + 1][1], (a - t[i][0]) / (t[i + 1][0] - t[i][0]));
    };
    const sand = hex('#d9b26a'), sand2 = hex('#c48a52'), forest = hex('#1f5c3c'), meadow = hex('#96a84a'), rock = hex('#8a6a58'), snow = hex('#f2f6ff'),
      deep = hex('#0b2560'), mid = hex('#134489'), shelf = hex('#2585ac'), surf = hex('#7fd6d8'), beach = hex('#e6cf94'), green = hex('#3d8a3a');
    const img = g.createImageData(W, H), D = img.data;
    for (let y = 0; y < H; y++) {
      const lat0 = 90 - (y + 0.5) / H * 180;
      for (let x = 0; x < W; x++) {
        const i = y * W + x, m = M[i * 4] / 255, b4 = B4[i * 4] / 255, b18 = B18[i * 4] / 255;
        const n1 = bil(N1, x, y), n2 = bil(N2, x, y), lon = (x + 0.5) / W * 360 - 180;
        let c: RGB;
        if (m > 0.02) {
          const lat = lat0 + (n1 - 0.5) * 9;
          c = band(lat);
          c = mix(c, forest, smooth(0.5, 0.66, n2) * smooth(36, 52, lat) * (1 - smooth(64, 69, lat)));
          c = mix(c, meadow, smooth(0.52, 0.7, 1 - n2) * 0.6 * (1 - smooth(62, 70, Math.abs(lat))));
          // green monsoon and seaboard lands
          for (const [la, lo, ra, ro] of [[23, 108, 9, 13], [15, 102, 10, 9], [21, 84, 9, 8], [50, 12, 8, 22], [36, 137, 7, 7], [35, -85, 10, 10]]) {
            const d = ((lat - la) / ra) ** 2 + ((lon - lo) / ro) ** 2; if (d < 1.4) c = mix(c, green, 0.75 * (1 - smooth(0.4, 1.4, d)));
          }
          let ds = 0;
          for (const [la, lo, ra, ro, s] of DESERTS) {
            const d = ((lat - la) / ra) ** 2 + ((lon - lo + (n1 - 0.5) * 8) / ro) ** 2; if (d < 1.5) ds = Math.max(ds, s * (1 - smooth(0.45, 1.5, d)));
          }
          if (ds > 0) c = mix(c, mix(sand, sand2, smooth(0.42, 0.66, n2)), ds);
          const h = H_[i];
          c = mix(c, rock, smooth(0.25, 0.65, h) * 0.85);
          c = mix(c, snow, Math.max(smooth(0.72, 0.95, h + (n2 - 0.5) * 0.3), lon > -56 && lon < -20 && lat0 > 61 ? smooth(0.95, 0.6, b18 < 0.98 ? 1.2 - b18 : 0) : 0));
          // relief: light from the north-west
          const j = i - 2 * W - 2, k = Math.max(-0.4, Math.min(0.4, (j >= 0 ? h - H_[j] : 0) * 2.6));
          const sh = 1 + k + (n2 - 0.5) * 0.28;
          c = [c[0] * sh, c[1] * sh, c[2] * sh + (k < 0 ? -k * 40 : 0)];
          c = mix(c, beach, smooth(0.8, 0.5, b4) * 0.6 * (1 - smooth(58, 66, Math.abs(lat0))));
        } else c = deep;
        if (m < 0.98) {
          let s = mix(deep, mid, smooth(0.35, 0.7, n1 + (n2 - 0.5) * 0.3));
          s = mix(s, shelf, smooth(0.02, 0.34, b18));
          s = mix(s, surf, smooth(0.12, 0.45, b4));
          if (Math.abs(lat0) > 72) s = mix(s, hex('#cfdcee'), smooth(72, 82, Math.abs(lat0) + (n2 - 0.5) * 16));
          c = mix(s, c, m);
        }
        D[i * 4] = c[0]; D[i * 4 + 1] = c[1]; D[i * 4 + 2] = c[2]; D[i * 4 + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = 'rgba(52,120,170,0.85)'; g.lineWidth = 1.7;
    for (const r of RIVERS) stroke(g, r, W, H);
  });
}

// lat, lon, weight
const CITIES: number[][] = [
  [51.5, 0, 1], [48.8, 2.3, 1], [52.5, 13.4, 0.8], [50.8, 4.4, 0.8], [52.3, 4.9, 0.7], [40.4, -3.7, 0.8], [41.9, 12.5, 0.8], [45.5, 9.2, 0.8], [48.2, 16.4, 0.6], [52.2, 21, 0.7], [50.4, 30.5, 0.8], [55.75, 37.6, 1.2], [59.9, 30.3, 0.8],
  [59.3, 18, 0.5], [44.4, 26.1, 0.5], [38, 23.7, 0.5], [41, 29, 1], [39.9, 32.8, 0.6], [56.3, 44, 0.5], [55.8, 49, 0.5], [53.2, 50, 0.5], [48.7, 44.5, 0.4], [47.2, 39.7, 0.5], [56.8, 60.6, 0.5], [55, 73.4, 0.4], [55, 82.9, 0.6], [56, 93, 0.35], [52.3, 104.3, 0.25],
  [43.2, 76.9, 0.55], [51.1, 71.4, 0.4], [41.3, 69.2, 0.6], [40.4, 49.9, 0.5], [41.7, 44.8, 0.4], [35.7, 51.4, 0.9], [32.6, 51.7, 0.4], [36.3, 59.6, 0.4], [33.3, 44.4, 0.6], [24.7, 46.7, 0.6], [25.2, 55.3, 0.7], [31.8, 35, 0.5], [30, 31.2, 1.2], [31.2, 29.9, 0.7], [33.5, -7.6, 0.4], [36.7, 3.1, 0.4], [6.5, 3.4, 0.7], [-1.3, 36.8, 0.4], [9, 38.7, 0.3],
  [34.5, 69.2, 0.3], [24.9, 67, 0.8], [31.5, 74.3, 0.9], [33.7, 73, 0.5], [28.6, 77.2, 1.4], [19, 72.9, 1.2], [13, 80.2, 0.8], [13, 77.6, 0.8], [17.4, 78.5, 0.8], [22.6, 88.4, 1.1], [23, 72.6, 0.7], [26.9, 80.9, 0.8], [23.7, 90.4, 1], [27.7, 85.3, 0.3],
  [39.9, 116.4, 1.3], [31.2, 121.5, 1.4], [23.1, 113.3, 1.3], [30.6, 104, 0.9], [29.6, 106.5, 0.8], [34.3, 108.9, 0.7], [30.6, 114.3, 0.8], [45.8, 126.6, 0.5], [41.8, 123.4, 0.6], [36, 103.8, 0.3], [43.8, 87.6, 0.35], [47.9, 106.9, 0.25], [37.6, 127, 1.2], [35.7, 139.7, 1.4], [34.7, 135.5, 1], [43, 141.3, 0.4], [25, 121.5, 0.7], [22.3, 114.2, 0.8], [21, 105.8, 0.6], [13.7, 100.5, 0.8], [3.1, 101.7, 0.6], [1.3, 103.8, 0.6], [-6.2, 106.8, 1], [14.6, 121, 0.8], [43.1, 131.9, 0.3],
  [40.7, -74, 1.2], [42, -88, 1], [34, -118, 1], [19.4, -99, 1], [-23.5, -46.6, 1.1], [-34.6, -58.4, 0.8], [-33.9, 151, 0.6], [-37.8, 145, 0.5], [-26, 28, 0.6],
];

export function dataTex(): THREE.CanvasTexture {
  return canvasTex('earth:data', 1024, 512, (g, rnd) => {
    const W = 1024, H = 512;
    const [, mg] = cv(W, H);
    mg.fillStyle = '#000'; mg.fillRect(0, 0, W, H); mg.fillStyle = '#fff'; landPath(mg, W, H);
    const M = mg.getImageData(0, 0, W, H).data;
    const [, bg] = cv(W, H); bg.filter = 'blur(3px)'; for (const x of [-W, 0, W]) bg.drawImage(mg.canvas, x, 0); const B = bg.getImageData(0, 0, W, H).data;
    const land = (x: number, y: number) => M[((y | 0) * W + (((x | 0) % W) + W) % W) * 4] > 128;
    g.fillStyle = 'rgb(0,255,0)'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgb(0,0,0)'; landPath(g, W, H);
    g.globalCompositeOperation = 'lighter';
    const dot = (x: number, y: number, r: number, a: number) => { if (x < 0 || y < 0 || x >= W || y >= H || !land(x, y)) return; g.fillStyle = `rgba(255,0,0,${a})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-6)) * Math.cos(6.283 * rnd());
    for (const [lat, lon, w] of CITIES) {
      const [x, y] = toXY(lon, lat, W, H);
      dot(x, y, 1.0 + w * 0.6, 0.8);
      for (let i = 0; i < w * 70; i++) { const far = rnd() < 0.3 ? 3.2 : 1; dot(x + gauss() * 4.2 * far, y + gauss() * 3 * far, 0.4 + rnd() * rnd() * 0.8, 0.25 + rnd() * 0.6); }
    }
    // along the coasts and rivers, more where people are many
    const dense = (lat: number, lon: number) => (lat > 36 && lat < 60 && lon > -10 && lon < 45) || (lat > 6 && lat < 40 && lon > 68 && lon < 122) || (lat > 29 && lat < 44 && lon > 128 && lon < 142) ? 1 : lat > 62 || lat < -40 ? 0.05 : 0.3;
    for (let n = 0, got = 0; n < 200000 && got < 1800; n++) {
      const x = rnd() * W, y = rnd() * H, b = B[((y | 0) * W + (x | 0)) * 4] / 255;
      if (b < 0.3 || b > 0.8 || !land(x, y) || rnd() > dense(90 - y / H * 180, x / W * 360 - 180)) continue;
      got++;
      for (let i = 0; i < 1 + rnd() * 4; i++) dot(x + gauss() * 1.6, y + gauss() * 1.6, 0.4 + rnd() * 0.8, 0.2 + rnd() * 0.5);
    }
    for (const r of RIVERS) for (let i = 0; i + 3 < r.length; i += 2) for (let k = 0; k < 16; k++) {
      const u = rnd(), lat = r[i] + (r[i + 2] - r[i]) * u, lon = r[i + 1] + (r[i + 3] - r[i + 1]) * u;
      if (rnd() > dense(lat, lon) + 0.1) continue;
      const [x, y] = toXY(lon, lat, W, H); dot(x + gauss() * 2, y + gauss() * 2, 0.4 + rnd() * 0.7, 0.25 + rnd() * 0.45);
    }
    g.globalCompositeOperation = 'source-over';
  }, { srgb: false });
}

export function cloudTex(): THREE.CanvasTexture {
  return canvasTex('earth:clouds', 1024, 512, g => {
    const W = 1024, H = 512, img = g.createImageData(W, H), D = img.data;
    // a few great whirls: the noise is twisted round these places
    const eyes = [[56, -18, 16, 2.6], [58, 108, 13, -2.2], [30, 160, 15, 2.4], [8, 66, 11, 2.4], [46, 62, 9, -1.6], [-42, 30, 18, -2.6], [42, -140, 16, 2.2], [68, 40, 10, 2]]
      .map(([la, lo, r, t]) => ({ c: dirOf(la, lo), r: r * RAD, t }));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const lat = 90 - (y + 0.5) / H * 180;
      let [px, py, pz] = dirOf(lat, (x + 0.5) / W * 360 - 180), whirl = 0;
      for (const e of eyes) {
        const [cx, cy, cz] = e.c, co = px * cx + py * cy + pz * cz;
        if (co < Math.cos(e.r * 2.2)) continue;
        const d = Math.acos(Math.min(1, co)) / e.r, a = e.t * Math.exp(-d * d * 1.2), ca = Math.cos(a), sa = Math.sin(a);
        const kx = cy * pz - cz * py, ky = cz * px - cx * pz, kz = cx * py - cy * px, k = co * (1 - ca);
        px = px * ca + kx * sa + cx * k; py = py * ca + ky * sa + cy * k; pz = pz * ca + kz * sa + cz * k;
        whirl = Math.max(whirl, Math.exp(-d * d));
      }
      const wx = fbm3(px * 3.2, py * 3.2, pz * 3.2, 3) - 0.5, wy = fbm3(px * 3.2 + 7, py * 3.2, pz * 3.2, 3) - 0.5;
      const big = fbm3(px * 4.2 + wx * 2.6, py * 7.5 + wy * 2.6, pz * 4.2 + wx * 1.4, 6);
      const fine = fbm3(px * 17 + wx * 4, py * 26, pz * 17 + wy * 4, 4);
      const v = smooth(0.55, 0.8, big + (fine - 0.5) * 0.55 + whirl * 0.1) * (0.45 + 0.75 * smooth(0.3, 0.7, fine));
      const i = (y * W + x) * 4, c = Math.min(255, v * 255);
      D[i] = D[i + 1] = D[i + 2] = c; D[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, { srgb: false });
}

export function skyTex(): THREE.CanvasTexture {
  return canvasTex('earth:sky', 1024, 512, (g, _r) => {
    const rnd = rng(77), W = 1024, H = 512, img = g.createImageData(W, H), D = img.data;
    const pole = (() => { const v = [0.55, 0.78, 0.3], l = Math.hypot(...v); return v.map(a => a / l); })();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [px, py, pz] = dirOf(90 - (y + 0.5) / H * 180, (x + 0.5) / W * 360 - 180);
      const d = px * pole[0] + py * pole[1] + pz * pole[2];
      const n = fbm3(px * 6, py * 6, pz * 6, 5), n2 = fbm3(px * 17 + 3, py * 17, pz * 17, 4), neb = fbm3(px * 2.2 + 8, py * 2.2, pz * 2.2, 4);
      const band = Math.exp(-((d + (n - 0.5) * 0.25) ** 2) * 26);
      const lane = 1 - 0.75 * smooth(0.48, 0.66, n2) * Math.exp(-(d * d) * 90);
      const glow = band * (0.35 + 1.1 * smooth(0.35, 0.75, n)) * lane;
      const i = (y * W + x) * 4, v = smooth(0.45, 0.8, neb);
      D[i] = 5 + glow * 34 + v * 9; D[i + 1] = 8 + glow * 30 + v * 3; D[i + 2] = 22 + glow * 60 + v * 16; D[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 2200; i++) {
      const x = rnd() * W, y = rnd() * H, [px, py, pz] = dirOf(90 - y / H * 180, x / W * 360 - 180);
      const d = px * pole[0] + py * pole[1] + pz * pole[2];
      if (rnd() > Math.exp(-d * d * 22) + 0.06) continue;
      g.fillStyle = `rgba(${200 + rnd() * 55},${205 + rnd() * 50},255,${0.1 + rnd() * 0.3})`; g.fillRect(x, y, 1, 1);
    }
  });
}
