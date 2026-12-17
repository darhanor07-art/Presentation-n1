// POSES src/cats/cat.js-тен көшірілген (cat.js three.js импорттайды — оны тартпаймыз).
const BASE = { tail: 0, bob: 0, prop: null, look: 0 };
export const POSES = {
  idle: { ...BASE, ax: [-0.74, 2.0], ay: [0.74, 2.0], tilt: 0, lean: 0, lg: 1 },
  think: { ...BASE, ax: [-0.74, 2.0], ay: [0.42, 1.2], tilt: 0.1, lean: 6, lg: 1 },
  cheer: { ...BASE, ax: [-1.3, 0.45], ay: [1.3, 0.45], tilt: 0, lean: 0, lg: 1.4 },
};
// деңгей -> бет + поза
export const LEVEL_LOOK = { pos: { face: 'happy', pose: 'cheer' }, zero: { face: 'wink', pose: 'idle' }, neg: { face: 'think', pose: 'think' } };
