// The radio signals. Foreign ones: a dot, rings that open over the ground and a short wave train, each with its own whole number of pulses
// per loop. Ours, in gold: the station's wave running to the tower, the tower's own small oscillation, and their SUM along the great circle.
// lock 0: the two are half a wave apart, crest against trough, the sum is a thin trembling line. lock 1: crest on crest, the sum is
// their height added, and with amp it grows into a wide shining arch.
import * as THREE from 'three';
import { clock, cyc, frac, type Clock } from '../lib/loop';
import { clamp, smooth } from '../lib/geo';
import type { State, V3 } from '../types';
import { add, cross, dot, ll, mul, norm, NORTH_POLE, OURS0, OURS1, R, slerp, SOURCES, sub } from './earth_geo';
import { col, Ribbons, type RGBA } from './earth_ribbon';

const TAU = Math.PI * 2;
const SKIN = R * 1.022;                 // signals lie a little above the clouds
const ss = (a: number, b: number, x: number) => smooth(clamp((x - a) / (b - a)));
const fade = (c: RGBA, k: number): RGBA => [c[0], c[1], c[2], c[3] * k];

const north = (n: V3): V3 => norm(sub(NORTH_POLE, mul(n, dot(NORTH_POLE, n))));
/** "up" for a wave standing over the ground at n: mostly away from the planet, a little toward the north so it also reads from above */
const upAt = (n: V3): V3 => norm(add(n, mul(north(n), 0.55)));

const INK = '#140a2c';

export function signals() {
  const root = new THREE.Group();
  const halo = new Ribbons(9000, { additive: true, soft: 1, order: 3, fade: false });
  const under = new Ribbons(16000, { soft: 0.6, order: 4 });
  const lines = new Ribbons(22000, { soft: 0.45, order: 5 });
  const high = new Ribbons(6000, { soft: 0.4, order: 6, fade: false });      // ours stands over the limb: no fading there
  const highInk = new Ribbons(3000, { soft: 0.7, order: 5.5, fade: false });
  root.add(halo.mesh, under.mesh, lines.mesh, highInk.mesh, high.mesh);

  function foreign(c: Clock, i: number, born: number, others: number) {
    const s = SOURCES[i], n = ll(...s.at), bright = others * ss(0, 0.35, born);
    if (born <= 0 || bright <= 0.01) return;
    const beats = s.k * Math.max(1, Math.round(c.T / 4)), p = frac(beats * c.ph + i * 0.137);
    const rank = (s.k - 2) / 14, gap = 0.82 - 0.46 * rank, rmax = 1.55;
    const hot = col(s.col, 1, 1.7), line = col(s.col, 1, 1.15);
    for (let j = 0; (p + j) * gap < rmax; j++) {
      const r = (p + j) * gap, a = bright * (1 - r / rmax) ** 0.9 * ss(0.03, 0.22, r);
      under.ring(n, r / R, 0.22, SKIN - 0.005, col(INK, a * 0.55));
      lines.ring(n, r / R, 0.105, SKIN, fade(line, a));
    }
    // the wave train running out along the curve of the planet
    const e = north(n), east = cross(e, n), d = add(mul(e, Math.cos(s.dir)), mul(east, Math.sin(s.dir)));
    const len = 2.5, lam = 0.55 + gap * 0.6, pts: V3[] = [], win: number[] = [], up = upAt(n);
    for (let q = 0; q <= 60; q++) {
      const x = q / 60 * len, ang = (0.25 + x) / R, m = add(mul(n, Math.cos(ang)), mul(d, Math.sin(ang)));
      const w = Math.sin(Math.PI * q / 60) ** 0.6 * (1 - 0.35 * q / 60);
      pts.push(add(mul(m, SKIN + 0.06), mul(up, 0.26 * w * Math.sin(TAU * (x / lam - beats * c.ph) + i))));
      win.push(w);
    }
    halo.line(pts, q => 0.3 * win[q], q => fade(col(s.col), 0.25 * bright * win[q]));
    under.line(pts, q => 0.23, q => col(INK, 0.55 * bright * win[q]));
    lines.line(pts, q => 0.12, q => fade(hot, bright * Math.min(1, win[q] * 1.6)));
    // the dot itself, breathing on its own beat
    const beat = Math.exp(-p * 3.5);
    under.dot(n, 0.36, SKIN + 0.004, col(INK, 0.75 * bright));
    lines.dot(n, 0.24 + 0.06 * beat, SKIN + 0.008, col(s.col, bright, 1.5));
    lines.dot(n, 0.1, SKIN + 0.012, col('#ffffff', bright, 1.2));
    for (const [w, a] of [[1.0, 0.13], [0.55, 0.22]]) halo.dot(n, w * (0.8 + 0.25 * beat), SKIN + 0.02, col(s.col, a * bright * (1 + beat)), col(s.col, 0));
    // a flash the moment it wakes
    if (born < 2.6) { const u = born / 2.6; lines.ring(n, (0.2 + 1.5 * (1 - (1 - u) ** 2)) / R, 0.13, SKIN + 0.03, col(s.col, (1 - u) ** 1.3 * others, 2)); }
  }

  // ---------------------------------------------------------------- ours
  const N = 150, S0 = 0, S1 = 1.0, WAVES = 3.5;
  const at = (s: number) => norm(slerp(OURS0, OURS1, s));
  /** the baseline over the ground: an arch */
  const liftOf = (s: number, amp: number) => 1.0 + (0.3 + 0.3 * amp) * Math.sin(Math.PI * clamp(s));
  const wavePoint = (s: number, amp: number, v: number): V3 => { const n = at(s); return add(mul(n, R + liftOf(s, amp)), mul(upAt(n), v)); };

  function ours(c: Clock, st: State, g0: number, g1: number) {
    const lock = clamp(st.lock ?? 0), amp = clamp(st.amp ?? 0), others = st.others ?? 1;
    const beats = Math.max(1, Math.round(c.T * 0.75));
    const delta = Math.PI * (1 - lock) + (1 - lock) * 0.1 * cyc(c, 0.9, 0.2);
    const q = Math.max(0, Math.cos(delta / 2));                 // how well they agree: 0 against, 1 together
    const phase = (s: number) => TAU * (s * WAVES - beats * c.ph);
    // run 0: each wave still by its own end of the arc; run 1: they have run over one another
    const run = clamp(st.run ?? 1), f1 = 0.34 + 0.72 * run, s2 = 0.62 - 0.55 * run;
    const e1 = (s: number) => ss(-0.01, 0.09, s) * (1 - ss(0.94, 1.0, s)) * (1 - ss(f1 - 0.16, f1, s));
    const e2 = (s: number) => ss(s2, s2 + 0.19, s) * (1 - ss(0.94, 1.0, s));
    const both = (s: number) => Math.min(e1(s), e2(s));
    const A = 0.42;
    const one = (s: number) => A * e1(s) * Math.sin(phase(s));
    const two = (s: number) => A * e2(s) * Math.sin(phase(s) + delta);
    const ss_ = Array.from({ length: N + 1 }, (_, i) => S0 + (S1 - S0) * i / N);
    const p1 = ss_.map(s => wavePoint(s, amp, one(s))), p2 = ss_.map(s => wavePoint(s, amp, two(s))), base = ss_.map(s => wavePoint(s, amp, 0));
    const grow = 0.6 + 0.5 * amp;
    const sum = ss_.map(s => {
      const tremble = (1 - lock) * 0.05 * Math.sin(TAU * (s * 17 + Math.round(c.T * 3) * c.ph)) * e2(s);
      return wavePoint(s, amp, A * both(s) * (Math.sin(phase(s)) + Math.sin(phase(s) + delta)) * grow + tremble * ss(0, 0.3, both(s)));
    });
    const end = (s: number) => ss(0, 0.04, s) * (1 - ss(0.96, 1, s));

    // the baseline, faintly: what the waves swing about
    if (g1 > 0) high.line(base, () => 0.022, i => col('#ffd98a', 0.35 * g1 * end(ss_[i]) * (1 - 0.7 * q * amp)));

    // the two waves
    const keep = 1 - 0.55 * q * amp;
    if (g0 > 0) {
      highInk.line(p1, () => 0.27, i => col(INK, 0.6 * g0 * e1(ss_[i]) * keep));
      high.line(p1, () => 0.14, i => col('#ffa51c', g0 * e1(ss_[i]) * keep, 1.35));
    }
    if (g1 > 0) {
      highInk.line(p2, () => 0.2, i => col(INK, 0.5 * g1 * e2(ss_[i]) * keep));
      high.line(p2, () => 0.092, i => col('#fff3c8', g1 * e2(ss_[i]) * keep, 1.15));
    }
    // their sum
    if (g1 > 0) {
      const k = g1 * ss(0.05, 0.7, q);
      const env = (i: number) => ss(0, 0.6, both(ss_[i]));
      high.line(sum, () => 0.045 + 0.18 * q * (0.55 + 0.6 * amp), i => col(q > 0.5 ? '#ffc43a' : '#c9a878', g1 * env(i) * (0.55 + 0.45 * q), 1 + 0.9 * q * amp));
      high.line(sum, () => 0.06 * q * amp, i => col('#fff2c0', k * env(i), 1.9));
      for (let i = 0; i <= N; i += 3) {
        halo.puff(sum[i], 0.32 + 0.32 * amp, col('#ff9a14', 0.14 * k * (0.35 + 0.65 * amp) * env(i)));
        if (i % 9 === 0) halo.puff(sum[i], 0.8 + 0.9 * amp, col('#ff7a10', 0.06 * k * amp * env(i)));
      }
      // the shining arch: light hanging between the ground and the wave
      const foot = ss_.map(s => mul(at(s), SKIN));
      halo.sheet(foot, sum, i => col('#ff9410', 0), i => col('#ffa820', 0.75 * k * amp * env(i)));
    }
    // the station and the tower
    const blip = Math.exp(-frac(beats * c.ph) * 3);
    for (const [n, g, tower] of [[OURS0, g0, false], [OURS1, g1, true]] as [V3, number, boolean][]) {
      if (g <= 0) continue;
      const hot = col('#ffc234', g, 1.6);
      if (!tower) {
        const p = frac(beats * c.ph);
        for (let j = 0; (p + j) * 0.62 < 1.7; j++) { const r = (p + j) * 0.62, a = g * (1 - r / 1.7) * ss(0.03, 0.2, r); under.ring(n, r / R, 0.19, SKIN - 0.004, col(INK, a * 0.5)); lines.ring(n, r / R, 0.085, SKIN, fade(hot, a)); }
      } else {
        const hum = 0.3 + 0.7 * q * amp;
        lines.ring(n, (0.42 + 0.05 * blip) / R, 0.07, SKIN, col('#fff0c0', g * 0.9));
        lines.ring(n, (0.7 + 0.12 * blip) / R, 0.05, SKIN, col('#ffd060', g * 0.55 * hum, 1.3));
      }
      under.dot(n, 0.34, SKIN + 0.004, col(INK, 0.75 * g));
      lines.dot(n, 0.24, SKIN + 0.008, hot);
      lines.dot(n, 0.12, SKIN + 0.012, col('#fff6da', g, 1.5));
      for (const [w, a] of [[2.0, 0.26], [0.85, 0.5]]) halo.dot(n, w * (0.9 + 0.15 * blip), SKIN + 0.02, col('#ffa81c', a * g * (tower ? 1 + amp * q : 1)), col('#ffa81c', 0));
      // a little mast with a light on it, up to where the wave begins
      const top = wavePoint(tower ? 1 : 0, amp, 0);
      high.line([mul(n, SKIN), top], () => 0.05, i => col('#ffe3a0', g * 0.85));
      highInk.line([mul(n, SKIN), top], () => 0.12, () => col(INK, 0.5 * g));
    }
    // foreign pushes reaching the tower: a small ragged ripple that comes to nothing
    const rag = g1 * others * (st.sig ?? 0);
    if (rag > 0.02) {
      const e = north(OURS1), east = cross(e, OURS1);
      [['#4fe0ff', 0.35, 11], ['#ff5fc0', 1.6, 15], ['#72ef78', 2.75, 8]].forEach(([hex, ang, n], k) => {
        const d = add(mul(e, Math.cos(ang as number)), mul(east, Math.sin(ang as number))), pts: V3[] = [];
        const beat = (n as number) * Math.max(1, Math.round(c.T / 4));
        for (let j = 0; j <= 44; j++) {
          const u = j / 44, x = 1.85 - 1.55 * u, m = add(mul(OURS1, Math.cos(x / R)), mul(d, Math.sin(x / R)));
          const v = 0.13 * Math.sin(Math.PI * u) * (Math.sin(TAU * (x * 2.2 + beat * c.ph)) + 0.8 * u * Math.sin(TAU * (x * 5.3 - (beat + 3) * c.ph + k)));
          pts.push(add(mul(m, SKIN + 0.12), mul(upAt(OURS1), v)));
        }
        under.line(pts, () => 0.11, j => col(INK, 0.4 * rag * Math.sin(Math.PI * j / 44)));
        lines.line(pts, () => 0.05, j => col(j > 30 ? '#b9b2d6' : hex as string, rag * Math.sin(Math.PI * j / 44) * 0.85, 1.15));
      });
    }
    return { q, lock, amp };
  }

  return {
    root,
    update(s: State) {
      const c = clock(s), sig = s.sig ?? 1, others = s.others ?? 1;
      for (const r of [halo, under, lines, high, highInk]) r.begin();
      SOURCES.forEach((_, i) => foreign(c, i, sig * 16 - i, others));
      const g0 = ss(0, 0.9, sig * 16 - 14), g1 = ss(0, 0.9, sig * 16 - 15);
      const o = ours(c, s, g0, g1);
      for (const r of [halo, under, lines, high, highInk]) r.end();
      return { ...o, g: g1 };
    },
  };
}
