// STUB, to be replaced by its choreographer
import type { SegmentMod } from '../types';
import { amb, join } from '../film/kit';
import s03 from './s03';
const seg: SegmentMod = { id: 's04', frame: f => ({ set: 'bridge', state: amb('s04', f), cam: { p: [-24, 1, 73.8], l: [-5, 2, 0], f: 40 }, ...join(s03, f) }) };
export default seg;
