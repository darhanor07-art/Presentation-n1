// STUB, to be replaced by its choreographer
import type { SegmentMod } from '../types';
import { amb, join } from '../film/kit';
import s15 from './s15';
const seg: SegmentMod = { id: 's16', frame: f => ({ set: 'city', state: amb('s16', f), cam: { p: [3, 17, 31], l: [0, 8.5, -8], f: 44 }, ...join(s15, f) }) };
export default seg;
