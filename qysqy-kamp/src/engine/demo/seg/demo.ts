import type { SegmentMod } from '../../../types';
const seg: SegmentMod = { id: 'demo', frame: f => ({
  set: 'demo', cam: { p: [0.3 + Math.min(f, 20) * 0.03, 1.3, 3], l: [0, 0.9, -0.8], f: 42 }, state: { t: Math.min(f, 30) / 30 },
  actors: [{ id: 'hero', pos: [0, 0, -0.5], spec: {} as any }],
  props: [{ id: 'block', item: 'demoBlock', pos: [0.6, 0, 0.3] }],
  fx: f < 30 ? [{ kind: 'puff', pos: [-0.5, 0, 0], u: (f % 30) / 30 }, { kind: 'breath', pos: [0.15, 1.15, -0.45], u: 0.5 }, { kind: 'spark', pos: [-0.8, 1.2, -0.4], u: 0.45 }, { kind: 'snowburst', pos: [-1.2, 1.0, -0.6], u: 0.35, dir: [1, 0.2, 0.5] }, { kind: 'dust', pos: [0.8, 1.4, -0.8], u: 0.5 }] : [],
}) };
export default seg;
