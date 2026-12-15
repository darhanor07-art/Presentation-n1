import { PROBLEMS } from '../data/problems.js';
import { THEORY } from './theory.js';
import { SCENES as TRI } from './tri.js';
import { SCENES as RECT } from './rect.js';
import { SCENES as SQ } from './sq.js';
import { SCENES as CIRC } from './circ.js';

const SC = Object.assign({}, TRI, RECT, SQ, CIRC);
const ALL = [];
for (let n = 1; n <= 48; n++) {
  if (THEORY[n]) ALL.push(Object.assign({ kind: 'theory', n }, THEORY[n]));
  else if (n <= 7 || n === 48) ALL.push({ kind: 'theory', n, title: 'Слайд ' + n, build: (ctx) => { ctx.focus([0, 0, 0], 10); } });
  else {
    const k = n - 7, problem = PROBLEMS[k - 1];
    ALL.push({ kind: 'problem', n, k, problem, build: SC[k], title: 'Задача ' + k + '. ' + problem.title });
  }
}

// The title slide was removed at the teacher's request: slides are renumbered 1..47,
// so problem k is slide k + OFFSET.
export const OFFSET = 6;
export const SLIDES = ALL.slice(1).map((s, i) => Object.assign(s, { n: i + 1 }));
export const TOTAL = SLIDES.length;
