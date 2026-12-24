// STUB, to be replaced by its choreographer
import type { SegmentMod } from '../types';
import { amb, join } from '../film/kit';
import s14 from './s14';
const seg: SegmentMod = { id: 's15', frame: f => ({ set: 'tower', state: amb('s15', f), cam: { p: [0.25, 1.35, 3.5], l: [0.3, 1.05, -0.3], f: 36 }, ...join(s14, f) }) };
export default seg;
