// STUB, to be replaced by its choreographer
import type { SegmentMod } from '../types';
import { amb, join } from '../film/kit';
import s08 from './s08';
const seg: SegmentMod = { id: 's09', frame: f => ({ set: 'yard', state: amb('s09', f), cam: { p: [-2.1, 1.95, 7.7], l: [-2.1, 1.9, 0], f: 38 }, ...join(s08, f) }) };
export default seg;
