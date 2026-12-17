// Who stands where, with which face, at time t (CHOREO.md). castAt MUST be a pure function of t (lookmotion samples t +- k/30).
// ACTING.md: one strong face per phrase, switched on one frame (beats()), held, with a head tilt; a mouth moves only while that
// character's speech bubble is up. LOOK_MOTION.md: dead still between actions; every action = slow wind-up, short fast move, hold.
// Ids carry the shot number, so the motion filter never blends poses across a cut.
import { CharSpec, FEET, PX } from './draw';
import { W, C, Wo, O, P1, P2, R, M1, M2, Z, D, MOODS, POSES, SCALE, Z_SCALE } from './chars';
import { T, EV, V3, shotNo, clamp, lerp, ZX, ROW, zPath, zNear, CORR_O, CORR_R, AMB_M1, SPOT_C, BODY_MID, KERB_H, SPOT, prog } from './cues';

// ground: feet on the terrain; lie: the body card laid on the ground (Scene draws a flat plane); orb: this person carries a soul orb
// (the key into events.zPass / soulReact); still: no blinks (the frozen world); fade: opacity 0..1
export type Actor = { id: string; who: string; spec: CharSpec; pos: V3; facing?: 1 | -1; roll?: number; s?: number; noShadow?: boolean; lie?: boolean; ground?: boolean; pivot?: number; still?: boolean; orb?: string; orbK?: number; fade?: number; dark?: number; role?: string };

type F = Partial<CharSpec>;
const face = (m: string, extra: F = {}): F => ({ ...MOODS[m], ...extra });
// breathing only: a 1 px rise every ~3 s, nothing else
export const life = (t: number, ph: number, k = 1): F => ({ __life: true, headDY: k * 1.0 * Math.sin(t * 2.1 + ph) } as F);
export const mix = (base: CharSpec, ...fs: F[]): CharSpec => {
  const out = { ...base } as Record<string, unknown>;
  const adds: F[] = [];
  for (const f of fs) { if ((f as Record<string, unknown>).__life) { adds.push(f); continue; } for (const [k, v] of Object.entries(f)) out[k] = v; }
  for (const f of adds) for (const [k, v] of Object.entries(f)) if (k !== '__life') out[k] = ((out[k] as number | undefined) ?? 0) + (v as number);
  return out as CharSpec;
};
// the face that is current at t: [start time, mood, extra]; each window starts exactly where the last one ends
export const beats = (t: number, list: [number, string, F?][]): F => { let cur: F = {}; for (const [a, m, x] of list) if (t >= a) cur = face(m, x ?? {}); return cur; };
export const ease = (x: number) => { const u = clamp(x); return u * u * (3 - 2 * u); };
// act(t, at, wind, hit): an eased wind-up back to -0.18 over `wind` s ending at `at`, then a fast eased-out move to 1 in `hit` s
export const act = (t: number, at: number, wind = 0.3, hit = 0.14) => t < at - wind ? 0 : t < at ? -0.18 * ease((t - (at - wind)) / wind) : -0.18 + 1.18 * (1 - (1 - clamp((t - at) / hit)) ** 3);
// a mouth that talks while its bubble is up: a new shape every 4-5 frames, a closed one between, shut on the end
const talk = (t: number, a: number, b: number, mood: string): F => {
  const m = (MOODS[mood].mouth ?? 'line') as string, f = Math.floor((t - a) * 30 + 1e-6), N = Math.floor(((b - a) * 30 - 6) / 4);
  if (t < a || f >= N * 4) return {};
  const seq = ['open', 'o', 'open', m, 'o', m];
  return { mouth: seq[Math.floor(f / 4) % seq.length] as CharSpec['mouth'] };
};
// a walk: legs scissor about 17 degrees, the arms swing a little; `on` is 0..1 how much of a stride to show
const walk = (t: number, on: number, arms = true): F => {
  const w = Math.sin(t * Math.PI * 2 * 1.9) * 0.3 * on;
  return { legL: 0.05 + w, legR: -0.05 - w, ...(arms ? { armL: 0.3 + w * 0.5, armR: 0.3 - w * 0.5 } : {}), bodyY: -1.2 * on * Math.abs(Math.cos(t * Math.PI * 2 * 1.9)) };
};

// where a card's mitten is in the world (the limb maths of draw.ts: shoulders at body x 90/166, y 220, arm 80 px; body x 128 is
// the card centre line, FEET the soles), on the card that faces the camera
export const handWorld = (a: Actor, cam: V3, side: 'L' | 'R', fwd = 0.03): V3 => {
  const sp = a.spec as unknown as { armL: number; armR: number; bodyY?: number };
  const [hx, hy] = side === 'L' ? [90 + Math.sin(-sp.armL) * 80, 220 + Math.cos(-sp.armL) * 80 + (sp.bodyY ?? 0)] : [166 + Math.sin(sp.armR) * 80, 220 + Math.cos(sp.armR) * 80 + (sp.bodyY ?? 0)];
  const yaw = Math.atan2(cam[0] - a.pos[0], cam[2] - a.pos[2]); const s = a.s ?? 1;
  const right = ((hx - 128) / PX) * s, up = ((FEET - hy) / PX) * s;
  return [a.pos[0] + Math.cos(yaw) * right + Math.sin(yaw) * fwd, a.pos[1] + up, a.pos[2] - Math.sin(yaw) * right + Math.cos(yaw) * fwd];
};

const Y = KERB_H;
const gY = (x: number) => (Math.abs(x) <= 4 ? 0 : Y);
// the medics' choreography in S22 (positions of M1 / M2 over time; shared with the cloth so the pinned corners follow the mittens)
const sm = (a: number, b: number, t: number) => ease((t - a) / (b - a));
const S22 = (t: number) => {
  const h = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
  const walkU = ease(prog(t, EV.medicsEnter, EV.medicsEnter + 1.25));         // 56.0 -> 57.25
  const stepU = ease(prog(t, EV.sheetLift, EV.sheetLift + 0.8));               // they step in as they swing the sheet up
  const backU = ease(prog(t, EV.sheetRelease + 0.5, EV.sheetSettled + 0.3));   // stand back
  const m1a: V3 = [-6.0, Y, -9.6], m1b: V3 = [-6.2, Y, -12.3], m1c: V3 = [-6.5, Y, -12.3], m1d: V3 = [-5.9, Y, -12.0];
  const m2a: V3 = [-5.6, Y, -10.4], m2b: V3 = [-5.85, Y, -14.1], m2c: V3 = [-6.0, Y, -14.1], m2d: V3 = [-5.5, Y, -14.5];
  const pos = (a: V3, b: V3, c: V3, d: V3) => h(h(h(a, b, walkU), c, stepU), d, backU);
  const raise = ease(prog(t, EV.sheetLift, 58.0));
  const drop = ease(prog(t, EV.sheetRelease, EV.sheetRelease + 0.35));
  return { walkU, stepU, raise, drop, m1: pos(m1a, m1b, m1c, m1d), m2: pos(m2a, m2b, m2c, m2d), walking: t >= EV.medicsEnter && t < EV.medicsEnter + 1.25 };
};
// the arms of M1 (left hand on the sheet's corner) and M2 (right hand): low, then up, then released
const medicArms = (t: number, who: 'M1' | 'M2'): F => {
  const s = S22(t);
  const lift = (s.raise * (1 - s.drop));
  const base = t < EV.sheetLift ? 0 : 1;
  const a = lerp(0.65, 2.15, lift) * base + (base ? 0 : 0.3);
  const rest = 0.3 * s.drop + 0.0;
  const ang = base ? lerp(a, rest, s.drop) : 0.3;
  void who; return { armL: ang, bendL: 8 };
};
export const sheetCorners = (t: number, cam: V3): [V3, V3] => {
  const s = castS22(t, cam);
  const m1 = s.find((a) => a.who === 'M1')!, m2 = s.find((a) => a.who === 'M2')!;
  return [handWorld(m1, cam, 'L', 0.02), handWorld(m2, cam, 'L', 0.02)];
};

const castS22 = (t: number, cam: V3): Actor[] => {
  const s = S22(t), out: Actor[] = [];
  const carrying = t < EV.sheetLift;
  const w1 = s.walking ? 1 : 0;
  out.push({ id: 'M1_22', who: 'M1', ground: true, s: SCALE, pos: s.m1, spec: mix(M1, face('calm', { look: 0.2 }), walk(t, w1), ...(carrying ? [] : [medicArms(t, 'M1')]), life(t, 0.7)) });
  out.push({ id: 'M2_22', who: 'M2', ground: true, s: SCALE, pos: s.m2, spec: mix(M2, beats(t, [[0, 'tender', { look: 0.2 }]]), carrying ? { ...POSES.carry } : { armL: 0.3 }, carrying ? {} : medicArms(t, 'M2'),  s.walking ? walk(t, 1, false) : {}, life(t, 1.9)) });
  void cam;
  return out;
};

// --- the cast of each shot ---
export function castAt(t: number, cam: V3): Actor[] {
  const n = shotNo(t);
  const out: Actor[] = [];
  const id = (s: string) => s + '_' + n;
  const still = t >= EV.lampsOut[0] && t < 56.0;
  const add = (who: string, base: CharSpec, pos: V3, fs: F[], o: Partial<Actor> = {}) => { out.push({ id: id(who), who, spec: mix(base, ...fs), pos, s: SCALE, ground: true, still, ...o }); };
  const soul = t >= EV.zAppears && t < 56.0;
  const orb = (k: string): Partial<Actor> => (soul ? { orb: k } : {});
  const trem = (k: number): F => ({ tremble: k, tremT: t });
  const D_: Actor = { id: id('D'), who: 'D', lie: true, ground: true, s: SCALE, noShadow: true, pos: [BODY_MID[0], BODY_MID[1], BODY_MID[2]], spec: mix(D) };
  const W_S9 = beats(t, [[0, 'fear', { look: -0.3 }]]);
  void SPOT;
  switch (n) {
    case 1: { // the hook: W, trembling hard, eyes dart once; behind him, soft, the police and the settled sheet (the flash-forward)
      add('W', W, [-4.9, Y, -9.0], [beats(t, [[0, 'fear', { look: -0.3 }], [1.6, 'fear', { look: -0.65, headRot: -0.16 }], [1.95, 'fear', { look: -0.3 }]]), trem(1), life(t, 0.3, 0.3)], { still: false });
            break;
    }
    case 2: { // W's legs (his face is below the frame): knees shiver, feet planted
      add('W', W, [-5.2, Y, -9.4], [face('fear'), trem(1)], { still: false });
      break;
    }
    case 3: break; // the building and the streak (Scene draws the streak)
    case 4: { // the middle frame wide, just before everyone freezes: neutral faces, then the body is there from the impact
      add('W', W, [-4.5, Y, -9.2], [face('calm', { look: 0.3 })]);
      add('Wo', Wo, [-6.0, Y, -9.0], [face('calm', { look: 0.3 })]);
      add('O', O, [-4.4, Y, -18.0], [face('calm')]);
      add('C', C, [-5.0, Y, -14.5], [face('calm', { look: 0.3 })]);
      if (t >= EV.impact) out.push(D_);
      break;
    }
    case 5: { // everyone just froze: the face first, the body 12 frames later
      const f0 = 8.05;
      add('Wo', Wo, [-6.0, Y, -9.0], [beats(t, [[0, 'calm'], [f0, 'shock', { look: -0.3 }]]), t >= f0 + 0.4 ? POSES.handMouth : {}, life(t, 0.5)]);
      add('O', O, [-4.4, Y, -18.0], [beats(t, [[0, 'calm'], [f0 + 0.1, 'alarm']]), life(t, 1.5)]);
      add('C', C, [-5.0, Y, -14.5], [beats(t, [[0, 'calm'], [f0 + 0.07, 'worried', { look: -0.85 }]]), life(t, 2.5)]);
      add('W', W, [-4.5, Y, -9.2], [beats(t, [[0, 'calm'], [f0, 'shock', { look: -0.4 }], [9.4, 'fear', { look: -0.5 }]]), t >= f0 + 0.4 ? { armL: 0.55, armR: 0.55 } : {}, trem(0.6), life(t, 0.3, 0.3)]);
      out.push(D_);
      break;
    }
    case 6: { // the macro: C far behind the phone, soft
      add('C', C, SPOT_C, [face('worried', { look: -0.5 }), { propR: 'none' }, life(t, 2.5)]);
      add('O', O, [-5.6, Y, -17.4], [face('alarm', { look: -0.5 })]);
      break;
    }
    case 7: { // the call: C talks with the bubble up, the phone at his ear
      add('C', C, SPOT_C, [beats(t, [[0, 'worried', { look: -0.7, headRot: 0.14 }], [14.5, 'gulp', { look: -0.6, headRot: -0.1 }], [15.5, 'worried', { look: -0.7, headRot: 0.14 }]]), POSES.phoneEar, talk(t, 13.7, 16.3, 'worried'), life(t, 2.5)]);
      break;
    }
    case 8: { // the crane: the cars roll in; P1 and P2 step out of the police car and walk two steps
      const u = (k: number) => clamp((t - 18.2) / 0.8) * k;
      const on = t >= 18.2;
      if (on) {
        add('P1', P1, [-3.55 - u(0.15), 0, -19.9 + u(1.2)], [face('calm', { look: 0.3 }), walk(t, 1)]);
        add('P2', P2, [-3.55 - u(0.1), 0, -21.6 + u(1.1)], [face('focused'), walk(t + 0.25, 1)]);
      }
      out.push(D_);
      break;
    }
    case 9: { // two-shot: P1 talks, P2 writes; W trembles soft behind them
      add('P1', P1, [-6.5, Y, -13.6], [beats(t, [[0, 'calm', { look: 0.2 }], [19.3, 'calm', { look: 0.2, headRot: 0.1 }], [21.55, 'calm', { look: 0.35, headRot: -0.06 }]]), talk(t, 19.3, 21.5, 'calm'), life(t, 0.2, 0.7)]);
      add('P2', P2, [-5.5, Y, -13.1], [beats(t, [[0, 'focused', { look: -0.5 }], [21.7, 'focused', { look: -0.6, headRot: 0.1 }]]), POSES.write,
        { armR: -0.95 + (t > 21.7 && t < 23.9 ? 0.07 * Math.sin((t - 21.7) * 11) : 0) }, talk(t, 21.7, 23.9, 'focused'), life(t, 1.1, 0.7)]);
      add('W', W, [-6.0, Y, -17.6], [W_S9, trem(0.6)], { still: false });
      out.push(D_);
      break;
    }
    case 10: { add('W', W, [-5.2, Y, -9.4], [face('fear', { look: -0.3 }), trem(1)], { still: false }); break; }
    case 11: { // W focused -> fear; the right fist hits his thigh twice
      const [h1, h2] = [EV.fist[0], EV.fist[1]];
      // armR: rest 0.18; wind-up (slow, eased) lifts it to ~1.1; the hit snaps it to the thigh in 3 frames and it holds there until the next wind-up
      const up = (a: number, b: number) => lerp(0, 1.1, ease((t - a) / (b - a)));
      const armRv = t < h1.wind ? 0.18 : t < h1.hit ? lerp(0.18, 1.1, ease((t - h1.wind) / (h1.hit - h1.wind))) : t < h1.hit + 0.1 ? lerp(1.1, 0, (t - h1.hit) / 0.1)
        : t < h2.wind ? 0 : t < h2.hit ? up(h2.wind, h2.hit) : t < h2.hit + 0.1 ? lerp(1.1, 0, (t - h2.hit) / 0.1) : t < h2.hit + 0.9 ? 0 : lerp(0, 0.18, ease((t - h2.hit - 0.9) / 0.6));
      const hitF = (a: number) => (t >= a && t < a + 0.1 ? 0.06 : 0);
      add('W', W, [-5.2, Y, -9.4], [beats(t, [[0, 'focused', { look: -0.4 }], [h1.hit + 0.05, 'fear', { look: -0.4 }]]), POSES.fist, { armR: armRv, bendR: 14, lean: hitF(h1.hit) + hitF(h2.hit) }, trem(t < h1.wind ? 0.8 : 1), life(t, 0.3, 0.3)], { still: false });
      break;
    }
    case 12: { // face CU: eyes dart to the police, then plead with the bubble up
      add('W', W, [-5.2, Y, -9.4], [beats(t, [[0, 'fear', { look: -0.3 }], [29.0, 'fear', { look: 0.8, headRot: 0.1 }], [29.2, 'plead', { look: 0.6 }]]), talk(t, 29.2, 31.3, 'plead'), trem(1), life(t, 0.3, 0.3)], { still: false });
      break;
    }
    case 13: { // over the shoulder: W big at the left, P1 (glance) and P2 behind, the body in the distance
      add('W', W, [-5.65, Y, -9.0], [beats(t, [[0, 'plead', { look: 0.6 }]]), talk(t, 31.6, 34.1, 'plead'), trem(0.6), life(t, 0.3, 0.3)], { still: false });
      add('P1', P1, [-6.3, Y, -13.8], [beats(t, [[0, 'calm', { look: 0.2 }], [32.4, 'calm', { look: -0.7, headRot: -0.08 }], [33.1, 'calm', { look: 0.2, headRot: 0.04 }]]), life(t, 0.2, 0.7)]);
      add('P2', P2, [-5.2, Y, -13.3], [face('focused', { look: -0.5 }), POSES.write, life(t, 1.1, 0.7)]);
      out.push(D_);
      break;
    }
    case 14: case 15: case 16: case 17: case 18: case 21: { // the soul world: everyone frozen on their last faces, in the row
      const zn = (k: string) => zNear(k, t);
      if (n !== 21) {
        add('Wo', Wo, ROW.Wo, [face('shock', { look: -0.3 }), POSES.handMouth, trem(0.35 * zn('Wo'))], orb('Wo'));
        add('O', O, ROW.O, [face('alarm'), trem(0.35 * zn('O'))], orb('O'));
        add('C', C, ROW.C, [face('worried', { look: -0.5 }), trem(0.35 * zn('C'))], orb('C'));
        add('W', W, ROW.W, [face(n >= 17 ? 'fear' : 'plead', { look: -0.4 }), trem(Math.min(1, (n <= 16 ? 0.8 : 0.85) + 0.2 * zn('W'))), life(t, 0.3, 0.3)], { ...orb('W'), still: false });
        add('P2', P2, ROW.P2, [face('focused', { look: -0.5 }), POSES.write], orb('P2'));
        add('P1', P1, ROW.P1, [face('calm', { look: 0.2 })], orb('P1'));
        out.push(D_);
      } else {
        add('P1', P1, ROW.P1, [face('calm', { look: 0.2 })], orb('P1b'));
      }
      if (t >= EV.zAppears && n !== 21) out.push(zActor(t, id('Z')));
      if (n === 21) out.push(zActor(t, id('Z'), 54.2));
      break;
    }
    case 19: { // the corridor: the rookie, scared, by the «РЕАНИМАЦИЯ» sign; Z glides past
      add('R', R, [CORR_R[0], 0, CORR_R[2]], [face('fear', { look: -0.4 }), trem(1), life(t, 0.9, 0.3)], { orb: 'R', still: true, ground: false });
      out.push({ id: id('Z'), who: 'Z', s: 1.4, ground: false, noShadow: true, still: true, fade: 0.85, dark: 0.12, pos: [CORR_O[0] + 0.45, 0, -11.8 + 3.0 * (t - T.zR)], spec: mix(Z, { headDX: 2.5 * Math.sin((t * Math.PI * 2) / 1.4) }) });
      break;
    }
    case 20: { // dawn: M1 beside the ambulance's open rear doors; Z passes, faint
      add('M1', M1, AMB_M1, [face('alarm', { look: -0.4, headRot: -0.06 }), trem(0.25)], { orb: 'M1', still: true, ground: false });
      out.push({ id: id('Z'), who: 'Z', s: Z_SCALE, ground: false, noShadow: true, still: true, fade: 0.6, dark: 0.6, pos: [0.55, 0, -0.9 + 2.2 * (t - T.zM1)], spec: mix(Z, { headDX: 2.5 * Math.sin((t * Math.PI * 2) / 1.4) }) });
      break;
    }
    case 22: { // the return: the middle frame; the medics lay the white sheet; W trembles at frame right; the police are calm
      add('P1', P1, [-4.7, Y, -20.5], [beats(t, [[0, 'calm', { look: 0.2 }], [57.9, 'calm', { look: -0.5, headRot: -0.06 }]]), life(t, 0.2, 0.7)]);
      add('P2', P2, [-4.2, Y, -16.0], [face('focused', { look: -0.5 }), POSES.write, life(t, 1.1, 0.7)]);
      add('W', W, [-3.1, 0, -8.4], [beats(t, [[0, 'fear', { look: -0.4 }]]), trem(0.5), life(t, 0.3, 0.3)], { still: false });
      out.push(...castS22(t, cam));
      if (t < EV.sheetSettled) out.push(D_);
      break;
    }
    case 23: { // closer: W's face, fear -> defeated at 61.8; Z far behind, walking away into the fog
      add('W', W, [-4.5, Y, -9.4], [beats(t, [[0, 'fear', { look: -0.3 }], [61.8, 'defeated', { look: -0.2 }]]), trem(0.7), life(t, 0.3, 0.3)], { orb: 'W', orbK: 0.25, still: false });
      const k = prog(t, EV.zLeave[0], EV.zLeave[1]);
      out.push({ id: id('Z'), who: 'Z', s: Z_SCALE, ground: true, noShadow: true, still: true, fade: 0.85 * (1 - ease(prog(t, 62.5, 65.0))) * 0.9 + 0.1, pos: [-2.0, 0, lerp(-40, -55, k)], spec: mix(Z, { back: true, headDX: 2.5 * Math.sin((t * Math.PI * 2) / 1.4) }) });
      break;
    }
  }
  return out;
}

// Z: appears under the last lamp at events.zAppears (fades in over 0.6 s), glides on the road side, no leg scissor, the hood sways a little
const zActor = (t: number, id: string, from?: number): Actor => {
  const fade = from !== undefined ? ease(prog(t, from, from + 0.5)) * 0.55 : ease(prog(t, EV.zAppears, EV.zAppears + 0.6));
  const z = from !== undefined ? ROW.P1[2] + (t - T.zP1b) * 1.5 : zPath(t);
  return { id, who: 'Z', s: Z_SCALE, ground: true, noShadow: true, still: true, fade, pos: [ZX, 0, z], spec: mix(Z, { headDX: 2.5 * Math.sin((t * Math.PI * 2) / 1.4) }) };
};
void gY;
