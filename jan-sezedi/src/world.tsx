// WORLD for «Жан сезеді»: the router between the two sets, plus the lights and the palettes that go with them.
//
//   <World t={t} cam={c.p} actors={actors} set="street" pal="night" />      set and pal are optional: they default to the shot's own (timeline.json)
//   fxLights(t, set, focus, pal?) => { pos: V3, col: string, i: number }[]  practical lights, strongest and closest to `focus` first: the scene takes the
//                                                                           first 3 as point lights (castShadow on the first only), as before
//   sceneMirrorFloors = ['asphalt', 'puddle', 'lino']                       material names for <LightPost floors=... floorY={0} />
//   RIG[pal]                                                                a starting lighting rig per palette (hemisphere, card ambient, level, exposure,
//                                                                           bloom, fog): LIGHT.md night values; cues.ts may override.
//                                                                           NOTE: LightPost multiplies the whole frame by exp, so give the cards level / exp
//                                                                           (as the old Scene did: `1.3 / pal.exp`), or they come out too bright.
//   lampLevel(id, t), vehiclePose(kind, t, pal), policeLightsAt(t), ambulanceLightsAt(t), corridorLights(t)   the state functions behind the above
//
// The street's lamps, windows, signs and vehicles are pure functions of t: lampLevel (the four dying lamps stutter out at events.lampsOut, everything else
// follows, one far lamp stays on, all back on at t >= 56), windows and signs go dark with them, the police car and the ambulance roll in at S8 and stay.
// The mirror: pass floors={sceneMirrorFloors} to LightPost, and give the camera `pkey` + `probe` (a point on the street) so the car paint reflects the lamps.
import React from 'react';
import timeline from './timeline.json';
import { V3 } from './layout';
import { buildStreet, PL } from './street';
import { buildCorridor, corridorLights } from './corridor';
import { PalName, SetName } from './streetstate';

export { lampLevel, lampDeath, lastLampCold } from './streetstate';
export { vehiclePose, policeLightsAt, ambulanceLightsAt, vehiclePt } from './vehicles';
export { corridorLights, TUBES } from './corridor';
export { LAMP_DEFS, streetColliders } from './street';
export type { PalName, SetName } from './streetstate';
export const sceneMirrorFloors = ['asphalt', 'puddle', 'lino'];

// the shot a time belongs to: its set and palette (timeline.json is the shared contract)
type Shot = { id: string; t0: number; t1: number; set: SetName; pal: PalName };
const SHOTS = timeline.shots as Shot[];
export const shotAt = (t: number): Shot => { let s = SHOTS[0]; for (const k of SHOTS) if (t >= k.t0) s = k; return s; };

export { RIG } from './rig';
export type { Rig } from './rig';

export const World: React.FC<{ t: number; cam: V3; actors?: unknown[]; set?: SetName; pal?: PalName; cars?: boolean }> = ({ t, cam, set, pal, cars = true }) => {
  const shot = shotAt(t), S = set ?? shot.set, P = pal ?? shot.pal;
  if (S === 'corridor') { const c = buildCorridor(); c.update(t); return <primitive object={c.root} />; }
  const st = buildStreet(); st.update(t, P, cam, cars);
  return <primitive object={st.root} />;
};

// practical lights, strongest and closest to the focus point first (score = intensity / (distance^2 + 6))
export const fxLights = (t: number, set?: SetName, focus: V3 = [0, 1.2, -10], pal?: PalName): { pos: V3; col: string; i: number }[] => {
  const shot = shotAt(t), S = set ?? shot.set, P = pal ?? shot.pal;
  const list: PL[] = S === 'corridor' ? corridorLights(t) : buildStreet().lights(t, P);
  const sc = (l: PL) => l.i / ((l.pos[0] - focus[0]) ** 2 + (l.pos[1] - focus[1]) ** 2 + (l.pos[2] - focus[2]) ** 2 + 6);
  return list.slice().sort((a, b) => sc(b) - sc(a));
};
