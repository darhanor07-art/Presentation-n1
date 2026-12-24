// The cells of the crowd's atlas: small soldiers in every phase of the march, waiting, frightened, holding on, falling, leaning. Used by engine/crowd.ts.
// Names: w<look>.<0..14> marching to the right, musket on the shoulder (15 pictures = two steps), b<look>.<0..14> marching away, seen from behind,
// s<look> standing, r<look> standing seen from behind, p<look>.<0|1> panic, g<look> holding on to a hanger on the viewer's right (flip = left), f<look>.<0|1> in the air,
// l<look>.<0|1> and k<look>.<0|1> keeping their balance on a tilted deck, arms out: l from the front, k from behind; 0 leaning to the viewer's left, 1 to the right. Looks 0..3.
import type { PersonSpec } from '../types';
import { POSES } from './pose';
import { CARRY, MIL, march, marchAway } from './poses_military';

export const RES = 0.75;

export const CELLS: Record<string, Partial<PersonSpec>> = {};
for (let v = 0; v < 4; v++) {
  const man: Partial<PersonSpec> = { who: 'soldier', v };
  for (let i = 0; i < 15; i++) CELLS[`w${v}.${i}`] = { ...man, gear: 'musket', face: { name: 'calm', look: [0.5, 0] }, pose: march(i / 7.5) };
  for (let i = 0; i < 15; i++) CELLS[`b${v}.${i}`] = { ...man, gear: 'musket', view: 'back', pose: marchAway(i / 7.5) };
  CELLS[`s${v}`] = { ...man, gear: 'musket', face: { name: v === 2 ? 'think' : 'calm' }, pose: { ...MIL.halt, turn: 0.35 } };
  CELLS[`r${v}`] = { ...man, gear: 'musket', view: 'back', pose: { ...POSES.stand, armR: CARRY } };
  CELLS[`p${v}.0`] = { ...man, hat: v !== 1, face: { name: 'panic', look: [-0.6, -0.4] }, pose: MIL.panicA };
  CELLS[`p${v}.1`] = { ...man, hat: v !== 2, face: { name: v === 3 ? 'startled' : 'panic', look: [0.5, -0.5] }, pose: MIL.panicB };
  CELLS[`g${v}`] = { ...man, hat: v % 2 === 0, face: { name: v === 0 ? 'effort' : 'panic', look: [0.6, 0.2] }, pose: MIL.grabR };
  CELLS[`f${v}.0`] = { ...man, hat: false, face: { name: 'panic' }, pose: MIL.fallA };
  CELLS[`f${v}.1`] = { ...man, hat: false, face: { name: v === 1 ? 'scrunch' : 'panic' }, pose: MIL.fallB };
  [MIL.leanL, MIL.leanR].forEach((pose, i) => {
    CELLS[`l${v}.${i}`] = { ...man, face: { name: v % 2 ? 'startled' : 'effort', look: [i ? -0.4 : 0.4, -0.3] }, pose };
    CELLS[`k${v}.${i}`] = { ...man, view: 'back', pose };
  });
}
