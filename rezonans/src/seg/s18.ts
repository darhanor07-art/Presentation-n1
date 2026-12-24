// STUB, to be replaced by its choreographer
import type { SegmentMod } from '../types';
import { amb, join } from '../film/kit';
import s17 from './s17';
const seg: SegmentMod = { id: 's18', frame: f => ({ set: 'yard', state: amb('s18', f), cam: { p: [1.2, 2, 9.6], l: [0.7, 2.05, 0], f: 40 }, ...join(s17, f) }) };
export default seg;
