// The clothes of the flat-lays: soft relief garments (see cloth_lib.sheet), painted in metres, seams and buttons real.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ItemBuilder, ItemHandle } from '../types';
import { mat, canvasTex } from '../lib/tex';
import { sheet, paint, round, rectPts, line, stitch, poly, shade, weave, ribs, horn, button, cord, solid, drape, hsh } from './cloth_lib';
import type { P, HFn, Rect, Draw, Crease } from './cloth_lib';

const handle = (...parts: THREE.Object3D[]): ItemHandle => { const root = new THREE.Group(); root.add(...parts); return { root }; };
const both = (f: (m: number) => void) => { f(-1); f(1); };
const mir = (half: P[]): P[] => [...half, ...[...half].reverse().map(([x, z]) => [-x, z] as P)];
const over = (...h: HFn[]): HFn => (x, z) => Math.max(0, ...h.map(f => f(x, z)));
const quad = (a: P, b: P, c: P, t: number): P => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; };
const curve = (a: P, b: P, c: P, n = 14): P[] => Array.from({ length: n + 1 }, (_, i) => quad(a, b, c, i / n));

// ------------------------------------------------------------------ T-shirt, 0.62 x 0.62
function tshirt(): ItemHandle {
  const uv: Rect = [-0.32, -0.32, 0.64, 0.64];
  const neck = curve([-0.08, -0.296], [0, -0.212], [0.08, -0.296]);
  const out: P[] = [...round([[-0.08, -0.296], [-0.19, -0.268], [-0.312, -0.165], [-0.258, -0.072], [-0.178, -0.125], [-0.19, 0.296], [0.19, 0.296], [0.178, -0.125], [0.258, -0.072], [0.312, -0.165], [0.19, -0.268], [0.08, -0.296]] as P[], [0.001, 0.03, 0.012, 0.012, 0.02, 0.02, 0.02, 0.02, 0.012, 0.012, 0.03, 0.001], 4), ...[...neck].reverse().slice(1, -1)];
  const creases: Crease[] = [[-0.175, -0.12, -0.07, -0.02, 0.012, 0.009], [-0.172, -0.105, -0.09, 0.05, 0.009, -0.006], [0.175, -0.12, 0.08, -0.04, 0.012, 0.008],
    [-0.19, 0.19, 0.02, 0.15, 0.014, 0.008], [0.19, 0.11, 0.06, 0.19, 0.011, 0.007], [-0.19, -0.255, -0.176, -0.13, 0.006, -0.008], [0.19, -0.255, 0.176, -0.13, 0.006, -0.008]];
  const draw: Draw = (g, rnd) => {
    weave(g, uv, rnd, '#fff0c8', 0.0035); weave(g, uv, rnd, '#a86a10', 0.0047, 0.6);
    both(m => {
      line(g, [[m * 0.19, -0.268], [m * 0.178, -0.125]], '#b97516', 0.0035); stitch(g, [[m * 0.197, -0.262], [m * 0.186, -0.13]], '#7d4a0c');
      shade(g, [[m * 0.178, -0.125], [m * 0.19, 0.29]], '#a8650f', 0.035, 0.5);
      stitch(g, [[m * 0.295, -0.171], [m * 0.246, -0.085]], '#7d4a0c'); stitch(g, [[m * 0.287, -0.176], [m * 0.238, -0.09]], '#7d4a0c');
    });
    stitch(g, [[-0.19, 0.272], [0.19, 0.272]], '#7d4a0c'); stitch(g, [[-0.19, 0.265], [0.19, 0.265]], '#7d4a0c');
    for (const c of creases) shade(g, [[c[0], c[1] + 0.008], [c[2], c[3] + 0.008]], c[5] < 0 ? '#9a5a08' : '#c07a14', 0.022, 0.4);
    // the print: a badge of two snowy mountains and a sun
    const cz = -0.07;
    g.save(); g.beginPath(); g.arc(0, cz, 0.092, 0, Math.PI * 2); g.fillStyle = '#FFF4E0'; g.fill();
    g.beginPath(); g.arc(0, cz, 0.081, 0, Math.PI * 2); g.fillStyle = '#8fd0ea'; g.fill(); g.clip();
    g.beginPath(); g.arc(0.028, cz - 0.033, 0.019, 0, Math.PI * 2); g.fillStyle = '#F2643D'; g.fill();
    poly(g, [[-0.1, cz + 0.046], [-0.028, cz - 0.042], [0.05, cz + 0.046]], '#1E8C8A');
    poly(g, [[-0.028, cz - 0.042], [-0.05, cz - 0.014], [-0.037, cz - 0.019], [-0.027, cz - 0.009], [-0.016, cz - 0.019], [-0.004, cz - 0.015]], '#ffffff');
    poly(g, [[-0.02, cz + 0.046], [0.04, cz - 0.01], [0.105, cz + 0.046]], '#27467A');
    poly(g, [[0.04, cz - 0.01], [0.023, cz + 0.007], [0.035, cz + 0.004], [0.043, cz + 0.012], [0.058, cz + 0.006]], '#ffffff');
    g.fillStyle = '#27467A'; g.fillRect(-0.1, cz + 0.044, 0.2, 0.06);
    line(g, [[-0.055, cz + 0.058], [0.02, cz + 0.058]], '#FFF4E0', 0.005); line(g, [[-0.015, cz + 0.07], [0.05, cz + 0.07]], '#FFF4E0', 0.005);
    g.restore();
  };
  const m = paint('tshirt', uv, '#EBA22C', draw, g => { for (const c of creases) line(g, [[c[0], c[1]], [c[2], c[3]]], c[5] < 0 ? '#606060' : '#8a8a8a', 0.003); ribs(g, -0.32, -0.32, 0.64, 0.64, 0.005, '#8a8a8a'); g.fillStyle = '#9a9a9a'; g.beginPath(); g.arc(0, -0.07, 0.092, 0, 7); g.fill(); });
  const s = sheet({ outline: out, t: 0.024, r: 0.035, e: 0.008, cell: 0.0082, noise: 0.0024, creases, uv });
  // the inside of the back, seen through the neck opening
  const inner = sheet({ outline: [...curve([-0.083, -0.297], [0, -0.335], [0.083, -0.297]), ...curve([0.083, -0.29], [0, -0.2], [-0.083, -0.29])], t: 0.006, r: 0.01, e: 0.004, cell: 0.007, uv });
  const im = paint('tshirt_in', uv, '#B8741A', (g, rnd) => { weave(g, uv, rnd, '#7a4a08', 0.004); g.fillStyle = '#FFF4E0'; g.fillRect(-0.016, -0.3, 0.032, 0.024); line(g, [[-0.008, -0.288], [0.008, -0.288]], '#1E8C8A', 0.004); });
  const rib = mat('tshirt_rib', { color: '#C9801A', rough: 0.9 });
  const front = cord(neck.map(([x, z]) => [x, s.top(x, z + 0.004) + 0.003, z + 0.002]), 0.0085, rib, 8);
  const back = cord(curve([-0.08, -0.297], [0, -0.33], [0.08, -0.297]).map(([x, z]) => [x, 0.012, z]), 0.008, rib, 8);
  return handle(solid(s.geo, m), solid(inner.geo, im), front, back);
}

// ------------------------------------------------------------------ brown chinos, folded once at the knee: 0.40 x 0.58
function trousers(): ItemHandle {
  const uv: Rect = [-0.22, -0.3, 0.44, 0.6];
  const lower = sheet({ outline: round([[-0.18, -0.29], [0.18, -0.29], [0.2, -0.17], [0.165, 0.285], [-0.165, 0.285], [-0.2, -0.17]], [0.012, 0.012, 0.05, 0.035, 0.035, 0.05], 5), t: 0.03, r: 0.035, e: 0.014, cell: 0.0095, noise: 0.002, uv,
    creases: [[0, -0.12, 0, 0.05, 0.006, -0.006], [-0.17, -0.14, -0.05, -0.08, 0.01, 0.007]] });
  const creases: Crease[] = [[0.02, -0.04, 0.026, 0.27, 0.006, 0.006], [-0.1, 0.2, 0.08, 0.235, 0.012, 0.009], [-0.08, 0.09, 0.02, 0.06, 0.01, -0.006]];
  const legO = round([[-0.085, -0.085], [0.14, -0.1], [0.165, 0.292], [-0.158, 0.292]], [0.012, 0.012, 0.04, 0.04], 5);
  const leg = sheet({ outline: legO, t: 0.028, r: 0.03, e: 0.012, cell: 0.0095, noise: 0.002, base: lower.top, creases, uv });
  const c = '#70451f';
  const m = paint('chino', uv, '#A86D38', (g, rnd) => {
    weave(g, uv, rnd, '#d9a56c', 0.003); weave(g, uv, rnd, '#5a3414', 0.0043, 0.8);
    // waistband and fly
    g.fillStyle = '#9c6230'; g.fillRect(-0.2, -0.3, 0.4, 0.052);
    line(g, [[-0.2, -0.248], [0.2, -0.248]], c, 0.004); stitch(g, [[-0.2, -0.281], [0.2, -0.281]], '#efcf98'); stitch(g, [[-0.2, -0.255], [0.2, -0.255]], '#efcf98');
    line(g, [[0.004, -0.248], [0.004, -0.09]], c, 0.004); stitch(g, [...curve([0.03, -0.248], [0.038, -0.14], [0.004, -0.11])], '#efcf98');
    both(s => { const p = curve([s * 0.095, -0.248], [s * 0.115, -0.175], [s * 0.198, -0.155]); line(g, p, c, 0.007); stitch(g, p.map(([x, z]) => [x - s * 0.008, z - 0.008] as P), '#efcf98');
      line(g, [[s * 0.192, -0.155], [s * 0.162, 0.28]], c, 0.003); });
    // the turned-up leg: its own shadow, hem and pressed crease
    shade(g, [[-0.085, -0.092], [0.14, -0.107]], '#3c200a', 0.035, 0.9);
    both(s => shade(g, s < 0 ? [[-0.088, -0.08], [-0.16, 0.26]] : [[0.145, -0.095], [0.17, 0.26]], '#3c200a', 0.022, 0.7));
    g.save(); poly(g, legO, 'rgba(255,222,170,0.10)'); g.restore();
    line(g, [[-0.085, -0.056], [0.142, -0.071]], c, 0.004); stitch(g, [[-0.085, -0.063], [0.142, -0.078]], '#efcf98'); stitch(g, [[-0.083, -0.047], [0.142, -0.062]], '#efcf98');
    shade(g, [[0.02, -0.04], [0.027, 0.27]], '#e7b57a', 0.014, 0.8);
    line(g, [[0.027, -0.05], [0.033, 0.27]], '#80502a', 0.0025);
  }, g => { ribs(g, -0.22, -0.3, 0.44, 0.6, 0.004, '#8d8d8d'); line(g, [[-0.2, -0.248], [0.2, -0.248]], '#404040', 0.005); line(g, [[-0.085, -0.056], [0.142, -0.071]], '#404040', 0.004); }, { rough: 0.9 });
  const parts: THREE.Object3D[] = [solid(lower.geo, m), solid(leg.geo, m)];
  const loop = mat('chino_loop', { color: '#94592a', rough: 0.9 });
  for (const x of [-0.145, -0.062, 0.062, 0.145]) parts.push(cord(drape([[x, -0.291], [x, -0.243]], lower.top, 0.003), 0.0055, loop, 6));
  parts.push(button(0.005, lower.top(0.005, -0.268) + 0.001, -0.268, 0.013, '#E7B44C', '#8a5a1c'));
  return handle(...parts);
}

// ------------------------------------------------------------------ underwear: three folded, fanned so every waistband shows: 0.23 x 0.29
function underwear(): ItemHandle {
  const cols = [['#27467A', '#17325e', '#8fc7ee'], ['#AEB4C0', '#7d8494', '#27467A'], ['#1E8C8A', '#136664', '#FFF4E0']];
  const parts: THREE.Object3D[] = []; let base: HFn = () => 0;
  cols.forEach((c, i) => {
    const cz = -0.075 + i * 0.075, cx = (i - 1) * 0.006, uv: Rect = [cx - 0.125, cz - 0.09, 0.25, 0.18];
    const s = sheet({ outline: round([[cx - 0.115, cz - 0.082], [cx + 0.115, cz - 0.082], [cx + 0.108, cz + 0.082], [cx - 0.108, cz + 0.082]], [0.012, 0.012, 0.032, 0.032], 5), t: 0.024, r: 0.022, e: 0.012, cell: 0.0055, base, uv, noise: 0.0012,
      extra: (x, z) => (z < cz - 0.044 ? 0.0035 : 0), creases: [[cx - 0.06, cz + 0.07, cx - 0.01, cz - 0.02, 0.008, 0.004]] });
    const m = paint('undies' + i, uv, c[0], (g, rnd) => {
      weave(g, uv, rnd, c[1], 0.003);
      g.fillStyle = c[1]; g.fillRect(cx - 0.12, cz - 0.09, 0.24, 0.046); ribs(g, cx - 0.12, cz - 0.082, 0.24, 0.038, 0.0055, c[0]);
      g.fillStyle = c[2]; g.fillRect(cx - 0.12, cz - 0.071, 0.24, 0.006); g.fillRect(cx - 0.12, cz - 0.059, 0.24, 0.003);
      shade(g, [[cx - 0.11, cz - 0.04], [cx + 0.11, cz - 0.04]], '#000', 0.012, 0.5);
      for (const s2 of [-1, 1]) { const p = curve([cx + s2 * 0.028, cz - 0.044], [cx + s2 * 0.046, cz + 0.03], [cx + s2 * 0.006, cz + 0.084]); line(g, p, c[1], 0.004); stitch(g, p.map(([x, z]) => [x + s2 * 0.006, z] as P), c[2], 0.0012); }
    }, g => ribs(g, cx - 0.12, cz - 0.09, 0.24, 0.046, 0.0055, '#d0d0d0'));
    parts.push(solid(s.geo, m)); const prev = base; base = over(prev, (x, z) => (Math.abs(x - cx) < 0.115 && Math.abs(z - cz) < 0.082 ? s.top(x, z) : 0));
  });
  return handle(...parts);
}

// ------------------------------------------------------------------ socks: a whole pair, cuffs folded over together: 0.26 x 0.34
function socks(): ItemHandle {
  const uv: Rect = [-0.14, -0.18, 0.28, 0.36];
  const shape = (dx: number, dz: number): P[] => round([[-0.075, -0.16], [0.015, -0.16], [0.012, 0.025], [0.045, 0.06], [0.11, 0.082], [0.128, 0.13], [0.09, 0.162], [0.02, 0.145], [-0.07, 0.098], [-0.083, 0.055], [-0.072, 0.0]].map(([x, z]) => [x + dx, z + dz] as P),
    [0.01, 0.01, 0.03, 0.03, 0.03, 0.035, 0.035, 0.03, 0.035, 0.03, 0.02], 5);
  const knitted = (g: CanvasRenderingContext2D, dx: number, dz: number, rnd: () => number) => {
    weave(g, uv, rnd, '#8d8376', 0.0045, 0.8);
    for (let x = -0.14; x < 0.14; x += 0.007) line(g, [[x, -0.18], [x, 0.18]], 'rgba(150,138,122,0.35)', 0.0016);
    g.save(); g.beginPath(); shape(dx, dz).forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.clip();
    g.fillStyle = '#1E8C8A';
    g.beginPath(); g.arc(dx - 0.075, dz + 0.075, 0.042, 0, 7); g.fill();
    g.beginPath(); g.arc(dx + 0.13, dz + 0.13, 0.05, 0, 7); g.fill();
    g.restore();
    g.fillStyle = '#E8A33C'; g.fillRect(dx - 0.09, dz - 0.066, 0.12, 0.054);
    g.fillStyle = '#1E8C8A'; g.fillRect(dx - 0.09, dz - 0.074, 0.12, 0.006); g.fillRect(dx - 0.09, dz - 0.01, 0.12, 0.006);
    horn(g, dx - 0.033, dz - 0.04, 0.056, '#7a2f24');
  };
  const paintS = (key: string, dx: number, dz: number, col: string) => paint(key, uv, col, (g, rnd) => knitted(g, dx, dz, rnd), g => { for (let x = -0.14; x < 0.14; x += 0.007) line(g, [[x, -0.18], [x, 0.18]], '#c4c4c4', 0.003); });
  const a = sheet({ outline: shape(0.022, -0.004), t: 0.022, r: 0.026, e: 0.009, cell: 0.0055, uv, noise: 0.0015 });
  const b = sheet({ outline: shape(-0.024, 0.012), t: 0.022, r: 0.026, e: 0.009, cell: 0.0055, base: (x, z) => a.top(x, z) * 0.8, uv, noise: 0.0015, creases: [[-0.09, 0.05, 0.0, 0.075, 0.006, -0.004]] });
  const cuffO = round([[-0.112, -0.163], [0.048, -0.172], [0.044, -0.086], [-0.106, -0.078]], 0.018, 5);
  const cuff = sheet({ outline: cuffO, t: 0.016, r: 0.016, e: 0.009, cell: 0.0055, base: over(a.top, b.top), uv });
  const cm = paint('sock_cuff', uv, '#EFE7D6', (g, rnd) => {
    weave(g, uv, rnd, '#8d8376', 0.004); ribs(g, -0.14, -0.18, 0.28, 0.12, 0.0085, '#b9ad9a');
    g.fillStyle = '#E8A33C'; g.fillRect(-0.12, -0.104, 0.18, 0.007); g.fillStyle = '#1E8C8A'; g.fillRect(-0.12, -0.095, 0.18, 0.004);
  }, g => ribs(g, -0.14, -0.18, 0.28, 0.12, 0.0085, '#e8e8e8'), { bs: 2 });
  const am = paintS('sock_a', 0.022, -0.004, '#CDC3B2'), bm = paintS('sock_b', -0.024, 0.012, '#E2D9C8');
  return handle(solid(a.geo, am), solid(b.geo, bm), solid(cuff.geo, cm));
}

// ------------------------------------------------------------------ a turned-down collar with points
interface CollarO { z: number; base: HFn; m: THREE.Material; uv: Rect; pipe?: THREE.Material; w?: number }
function collar(o: CollarO): THREE.Object3D[] {
  const z = o.z, k = o.w ?? 1, out: THREE.Object3D[] = [];
  const uvR = o.uv;
  for (const s of [-1, 1]) {
    const inner = (t: number) => quad([0, z - 0.048 * k], [s * 0.092 * k, z - 0.046 * k], [s * 0.005, z + 0.026 * k], t);
    const tip: P = [s * 0.074 * k, z + 0.066 * k], sh: P = [s * 0.104 * k, z - 0.028 * k], bk: P = [0, z - 0.068 * k];
    const outer = (t: number): P => t < 0.55 ? quad(bk, [s * 0.075 * k, z - 0.068 * k], sh, t / 0.55) : quad(sh, [s * 0.11 * k, z + 0.002], tip, (t - 0.55) / 0.45);
    const hI = (t: number) => 0.04 - 0.014 * t * t, hO = (t: number) => 0.009 + 0.006 * t * t;
    const NU = 16, NV = 4, pos: number[] = [], idx: number[] = [];
    const at = (u: number, v: number, dy: number): [number, number, number] => {
      const a = inner(u), b = outer(u), x = a[0] + (b[0] - a[0]) * v, zz = a[1] + (b[1] - a[1]) * v;
      return [x, o.base(x, zz) + hI(u) + (hO(u) - hI(u)) * v + 0.008 * Math.sin(Math.PI * v) * (1 - v * 0.6) + dy, zz];
    };
    for (const dy of [0, -0.005]) for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) pos.push(...at(i / NU, j / NV, dy));
    const W = NU + 1, L = W * (NV + 1);
    const q = (a: number, b: number, c: number, d: number, flip: boolean) => flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c);
    const push = (p: [number, number, number]) => { pos.push(...p); return pos.length / 3 - 1; };
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
      const a = j * W + i;
      q(a, a + 1, a + W, a + W + 1, s > 0); q(a + L, a + 1 + L, a + W + L, a + W + 1 + L, s < 0);
    }
    // the closing edges (their own vertices, so the edge stays crisp)
    const wall = (pts: [number, number][], flip: boolean) => {
      let prev: [number, number] | null = null;
      for (const [u, v] of pts) { const c: [number, number] = [push(at(u, v, 0)), push(at(u, v, -0.005))]; if (prev) q(prev[0], c[0], prev[1], c[1], flip); prev = c; }
    };
    wall(Array.from({ length: NU + 1 }, (_, i) => [i / NU, 1] as [number, number]), s > 0);
    wall(Array.from({ length: NV + 1 }, (_, i) => [1, i / NV] as [number, number]), s < 0);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const u: number[] = []; for (let i = 0; i < pos.length; i += 3) u.push((pos[i] - uvR[0]) / uvR[2], 1 - (pos[i + 2] - uvR[1]) / uvR[3]);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); g.computeVertexNormals();
    const me = solid(g, o.m); out.push(me);
    // the stand under the fold
    const stand: number[] = [], su: number[] = [], si: number[] = [];
    for (let i = 0; i <= NU; i++) {
      const t = i / NU, p = inner(t), x = p[0], zz = p[1], y = o.base(x, zz);
      stand.push(x, y + hI(t), zz, x * 0.9, y - 0.004, zz + (z - zz) * 0.12);
      su.push(0.5, 0.5, 0.5, 0.5);
      if (i < NU) { const a = i * 2; si.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(stand, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); sg.setIndex(si); sg.computeVertexNormals();
    const sm = (o.m as THREE.MeshStandardMaterial).clone(); sm.side = THREE.DoubleSide; sm.color.set('#b9bfd0');
    out.push(solid(sg, sm));
    if (o.pipe) {
      const edge: [number, number, number][] = [];
      for (let i = 0; i <= 16; i++) edge.push(at(i / 16, 1, 0));
      for (let i = 1; i <= 5; i++) edge.push(at(1, 1 - i / 5, 0));
      out.push(cord(edge, 0.0024, o.pipe, 4, false, 28));
    }
  }
  return out;
}

// ------------------------------------------------------------------ a shirt folded the shop way: 0.30 x 0.38
function shirt(key: string, look: { base: string; dark: string; seam: string; shadow: string; btn: string; thread: string; pattern: Draw; inside: string }): ItemHandle {
  const uv: Rect = [-0.16, -0.21, 0.32, 0.42];
  const creases: Crease[] = [[-0.118, -0.11, -0.11, 0.185, 0.004, -0.0065], [0.118, -0.11, 0.11, 0.185, 0.004, -0.0065], [-0.105, 0.13, -0.035, 0.11, 0.007, 0.005], [0.045, 0.09, 0.108, 0.135, 0.008, 0.004]];
  const body = sheet({ outline: round([[-0.148, -0.175], [-0.065, -0.19], [0.065, -0.19], [0.148, -0.175], [0.15, 0.19], [-0.15, 0.19]], [0.028, 0.03, 0.03, 0.028, 0.022, 0.022], 5), t: 0.04, r: 0.022, e: 0.022, cell: 0.0075, creases, noise: 0.001, uv });
  const d = (g: CanvasRenderingContext2D, rnd: () => number) => {
    look.pattern(g, rnd);
    // inside of the neck, label
    g.beginPath(); g.moveTo(-0.068, -0.175); g.quadraticCurveTo(0, -0.215, 0.068, -0.175); g.quadraticCurveTo(0.05, -0.13, 0, -0.105); g.quadraticCurveTo(-0.05, -0.13, -0.068, -0.175); g.fillStyle = look.inside; g.fill();
    g.fillStyle = '#FFF4E0'; g.fillRect(-0.017, -0.166, 0.034, 0.022); line(g, [[-0.009, -0.155], [0.009, -0.155]], '#1E8C8A', 0.004);
    // shadow of the collar leaf
    for (const s of [-1, 1]) shade(g, [[s * 0.108, -0.158], [s * 0.114, -0.124], [s * 0.078, -0.063], [s * 0.012, -0.101]], look.shadow, 0.028, 0.85);
    for (const c of creases) { shade(g, [[c[0], c[1]], [c[2], c[3]]], look.shadow, 0.015, c[5] < 0 ? 0.55 : 0.22); if (c[5] < 0) line(g, [[c[0], c[1]], [c[2], c[3]]], look.seam, 0.0022); }
    for (const s of [-1, 1]) { line(g, [[s * 0.075, -0.175], [s * 0.118, -0.11]], look.seam, 0.0022); stitch(g, [[s * 0.082, -0.177], [s * 0.125, -0.112]], look.thread, 0.0012);
      // collar top-stitching
      stitch(g, [[0, -0.197], [s * 0.05, -0.196], [s * 0.095, -0.163], [s * 0.097, -0.135], [s * 0.069, -0.079], [s * 0.012, -0.11]], look.thread, 0.0013); }
    shade(g, [[-0.021, -0.1], [-0.021, 0.19]], look.shadow, 0.012, 0.8); shade(g, [[0.021, -0.1], [0.021, 0.19]], look.shadow, 0.012, 0.8);
    stitch(g, [[-0.013, -0.105], [-0.013, 0.19]], look.thread, 0.0014); stitch(g, [[0.013, -0.105], [0.013, 0.19]], look.thread, 0.0014);
    shade(g, [[0.034, -0.058], [0.034, 0.038], [0.069, 0.054], [0.106, 0.038], [0.106, -0.058]], look.shadow, 0.012, 1);
    stitch(g, [[0.038, -0.05], [0.102, -0.05]], look.thread, 0.0015); stitch(g, [[0.039, -0.05], [0.039, 0.033], [0.07, 0.046], [0.101, 0.033], [0.101, -0.05]], look.thread, 0.0015);
    shade(g, [[-0.15, 0.186], [0.15, 0.186]], look.shadow, 0.02, 0.6);
  };
  const m = paint(key, uv, look.base, d, g => {
    weave(g, uv, () => 0.5, '#999999', 0.003, 0);
    for (const c of creases) if (c[5] < 0) line(g, [[c[0], c[1]], [c[2], c[3]]], '#404040', 0.0035);
  }, { rough: 0.8, bs: 0.8 });
  const parts: THREE.Object3D[] = [solid(body.geo, m)];
  // the fold layer peeping out underneath
  const under = sheet({ outline: rectPts(0, 0.012, 0.314, 0.372, 0.03), t: 0.013, r: 0.01, e: 0.009, cell: 0.017, uv });
  parts.push(solid(under.geo, m));
  const placket = sheet({ outline: rectPts(0, 0.043, 0.036, 0.29, 0.006), t: 0.0055, r: 0.005, e: 0.003, cell: 0.006, base: body.top, uv });
  const pocket = sheet({ outline: round([[0.034, -0.058], [0.106, -0.058], [0.106, 0.037], [0.07, 0.054], [0.034, 0.037]], 0.006, 3), t: 0.0048, r: 0.006, e: 0.003, cell: 0.007, base: body.top, uv });
  parts.push(solid(placket.geo, m), solid(pocket.geo, m));
  parts.push(...collar({ z: -0.136, base: body.top, m, uv, w: 1.07, pipe: mat(key + '_edge', { color: look.dark, rough: 0.7 }) }));
  for (const z of [-0.064, 0.0, 0.064, 0.128]) parts.push(button(0, placket.top(0, z) + 0.001, z, 0.0095, look.btn, look.thread));
  parts.push(button(0.001, body.top(0, -0.11) + 0.02, -0.109, 0.009, look.btn, look.thread));
  return handle(...parts);
}

const whiteShirt = () => shirt('shirtW', {
  base: '#ECF0F2', dark: '#c9d2e4', seam: '#aab7d2', shadow: '#7f93bd', btn: '#E9EEF8', thread: '#8796b8', inside: '#c3cbe0',
  pattern: (g) => { for (let x = -0.16, k = 0; x < 0.16; x += 0.0085, k++) for (let z = -0.22; z < 0.22; z += 0.0048) line(g, [[x, z + (k % 2 ? 0 : 0.0038)], [x + 0.0085, z + (k % 2 ? 0.0038 : 0)]], 'rgba(168,160,168,0.34)', 0.0013); },
});
const checkShirt = () => shirt('shirtC', {
  base: '#2B4C86', dark: '#1b3566', seam: '#152a55', shadow: '#0d1638', btn: '#F3E3C2', thread: '#d5e6f8', inside: '#182e5c',
  pattern: (g, rnd) => {
    const R: Rect = [-0.16, -0.21, 0.32, 0.42];
    g.fillStyle = 'rgba(111,184,234,0.52)';
    for (let x = -0.17; x < 0.17; x += 0.058) g.fillRect(x, -0.22, 0.024, 0.44);
    for (let z = -0.216; z < 0.22; z += 0.058) g.fillRect(-0.17, z, 0.34, 0.024);
    g.fillStyle = 'rgba(30,200,180,0.85)';
    for (let x = -0.129; x < 0.17; x += 0.058) g.fillRect(x, -0.22, 0.0042, 0.44);
    for (let z = -0.175; z < 0.22; z += 0.058) g.fillRect(-0.17, z, 0.34, 0.0042);
    g.fillStyle = 'rgba(255,244,224,0.6)';
    for (let x = -0.114; x < 0.17; x += 0.058) g.fillRect(x, -0.22, 0.0018, 0.44);
    for (let z = -0.16; z < 0.22; z += 0.058) g.fillRect(-0.17, z, 0.34, 0.0018);
    weave(g, R, rnd, '#0d1638', 0.0035, 0.5);
  },
});

// ------------------------------------------------------------------ pyjama set, folded: peach with teal moons and stars: 0.33 x 0.47
function moons(g: CanvasRenderingContext2D, rect: Rect) {
  for (let j = 0; j * 0.047 < rect[3]; j++) for (let i = 0; i * 0.056 < rect[2] + 0.05; i++) {
    const x = rect[0] + i * 0.056 + (j % 2) * 0.028 + (hsh(i, j) - 0.5) * 0.012, z = rect[1] + j * 0.047 + (hsh(j, i + 9) - 0.5) * 0.012;
    if ((i + j) % 2) { g.save(); g.translate(x, z); g.rotate(-0.5); g.fillStyle = '#16807E'; g.beginPath(); g.arc(0, 0, 0.0135, 0.7, Math.PI * 2 - 0.7, false); g.quadraticCurveTo(-0.004, 0, Math.cos(0.7) * 0.0135, Math.sin(0.7) * 0.0135); g.fill(); g.restore(); }
    else { const p: P[] = []; for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? 0.0038 : 0.0095; p.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); } poly(g, p, '#2AA09A'); }
    g.fillStyle = '#FFF4E0'; g.beginPath(); g.arc(x + 0.026, z + 0.02, 0.0028, 0, 7); g.fill();
  }
}
function pyjama(): ItemHandle {
  const uv: Rect = [-0.18, -0.25, 0.36, 0.5];
  const pants = sheet({ outline: round([[-0.14, 0.02], [0.14, 0.02], [0.152, 0.235], [-0.152, 0.235]], [0.02, 0.02, 0.03, 0.03], 5), t: 0.032, r: 0.028, e: 0.016, cell: 0.0082, uv, noise: 0.0015, creases: [[-0.14, 0.135, 0.15, 0.14, 0.004, -0.007], [-0.09, 0.2, 0.02, 0.17, 0.008, 0.005]] });
  const top = sheet({ outline: round([[-0.155, -0.215], [-0.065, -0.23], [0.065, -0.23], [0.155, -0.215], [0.16, 0.1], [-0.16, 0.1]], [0.035, 0.03, 0.03, 0.035, 0.028, 0.028], 5), t: 0.034, r: 0.026, e: 0.018, cell: 0.0072, base: pants.top, uv, noise: 0.0015,
    creases: [[-0.12, -0.13, -0.112, 0.095, 0.004, -0.006], [0.12, -0.13, 0.112, 0.095, 0.004, -0.006]] });
  const draw = (stripes: boolean): Draw => (g, rnd) => {
    moons(g, uv); weave(g, uv, rnd, '#c9764e', 0.004, 0.5);
    if (stripes) {
      g.fillStyle = '#EDA681'; g.fillRect(-0.17, 0.205, 0.34, 0.035); ribs(g, -0.17, 0.205, 0.34, 0.035, 0.006, '#d58862');
      line(g, [[-0.15, 0.203], [0.15, 0.203]], '#16807E', 0.005);
      shade(g, [[-0.16, 0.108], [0.16, 0.108]], '#8c3f2c', 0.038, 0.8); line(g, [[-0.15, 0.136], [0.15, 0.14]], '#c27452', 0.003);
    } else {
      g.beginPath(); g.moveTo(-0.068, -0.215); g.quadraticCurveTo(0, -0.255, 0.068, -0.215); g.quadraticCurveTo(0.05, -0.17, 0, -0.145); g.quadraticCurveTo(-0.05, -0.17, -0.068, -0.215); g.fillStyle = '#d98c66'; g.fill();
      for (const s of [-1, 1]) { shade(g, [[s * 0.11, -0.2], [s * 0.118, -0.164], [s * 0.08, -0.1], [s * 0.012, -0.14]], '#8c3f2c', 0.028, 0.8); shade(g, [[s * 0.12, -0.13], [s * 0.112, 0.095]], '#a9563c', 0.016, 0.7); }
      line(g, [[-0.016, -0.14], [-0.016, 0.098]], '#16807E', 0.0045); line(g, [[0.016, -0.14], [0.016, 0.098]], '#16807E', 0.0045);
      g.fillStyle = '#FFD7B6'; g.fillRect(-0.0135, -0.14, 0.027, 0.24);
      line(g, [[0.045, -0.04], [0.108, -0.04], [0.108, 0.035], [0.077, 0.05], [0.045, 0.035], [0.045, -0.04]], '#16807E', 0.0045);
      line(g, [[-0.16, 0.078], [0.16, 0.078]], '#16807E', 0.0055);
    }
  };
  const m = paint('pj_top', uv, '#FFC49C', draw(false), undefined, { rough: 0.9 }), mb = paint('pj_bot', uv, '#FABA90', draw(true), g => ribs(g, -0.17, 0.205, 0.34, 0.035, 0.006, '#d8d8d8'), { rough: 0.9 });
  const teal = mat('pj_pipe', { color: '#16807E', rough: 0.7 }), cordM = mat('pj_cord', { color: '#FFF4E0', rough: 0.8 });
  const parts: THREE.Object3D[] = [solid(pants.geo, mb), solid(top.geo, m), ...collar({ z: -0.173, base: top.top, m, pipe: teal, uv })];
  for (const z of [-0.095, -0.03, 0.035]) parts.push(button(0, top.top(0, z) + 0.002, z, 0.011, '#1E8C8A', '#FFF4E0'));
  // drawstring bow on the waistband of the bottoms
  const y = (x: number, z: number) => pants.top(x, z) + 0.004;
  for (const s of [-1, 1]) {
    parts.push(cord(([[0, 0.203], [s * 0.022, 0.182], [s * 0.042, 0.196], [s * 0.02, 0.212], [0, 0.205]] as P[]).map(([x, z]) => [x, y(x, z), z]), 0.0032, cordM, 5));
    parts.push(cord(([[0, 0.204], [s * 0.012, 0.222], [s * 0.028, 0.238]] as P[]).map(([x, z]) => [x, y(x, z), z]), 0.0032, cordM, 5));
  }
  return handle(...parts);
}

// ------------------------------------------------------------------ ONE winter boot standing, toe toward +z: 0.29 x 0.11 x 0.23
// parts: lugged rubber sole, stitched welt, tan leather upper, tongue, eyelets, crossed laces and bow, padded collar, pull loop, snow on the toe
type Lv = [number, number, number, number];   // y, front z, back z, half width
const LV: Lv[] = [[0.038, 0.14, -0.14, 0.054], [0.052, 0.145, -0.142, 0.057], [0.068, 0.14, -0.14, 0.056], [0.081, 0.126, -0.136, 0.054], [0.09, 0.104, -0.133, 0.052], [0.097, 0.072, -0.131, 0.05],
  [0.108, 0.04, -0.129, 0.048], [0.125, 0.017, -0.128, 0.047], [0.15, 0.004, -0.129, 0.048], [0.185, 0.003, -0.133, 0.051], [0.218, 0.006, -0.135, 0.053]];
const ZC = -0.066;
function bootAt(phi: number, y: number, off = 0): [number, number, number] {
  let i = 1; while (i < LV.length - 1 && y > LV[i][0]) i++;
  const a = LV[i - 1], b = LV[i], u = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
  const zf = a[1] + (b[1] - a[1]) * u + off, zb = a[2] + (b[2] - a[2]) * u - off, w = a[3] + (b[3] - a[3]) * u + off;
  const c = Math.cos(phi), s = Math.sin(phi), e = c > 0 ? 0.82 : 0.9;
  return [w * Math.sign(s) * Math.pow(Math.abs(s), 0.8), y, ZC + (c > 0 ? zf - ZC : ZC - zb) * Math.sign(c) * Math.pow(Math.abs(c), e)];
}
function bootSheet(nu: number, nv: number, f: (u: number, v: number) => [number, number, number]): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function boot(): ItemHandle {
  const tex = canvasTex('boot_leather', 1024, 384, (c, rnd) => {
    const W = 1024, H = 384, U = (phi: number) => (phi / (Math.PI * 2) + 0.5) * W, V = (y: number) => (1 - (y - 0.038) / 0.18) * H;
    c.fillStyle = '#D9944C'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 5200; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(110,60,25,0.20)' : 'rgba(255,205,140,0.16)'; c.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 3, 2 + rnd() * 2); }
    const seam = (pts: [number, number][]) => { const p = pts.map(([a, y]) => [U(a), V(y)] as P); line(c, p, '#7c461f', 9); line(c, p.map(([x, y]) => [x, y - 9] as P), '#F6D9A8', 3, [12, 9]); };
    // heel counter, toe seam, lace stays
    c.fillStyle = '#BC7838';
    for (const [a0, a1] of [[-Math.PI, -2.2], [2.2, Math.PI]]) c.fillRect(U(a0), V(0.125), U(a1) - U(a0), H);
    seam([[-Math.PI, 0.125], [-2.5, 0.12], [-2.2, 0.092], [-2.15, 0.038]]); seam([[Math.PI, 0.125], [2.5, 0.12], [2.2, 0.092], [2.15, 0.038]]);
    seam([[-1.15, 0.044], [-0.75, 0.072], [0, 0.084], [0.75, 0.072], [1.15, 0.044]]);
    for (const s of [-1, 1]) seam([[s * 1.5, 0.05], [s * 0.95, 0.096], [s * 0.72, 0.13], [s * 0.66, 0.216]]);
    seam([[-Math.PI, 0.2], [-0.8, 0.2]]); seam([[0.8, 0.2], [Math.PI, 0.2]]);
  });
  const leather = mat('boot_leather', { map: tex, rough: 0.6, side: THREE.DoubleSide });
  const collarM = mat('boot_collar', { color: '#5B3524', rough: 0.9 }), tongueM = mat('boot_tongue', { color: '#8E5328', rough: 0.75, side: THREE.DoubleSide });
  const rubber = mat('boot_sole', { color: '#33272B', rough: 0.75, side: THREE.DoubleSide }), laceM = mat('boot_lace', { color: '#4A2A1C', rough: 0.85 });
  const brass = mat('boot_eye', { color: '#E2B56A', rough: 0.35, metal: 0.6 }), snowM = mat('boot_snow', { color: '#F4F8FF', rough: 0.9, emissive: '#8fa4d8', emi: 0.12 });
  const inner = new THREE.Group();
  const top = LV[LV.length - 1][0];
  inner.add(solid(bootSheet(56, 22, (u, v) => {
    const y = 0.038 + (top - 0.038) * v; return bootAt((u - 0.5) * Math.PI * 2, y);
  }), leather));
  // texture v follows real height
  { const g = (inner.children[0] as THREE.Mesh).geometry, p = g.attributes.position, uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setY(i, (p.getY(i) - 0.038) / 0.18); }
  inner.add(solid(bootSheet(10, 16, (u, v) => { const y = 0.086 + v * 0.15; return bootAt((u - 0.5) * 0.9, Math.min(y, top), 0.0035 + (y > top ? 0.002 : 0) + (y > top ? 0 : 0)).map((q, k) => (k === 1 ? y : q)) as [number, number, number]; }), tongueM));
  // sole: welt, rubber slab, lugs
  const ringAt = (y: number, k: number): [number, number, number][] => Array.from({ length: 40 }, (_, i) => { const p = bootAt(i / 40 * Math.PI * 2, 0.052); return [p[0] * k, y, ZC + (p[2] - ZC) * k]; });
  const rings = [ringAt(0.012, 1.0), ringAt(0.016, 1.06), ringAt(0.038, 1.06), ringAt(0.043, 1.02)];
  const sp: number[] = [], si: number[] = [];
  for (const r of rings) for (const q of r) sp.push(...q);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 40; i++) { const a = j * 40 + i, b = j * 40 + (i + 1) % 40; si.push(a, b, a + 40, b, b + 40, a + 40); }
  for (const j of [0, 3]) { const c = sp.length / 3; sp.push(0, rings[j][0][1], 0); for (let i = 0; i < 40; i++) j ? si.push(c, j * 40 + i, j * 40 + (i + 1) % 40) : si.push(c, (i + 1) % 40, i); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si);
  const flat = sg.toNonIndexed(); flat.computeVertexNormals();
  inner.add(solid(flat, rubber));
  const lugs: THREE.BufferGeometry[] = [];
  const lug = (x: number, z: number, w: number, d: number, ry: number) => { const b = new THREE.BoxGeometry(w, 0.0135, d); b.rotateY(ry); b.translate(x, 0.00675, z); lugs.push(b); };
  for (let i = 0; i < 24; i++) { const p = bootAt((i + 0.5) / 24 * Math.PI * 2, 0.052), q = bootAt((i + 0.9) / 24 * Math.PI * 2, 0.052); lug(p[0] * 0.95, ZC + (p[2] - ZC) * 0.97, 0.016, 0.012, Math.atan2(-(q[2] - p[2]), q[0] - p[0])); }
  for (let k = 0; k < 7; k++) for (const s of [-1, 1]) lug(s * 0.014, -0.11 + k * 0.035, 0.022, 0.014, s * 0.45);
  inner.add(solid(mergeGeometries(lugs), rubber));
  inner.add(cord(ringAt(0.044, 1.035), 0.0028, mat('boot_welt', { color: '#E9C58C', rough: 0.7 }), 5, true, 80));
  // padded collar, dark inside
  inner.add(cord(Array.from({ length: 24 }, (_, i) => bootAt(i / 24 * Math.PI * 2, top, -0.001)), 0.012, collarM, 8, true, 56));
  const hole = solid(new THREE.CircleGeometry(1, 28), mat('boot_in', { color: '#241318', rough: 1 }));
  hole.rotation.x = -Math.PI / 2; hole.scale.set(0.047, 0.067, 1); hole.position.set(0, top - 0.008, ZC + 0.002); inner.add(hole);
  // laces
  const ys = [0.094, 0.112, 0.138, 0.166, 0.196];
  const ey = (s: number, y: number) => bootAt(s * (y < 0.1 ? 0.42 : 0.55), y, 0.003);
  for (const y of ys) for (const s of [-1, 1]) {
    const q = ey(s, y), e = new THREE.Mesh(new THREE.TorusGeometry(0.0055, 0.0021, 5, 10), brass);
    e.position.set(q[0], q[1], q[2]); e.lookAt(q[0] * 2.2, q[1] + (y < 0.12 ? 0.04 : 0), q[2] + 0.05); e.castShadow = true; inner.add(e);
  }
  for (let i = 0; i + 1 < ys.length; i++) for (const s of [-1, 1]) inner.add(cord([ey(s, ys[i]), bootAt(0, (ys[i] + ys[i + 1]) / 2, s > 0 ? 0.012 : 0.008), ey(-s, ys[i + 1])], 0.0036, laceM, 5, false, 10));
  inner.add(cord([ey(-1, ys[0]), bootAt(0, ys[0] - 0.002, 0.008), ey(1, ys[0])], 0.0036, laceM, 5, false, 8));
  const k = bootAt(0, 0.198, 0.016);
  for (const s of [-1, 1]) {
    inner.add(cord([k, [s * 0.028, k[1] + 0.014, k[2] + 0.004], [s * 0.044, k[1] - 0.004, k[2] - 0.004], [s * 0.022, k[1] - 0.01, k[2] + 0.004], k], 0.0036, laceM, 5, false, 18));
    inner.add(cord([k, [s * 0.016, k[1] - 0.025, k[2] + 0.012], [s * 0.032, k[1] - 0.056, k[2] + 0.012]], 0.0036, laceM, 5, false, 10));
  }
  inner.add(cord([[0, 0.175, -0.134], [0, 0.222, -0.15], [0, 0.246, -0.14], [0, 0.224, -0.126]], 0.0055, collarM, 6, false, 18));
  // snow on the toe
  const snow = new THREE.Group();
  snow.add(solid(bootSheet(18, 6, (u, v) => {
    const phi = (u - 0.5) * 1.7, y = 0.066 + v * 0.02, edge = Math.sin(u * Math.PI) * Math.sin(Math.min(1, v * 0.9 + 0.1) * Math.PI);
    return bootAt(phi, y, -0.001 + 0.006 * edge * (0.6 + 0.8 * hsh(Math.round(u * 18), Math.round(v * 6))));
  }), snowM));
  for (let i = 0; i < 12; i++) { const q = bootAt((hsh(i, 3) - 0.5) * 1.8, 0.052 + hsh(i, 5) * 0.028, 0.002), r = 0.0025 + 0.004 * hsh(i, 7); const b = solid(new THREE.IcosahedronGeometry(r, 1), snowM); b.position.set(...q); b.scale.y = 0.6; snow.add(b); }
  inner.add(snow);
  const root = new THREE.Group(); root.add(inner);
  const set = (s: Record<string, number>) => {
    const side = Math.max(0, Math.min(1, s.side ?? 0)), sn = Math.max(0, Math.min(1, s.snow ?? 0));
    snow.visible = sn > 0.01;
    snow.children.forEach((c, i) => { if (i > 0) { c.visible = i <= sn * 12; } });
    inner.rotation.z = -side * Math.PI / 2; inner.position.set(0, 0, 0);
    if (side > 0) {
      let lo = 1e9, x0 = 1e9, x1 = -1e9; const ca = Math.cos(inner.rotation.z), sa = Math.sin(inner.rotation.z);
      for (const [y, zf, , w] of [[0, 0, 0, 0.06], ...LV] as Lv[]) for (const x of [-w, w]) { const X = x * ca - y * sa, Y = x * sa + y * ca; lo = Math.min(lo, Y); x0 = Math.min(x0, X); x1 = Math.max(x1, X); void zf; }
      inner.position.set(-(x0 + x1) / 2 * side, -lo, 0);
    }
  };
  set({});
  return { root, set };
}

export const items: Record<string, ItemBuilder> = { tshirt, trousers, underwear, socks, pyjama, whiteShirt, checkShirt, boot };
