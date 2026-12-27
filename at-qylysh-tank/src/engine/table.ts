// The harness's table: items laid out in a grid on neutral wood, a warm lamp from the upper left, a cool fill, seen from about 65 degrees.
import * as THREE from 'three';
import { box, mesh, group } from '../lib/geo';
import { planks } from '../lib/tex';
import type { FrameSpec, ItemBuilder, Prop, SetBuilder, State } from '../types';

export const tableSet: SetBuilder = () => ({
  root: group(mesh(box(8, 0.1, 6, 0, -0.05, 0), planks('harness:table', '#a9794f', 0.16, { rough: 0.6 }), { cast: false })),
  lights: [
    { id: 'lamp', pos: [-1.4, 2.0, -0.5], col: '#ffd2a0', i: 17, target: [0, 0, 0.05], angle: 0.85, pen: 0.8, shadow: true },
    { id: 'fill', pos: [1.8, 1.4, 1.2], col: '#8a93ff', i: 3.2 },
  ],
  pal: { bg: '#20142e', hemiTop: '#b9b4ff', hemiBot: '#5a3048', hemi: 1.1, amb: '#8c7bd0', ambI: 0.3, level: 0.92, expo: 1, bloom: 0.4 },
  marks: {}, ground: () => 0,
});

export function tableSpec(names: string[], items: Record<string, ItemBuilder>, state: State, aspect: number): FrameSpec {
  const sizes = names.map(n => {
    if (!items[n]) return new THREE.Vector3(0.16, 0.05, 0.1);
    const h = items[n](); h.set?.({ t: 0, ...state }); h.root.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(h.root).getSize(new THREE.Vector3());
  });
  const cols = Math.ceil(Math.sqrt(names.length * aspect / 1.2)) || 1, rows = Math.ceil(names.length / cols);
  const cw = Math.max(...sizes.map(s => s.x)) * 1.12 + 0.03, cd = Math.max(...sizes.map(s => Math.max(s.z, s.y * 0.6))) * 1.15 + 0.03, high = Math.max(...sizes.map(s => s.y));
  const props: Prop[] = names.map((n, i) => ({ id: n, item: n, pos: [((i % cols) - (cols - 1) / 2) * cw, 0, (Math.floor(i / cols) - (rows - 1) / 2) * cd], state }));
  const W = cols * cw, D = rows * cd, el = 65 * Math.PI / 180, f = 30, tn = Math.tan(f * Math.PI / 360);
  const dist = Math.max(W / (2 * tn * aspect), (D * Math.sin(el) + high * Math.cos(el)) / (2 * tn)) * 1.08 + D * 0.15;
  const l: [number, number, number] = [0, high * 0.3, 0];
  const k = Math.max(1, Math.max(W, D) / 1.3);
  return { set: 'table', cam: { p: [0, l[1] + Math.sin(el) * dist, Math.cos(el) * dist], l, f, ap: 3 }, props,
    lights: { lamp: { pos: [-1.4 * k, 2.0 * k, -0.5 * k], i: 17 * k * k }, fill: { pos: [1.8 * k, 1.4 * k, 1.2 * k], i: 3.2 * k * k } } };
}
