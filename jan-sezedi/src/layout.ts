// THE SET CONTRACT for «Жан сезеді»: where the street, the buildings, lamps, cars and people are. Metres, y up.
// The street set (world) owns the geometry and must keep these numbers; choreography (cues.ts / cast.ts) reads them.
// The road runs along z (the far end is -z). Road surface y = 0; pavements are kerbed 0.15 m higher.
export type V3 = [number, number, number];

export const ROAD_HALF = 4.0;            // road: |x| < 4 (two lanes each way, dashed centre line, a zebra crossing at z = 4..7)
export const KERB_H = 0.15;
export const PAVE_L = [-9.4, -4.0];      // left pavement x range (the 9-storey block's side)
export const PAVE_R = [4.0, 8.4];        // right pavement x range (shops)
export const BLOCK_A = { x: -9.5, z0: -46, z1: 12, depth: 12, floors: 9, floorH: 2.8, plinth: 1.0 };   // 9-storey large-panel block, facade at x = -9.5
export const BLOCK_B = { x: 8.5, z0: -40, z1: 14, depth: 12, floors: 5, floorH: 3.0 };                // 5-storey block, ground-floor shops
export const SHOPS = [
  { name: 'ДӘРІХАНА', z: -14, sign: 'green-cross' },
  { name: 'АЗЫҚ-ТҮЛІК', z: -3, sign: 'box' },
  { name: 'ДӘМХАНА', z: -25, sign: 'box' },
];
export const ENTRANCE_A = { z: -5.5 };  // block A's porch: steps, canopy, door with a code lock, a lamp over it
export const BENCH = { x: -8.7, z: -11.6, len: 1.8 };   // park bench along the facade (the body's head end is behind its legs from S5's camera)
export const BUS_STOP = { x: -5.2, z: -27 };
// sodium street lamps (pole foot positions): 8 m poles, the arm and head reaching 1.6 m over the road
export const LAMPS_L: V3[] = [[-4.6, KERB_H, 8], [-4.6, KERB_H, -12], [-4.6, KERB_H, -32], [-4.6, KERB_H, -52], [-4.6, KERB_H, -72]];
export const LAMPS_R: V3[] = [[4.6, KERB_H, -2], [4.6, KERB_H, -22], [4.6, KERB_H, -42], [4.6, KERB_H, -62]];
export const LAMP_H = 8.0, LAMP_REACH = 1.6, LAMP_COL = '#FFB060';
// lamps that die in S14 (timeline events.lampsOut, in this order) and the one far lamp that stays on (Z stands under it)
export const LAMPS_DYING = ['L1', 'R0', 'R1', 'L2'];   // ids: L<i> = LAMPS_L[i], R<i> = LAMPS_R[i]
export const LAMP_LAST = 'L3';
export const TREES: V3[] = [[-5.4, KERB_H, 1], [-5.4, KERB_H, -20], [-5.4, KERB_H, -40], [5.6, KERB_H, -10], [5.6, KERB_H, -31], [5.6, KERB_H, 6]];
export const LADA: { p: V3; yaw: number } = { p: [3.0, 0, -33], yaw: Math.PI };   // parked at the right kerb
export const WIRE_Y = 7.4;              // trolleybus wires over the road

// the incident: the body lies on the left pavement, long axis along z. Head end at z0 = -11.9 (tucked behind the bench
// legs from S5's camera), feet at z1 = -13.7. The face is never shown.
export const BODY = { x: -7.3, z0: -11.9, z1: -13.7, y: KERB_H };
export const POOL = { x: -7.25, z: -11.75, r: 0.32 };   // small dark pool by the head end (#2A0A10, glossy, never bright red)

// vehicles at rest (S9 onward); in S8 they drive in from the far end (-z) and stop at timeline events.carsStop
export const POLICE_CAR: { p: V3; yaw: number } = { p: [-2.1, 0, -20.5], yaw: 0 };   // nose toward +z, left lane next to the kerb
export const AMBULANCE: { p: V3; yaw: number } = { p: [-2.2, 0, 3.6], yaw: 0 };       // behind the middle-frame camera; rear doors toward -z (toward the body)

// people (feet positions on the pavement; choreography may nudge them, keep them clear of bench, lamp poles, trees, body)
export const SPOTS: Record<string, V3> = {
  W:  [-5.2, KERB_H, -9.4],   // witness, mustard hoodie
  Wo: [-7.9, KERB_H, -8.3],   // woman
  O:  [-6.2, KERB_H, -16.2],  // old man
  C:  [-8.4, KERB_H, -15.4],  // caller
  P1: [-4.9, KERB_H, -14.6],  // police sergeant (after S8)
  P2: [-4.4, KERB_H, -12.9],  // police officer (after S8)
  M1: [-5.9, KERB_H, -11.0],  // medic (S22)
  M2: [-5.9, KERB_H, -14.3],  // medic (S22)
};

// the hospital corridor (S19) is built far from the street so the two sets never overlap
export const CORRIDOR = { origin: [400, 0, 0] as V3, len: 30, w: 2.6, h: 3.0 };

export const groundY = (x: number, _z: number) => (Math.abs(x) <= ROAD_HALF ? 0 : x < PAVE_L[0] || x > PAVE_R[1] ? KERB_H : KERB_H);
