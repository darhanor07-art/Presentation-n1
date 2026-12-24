// THE CONTRACT of the resonance film: every module (sets, people, captions, segments) speaks these types. See PLAN.md.
// Units: metres, y up, the camera usually looks toward -z. Time is in FRAMES at 30 fps, counted from the start of a segment.
import type * as THREE from 'three';

export type V3 = [number, number, number];
export type V2 = [number, number];
export const FPS = 30;

// ---------------------------------------------------------------- the 3D stage
// A practical light. With `target` it is a spot (angle = half cone, radians), without it a point light. i = candela, decay 2.
// Only ONE light of a set may have shadow: true (a spot if at all possible). rim 0..4 = how strongly it edges the characters.
export interface SetLight { id: string; pos: V3; col: string; i: number; target?: V3; angle?: number; pen?: number; shadow?: boolean; rim?: number;
  sh?: { near?: number; far?: number; focus?: number; size?: number; nb?: number } }   // the shadow lamp when it stands far away: depth range (near close to the first caster!), the middle share of the cone that gets shadows, map size, normal bias in metres
export interface Pal {
  bg: string; hemiTop: string; hemiBot: string; hemi: number;             // the violet-blue fill
  amb: string; ambI: number; level: number;                                 // the characters: ambient tint, its strength, and how bright the lead reads (1 = paint as drawn)
  expo: number; bloom: number; fog?: string; fogNear?: number; fogFar?: number;
}
/** Numbers a segment hands to a set every frame. Always there: `ph` 0..1 = the place in the living loop, `T` = the loop's length in seconds
 *  (see lib/loop.ts), `t` = seconds since the start of the segment (only for one-off action, never for ambience: ambience must close its loop). */
export type State = Record<string, number>;
export interface SetHandle {
  root: THREE.Group;
  lights: SetLight[];                         // strongest / most important first, at most 3 real ones
  pal: Pal;
  marks: Record<string, V3>;                  // named places
  mirror?: { names: string[]; y: number; k?: number };   // material names of polished floors, and the height of that plane
  update?: (s: State) => void;                // called every frame. A pure function of s: nothing carries over
}
export type SetBuilder = () => SetHandle;     // the default export of src/sets/<name>.ts

export interface ItemHandle { root: THREE.Group; set?: (s: State) => void }
export type ItemBuilder = () => ItemHandle;   // src/items/<file>.ts: export const items: Record<string, ItemBuilder>

export interface Cam { p: V3; l: V3; f: number; roll?: number; fd?: number; ap?: number; near?: number; far?: number }   // f = vertical fov in degrees; fd = focus distance (default |l - p|); ap = aperture, px of blur at 1080p (default 9)
export interface Actor { id: string; spec: Partial<PersonSpec>; pos: V3; s?: number; roll?: number; tilt?: number; yaw?: number; dim?: number; opacity?: number; shadow?: boolean; contact?: boolean; tint?: string; gray?: number }  // pos = the ground point between the feet; the card turns to the lens unless yaw is given; tint/gray 0..1 = washed toward a colour
export interface Prop { id: string; item: string; pos: V3; rot?: V3; s?: number; state?: State; contact?: boolean }  // rot = Euler XYZ in radians
export interface Fx { kind: 'puff' | 'breath' | 'dust' | 'spark' | 'drops' | 'ring'; pos: V3; u: number; s?: number; seed?: number; dir?: V3; col?: string }  // u 0..1 = life
/** One small figure of a crowd: a cell of the atlas (src/people/crowd.ts) on an instanced card. pos = between the feet. up = the ground's normal (a tilting deck). */
export interface CrowdMan { cell: string; pos: V3; s?: number; up?: V3; roll?: number; yaw?: number; dim?: number; flip?: boolean; contact?: boolean; front?: number }  // front = metres: drawn in depth as if that much nearer the lens (same place and size on screen)
/** what happens to the finished 3D picture before the captions: blur in px at 1080p, dim 0..1 toward black-violet, tint = a colour and its strength, zoom 1 = none, gray 0..1, white 0..1 = a flash */
export interface Look { blur?: number; dim?: number; tint?: [string, number]; zoom?: number; gray?: number; white?: number }
/** the cloud passage painted over the picture: u 0..1 (the frame is fully covered around 0.5), dir 1 = the lens rises, -1 = it sinks; a, b = the tone it starts and ends in */
export interface Clouds { u: number; dir: 1 | -1; a: CloudTone; b: CloudTone }
export type CloudTone = 'evening' | 'storm' | 'dusk' | 'space' | 'night' | 'dawn';
export interface FrameSpec {
  set: string; state?: State; cam: Cam;
  pal?: Partial<Pal>; lights?: Record<string, Partial<SetLight>>;          // per-frame overrides, lights by id
  actors?: Actor[]; props?: Prop[]; fx?: Fx[]; crowd?: CrowdMan[];
  extra?: SetLight[];                         // added lights, never with shadow (at most 2)
  look?: Look;
  under?: { spec: FrameSpec; k: number };     // another picture beneath: k = 1 only that one is seen, 0 = only this one. This is how a slide grows out of the last picture of the slide before it
  clouds?: Clouds;
  caps?: { id: string; f: number; a: number; skip?: string[] }[];   // captions of another slide (the one before), at its frame f with opacity a, without the kinds in `skip`
  pts?: Record<string, V3>;                   // named world points the captions of this frame hang on (timeline caps: at / at0 / at1)
}
export interface SegmentMod { id: string; frame: (f: number) => FrameSpec }   // src/seg/<id>.ts default export. Pure: the same f always gives the same picture
// what the captions can ask about the picture, in 1920x1080 pixels. id = a prop id, an actor id, or a world point
export interface Proj { point: (at: string | V3) => V2 | null; box: (id: string) => { x: number; y: number; w: number; h: number } | null }

// ---------------------------------------------------------------- people
// Card units: 200 units = 1 m. Origin on the ground between the feet, x to the viewer's right, y UP. "L" is the viewer's left, always.
// Standing: hips y 92, shoulders y 176, head centre y 262, skull top 330. Head about 152 wide, body about 116 wide. One skeleton for everybody;
// a child is the same card at Actor.s 0.62, the big father at 1.06.
export const CARD = { W: 420, H: 460, OX: 210, OY: 30, UPM: 200 };   // the card in units; the origin sits OX from its left edge and OY above its bottom edge
export type Who = 'hero' | 'soldier' | 'officer' | 'survivor' | 'girl' | 'father' | 'speaker';
export type FaceName = 'calm' | 'smile' | 'grin' | 'laugh' | 'joy' | 'sigh' | 'tired' | 'notbad' | 'scrunch' | 'proud' | 'focus' | 'startled' | 'sleepy' | 'yawn' | 'hopeful' | 'effort' | 'think' | 'pant'
  | 'panic' | 'angry' | 'stunned' | 'content' | 'shout' | 'wonder';
export interface Face { name: FaceName; look?: V2; blink?: number; brow?: number; blush?: number }   // look -1..1 (x right, y up); blink 0 open .. 1 shut; brow = extra raise in units
export interface Hair { puff?: number; wind?: number; ph?: number; sweep?: number }   // puff 1 = normal volume; wind -1..1 = blown to the viewer's left..right; ph = flutter phase (radians); sweep 0..1 = the hero's fringe combed back
export type HandShape = 'rest' | 'grip' | 'open' | 'flat' | 'thumb' | 'point' | 'fist';
export interface Arm { hand: V2; elbow?: V2; shape?: HandShape; rot?: number; front?: boolean }   // front = painted over the head. No elbow = bow outward by itself
export interface Leg { foot: V2; knee?: V2; rot?: number }                                        // foot = the ankle; rot = the foot's turn, radians
export interface Pose { hip: V2; lean: number; sq: number; head: V2; tilt: number; turn: number; armL: Arm; armR: Arm; legL: Leg; legR: Leg }
// hip = offset of the hips from standing (0, 0); lean = torso lean in radians (+ = to the viewer's right); sq = squash 0..1; head = offset of the head; tilt = head tilt in radians (+ = clockwise for the viewer);
// turn -1..1 = the head and chest turned to the viewer's left..right (features slide across the face, one ear hides)
export type Outfit = 'coat' | 'hoodie' | 'tee' | 'shirt' | 'kit' | 'pyjama';                       // the hero's
export type Feet = 'boots' | 'slippers' | 'turf' | 'sock' | 'sockTorn' | 'sockOrn' | 'bare';       // the hero's
export type Held = 'book' | 'dryer' | 'comb' | 'phone' | 'tablet' | 'notebook' | 'pen' | 'pillow' | 'boot' | 'ball' | 'plug';
export interface PersonSpec {
  who?: Who;                                  // default 'hero'
  v?: number;                                 // which man of that kind (soldier 0..7: hair, moustache, whiskers)
  hat?: boolean;                              // soldier, officer: the shako on the head (default true)
  gear?: 'none' | 'musket' | 'sabre';         // soldier: the musket on the shoulder (default 'none'); officer: the drawn sabre in the raised hand
  rope?: V2;                                  // the father on the swing: the near rope runs through this point of the card (units), straight up in the card's own frame
  wet?: number;                               // 0..1: water running down (the survivor)
  outfit: Outfit; feetL: Feet; feetR: Feet; face: Face; pose: Pose; hair?: Hair;
  view?: 'front' | 'back';
  holdL?: { it: Held; rot?: number; s?: number }; holdR?: { it: Held; rot?: number; s?: number };   // painted in the hand
  towel?: boolean; bag?: 'messy' | 'neat';
  sweat?: number; res?: number; shade?: 1 | -1;  // res = canvas pixels per unit (2 wide, 3 full figure, 4-5 close); shade = which side the baked shadow is on
}
export type HeroSpec = PersonSpec;
