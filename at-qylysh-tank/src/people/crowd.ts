// The cells of the crowd's atlas (names: see CrowdMan in types.ts): the division and the people of the town standing, saddled horses, infantry in the
// ravine, riders at the gallop (horse and man in one cell) and the captives' walk. All painted looking to the viewer's right or straight at us.
import type { FaceName, PersonSpec } from '../types';
import { POSES, capWalk } from './pose';

export const RES = 0.75;
export const CELLS: Record<string, Partial<PersonSpec>> = {};

const faces: FaceName[] = ['calm', 'grim', 'calm', 'resolve', 'calm', 'calm', 'tender', 'grim', 'calm'];
for (let v = 1; v <= 9; v++) {
  CELLS[`man${v}`] = { who: 'rider', v, gear: 'sober', face: { name: faces[v - 1] } };
  CELLS[`man${v}b`] = { who: 'rider', v, view: 'back' };
}
for (let v = 2; v <= 7; v++) {
  CELLS[`civ${v}`] = { who: 'civil', v, gear: 'sober', face: { name: v === 6 ? 'sorrow' : 'calm' } };
  CELLS[`civ${v}b`] = { who: 'civil', v, view: 'back' };
}
const COATS = ['bay', 'black', 'chestnut', 'grey', 'dun'];
for (const c of COATS) {
  CELLS[`hrs.${c}`] = { who: 'rider', gear: `hrs:${c}` };
  CELLS[`hrs.${c}b`] = { who: 'rider', gear: `hrs:${c}`, view: 'back' };
}
for (let v = 0; v < 6; v++) {
  CELLS[`inf${v}`] = { who: 'infantry', v, gear: 'sober', view: v % 2 ? 'q' : 'front', pose: v % 2 ? { ...POSES.crouchUp, legL: POSES.crouchUp.legR, legR: { foot: [44, 12], knee: [48, 58] } } : POSES.crouchUp, face: { name: v % 3 === 0 ? 'dread' : 'grim', look: [0.1, 0.9] } };
  CELLS[`inf${v}s`] = { who: 'infantry', v, gear: 'sober', view: 'side', pose: POSES.sitSlope, face: { name: v % 3 === 1 ? 'shut' : v % 3 ? 'calm' : 'grim' } };
}
for (let c = 0; c < 4; c++) for (let i = 0; i < 6; i++) {
  const v = [1, 2, 4, 6][c], gear = `rid:${['bay', 'black', 'chestnut', 'dun'][c]}:${i}`, face = { name: (c % 2 ? 'cry' : 'resolve') as FaceName };
  CELLS[`rid${c + 1}.${i}`] = { who: 'rider', v, gear, face };
  CELLS[`rid${c + 1}b.${i}`] = { who: 'rider', v, gear, face, view: 'back' };
}
for (let v = 0; v < 6; v++) for (let i = 0; i < 8; i++)
  CELLS[`cap${v}.${i}`] = { who: 'captive', v, gear: 'sober', view: 'side', pose: capWalk(((i + v * 3) % 8) / 8), face: { name: v % 3 === 2 ? 'shut' : v % 2 ? 'sorrow' : 'grim', look: [0.2, -0.7] } };
