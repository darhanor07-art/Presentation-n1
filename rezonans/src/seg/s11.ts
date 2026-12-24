// STUB, to be replaced by its choreographer
import type { SegmentMod } from '../types';
import { amb, join } from '../film/kit';
import s10 from './s10';
const seg: SegmentMod = { id: 's11', frame: f => ({ set: 'bridge', state: amb('s11', f), cam: { p: [-50.2, 7.1, 0.6], l: [-30, 6.3, -0.3], f: 42 }, ...join(s10, f) }) };
export default seg;
