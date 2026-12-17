// What is lit, as a pure function of t (and the palette name). Read from timeline.json: events.lampsOut = the four stutter-outs of S14
// (L1, R0, R1, L2 in LAMPS_DYING order); everything else on the street goes out with or just after them; S22 (t >= 56) all back on.
import timeline from './timeline.json';
import { LAMPS_DYING, LAMP_LAST } from './layout';

export type PalName = 'night' | 'strobe' | 'soul' | 'corridor' | 'dawn' | 'predawn';
export type SetName = 'street' | 'corridor';
export const LO: number[] = (timeline.events as { lampsOut: number[] }).lampsOut;
export const BACK = 56.0;   // S22 starts: lamps, windows and signs are all back on

// a fast on/off flicker over 0.35 s (7 slots of 50 ms), ending dark
const STUT = [0.2, 1, 0, 1, 0, 0.5, 0];
export const stutter = (dt: number) => (dt < 0 ? 1 : dt >= 0.35 ? 0 : STUT[Math.floor(dt / 0.05)]);

const idNum = (id: string) => { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997; return h; };
// when a lamp dies: the four dying lamps at their events.lampsOut, every other lamp (but the last one) just after the final one
export const lampDeath = (id: string): number => {
  if (id === LAMP_LAST) return Infinity;
  const k = LAMPS_DYING.indexOf(id);
  return k >= 0 ? LO[k] : LO[LO.length - 1] + 0.1 + 0.12 * ((idNum(id) % 7) / 7);
};
// 0..1. 1 normally; from its death time it stutters, then stays 0 until S22 where all lamps are back on. The one last lamp stays on.
export const lampLevel = (id: string, t: number): number => {
  const d = lampDeath(id);
  if (t < d || t >= BACK) return 1;
  return stutter(t - d);
};
// the last lamp in the soul shots: on, and pulsing a little colder (0 = warm sodium, 1 = coldest); 0 outside the soul interval
export const lastLampCold = (t: number) => (t >= LO[0] && t < BACK ? 0.2 + 0.2 * (0.5 + 0.5 * Math.sin(t * 2.6)) : 0);

// windows and signs: each has a death time (windows: most at the first lampsOut, a few later, a few never; signs at the 2nd / 3rd)
export const winDeath = (h: number) => (h < 0.8 ? LO[0] : h < 0.88 ? LO[1] : h < 0.94 ? LO[2] : Infinity);
export const SIGN_DEATH = { pharmacy: LO[2], grocery: LO[1], cafe: LO[1] + 0.25, porch: LO[0] + 0.12, bus: LO[1] + 0.1, kiosk: LO[2] - 0.15 };
// level of something that dies at `death`: 1 before, a stutter after, 0 until S22. At dawn (a different time in the story) only a few windows are lit, softly.
export const deathLevel = (death: number, t: number, pal: PalName, dawnOn = 0) => {
  if (pal === 'dawn') return dawnOn;
  if (t < death || t >= BACK) return 1;
  return stutter(t - death);
};
export const isDawn = (pal: PalName) => pal === 'dawn';
