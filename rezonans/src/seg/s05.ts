// STUB, to be replaced by its choreographer
import type { SegmentMod } from '../types';
import { amb, join } from '../film/kit';
import s04 from './s04';
const seg: SegmentMod = { id: 's05', frame: f => ({ set: 'yard', state: amb('s05', f), cam: { p: [0.9, 1.75, 7.6], l: [0.55, 1.75, 0], f: 38 }, ...join(s04, f) }) };
export default seg;
