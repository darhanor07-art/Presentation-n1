// STUB, to be replaced by its choreographer
import type { SegmentMod } from '../types';
import { amb, join } from '../film/kit';
import s09 from './s09';
const seg: SegmentMod = { id: 's10', frame: f => ({ set: 'bridge', state: amb('s10', f), cam: { p: [-50.2, 7.1, 0.6], l: [-30, 6.3, -0.3], f: 42 }, ...join(s09, f) }) };
export default seg;
