// STUB, to be replaced by its choreographer
import type { SegmentMod } from '../types';
import { amb, join } from '../film/kit';
import s07 from './s07';
const seg: SegmentMod = { id: 's08', frame: f => ({ set: 'yard', state: amb('s08', f), cam: { p: [-3.2, 2.25, 12.4], l: [-3.2, 2.15, 0], f: 38 }, ...join(s07, f) }) };
export default seg;
