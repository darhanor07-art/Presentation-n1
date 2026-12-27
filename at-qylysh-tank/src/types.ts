// THE CONTRACT of «Ат. Қылыш. Танк.»: every module (engine, sets, people, items, scenes, captions) speaks these types. See PLAN.md.
// Units: metres, y up. Film time F = global frame 0..2171 at 30 fps (may be fractional). World time = seconds, handed over as `t`: a scene may slow it down,
// stop it or run it backwards. Every picture is a pure function of its FrameSpec: nothing carries over from frame to frame, no Math.random.
import type * as THREE from 'three';

export type V3 = [number, number, number];
export type V2 = [number, number];
export const FPS = 30;
export const W = 1080, H = 1920;             // the picture; every size given in "px" means px of a 1080 wide picture

// ---------------------------------------------------------------- light and palette
// A light. With `target` it is a spot (angle = half cone, radians), without it a point light: i = candela, decay 2. With `sun: true` it is the real sun: parallel light over the whole
// world from the direction pos - target, i = illuminance (the same unit as candela / m2), its shadow covers `sh.r` metres round the target. Only ONE light of a set has shadow: true.
// rim 0..4 = how strongly it edges people and animals.
export interface SetLight { id: string; pos: V3; col: string; i: number; target?: V3; angle?: number; pen?: number; shadow?: boolean; rim?: number; sun?: boolean;
  sh?: { near?: number; far?: number; focus?: number; size?: number; nb?: number; r?: number } }
export interface Pal {
  bg: string; hemiTop: string; hemiBot: string; hemi: number;             // the violet-blue fill
  amb: string; ambI: number; level: number;                                 // people and animals: ambient tint, its strength, how bright the lead reads (1 = paint as drawn)
  expo: number; bloom: number; fog?: string; fogNear?: number; fogFar?: number;
}
/** numbers a scene hands to a set or an item every frame. `t` = world time in seconds, always there */
export type State = Record<string, number>;

export interface Solid { name: string; min: V3; max: V3 }                    // an axis-aligned box nothing may enter (house, freight car, tree trunk), for the checks
export interface SetHandle {
  root: THREE.Group;
  lights: SetLight[];                         // at most 3 real ones, the sun first
  pal: Pal;
  marks: Record<string, V3>;                  // named places
  ground: (x: number, z: number) => number;   // height of the ground: feet, hooves, wheels and clods stand on it
  solids?: Solid[];
  mirror?: { names: string[]; y: number; k?: number };
  update?: (s: State, cam: THREE.PerspectiveCamera) => void;   // called every frame, a pure function of s (and of the lens, for things that follow it)
}
export type SetBuilder = () => SetHandle;     // the default export of src/sets/<name>.ts

export interface ItemHandle { root: THREE.Group; set?: (s: State) => void; anchors?: Record<string, THREE.Object3D> }
export type ItemBuilder = () => ItemHandle;   // src/items/<file>.ts: export const items: Record<string, ItemBuilder>. Models face +z, stand on y = 0

export interface Cam { p: V3; l: V3; f: number; roll?: number; fd?: number; ap?: number; near?: number; far?: number }   // f = VERTICAL fov in degrees; fd = focus distance (default |l - p|); ap = aperture, px of blur (default 9)

// ---------------------------------------------------------------- what stands in the picture
/** a painted person. pos = the ground point between the feet; the card turns to the lens unless yaw is given */
export interface Actor { id: string; spec: Partial<PersonSpec>; pos: V3; s?: number; roll?: number; tilt?: number; yaw?: number; dim?: number; opacity?: number; shadow?: boolean; contact?: boolean; tint?: string; gray?: number;
  front?: number;                              // metres: drawn in depth as if that much nearer the lens (same place and size on the screen)
  on?: Prop['on'] }                            // like Prop.on: pos is then relative to the anchor or the lens. For who 'hand' pos is ALWAYS the grip point (card unit (0, 200)), never the ground, and roll turns about it
/** an item. rot = Euler XYZ, radians. `on` = fixed to a beast's anchor (pos and rot are then relative to it) or to the lens ('lens': x right, y up, z toward the viewer, so things in front have negative z) */
export interface Prop { id: string; item: string; pos: V3; rot?: V3; s?: number; state?: State; contact?: boolean; on?: { beast: string; at: Anchor } | 'lens' }
export type Anchor = 'seat' | 'poll' | 'eyeL' | 'eyeR' | 'bit' | 'hand' | 'girth';

export type Clip = 'gallop' | 'walk' | 'stand';
export type Coat = 'hero' | 'bay' | 'black' | 'chestnut' | 'grey' | 'dun';
/** a living horse: baked animation in the look of the painted people. L and R are the animal's own left and right */
export interface Beast {
  id: string; clip: Clip; ph: number;         // whole strides: gallop 5.5 m, walk 1.7 m per stride; stand: breaths. Any real number
  pos: V3; yaw: number;                       // the ground point under the saddle; yaw 0 faces +z, Math.PI faces -z
  pitch?: number; roll?: number; s?: number;
  coat?: Coat;                                // 'hero' = dark bay, white blaze, white sock hind left
  tack?: 'none' | 'saddle' | 'halter';        // saddle = with bridle, reins, girth, stirrups
  neck?: number;                              // added bend: -1 muzzle at the ground (drinking, grazing) .. 0 as in the clip .. 1 head thrown up
  look?: number;                              // radians, head turned to its left (+)
  ears?: number;                              // -1 laid flat .. 0 .. 1 pricked
  blink?: number; swing?: number;             // swing: radians, empty stirrups
  mirror?: number; tremble?: number;          // 0..1, seen only close to the eye: the burning horizon and the tank reflected in it; its glint shivers
  lod?: 0 | 1;                                // 1 = light mesh for groups and distance
  rider?: Rider | null;
  dim?: number; tint?: string; gray?: number; shadow?: boolean; contact?: boolean;
}
/** the painted rider on a Beast: the stage puts the hip point of the card on the beast's `seat` and draws the near leg in front of the flank */
export interface Rider { spec: Partial<PersonSpec>; view?: View | 'auto'; s?: number; roll?: number; up?: number }   // s default 1.1; view 'auto' = by the angle to the lens
export type View = 'front' | 'back' | 'side' | 'q' | 'qb';                    // q = three-quarter front, qb = three-quarter back. Painted looking to the viewer's right; `flip` mirrors it

/** one small figure of a crowd: a cell of the atlas (src/people/crowd.ts) on an instanced card. Cells, all painted looking to the viewer's right or straight at us, `b` = from behind:
 *  man1..man9, man1b..man9b   standing riders in uniform          civ2..civ7, civ2b..civ7b   standing civilians
 *  hrs.bay|black|chestnut|grey|dun (+ 'b')   a saddled horse, front view            inf0..inf5 crouching infantry looking up, inf0s..inf5s sitting against a slope
 *  rid1.0 .. rid4.5, rid1b.0 .. rid4b.5   rider AND horse in one cell at full gallop, front / from behind, 6 phases (for far rows only; s about 1.25)
 *  cap0.0 .. cap5.7   captives walking to the right, 8 phases of one step cycle (0.6 m) */
export interface CrowdMan { cell: string; pos: V3; s?: number; up?: V3; roll?: number; yaw?: number; dim?: number; flip?: boolean; contact?: boolean; front?: number; lit?: number }   // lit 0..1: 0 = a blue silhouette, 1 (default) = as painted

// ---------------------------------------------------------------- air
/** soft painted smoke, dust and mist: billboards with their own light, drawn after everything solid at half size. Pure function of t */
export interface Smoke {
  id: string; kind: 'wall' | 'column' | 'trail' | 'burst' | 'mist' | 'cloud';
  pos: V3; size: V3;                          // wall, mist, cloud: centre of the base and extent (x, y, z); column: base and (radius, height, drift); burst: centre and (radius, height, radius); trail: see path
  n: number; puff?: number;                   // how many puffs and how big (m, radius; default by size)
  t: number; seed?: number; wind?: V3;        // m/s
  path?: V3[]; life?: number;                 // trail: the emitter's way during the last `life` seconds, newest point first
  op?: number; col?: string; lit?: number;    // opacity 0..1; paint; how much light it takes (default 1)
  holes?: { p: V3; r: number }[];             // kept clear: around a tank that comes out, around the lens
  glow?: { p: V3; r: number; col: string; i: number }[];   // light inside: a muzzle flash, headlights
}
/** small things in the air, in a box that follows the lens (`box` = half sizes around it) or stands still (`at`) */
export interface Flurry { id: string; kind: 'snow' | 'petal' | 'mote' | 'ash' | 'grass' | 'spark'; n: number; box: V3; at?: V3; t: number; wind?: V3; fall?: number; size?: number; col?: string; op?: number; seed?: number }
/** thrown earth, snow or water: solid pieces on ballistic paths that land on the ground and stay */
export interface Burst { id: string; kind: 'earth' | 'snow' | 'water' | 'kick'; pos: V3; t: number; power?: number; dir?: V3; n?: number; seed?: number }   // t = seconds since the blow; < 0 = nothing yet
/** a visible beam in dust: headlights, a shaft of light from a window or from above */
export interface Beam { id: string; p: V3; dir: V3; len: number; r0: number; r1: number; col: string; i: number; t?: number }
/** big type that stands in the world: hidden by what is in front of it, dimmed by the haze. pos = middle of the base line, h = height of a capital in metres */
export interface Sign { id: string; txt: string; pos: V3; h: number; yaw?: number; col?: string; op?: number; glow?: number; rise?: number }   // rise 0..1 = how far it has come up out of the ground line
/** the small sprites of the older films */
export interface Fx { kind: 'puff' | 'breath' | 'dust' | 'spark' | 'drops' | 'ring'; pos: V3; u: number; s?: number; seed?: number; dir?: V3; col?: string }

// ---------------------------------------------------------------- the camera as an instrument
export interface Grade { sat?: number; con?: number; lift?: V3; gamma?: V3; gain?: V3; split?: [string, string, number] }   // split = shadow colour, highlight colour, strength
export interface Look {
  blur?: number; dim?: number; tint?: [string, number]; zoom?: number; gray?: number; white?: number;     // blur in px, dim 0..1 toward black-violet, white 0..1 = a flash
  grade?: Grade; grain?: number;              // grain 0..1 (0.35 is normal)
  vig?: number; pulse?: number;               // vignette 0..1; pulse 0..1 = the edge closes in by that much (a heart beat)
  ca?: number; radial?: number; at?: V2;      // chromatic edge in px at the corner; radial (zoom) blur in px at the corner, centre `at` in 0..1 (default the middle)
  dirt?: number; drops?: number;              // dust and drops on the glass, lit by the light (0..1)
  rays?: number; flare?: number; sun?: V3;    // sun shafts, horizontal flare (0..1); sun = world point (default: the first light)
  shake?: V3;                                 // a jolt of the finished picture: dx, dy in px, turn in radians
  lids?: number;                              // 0..1: the eyelids of the first person close
}
export interface Clouds { u: number; dir: 1 | -1; a: CloudTone; b: CloudTone }
export type CloudTone = 'evening' | 'storm' | 'dusk' | 'space' | 'night' | 'dawn';

export interface FrameSpec {
  set: string; state?: State; cam: Cam;
  pal?: Partial<Pal>; lights?: Record<string, Partial<SetLight>>; extra?: SetLight[];    // extra: at most 2, never with shadow
  actors?: Actor[]; beasts?: Beast[]; props?: Prop[]; crowd?: CrowdMan[];
  smoke?: Smoke[]; flurry?: Flurry[]; bursts?: Burst[]; beams?: Beam[]; signs?: Sign[]; fx?: Fx[];
  look?: Look;
  under?: { spec: FrameSpec; k: number };     // another picture beneath: k = 1 only that one is seen, 0 = only this one
  clouds?: Clouds;
  pts?: Record<string, V3>;                   // named world points the titles of this frame hang on
}
/** src/seg/<id>.ts, default export. F = global film frame. Pure: the same F always gives the same picture */
export interface SegmentMod { id: string; from: number; to: number; frame: (F: number) => FrameSpec }
export interface Proj { point: (at: string | V3) => V2 | null; box: (id: string) => { x: number; y: number; w: number; h: number } | null }   // in 1080x1920 px

// ---------------------------------------------------------------- people
// Card units: 200 units = 1 m. Origin on the ground between the feet, x to the viewer's right, y UP. "L" is the viewer's left, always.
// Standing: hips y 92, shoulders y 176, head centre y 262, skull top 330 (a hat goes to ~372). One skeleton for everybody; a child is s 0.62, a big man 1.06.
export const CARD = { W: 420, H: 460, OX: 210, OY: 30, UPM: 200 };   // the card in units; the origin sits OX from its left edge and OY above its bottom edge
export type Who = 'hero' | 'rider' | 'civil' | 'infantry' | 'clerk' | 'captive' | 'shade' | 'hand';
// hero     the actor of the older films, kept only as a drawing reference
// rider    cavalryman of the division in winter uniform; v 0 = THE soldier with the white scarf, 1..9 = the others
// civil    winter 1941: v 0 = the soldier before the war (sheepskin, fur hat), 1 = his mother, 2 worker, 3 collective farmer, 4 clerk with glasses, 5 teacher, 6 old man, 7 tractor driver
// infantry v 0..5: field shirt or greatcoat, side cap or helmet, one bandaged; clerk = the man who hands out the weapons
// captive  the column: bare heads, no belts, coats over shoulders; shade = black shapes: v 0 the man in the peaked cap, 1 his driver, 2 a guard
// hand     close-up hands and sleeves for the lens, see `hand`. Painted five times too big (1000 units = 1 m), so a scene uses s 0.2; the grip or palm centre is card unit (0, 200)
export type FaceName = 'calm' | 'smile' | 'grin' | 'laugh' | 'joy' | 'sigh' | 'tired' | 'notbad' | 'scrunch' | 'proud' | 'focus' | 'startled' | 'sleepy' | 'yawn' | 'hopeful' | 'effort' | 'think' | 'pant'
  | 'panic' | 'angry' | 'stunned' | 'content' | 'shout' | 'wonder'
  | 'grim' | 'dread' | 'resolve' | 'sorrow' | 'cry' | 'tender' | 'shut' | 'teeth' | 'weep' | 'listen' | 'bitter';
// new: grim = set jaw; dread = sees death and does not turn away (wide eyes, still mouth); resolve = brows down, eyes ahead; sorrow; cry = the battle cry; tender = to his horse; shut = eyes closed, quiet;
// teeth = charging with bared clenched teeth; weep = smiles while the lip trembles and the eyes fill; listen = holds his breath, eyes to one side; bitter = one corner of the mouth pulled, a breath through the nose
export interface Face { name: FaceName; look?: V2; blink?: number; brow?: number; blush?: number; m?: Partial<Mimic> }   // look -1..1 (x right, y up); blink 0 open .. 1 shut; m = single muscles, they replace those of `name`
/** the muscles of a painted face, continuous numbers, rest = 0 (pu: rest = 1). A FaceName is a ready-made set; act() in src/people/act.ts moves them */
export interface Mimic {
  bi: number; bo: number; bk: number;          // brows: inner end, outer end (-1 down .. 1 up), pulled together 0..1
  lu: number; ll: number; ch: number;          // upper lid -1 shut .. 1 torn open; lower lid tense; cheek raised
  pu: number; wet: number; tear: number;       // iris and pupil 0.6 .. 1.2; water in the eye; a tear on its way down the cheek
  nw: number; nf: number; nl: number;          // nose wrinkled; nostrils flared; fold beside the mouth
  mw: number; mc: number; ms: number;          // mouth: width, corners, one-sided (-1..1)
  mo: number; mt: number; mp: number; ml: number;   // jaw drops; bared clenched teeth; lips pressed; lower lip out (+) or bitten (-)
  jw: number; cb: number; cp: number;          // jaw muscle; chin bunched; cheeks drawn in (-) or puffed (+)
  pale: number; vein: number;                  // blood gone (+) or flushed (-); vein at the temple
  jx: number; jy: number;                      // jolt of the loose skin, card units (y up)
}
export interface Hair { puff?: number; wind?: number; ph?: number; sweep?: number }   // wind -1..1 = blown to the viewer's left..right; ph = flutter phase (radians)
export type HandShape = 'rest' | 'grip' | 'open' | 'flat' | 'thumb' | 'point' | 'fist';
export interface Arm { hand: V2; elbow?: V2; shape?: HandShape; rot?: number; front?: boolean }
export interface Leg { foot: V2; knee?: V2; rot?: number }
export interface Pose { hip: V2; lean: number; sq: number; head: V2; tilt: number; turn: number; armL: Arm; armR: Arm; legL: Leg; legR: Leg }
/** how a rider sits. The hip point stays (0, 92); the painter works the legs and the rest out from these */
export interface Seat {
  sword?: 'none' | 'up' | 'shoulder' | 'forward' | 'down' | 'draw';   // what the sword arm does: up = raised overhead, shoulder = blade at the shoulder, forward = pointing ahead, down = hanging, draw 0..1 with `k`
  k?: number;                                 // progress of `draw`
  ph?: number;                                // gallop phase 0..1: body bob, flaps, scarf and coat tails follow it
  wind?: number;                              // 0 still air .. 1 full gallop
  rise?: number;                              // 0 seated .. 1 standing in the stirrups, bent forward over the neck
  lean?: number;                              // radians, forward +
  arm?: 'reins' | 'pat' | 'rope';             // the other hand
}
export type HandKind = 'reins' | 'sabre' | 'palms' | 'stroke' | 'scarf' | 'lift' | 'part' | 'give' | 'grab';
// first person and close-ups. reins = left fist on the reins; sabre = right fist round a hilt (blade up, painted open so that the 3D hilt runs through: layers back/front); palms = two open hands side by side, something is laid on them;
// stroke = open palm on a neck; scarf = two old hands tying cloth; lift = a work glove holding something up; part = a work glove parting grass; give = two hands holding something out; grab = a hand taking a rifle
export type Outfit = 'coat' | 'hoodie' | 'tee' | 'shirt' | 'kit' | 'pyjama';
export type Feet = 'boots' | 'slippers' | 'turf' | 'sock' | 'sockTorn' | 'sockOrn' | 'bare';
export type Held = 'book' | 'dryer' | 'comb' | 'phone' | 'tablet' | 'notebook' | 'pen' | 'pillow' | 'boot' | 'ball' | 'plug' | 'rifle' | 'sabre' | 'list' | 'cap';
export interface PersonSpec {
  who?: Who; v?: number;
  view?: View; flip?: boolean;                // flip = mirrored (the light side is handled by `shade`)
  layer?: 'all' | 'body' | 'leg';             // riders: 'leg' = only the leg on the viewer's side, 'body' = everything but it (the stage asks for both)
  seat?: Seat;                                // present = he sits on a horse
  hand?: HandKind; handLayer?: 'all' | 'back' | 'front'; sleeve?: 'padded' | 'sheepskin' | 'mother' | 'clerk' | 'today';
  hat?: boolean; scarf?: number;              // scarf 0..1: v 0 only: 0 = none, 1 = tied (default 1)
  grime?: number; sweat?: number;             // dust on face and cloth 0..1, sweat drops
  outfit: Outfit; feetL: Feet; feetR: Feet; face: Face; pose: Pose; hair?: Hair;
  holdL?: { it: Held; rot?: number; s?: number }; holdR?: { it: Held; rot?: number; s?: number };
  res?: number; shade?: 1 | -1;               // res = canvas pixels per unit (2 wide, 3 full figure, 4-6 close); shade = which side the baked shadow is on
  towel?: boolean; bag?: 'messy' | 'neat'; wet?: number; gear?: string; rope?: V2;
}
export type HeroSpec = PersonSpec;
