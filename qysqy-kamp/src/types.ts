// THE CONTRACT of the camp deck: every module (sets, items, character, captions, segments) speaks these types. See PLAN.md.
// Units: metres, y up, the camera usually looks toward -z. Time is in FRAMES at 30 fps, counted from the start of a segment.
import type * as THREE from 'three';

export type V3 = [number, number, number];
export type V2 = [number, number];
export const FPS = 30;
export const BEAT = 16;                       // frames: 112.5 bpm. Cuts, landings and words sit on beats and half beats

// ---------------------------------------------------------------- the 3D stage
// A practical light. With `target` it is a spot (angle = half cone, radians), without it a point light. i = candela, decay 2.
// Only ONE light of a set may have shadow: true (a spot if at all possible). rim 0..4 = how strongly it edges the character.
export interface SetLight { id: string; pos: V3; col: string; i: number; target?: V3; angle?: number; pen?: number; shadow?: boolean; rim?: number }
export interface Pal {
  bg: string; hemiTop: string; hemiBot: string; hemi: number;             // the violet-blue fill
  amb: string; ambI: number; level: number;                                 // the character: ambient tint, its strength, and how bright the lead reads (1 = paint as drawn)
  expo: number; bloom: number; fog?: string; fogNear?: number; fogFar?: number;
}
export type State = Record<string, number>;
export interface SetHandle {
  root: THREE.Group;
  lights: SetLight[];                         // strongest / most important first, at most 4
  pal: Pal;
  marks: Record<string, V3>;                  // named places: where the hero stands or sits, where items are laid, where the bag goes
  mirror?: { names: string[]; y: number; k?: number };   // material names of polished floors, and the height of that plane
  update?: (s: State) => void;                // called every frame; s always has s.t (seconds since the start of the segment). A pure function of s: nothing carries over
}
export type SetBuilder = () => SetHandle;     // the default export of src/sets/<name>.ts

export interface ItemHandle { root: THREE.Group; set?: (s: State) => void }
// Real size. The item lies the way it is photographed in a flat-lay: on y = 0, centred on x and z, the side to be seen facing +y, its top edge toward -z.
export type ItemBuilder = () => ItemHandle;   // src/items/<file>.ts: export const items: Record<string, ItemBuilder>

export interface Cam { p: V3; l: V3; f: number; roll?: number; fd?: number; ap?: number; near?: number }   // f = vertical fov in degrees; fd = focus distance (default |l - p|); ap = aperture, px of blur at 1080p (default 9)
export interface Actor { id: string; spec: HeroSpec; pos: V3; s?: number; roll?: number; tilt?: number; yaw?: number; dim?: number; opacity?: number; shadow?: boolean; contact?: boolean }  // pos = the ground point between the feet; the card turns to the lens unless yaw is given
export interface Prop { id: string; item: string; pos: V3; rot?: V3; s?: number; state?: State; contact?: boolean }  // rot = Euler XYZ in radians
export interface Fx { kind: 'puff' | 'breath' | 'dust' | 'spark' | 'snowburst'; pos: V3; u: number; s?: number; seed?: number; dir?: V3 }  // u 0..1 = life
export interface FrameSpec {
  set: string; state?: State; cam: Cam;
  pal?: Partial<Pal>; lights?: Record<string, Partial<SetLight>>;          // per-frame overrides, lights by id
  actors?: Actor[]; props?: Prop[]; fx?: Fx[];
  extra?: SetLight[];                         // added lights (a phone screen), never with shadow
}
export interface SegmentMod { id: string; frame: (f: number) => FrameSpec }   // src/seg/<id>.ts default export. Pure: the same f always gives the same picture
// what the captions can ask about the picture, in 1920x1080 pixels. id = a prop id, an actor id, or a world point
export interface Proj { point: (at: string | V3) => V2 | null; box: (id: string) => { x: number; y: number; w: number; h: number } | null }

// ---------------------------------------------------------------- the hero
// Card units: 200 units = 1 m. Origin on the ground between the feet, x to the viewer's right, y UP. "L" is the viewer's left, always.
// Standing: hips y 92, shoulders y 176, head centre y 262, skull top 330, hair top about 375. Head about 152 wide, belly about 116 wide.
export const CARD = { W: 420, H: 460, OX: 210, OY: 30, UPM: 200 };   // the card in units; the origin sits OX from its left edge and OY above its bottom edge
export type FaceName = 'calm' | 'smile' | 'grin' | 'laugh' | 'joy' | 'sigh' | 'tired' | 'notbad' | 'scrunch' | 'proud' | 'focus' | 'startled' | 'sleepy' | 'yawn' | 'hopeful' | 'effort' | 'think' | 'pant';
export interface Face { name: FaceName; look?: V2; blink?: number; brow?: number; blush?: number }   // look -1..1 (x right, y up); blink 0 open .. 1 shut; brow = extra raise in units
export interface Hair { puff?: number; wind?: number; ph?: number; sweep?: number }   // puff 1 = normal volume; wind -1..1 = blown to the viewer's left..right; ph = flutter phase (radians); sweep 0..1 = fringe combed back off the forehead
export type HandShape = 'rest' | 'grip' | 'open' | 'flat' | 'thumb' | 'point' | 'fist';
export interface Arm { hand: V2; elbow?: V2; shape?: HandShape; rot?: number; front?: boolean }   // front = painted over the head (a hand in the hair). No elbow = bow outward by itself
export interface Leg { foot: V2; knee?: V2; rot?: number }                                        // foot = the ankle; rot = the foot's turn, radians
export interface Pose { hip: V2; lean: number; sq: number; head: V2; tilt: number; turn: number; armL: Arm; armR: Arm; legL: Leg; legR: Leg }
// hip = offset of the hips from standing (0, 0); lean = torso lean in radians (+ = to the viewer's right); sq = squash 0..1; head = offset of the head; tilt = head tilt in radians;
// turn -1..1 = the head and chest turned to the viewer's left..right (features slide across the face, one ear hides)
export type Outfit = 'coat' | 'hoodie' | 'tee' | 'shirt' | 'kit' | 'pyjama';
export type Feet = 'boots' | 'slippers' | 'turf' | 'sock' | 'sockTorn' | 'sockOrn' | 'bare';
export type Held = 'book' | 'dryer' | 'comb' | 'phone' | 'tablet' | 'notebook' | 'pen' | 'pillow' | 'boot' | 'ball' | 'plug';
export interface HeroSpec {
  outfit: Outfit; feetL: Feet; feetR: Feet; face: Face; pose: Pose; hair?: Hair;
  view?: 'front' | 'back';
  holdL?: { it: Held; rot?: number; s?: number }; holdR?: { it: Held; rot?: number; s?: number };   // painted in the hand
  towel?: boolean; bag?: 'messy' | 'neat';     // a towel round the neck; the teal duffel hanging from the viewer's-right shoulder
  sweat?: number; res?: number; shade?: 1 | -1;  // res = canvas pixels per unit (2 wide, 3 full figure, 4-5 close); shade = which side the baked shadow is on
}
