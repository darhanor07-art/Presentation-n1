// The cast of «Жан сезеді», in the locked look: one body plan, costume changes only (STORY.md section 6).
// Line #160C0E and head #FCF9F4 are the painter's; every card here only sets costume, colours, head shape and the resting face.
// Hero marker: Ерлан's mustard hoodie (#E0A21E). Nobody else wears mustard; the police vest is lime, the medics teal.
// The costumes are painted by citykit.ts (hooked into draw.ts).
import { CharSpec } from './draw';

const BASE = { eyes: 'half', mouth: 'line', brow: 0, armL: 0.3, armR: 0.3, legL: 0.05, legR: -0.05, bendL: 20, bendR: 20 } as const;

// the card scale in the world (adult), and the hooded figure's (1.5 x a person)
export const SCALE = 1.18;
export const Z_SCALE = 1.75;

// ЕРЛАН: the witness, the hero. Mustard hoodie (kangaroo pocket, drawstrings, ribbed cuffs, hood down), dark-indigo jeans, white sneakers.
export const W: CharSpec = {
  ...BASE, coat: '#E0A21E', trousers: '#2B3550', accent: '#B9800F', outfit: 'hoodie', bodyShape: 'barrel',
  headShape: 'egg', headTilt: 0.03, hairStyle: 'forelock', hairCol: '#15100F',
};
// НҰРЛАН: the caller. Quilted navy puffer, jeans, black beanie.
export const C: CharSpec = {
  ...BASE, coat: '#2A3346', trousers: '#3D4F78', accent: '#101014', outfit: 'puffer', bodyShape: 'barrel',
  hat: 'beanie', hatCol: '#17161B', headShape: 'bean', headTilt: -0.04,
};
// АЙГҮЛ: the woman bystander. Long belted beige coat, a red scarf with a white rams-horn border, long dark hair, small gold earrings.
export const Wo: CharSpec = {
  ...BASE, coat: '#C9B08C', trousers: '#C9B08C', accent: '#B0303A', outfit: 'longcoat', bodyShape: 'bell',
  headShape: 'squircle', headTilt: 0.04, hairCol: '#1A1214', earrings: true, armL: 0.22, armR: 0.22,
};
// СЕРІК АТА: the old man. Grey wool overcoat, knitted scarf, flat cap, white mustache.
export const O: CharSpec = {
  ...BASE, coat: '#6E6A66', trousers: '#4B4846', accent: '#8C3B2E', outfit: 'oldcoat', bodyShape: 'barrel',
  hat: 'cap', hatCol: '#4A4440', headShape: 'egg', headTilt: -0.03, mustache: true, beard: '#F4F1EC', beardStyle: 'stache',
};
// P1, the police sergeant: dark-blue jacket under a lime high-vis vest, service cap, shoulder radio, black mustache.
export const P1: CharSpec = {
  ...BASE, coat: '#1E2A4A', trousers: '#1B2640', accent: '#C8E03A', outfit: 'police', bodyShape: 'barrel', radio: true,
  hat: 'kzcap', hatCol: '#1A2444', headShape: 'bean', headTilt: 0.03, mustache: true, beard: '#17110F', beardStyle: 'stache',
};
// P2, the police officer: as P1, no mustache, a notepad and a pen when he writes.
export const P2: CharSpec = {
  ...BASE, coat: '#1E2A4A', trousers: '#1B2640', accent: '#C8E03A', outfit: 'police', bodyShape: 'barrel',
  hat: 'kzcap', hatCol: '#1A2444', headShape: 'squircle', headTilt: -0.04,
};
// ROOKIE: the young policeman (S19 only). As P2, younger, the cap a little big (hatLift).
export const R: CharSpec = {
  ...BASE, coat: '#1E2A4A', trousers: '#1B2640', accent: '#C8E03A', outfit: 'police', bodyShape: 'barrel',
  hat: 'kzcap', hatCol: '#1A2444', headShape: 'egg', headTilt: 0.02, hatLift: 7,
};
// M1, M2: the paramedics. Teal jackets with two white reflective stripes and a red-cross patch, dark trousers.
export const M1: CharSpec = {
  ...BASE, coat: '#1F7F86', trousers: '#232A33', accent: '#E23B3B', outfit: 'medic', bodyShape: 'barrel',
  headShape: 'bean', headTilt: 0.03, hairStyle: 'curls', hairCol: '#4E3626',
};
export const M2: CharSpec = {
  ...BASE, coat: '#1F7F86', trousers: '#232A33', accent: '#E23B3B', outfit: 'medic', bodyShape: 'barrel',
  headShape: 'egg', headTilt: -0.03, hairStyle: 'forelock', hairCol: '#9A7448',
};
// ӘЗІРЕЙІЛ: the hooded figure. Tall charcoal-violet robe, a deep hood with a void for a face (no eyes, no mouth, no head painted),
// sleeves over the hands, the hem fading into the ground fog. No scythe. Use Z_SCALE for the card.
export const Z: CharSpec = {
  ...BASE, coat: '#15101C', trousers: '#15101C', accent: '#15101C', outfit: 'robe', bodyShape: 'bell',
  hat: 'zhood', hatCol: '#15101C', armL: 0.14, armR: 0.14, bendL: 10, bendR: 10, legL: 0, legR: 0,
};
// ДЕНЕ: the deceased, seen from behind in a dark coat, hands tucked, the face never shown. The choreography lays the card on the ground.
export const D: CharSpec = {
  ...BASE, coat: '#22202A', trousers: '#1C1A22', accent: '#22202A', outfit: 'oldcoat', bodyShape: 'barrel', back: true, lying: true,
  hairStyle: 'forelock', hairCol: '#15110F', headShape: 'egg', headTilt: 0.04, armL: 0.07, armR: 0.07, bendL: 5, bendR: 5,
};

// the 19 moods of ACTING.md section 2 (exact values; headRot in rad, - tips to screen-left; brow + = angry; headDY + = drops),
// plus four more for this film: calm, focused (the police and medics), fear and plead (the witness).
type F = Partial<CharSpec>;
export const MOODS: Record<string, F> = {
  smug: { eyes: 'half', mouth: 'smirk', brow: 0.25, look: 0.45, turn: 0.15, headRot: -0.16, headDY: -2 },
  proud: { eyes: 'half', mouth: 'grin', brow: -0.25, look: 0.25, turn: 0, headRot: 0.22, headDY: -4, lean: -0.04 },
  devious: { eyes: 'half', mouth: 'teeth', brow: 0.55, look: 0.1, turn: -0.05, headRot: -0.12, headDY: 5, lean: 0.12 },
  greedy: { eyes: 'dot', mouth: 'grin', brow: 0.35, look: -0.7, turn: -0.3, headRot: -0.24, headDY: 7, lean: 0.1 },
  gloat: { eyes: 'arc', mouth: 'open', brow: -0.2, look: 0, turn: 0, headRot: -0.28, headDY: -6 },
  worried: { eyes: 'dot', mouth: 'line', brow: -0.45, look: -0.85, turn: -0.3, headRot: 0.14, headDY: 4 },
  alarm: { eyes: 'ring', mouth: 'o', brow: -0.4, look: -0.8, turn: -0.25, headRot: -0.1, headDY: -4, lean: -0.05 },
  shock: { eyes: 'ring', mouth: 'open', brow: -0.7, sweat: true, look: -0.6, turn: -0.15, headRot: -0.3, headDY: -6, sq: 0.06 },
  gulp: { eyes: 'dot', mouth: 'squiggle', brow: -0.55, look: -0.8, turn: -0.25, headRot: 0.12, headDY: 6 },
  rage: { eyes: 'half', mouth: 'teeth', brow: 0.65, steam: true, headRot: -0.22, headDY: 3, sq: -0.04 },
  brave: { eyes: 'half', mouth: 'line', brow: 0.4, look: 0.3, turn: 0, headRot: -0.2, headDY: -5 },
  inlove: { eyes: 'arc', mouth: 'grin', brow: 0, blush: true, headRot: 0.26, headDY: -3, lean: 0.1 },
  defeated: { eyes: 'half', mouth: 'line', brow: -0.55, headRot: 0.26, headDY: 8, lean: 0.06 },
  tender: { eyes: 'arc', mouth: 'smile', brow: -0.15, look: -0.5, turn: -0.25, headRot: 0.2, headDY: 3 },
  beaming: { eyes: 'dot', mouth: 'grin', brow: -0.35, look: 0.35, turn: 0.15, headRot: -0.14, headDY: -3, blush: true },
  bellylaugh: { eyes: 'shut', mouth: 'open', brow: -0.3, headRot: -0.22, headDY: -5, blush: true },
  suspicion: { eyes: 'dot', mouth: 'line', brow: 0.15, look: 0.85, turn: 0.35, headRot: -0.04 },
  scowl: { eyes: 'half', mouth: 'squiggle', brow: 0.6, look: 0.8, turn: 0.3, headRot: 0.16, headDY: 5 },
  outrage: { eyes: 'ring', mouth: 'open', brow: -0.6, look: 0.6, turn: 0.2, headRot: -0.26, headDY: -6, lean: -0.08 },
  // the film's own
  calm: { eyes: 'half', mouth: 'line', brow: -0.05, headRot: 0.06 },
  focused: { eyes: 'half', mouth: 'line', brow: 0.3 },
  fear: { eyes: 'ring', mouth: 'squiggle', brow: -0.6, sweat: true, headRot: -0.12 },
  plead: { eyes: 'ring', mouth: 'open', brow: -0.7, headRot: 0.18, sweat: true },
};

// poses that need more than a face (arm angles, props); spread over a base spec
export const POSES: Record<string, F> = {
  // M2 carries the folded white sheet across both forearms (the prop spans the two mitten ends)
  carry: { armL: -0.8, armR: -0.8, bendL: 6, bendR: 6, propR: 'sheetFolded' },
  // P2 holds the notepad in the left mitten and writes with the pen in the right
  write: { armL: -0.55, armR: -0.95, bendL: 10, bendR: 12, propL: 'notepad', propR: 'pen' },
  // the right fist clenched at the side (the choreography swings armR to hit the thigh)
  fist: { fistR: true, armR: 0.18, bendR: 14 },
  // Айгүл: left hand over the mouth, elbow bowed out
  handMouth: { handMouth: true },
  // Нұрлан: the phone at the right ear
  phoneEar: { phoneEar: true, propR: 'phone' },
};

// legacy cast of the demo film (the sailor and the keeper), kept until cast.ts no longer imports them
export const SAILOR: CharSpec = {
  ...BASE, coat: '#E9B52C', trousers: '#2E3440', accent: '#26304A', outfit: 'oilskin', hat: 'souwester', hatCol: '#F0B82A',
  boots: true, headShape: 'squircle', headTilt: 0.05, bodyShape: 'barrel', mustache: true, beard: '#6A4128', beardStyle: 'stache',
};
export const KEEPER: CharSpec = {
  ...BASE, coat: '#202A46', trousers: '#202A46', accent: '#C9A23A', outfit: 'uniform', hat: 'peaked', hatCol: '#1A2036',
  boots: true, headShape: 'egg', headTilt: -0.04, bodyShape: 'bean', mustache: true, beard: '#9A9A98', beardStyle: 'stache',
};
