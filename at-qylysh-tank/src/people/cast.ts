// Who is who: the head (heads.ts) and the clothes (figure.ts) of every person in the film. Kazakh men and one woman, told apart by age, brows,
// moustache, stubble, lines, a scar, glasses, the angle of a hat and what they wear. The eye kit is the same for everybody.
import type { PersonSpec } from '../types';
import { GREY, HAIR, SALT, type Man } from './heads';
import type { Build } from './mimic';

export type CoatKind = 'padded' | 'great' | 'sheep' | 'shirt' | 'town' | 'quilt' | 'shade';
export interface Dress {
  kind: CoatKind; col: string; dark: string; light: string;
  legs: string; boots: string; belt?: string | null; buckle?: boolean;
  hem: number;                       // lower edge of the coat when standing, units from the hip (negative = below)
  tabs?: boolean; strap?: boolean; patch?: boolean; spurs?: boolean;
  roll?: boolean;                    // rolled greatcoat over the shoulder
  cape?: boolean;                    // coat hung over the shoulders
  sling?: boolean;                   // the left arm in a sling
  bracelet?: boolean; glove?: string;
}
export interface Person { head: Man; dress: Dress }

export const WARM = '#857549';       // the padded khaki of the winter issue
const padded = (col = '#8B7B4C', dark = '#584C2E', light = '#A8975F'): Dress => ({ kind: 'padded', col, dark, light, legs: '#776A45', boots: '#3D2C22', belt: '#6B4026', buckle: true, hem: -18 });
const great = (col = '#7C6E62', dark = '#50453F', light = '#9C8E7E'): Dress => ({ kind: 'great', col, dark, light, legs: '#70653F', boots: '#34261F', belt: '#5C3A24', buckle: true, hem: -54, tabs: true });
const sheep = (col = '#B78752', dark = '#80592F', light = '#D4AA74'): Dress => ({ kind: 'sheep', col, dark, light, legs: '#5B5148', boots: '#3D2C22', belt: '#6B4026', buckle: true, hem: -30 });
const cav = (d: Dress): Dress => ({ ...d, strap: true, spurs: true });

/** the riders: v 0 the soldier with the white scarf, 1..9 the others */
const RIDERS: Person[] = [
  { head: { hat: 'ushanka', brow: '#1C1113', browW: 1.28, arch: 0.55, wide: [0.96, 1.0], eye: 1.04 }, dress: cav({ ...padded(), patch: true }) },
  { head: { hat: 'ushanka', tip: -0.07, mous: 2, stubble: 0.6, lines: 0.4, wide: [1.04, 0.98], browW: 1.45 }, dress: cav(great()) },
  { head: { hat: 'ushankaDown', mous: 3, wide: [0.94, 1.02], browW: 0.9, arch: 1.3, eye: 1.08 }, dress: cav(sheep()) },
  { head: { hat: 'ushanka', tip: 0.1, grey: true, stubble: 1, lines: 1, mous: 2, wide: [1.0, 0.98], browW: 1.4, eye: 0.92 }, dress: cav(great('#766A60', '#4B423D', '#968878')) },
  { head: { hat: 'ushanka', scar: true, stubble: 0.5, wide: [1.05, 0.97], browW: 1.55, arch: 0.3, eye: 0.95 }, dress: cav(padded('#7E7248', '#50462B', '#998B59')) },
  { head: { hat: 'ushanka', glasses: true, wide: [0.95, 1.01], browW: 0.95, arch: 1.1 }, dress: cav(great('#847565', '#564B42', '#A49482')) },
  { head: { hat: 'ushanka', tip: -0.13, mous: 1, wide: [1.01, 1], browW: 1.2, arch: 1.4 }, dress: cav(sheep('#A8763F', '#724C27', '#C69A62')) },
  { head: { hat: 'ushankaDown', tip: 0.05, mous: 1, stubble: 0.8, lines: 0.5, wide: [1.03, 1.01], browW: 1.3 }, dress: cav(padded('#857548', '#554930', '#A19060')) },
  { head: { hat: 'ushanka', tip: 0.05, wide: [0.97, 1.03], browW: 1.1, arch: 0.8, scar: false }, dress: cav(great('#746A64', '#494240', '#928880')) },
  { head: { hat: 'ushanka', tip: -0.04, mous: 2, grey: false, hair: SALT, lines: 0.7, stubble: 0.4, wide: [1.02, 0.99], browW: 1.5 }, dress: cav(padded('#928150', '#5E5131', '#AE9C64')) },
];
/** winter 1941 */
const CIVIL: Person[] = [
  { head: { ...RIDERS[0].head, hat: 'tymaq' }, dress: { ...sheep(), belt: '#8E3B32', buckle: false, hem: -40 } },
  { head: { hat: 'kimeshek', woman: true, browW: 0.8, brow: '#3A2A30', arch: 1.4, wide: [0.96, 0.98] }, dress: { kind: 'quilt', col: '#454366', dark: '#2A2844', light: '#66638C', legs: '#332F48', boots: '#34261F', belt: null, hem: -74, bracelet: true } },
  { head: { hat: 'cap', mous: 1, stubble: 0.5, wide: [1.03, 0.99], browW: 1.3 }, dress: { ...padded('#4E5874', '#333A52', '#6D7896'), legs: '#3E3A44' } },
  { head: { hat: 'takiya', mous: 2, lines: 0.6, stubble: 0.3, wide: [1.05, 0.98], browW: 1.45 }, dress: { ...sheep('#8A6440', '#5C4128', '#A88258'), belt: '#2F5560', buckle: false, hem: -42, legs: '#4C443C' } },
  { head: { hat: 'none', glasses: true, wide: [0.94, 1.02], browW: 0.95 }, dress: { kind: 'town', col: '#4C4650', dark: '#2E2A34', light: '#6E6874', legs: '#3A3640', boots: '#241C1E', belt: null, hem: -46 } },
  { head: { hat: 'brim', mous: 1, lines: 0.3, wide: [0.98, 1.01] }, dress: { kind: 'town', col: '#6E5A48', dark: '#48382C', light: '#8E7862', legs: '#3F3834', boots: '#241C1E', belt: null, hem: -38 } },
  { head: { hat: 'takiya', beard: true, grey: true, lines: 1, hair: GREY, brow: '#B9B4BE', browW: 1.6, eye: 0.88, wide: [1.0, 0.99] }, dress: { kind: 'quilt', col: '#5B4438', dark: '#3A2A24', light: '#7E6252', legs: '#3A332E', boots: '#34261F', belt: '#8E3B32', hem: -52 } },
  { head: { hat: 'capGoggles', stubble: 0.5, wide: [1.02, 1], browW: 1.25, scar: false }, dress: { ...padded('#3F5A60', '#283C42', '#587880'), legs: '#3A3836' } },
];
const inf = (d: Dress): Dress => ({ ...d, strap: false, spurs: false });
const shirt: Dress = { kind: 'shirt', col: '#90844F', dark: '#5E5533', light: '#ABA069', legs: '#7E7346', boots: '#3D2C22', belt: '#6B4026', buckle: true, hem: -16, tabs: true };
const INFANTRY: Person[] = [
  { head: { hat: 'pilotka', wide: [0.96, 1], browW: 1.1, mous: 3 }, dress: inf(shirt) },
  { head: { hat: 'helmet', stubble: 0.7, mous: 1, wide: [1.04, 0.98], browW: 1.4 }, dress: inf({ ...shirt, roll: true }) },
  { head: { hat: 'none', bandage: true, stubble: 0.5, lines: 0.3, wide: [1.0, 1], browW: 1.2 }, dress: inf(great()) },
  { head: { hat: 'pilotka', tip: 0.1, lines: 0.8, mous: 2, grey: true, stubble: 0.8, wide: [1.02, 0.99] }, dress: inf({ ...shirt, sling: true, col: '#877A49' }) },
  { head: { hat: 'helmet', scar: true, wide: [0.98, 1.01], browW: 1.5 }, dress: inf(shirt) },
  { head: { hat: 'pilotka', tip: -0.1, glasses: false, wide: [0.94, 1.02], browW: 0.95, arch: 1.3, eye: 1.06 }, dress: inf({ ...shirt, roll: true, col: '#968A55' }) },
];
const CLERK: Person = { head: { hat: 'pilotka', hair: GREY, grey: true, mous: 2, stubble: 0.7, lines: 1, glasses: true, eye: 0.9, wide: [1.05, 0.98] }, dress: inf(great('#6F665E', '#47403C', '#8E847A')) };
const bare = (col: string, dark: string, light: string, o: Partial<Dress> = {}): Dress => ({ ...shirt, col, dark, light, belt: null, buckle: false, tabs: false, hem: -26, legs: '#6E6444', ...o });
const CAPTIVES: Person[] = [
  { head: { hat: 'none', stubble: 0.7, wide: [1.0, 1] }, dress: bare('#877B4C', '#574F32', '#A19662', { cape: true }) },
  { head: { hat: 'none', bandage: true, mous: 1, stubble: 0.5, wide: [1.04, 0.98] }, dress: bare('#7C6E62', '#50453F', '#9C8E7E', { hem: -50 }) },
  { head: { hat: 'none', hair: SALT, lines: 0.8, stubble: 1, grey: true, mous: 2 }, dress: bare('#837548', '#544A2E', '#9E905E', { cape: true }) },
  { head: { hat: 'none', scar: true, wide: [0.95, 1.02], browW: 1.4 }, dress: bare('#90844F', '#5E5533', '#ABA069', { sling: true }) },
  { head: { hat: 'none', mous: 3, wide: [0.94, 1.01], eye: 1.05 }, dress: bare('#776A45', '#4C4330', '#948660') },
  { head: { hat: 'none', bandage: true, lines: 0.4, stubble: 0.6, wide: [1.03, 1] }, dress: bare('#736860', '#48403C', '#90847A', { cape: true, hem: -50 }) },
];
const shadeDress: Dress = { kind: 'shade', col: '#2A2334', dark: '#423A56', light: '#564C6C', legs: '#211B29', boots: '#17121D', belt: '#1A1521', hem: -54, glove: '#17121D' };
const SHADES: Person[] = [
  { head: { hat: 'peaked', dim: true, wide: [0.96, 1] }, dress: shadeDress },
  { head: { hat: 'capGoggles', dim: true }, dress: { ...shadeDress, hem: -22 } },
  { head: { hat: 'helmet', dim: true, wide: [1.03, 0.99] }, dress: { ...shadeDress, hem: -40 } },
];
export const DARK_HAIR = HAIR;

// every man his own build and temperament: told apart as a black outline and in close-up
const S = ['#F9E6D2', '#F6DFC6', '#F2D7BA', '#EFD0B0', '#ECCAA6', '#E9C39C'];
const own = (list: Person[], builds: Build[]) => list.forEach((p, i) => { p.head.build = builds[i]; });
own(RIDERS, [
  { jaw: 'cleft', bones: 0.2 },
  { nose: 'broad', eyes: 'hooded', jaw: 'square', skin: S[3], lips: 1.2, ears: 1.1, add: { lu: -0.14, mp: 0.15 } },
  { nose: 'short', eyes: 'round', jaw: 'pointed', brows: 'thin', lips: 1.25, skin: S[0], red: 0.5, freckles: true, ears: 1.18, gain: 1.18, add: { cb: 0.08 } },
  { nose: 'long', eyes: 'narrow', jaw: 'long', brows: 'bushy', skin: S[4], bones: 0.8, lips: 0.75, gain: 0.82, add: { lu: -0.1, cp: -0.25 } },
  { nose: 'bump', jaw: 'square', brows: 'gap', skin: S[2], bones: 0.6, add: { ms: -0.3 }, asym: 0.25 },
  { nose: 'straight', eyes: 'round', jaw: 'round', skin: S[1], red: 0.35, lips: 1.05 },
  { nose: 'round', eyes: 'wide', jaw: 'double', skin: S[2], red: 0.25, lips: 1.3, ears: 0.9, add: { ch: 0.18 } },
  { nose: 'broad', eyes: 'narrow', jaw: 'round', brows: 'joined', skin: S[4], bones: 0.5, add: { bi: -0.18, lu: -0.08 } },
  { nose: 'hawk', eyes: 'wide', jaw: 'pointed', skin: S[5], bones: 1, lips: 0.85, peel: true, add: { cp: -0.6, lu: 0.1 } },
  { nose: 'hawk', eyes: 'hooded', jaw: 'square', brows: 'bushy', skin: S[5], bones: 0.7, lips: 0.7, add: { jw: 0.28, mp: 0.15 } },
]);
CIVIL[0].head.build = RIDERS[0].head.build;
own(CIVIL.slice(1), [
  { nose: 'straight', eyes: 'hooded', jaw: 'round', brows: 'thin', skin: S[1], bones: 0.4 },
  { nose: 'broad', jaw: 'square', skin: S[3] }, { nose: 'round', jaw: 'double', skin: S[4], brows: 'bushy' }, { nose: 'long', jaw: 'long', eyes: 'narrow' },
  { nose: 'bump', jaw: 'round', skin: S[2] }, { nose: 'hawk', jaw: 'long', eyes: 'narrow', skin: S[4], bones: 0.9, lips: 0.75, gain: 0.85 }, { nose: 'short', jaw: 'square', skin: S[5], red: 0.3 },
]);
own(INFANTRY, [
  { nose: 'long', jaw: 'pointed', skin: S[1], ears: 1.15 }, { nose: 'broad', jaw: 'square', brows: 'bushy', skin: S[4] }, { nose: 'straight', eyes: 'narrow', jaw: 'long', skin: S[2], bones: 0.7 },
  { nose: 'round', eyes: 'hooded', jaw: 'round', skin: S[3], gain: 0.85 }, { nose: 'bump', jaw: 'square', brows: 'gap', skin: S[5], asym: 0.2 }, { nose: 'short', eyes: 'round', jaw: 'round', skin: S[0], freckles: true, red: 0.45, lips: 1.2, gain: 1.15 },
]);
own(CAPTIVES, [
  { nose: 'bump', jaw: 'square', skin: S[3], add: { cp: -0.4 } }, { nose: 'broad', jaw: 'round', skin: S[4] }, { nose: 'long', eyes: 'hooded', jaw: 'long', skin: S[2], add: { cp: -0.5 } },
  { nose: 'hawk', jaw: 'pointed', brows: 'bushy', skin: S[5], bones: 0.8 }, { nose: 'short', eyes: 'round', jaw: 'round', skin: S[0], ears: 1.15 }, { nose: 'straight', eyes: 'narrow', jaw: 'cleft', skin: S[1] },
]);
// v 6: rider 1 again, the hero's friend, taken: the same face and greatcoat, no belt, no straps, a bandage
CAPTIVES.push({ head: { ...RIDERS[1].head, hat: 'none', bandage: true, high: true, stubble: 1, build: { ...RIDERS[1].head.build, add: { lu: -0.04, mp: 0.1 } } }, dress: bare('#7C6E62', '#50453F', '#9C8E7E', { hem: -54, tabs: true, legs: RIDERS[1].dress.legs }) });
CLERK.head.build = { nose: 'round', eyes: 'hooded', jaw: 'double', skin: S[2], add: { lu: -0.15 } };

const at = (list: Person[], v: number) => list[((Math.round(v) % list.length) + list.length) % list.length];
export function personOf(s: PersonSpec): Person {
  const v = s.v ?? 0;
  switch (s.who) {
    case 'civil': return at(CIVIL, v);
    case 'infantry': return at(INFANTRY, v);
    case 'clerk': return CLERK;
    case 'captive': return at(CAPTIVES, v);
    case 'shade': return at(SHADES, v);
    default: return at(RIDERS, v);
  }
}
/** the white scarf is the soldier's alone: rider 0 and civil 0 */
export const hasScarf = (s: PersonSpec) => (s.who === 'rider' || s.who === 'civil') && (s.v ?? 0) === 0 && (s.scarf ?? 1) > 0.02;
