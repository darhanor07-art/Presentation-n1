// STUB, to be replaced by its choreographer
import type { SegmentMod } from '../types';
import { amb, join } from '../film/kit';
import s13 from './s13';
const seg: SegmentMod = { id: 's14', frame: f => ({ set: 'earth', state: amb('s14', f), cam: { p: [0, 0, 30], l: [0, 0, 0], f: 36 }, ...join(s13, f) }) };
export default seg;
