// STUB
import type { SegmentMod } from '../types';
import { seg as sg, tail } from '../film/kit';
import s02 from './s02';
const seg: SegmentMod = { id: 's03', frame: f => { const t = tail(s02, f % 120); return { ...t, look: { blur: 26 * sg(f, 0, 50), zoom: 1 + 0.05 * sg(f, 0, 50), dim: 0.25 * sg(f, 0, 50) } }; } };
export default seg;
