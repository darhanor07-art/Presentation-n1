import { PROBLEMS } from '../data/problems.js';
import { THEORY } from './theory.js';
import { SCENES as TRI } from './tri.js';
import { SCENES as RECT } from './rect.js';
import { SCENES as SQ } from './sq.js';
import { SCENES as CIRC } from './circ.js';

const SC = Object.assign({}, TRI, RECT, SQ, CIRC);
export const TOTAL = 48;
export const SLIDES = [];
for (let n = 1; n <= TOTAL; n++) {
  if (THEORY[n]) SLIDES.push(Object.assign({ kind: 'theory', n }, THEORY[n]));
  else if (n <= 7 || n === 48) SLIDES.push({ kind: 'theory', n, title: 'Слайд ' + n, build: (ctx) => { ctx.focus([0, 0, 0], 10); } });
  else {
    const k = n - 7, problem = PROBLEMS[k - 1];
    SLIDES.push({ kind: 'problem', n, k, problem, build: SC[k], title: 'Задача ' + k + '. ' + problem.title });
  }
}
