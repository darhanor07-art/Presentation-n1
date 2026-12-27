// What makes one person different from another. index.ts composes every card from these parts, far to near; the skeleton (pose.ts),
// the drawing kit (body.ts) and the face kit (face.ts) are shared by all. Everything is a pure function of the spec.
import type { PersonSpec } from '../types';
import type { G } from './body';
import type { ArmGeom } from './outfits';

export type Side = 'L' | 'R';
type Part = (g: G, s: PersonSpec) => void;
export interface Wear {
  // ---- head canvas: origin at the head centre, x right, y DOWN, already moved and tilted with the head
  headBack?: Part;            // before the body: long hair, plaits, a hood lying behind the neck (front view only)
  head: Part;                 // the whole head from the front: usually drawFace(g, s, {...style, front: hair and hat})
  headBehind: Part;           // the whole head from behind (view 'back')
  // ---- body canvas: card units, origin on the ground between the feet, x right, y UP
  behind?: Part;              // behind the body: a pack, a strap (front view)
  pelvis: Part;               // under the legs' tops
  leg: (g: G, s: PersonSpec, side: Side) => void;
  waist?: Part;               // over the tops of the legs, under the torso
  foot: (g: G, s: PersonSpec, side: Side) => void;
  torso: Part;                // both views: look at s.view
  sleeve: (g: G, s: PersonSpec, side: Side, geo: ArmGeom, root: boolean) => void;   // up to the wrist; the hand is painted by index.ts. root = false: the bare arm, without what joins it to the body
  neck?: Part;                // over arms and torso, under the head: a collar, a scarf, epaulettes, the swing's rope
  top?: Part;                 // over everything, the head too (front and back view): a musket on the shoulder, a pack seen from behind
}
