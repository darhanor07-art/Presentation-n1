// STUB
import type { SegmentMod } from '../types';
import { amb, join } from '../film/kit';
import { manAt } from '../lib/bridge_motion';
import s01 from './s01';
const seg: SegmentMod = { id: 's02', frame: f => {
  const st = { ...amb('s02', f), brk: (f - 60) / 30 };
  const crowd = []; for (let r = 0; r < 48; r++) for (let k = 0; k < 4; k++) { const m = manAt(-34 + r * 1.4, -2.1 + k * 1.4, r * 4 + k, st); if (m.where !== 'gone') crowd.push({ cell: m.where === 'air' ? `f${k}0` : `p${k}0`, pos: m.p, up: m.up, roll: m.turn, contact: m.where === 'deck' }); }
  return { set: 'bridge', state: st, crowd, cam: { p: [-8, 13, 40], l: [0, 5, 0], f: 44 }, ...join(s01, f) };
} };
export default seg;
