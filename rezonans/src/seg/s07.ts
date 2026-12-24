// STUB, to be replaced by its choreographer
import type { SegmentMod } from '../types';
import { amb, join } from '../film/kit';
import s06 from './s06';
const seg: SegmentMod = { id: 's07', frame: f => ({ set: 'yard', state: amb('s07', f), cam: { p: [1.2, 2, 9.6], l: [0.7, 2.05, 0], f: 40 }, ...join(s06, f) }) };
export default seg;
