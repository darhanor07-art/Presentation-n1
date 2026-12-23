// A tiny set to test the harness.
import { box, cyl, mesh, group, at, merge } from '../../../lib/geo';
import { planks, plaster, tiles, fabric, knit, leather, wood, chrome, paintedMetal, snowMat, glow } from '../../../lib/tex';
import type { SetBuilder } from '../../../types';

const set: SetBuilder = () => {
  const root = group(
    mesh(box(6, 0.1, 4, 0, -0.05, 0), planks('demo:floor', '#b9783f', 0.14), { cast: false }),
    mesh(box(6, 2.8, 0.1, 0, 1.4, -2.05), plaster('demo:wall', '#c8735a')),
    mesh(box(2, 1.0, 0.04, -1.8, 0.5, -1.98), tiles('demo:tiles', '#4fae9a', '#e8dcc8')),
    mesh(box(1.1, 0.75, 0.6, 1.4, 0.375, -1.5), wood('demo:wood')),
    mesh(box(0.5, 0.5, 0.5, -1.5, 0.25, -0.8, 0.4), fabric('demo:fabric', '#1e8c8a')),
    mesh(box(0.4, 0.3, 0.4, -0.9, 0.15, -0.3, -0.3), knit('demo:knit', '#e8a33c')),
    mesh(box(0.35, 0.4, 0.35, 0.9, 0.2, -0.7, 0.3), leather('demo:leather', '#7a3f28')),
    mesh(at(cyl(0.12, 0.1, 0.35), 1.25, 0.75, -1.5), chrome('demo:chrome')),
    mesh(at(cyl(0.1, 0.1, 0.25), 1.65, 0.75, -1.5), paintedMetal('demo:metal', '#b8323c')),
    mesh(box(1.2, 0.12, 0.3, 0.2, 0.06, -1.75), snowMat('demo:snow')),
    mesh(merge([[at(cyl(0.05, 0.05, 0.08), 0.4, 1.7, -1.9), '#ffcc88']]), glow('demo:glow', '#ffc37a', 3), { cast: false }),
  );
  return {
    root,
    lights: [
      { id: 'lamp', pos: [1.5, 2.5, 0.9], col: '#ffc48a', i: 22, target: [-0.2, 0, -0.9], angle: 1.0, pen: 0.8, shadow: true },
      { id: 'side', pos: [-2.2, 1.6, 0.2], col: '#ff9a58', i: 4 },
      { id: 'moon', pos: [0.4, 2.0, -1.7], col: '#7d9bff', i: 3 },
    ],
    pal: { bg: '#2a1a3e', hemiTop: '#a9a2ff', hemiBot: '#6a3550', hemi: 1.0, amb: '#8c7bd0', ambI: 0.3, level: 0.9, expo: 1, bloom: 0.6 },
    marks: {}, mirror: { names: ['demo:floor'], y: 0 },
  };
};
export default set;
