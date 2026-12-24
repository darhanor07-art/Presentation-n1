// The snapped main cable as it lashes past the lens (s02, f 262-272): a wipe. REAL SIZES (m): a torn bundle of wires 80 mm thick, seen from
// 0.6 m: seven twisted strands, frayed and splayed at the free end, two hangers still clamped on it. It lies along local +x from its pivot.
import * as THREE from 'three';
import type { ItemBuilder, V3 } from '../types';
import { group, merge, mesh, tube, hash } from '../lib/geo';
import { mat } from '../lib/tex';

const whip: ItemBuilder = () => {
  const parts: [THREE.BufferGeometry, string][] = [];
  const LEN = 1.15, N = 40;
  const spine = (u: number): V3 => [u * LEN, 0.07 * Math.sin(u * 5.2) * u, 0.03 * Math.sin(u * 7)];
  for (let k = 0; k < 7; k++) {
    const pts: V3[] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, p = spine(u), a = u * 13 + k * 1.047, r = k === 6 ? 0 : 0.026;
      const fray = Math.max(0, (u - 0.82) / 0.18) ** 2;
      pts.push([p[0] + fray * 0.05 * hash(k, 3), p[1] + Math.cos(a) * r + fray * (hash(k, 1) - 0.5) * 0.28, p[2] + Math.sin(a) * r + fray * (hash(k, 2) - 0.5) * 0.16]);
    }
    parts.push([tube(pts, 0.0165, 6), ['#3a3948', '#57566a', '#2a2936'][k % 3]]);
  }
  for (const u of [0.33, 0.66]) {
    const p = spine(u);
    parts.push([tube([[p[0] - 0.02, p[1], p[2]], [p[0] + 0.02, p[1], p[2]]], 0.055, 10), '#22212c']);
    parts.push([tube([p, [p[0] - 0.09, p[1] - 0.2, p[2]], [p[0] - 0.13, p[1] - 0.5, p[2] + 0.02]], 0.01, 6), '#3a3948']);
  }
  const m = mesh(merge(parts), mat('br_whip', { vc: true, rough: 0.32, metal: 0.65, emissive: '#1a2038', emi: 0.5 }), { cast: false, receive: false });
  m.frustumCulled = false;
  return { root: group(m) };
};

export const items: Record<string, ItemBuilder> = { bridgeWhip: whip };
