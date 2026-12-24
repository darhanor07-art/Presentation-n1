// STUB, to be replaced by its choreographer
import type { SegmentMod } from '../types';
import { amb, join } from '../film/kit';
import s05 from './s05';
const seg: SegmentMod = { id: 's06', frame: f => ({ set: 'yard', state: amb('s06', f), cam: { p: [0.9, 1.75, 7.6], l: [0.55, 1.75, 0], f: 38 }, ...join(s05, f) }) };
export default seg;
