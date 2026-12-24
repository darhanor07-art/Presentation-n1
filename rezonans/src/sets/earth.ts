// STUB, to be replaced by its builder
import type { SetHandle } from '../types';
import { at, box, group, mesh, plane } from '../lib/geo';
import { mat } from '../lib/tex';
export default function earth(): SetHandle {
  const root = group(mesh(plane(200, 200).rotateX(-Math.PI / 2), mat('earthG', { color: '#1d4a86' })), mesh(at(box(2, 8, 2), ...([0, 0, 0] as [number, number, number])), mat('earthB', { color: '#7a6a5a' })));
  return { root, marks: {}, lights: [{ id: 'key', pos: [6, 14, 12], target: [0, 1, 0], col: '#ffe2b0', i: 1400, angle: 0.8, shadow: true }],
    pal: { bg: '#060a1c', hemiTop: '#8fa3d6', hemiBot: '#3a3350', hemi: 1.4, amb: '#7d86b8', ambI: 0.4, level: 0.9, expo: 1, bloom: 0.4 } };
}
