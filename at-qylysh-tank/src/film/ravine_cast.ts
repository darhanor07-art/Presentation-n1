// Small helpers of the ravine scene (s06): the height of the ground, worked out without the set (the set cannot be built outside the browser).
// The shape is copied from src/sets/ravine.ts: if that changes, this must follow.
import { clamp, lerp, smooth } from '../lib/geo';
import { fbm, vnoise } from '../lib/land/noise';
const FIRE: [number, number] = [2.35, 2.45];
/** the bend of the ravine: far along x it turns, so that no lens looks out of its end */
const bend = (x: number) => Math.sign(x) * Math.min(26, 0.028 * Math.max(0, Math.abs(x) - 9) ** 2);
const saddleW = (x: number) => smooth((3.6 - Math.abs(x)) / 1.4);
const quietW = (x: number, z: number) => smooth((x - 1.7) / 0.9) * smooth((7.5 - x) / 0.9) * smooth((z + 1.4) / 0.6) * smooth((3.7 - z) / 0.7);
const streamZ = (x: number) => 0.25 + 0.45 * Math.sin(x * 0.42) + 0.2 * Math.sin(x * 1.13);
/** 14 places: [x, z]. Two uneven rows: the lower leans at the toe, the upper a metre higher */
const MEN: [number, number][] = [
  [-5.6, 3.55], [-4.55, 4.6], [-3.6, 3.45], [-2.7, 4.55], [-1.75, 3.6], [-0.85, 4.65], [0.15, 3.45],
  [1.1, 4.55], [1.65, 3.5], [2.75, 4.5], [3.6, 3.75], [4.45, 4.75], [5.3, 3.8], [5.95, 4.8],
];
function raw(x: number, zz: number) {
  const z = zz - bend(x), w = saddleW(x);
  // erosion: narrow grooves that run down the banks
  const gv = x + 0.7 * fbm(x * 0.5, z * 0.35, 2, 3), groove = Math.pow(1 - Math.abs(vnoise(gv * 1.15, z * 0.12, 7) * 2 - 1), 4);
  const lumps = (fbm(x * 0.9, z * 0.9, 3, 4) - 0.5) * 0.36 + (fbm(x * 3.1, z * 3.1, 2, 5) - 0.5) * 0.08;
  let h = 0.02 + lumps * 0.3;
  if (z > 2.7) {                                     // south bank
    const rim = 7.5 + (vnoise(x * 0.7, 1, 8) - 0.5) * 0.8, u = clamp((z - 2.7) / (rim - 2.7)), bank = smooth((u - 0.86) / 0.1);
    h = 3.8 * (0.8 * u + 0.2 * smooth(u)) * (1 - bank * 0.14) + 3.8 * 0.14 * bank * smooth((u - 0.9) / 0.1);
    if (z < rim) h += lumps - groove * 0.3 * Math.sin(Math.PI * clamp(u));
    else h = 3.8 + (fbm(x * 0.09, z * 0.09, 3, 2) - 0.45) * 1.6 * smooth((z - rim) / 8) + lumps * 0.25;
  } else if (z < -1.5) {                             // terrace, then the north bank
    const ter = 0.35 + lumps * 0.08;
    h = lerp(h, ter, smooth((-1.5 - z) / 0.6));
    if (z < -4.9) {
      const rim = -9 + (vnoise(x * 0.6, 4, 9) - 0.5) * 0.9 * (1 - w), u = clamp((-4.9 - z) / (-4.9 - rim)), bank = smooth((u - 0.84) / 0.11);
      let n = 0.35 + 3.85 * (0.82 * u + 0.18 * smooth(u)) * (1 - bank * 0.15 * (1 - u) * 5);
      if (z >= rim) n += (lumps - groove * 0.42 * Math.sin(Math.PI * u));
      else n = 4.2 + (fbm(x * 0.08, z * 0.08, 3, 6) - 0.45) * 1.3 * smooth((rim - z) / 8) + lumps * 0.2;
      h = n;
    }
    if (w > 0 && z < -4.4) {                         // the saddle: an even trodden way up, lower than the rim round it
      const u = clamp((-4.4 - z) / 4.6), r = z >= -9 ? 0.35 + 3.15 * (0.85 * u + 0.15 * smooth(u)) : 3.5 + 0.7 * smooth((-9 - z) / 9);
      h = lerp(h, r + lumps * 0.12, w);
    }
  }
  const q = quietW(x, z); h = lerp(h, 0.05 + lumps * 0.04, q);
  const d = Math.abs(z - streamZ(x)); h -= (1 - smooth((d - 0.12) / 0.45)) * 0.11 * (1 - q);
  return h;
}
/** the ledges the men have worn: flat at the height of the slope there, a little hollow behind */
const LEDGE = MEN.map(([x, z]) => ({ x, z, y: raw(x, z) - 0.02 }));
export function shaped(x: number, z: number) {
  let h = raw(x, z);
  for (const l of LEDGE) { const d = Math.hypot((x - l.x) / 0.62, (z - l.z - 0.05) / 0.42); if (d < 1.35) h = lerp(h, l.y, 1 - smooth((d - 0.55) / 0.8)); }
  return h;
}
/** ground height; the set samples the same function on a fine grid */
export const ground = shaped;
/** where the four hooves are (metres in the horse's own frame) in 16 phases of each clip, read off the engine's horse */
const HOOF_AT: Record<'stand' | 'walk' | 'gallop', number[][][]> = {"stand":[[[0.061,0,0.562],[-0.083,0,0.538],[0.113,0,-0.494],[-0.135,0,-0.518]]],"walk":[[[0.129,0.049,0.263],[-0.15,0,0.67],[0.135,0,0],[-0.157,0,-0.824]],[[0.129,0.094,0.471],[-0.15,0,0.552],[0.135,0,-0.025],[-0.157,0,-0.9]],[[0.129,0.002,0.738],[-0.149,0,0.445],[0.135,0,-0.112],[-0.157,0,-0.926]],[[0.129,0,0.998],[-0.149,0,0.319],[0.135,0,-0.221],[-0.157,0,-0.898]],[[0.129,0,1.044],[-0.149,0,0.2],[0.135,0,-0.343],[-0.157,0,-0.755]],[[0.129,0,1.013],[-0.149,0,0.11],[0.135,0,-0.47],[-0.157,0.018,-0.538]],[[0.13,0,0.894],[-0.149,0,0.074],[0.135,0,-0.593],[-0.157,0,-0.283]],[[0.13,0,0.77],[-0.149,0,0.101],[0.135,0,-0.704],[-0.157,0,-0.042]],[[0.13,0,0.639],[-0.149,0.053,0.267],[0.135,0,-0.793],[-0.157,0,0.054]],[[0.13,0,0.508],[-0.149,0.094,0.498],[0.135,0,-0.853],[-0.157,0,0.027]],[[0.129,0,0.383],[-0.149,0.002,0.747],[0.135,0,-0.875],[-0.157,0,-0.067]],[[0.129,0,0.271],[-0.149,0,0.979],[0.135,0,-0.856],[-0.157,0,-0.181]],[[0.129,0,0.18],[-0.149,0,1.024],[0.135,0,-0.732],[-0.157,0,-0.31]],[[0.129,0,0.117],[-0.15,0,0.969],[0.135,0.018,-0.541],[-0.157,0,-0.445]],[[0.129,0,0.095],[-0.15,0,0.88],[0.135,0,-0.311],[-0.157,0,-0.581]],[[0.129,0,0.118],[-0.15,0,0.777],[0.135,0,-0.089],[-0.157,0,-0.709]]],"gallop":[[[0.126,0.121,0.915],[-0.137,0,0.415],[0.161,0.137,-0.781],[-0.131,0.411,-1.367]],[[0.131,0.022,0.662],[-0.129,-0.021,0.168],[0.175,0.266,-0.929],[-0.136,0.398,-1.208]],[[0.138,-0.008,0.434],[-0.122,0.162,0.014],[0.188,0.361,-1.05],[-0.141,0.368,-1.013]],[[0.145,0,0.242],[-0.119,0.375,-0.058],[0.194,0.403,-1.052],[-0.144,0.342,-0.795]],[[0.15,0,0.073],[-0.124,0.423,-0.062],[0.194,0.383,-0.863],[-0.143,0.319,-0.568]],[[0.155,0.003,-0.054],[-0.132,0.399,-0.032],[0.193,0.319,-0.661],[-0.144,0.245,-0.373]],[[0.162,0.093,-0.15],[-0.146,0.312,0.104],[0.19,0.227,-0.523],[-0.138,0.161,-0.278]],[[0.169,0.229,-0.175],[-0.16,0.235,0.301],[0.186,0.167,-0.413],[-0.129,0.105,-0.284]],[[0.172,0.347,-0.095],[-0.169,0.231,0.499],[0.181,0.183,-0.273],[-0.123,0.094,-0.378]],[[0.17,0.391,0.033],[-0.168,0.242,0.666],[0.173,0.187,-0.076],[-0.129,0.019,-0.553]],[[0.168,0.362,0.207],[-0.167,0.253,0.839],[0.164,0.137,0.129],[-0.141,-0.006,-0.731]],[[0.165,0.287,0.43],[-0.168,0.275,1.008],[0.157,0.061,0.227],[-0.151,-0.002,-0.921]],[[0.161,0.209,0.682],[-0.17,0.31,1.15],[0.155,0,0.129],[-0.153,0,-1.129]],[[0.146,0.246,0.813],[-0.155,0.257,1.222],[0.155,-0.002,-0.078],[-0.145,0.059,-1.277]],[[0.133,0.25,0.925],[-0.152,0.113,1.095],[0.155,-0.009,-0.298],[-0.135,0.173,-1.422]],[[0.125,0.205,0.979],[-0.15,-0.005,0.798],[0.156,0.024,-0.532],[-0.129,0.306,-1.478]]]};
/** a horse on uneven ground, facing yaw: tipped with the slope and set so that its lowest hoof stands on the ground */
export function footing(x: number, z: number, yaw: number, clip: 'stand' | 'walk' | 'gallop', ph: number): { pos: [number, number, number]; pitch: number } {
  const s = Math.sin(yaw), c = Math.cos(yaw), pitch = Math.atan((ground(x + s * 0.75, z + c * 0.75) - ground(x - s * 0.75, z - c * 0.75)) / 1.5);
  const rows = HOOF_AT[clip], u = (((ph % 1) + 1) % 1) * rows.length, i = Math.floor(u), k = u - i;
  let y = -1e9;
  rows[i % rows.length].forEach((a, n) => {
    const b = rows[(i + 1) % rows.length][n], hx = a[0] + (b[0] - a[0]) * k, hy = a[1] + (b[1] - a[1]) * k, hz = a[2] + (b[2] - a[2]) * k;
    const up = hy * Math.cos(pitch) + hz * Math.sin(pitch), fwd = hz * Math.cos(pitch) - hy * Math.sin(pitch);
    y = Math.max(y, ground(x + hx * c + fwd * s, z + fwd * c - hx * s) - up);
  });
  return { pos: [x, y + (clip === 'gallop' ? 0.025 : 0), z], pitch };
}
