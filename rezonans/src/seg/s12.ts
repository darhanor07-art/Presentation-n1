// STUB, to be replaced by its choreographer
import type { SegmentMod } from '../types';
import { amb, join } from '../film/kit';
import s11 from './s11';
const seg: SegmentMod = { id: 's12', frame: f => ({ set: 'bridge', state: amb('s12', f), cam: { p: [-33, 13.2, 0], l: [6, 4.6, 0], f: 44 }, ...join(s11, f) }) };
export default seg;
