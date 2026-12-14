import { placeholder } from './placeholder.js';

/* Заглушки: простая фигура. Настоящие сцены заменят эти билдеры. */
const FIG = 'circ';
export const SCENES = {};
const RANGE = { rect: [11, 20], sq: [21, 30], circ: [31, 40] }[FIG];
for (let k = RANGE[0]; k <= RANGE[1]; k++) SCENES[k] = (ctx) => placeholder(ctx, FIG);
