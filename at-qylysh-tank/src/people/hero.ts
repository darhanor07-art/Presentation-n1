// The hero of the camp film as a Wear: his hair (head.ts), clothes (outfits.ts) and the things he holds (held.ts).
import { foot } from './body';
import { drawHairBack, drawHead, drawHeadFromBehind } from './head';
import { drawBag, drawStrapBehind } from './held';
import { drawHoodBack, drawHoodBehind, drawLeg, drawNeckThings, drawPelvis, drawSleeve, drawTorso, drawWaist } from './outfits';
import type { Wear } from './wear';

export const HERO: Wear = {
  headBack: drawHairBack, head: drawHead, headBehind: drawHeadFromBehind,
  behind: (g, s) => { drawHoodBehind(g, s); drawStrapBehind(g, s); },
  pelvis: drawPelvis, leg: drawLeg, waist: drawWaist,
  foot: (g, s, side) => { const l = side === 'L' ? s.pose.legL : s.pose.legR; foot(g, l.foot[0], l.foot[1], l.rot ?? 0, side === 'L' ? s.feetL : s.feetR, side === 'L' ? -1 : 1, s.shade!); },
  torso: drawTorso, sleeve: drawSleeve,
  neck: (g, s) => { if (s.view !== 'back') drawNeckThings(g, s); },
  top: (g, s) => { if (s.view === 'back') { drawHoodBack(g, s); drawStrapBehind(g, s); drawBag(g, s); } },
};
