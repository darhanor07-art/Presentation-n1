// s01, exterior, 192 frames: one slow crane up; he runs along the lantern path, up the porch steps, and stops under the lamp on 126,
// hands on his knees; then he straightens up and looks up at the door side with a small smile.
import { along, alive, blink, faces, pathLength, poses, restT, seg, steps, track } from '../film/kit';
import { POSES, run } from '../hero/pose';
import type { Fx, Pose, SegmentMod, V3 } from '../types';

const FRAMES = 192, STOP = 126;
const S = 1.26, K = 1.15;                                   // actor scale, stride factor
const STRIDE = 80 * K * S / 200;                            // metres per step
const WAY: V3[] = [[-9, 0, 13], [-5, 0, 10.5], [-1.5, 0, 8], [1.8, 0, 5.8], [3.9, 0, 4.3], [4.4, 0, 3.44], [4.4, 0, 1.6]];
const LEN = pathLength(WAY);
const SLOW = 16;                                            // he brakes over the last frames

/** metres covered: full speed, then braking to a stop exactly on STOP */
function gone(f: number) {
  const v = LEN / (STOP - SLOW / 2);
  if (f <= STOP - SLOW) return v * Math.max(0, f);
  if (f >= STOP) return LEN;
  const x = STOP - f;
  return LEN - v * x * x / (2 * SLOW);
}
const stairY = (z: number) => z >= 3.44 ? 0 : z <= 2.25 ? 0.45 : 0.45 * Math.min(1, Math.ceil((3.44 - z) / 0.29) * 0.25);

const lookUp: Pose = { ...POSES.relaxed, head: [-2, 3], tilt: -0.08, turn: -0.3 };
const halfUp: Pose = { ...POSES.sigh, sq: 0.2, head: [0, -12], tilt: -0.02 };

const mod: SegmentMod = {
  id: 's01',
  frame(f) {
    const t = restT(f, FRAMES);
    const d = gone(f), { p } = along(WAY, d / LEN);
    const pos: V3 = [p[0], stairY(p[2]), p[2]];
    const running = run(steps(d, STRIDE), 1, K * 0.85);
    const pose = f < STOP - 3 ? running
      : poses(f, [
        { at: STOP - 3, pose: running }, { at: STOP + 5, pose: POSES.pant, hit: 8, wind: 0 },
        { at: 160, pose: halfUp, hit: 7 }, { at: 174, pose: lookUp, hit: 8 },
      ]);
    const face = faces(f, [[0, { name: 'focus', look: [0.6, 0.1] }], [STOP - 1, { name: 'pant', look: [0, -0.6] }], [156, { name: 'calm', look: [-0.3, 0.4] }], [168, { name: 'smile', look: [-0.5, 0.8] }]]);
    face.blink = blink(f, 4, [[120, 140]]);

    const fx: Fx[] = [];
    for (let b = 20; b < 190; b += 26) {
      const b0 = b >= STOP - 20 ? STOP + 6 + Math.round((b - (STOP - 20)) / 26) * 26 : b;
      const u = (f - b0) / 30;
      if (u > 0 && u < 1 && b0 < 165) {
        const bent = b0 >= STOP;
        fx.push({ kind: 'breath', pos: [pos[0] + 0.16, pos[1] + (bent ? 0.95 : 1.15) * S, pos[2] + 0.12], u, s: 2, seed: b, dir: [0.8, 0.05, 0.3] });
      }
    }

    const u = seg(f, 0, FRAMES - 1, 'io') * 0.75 + seg(f, 0, FRAMES - 1, 'out') * 0.25;
    const lerp = (a: number, b: number) => a + (b - a) * u;
    return {
      set: 'exterior',
      state: { t, all: 0.55, win1: 0.75, win2: 0.55, win3: 0.65 },
      // the last frame is solved for the layout: left wall at x 1045 of 1920, him on the porch at 1345, roof peak 60 px below the top
      cam: { p: [lerp(-6.6, -5.68), lerp(1.0, 1.81), lerp(25.2, 22.94)], l: [lerp(-3.0, -2.7), lerp(6.1, 6.64), 0], f: 41.2, fd: track(f, [[0, 14], [STOP, 22.5]]), ap: 6 },
      pal: { level: 1.15, amb: '#C4BCE8', ambI: 0.2 },
      actors: [{
        id: 'hero', pos, s: S,
        spec: { outfit: 'coat', feetL: 'boots', feetR: 'boots', bag: 'messy', sweat: f < 166 ? 1 : 0, shade: 1, pose: alive(pose, f < STOP ? 0 : Math.min(f, 176), 2), face,
          hair: { wind: -0.55 * (1 - seg(f, STOP - 6, STOP + 6)), ph: Math.min(f, STOP + 6) * 0.7 } },
      }],
      // a soft warm bounce off the porch boards so his face reads from far away
      lights: { porch: { rim: 0.7 }, windows: { rim: 0.9 } },
      extra: [
        // the lantern he runs past: warm light travelling with him, so his face never goes cold
        { id: 'lantern', pos: [pos[0] + 0.9, pos[1] + 1.7, pos[2] + 1.7], col: '#ffc88a', i: 7 },
      ],
      fx,
    };
  },
};
export default mod;
