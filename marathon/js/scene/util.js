// Small shared helpers for the 3D scene (no THREE import: pure math).

export const GROWTH_KEYS = [
  'quran', 'kitap', 'kitap2', 'rnk', 'jawshan', 'tawhid', 'oraza',
  'tahajjud', 'duha', 'sunnah', 'qaza', 'tarawih', 'salawat', 'names99',
];

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInOut = (t) => {
  t = clamp(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Time based tween 0..1 style value, eased, restartable from the current value. */
export class Smooth {
  constructor(v = 0, dur = 1.2) {
    this.v = v;
    this.from = v;
    this.to = v;
    this.t = 1;
    this.dur = dur;
  }
  set(to, instant = false) {
    to = Number.isFinite(to) ? to : this.to;
    if (instant || this.dur <= 0.001) {
      this.v = this.from = this.to = to;
      this.t = 1;
      return true;
    }
    if (to === this.to) return false;
    this.from = this.v;
    this.to = to;
    this.t = 0;
    return true;
  }
  get active() {
    return this.t < 1;
  }
  /** returns true while still moving (or just finished) */
  update(dt) {
    if (this.t >= 1) return false;
    this.t = Math.min(1, this.t + dt / this.dur);
    const k = this.t;
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    this.v = this.from + (this.to - this.from) * e;
    if (this.t >= 1) this.v = this.to;
    return true;
  }
}

/** Critically damped follower (SmoothDamp). vel is {v:number}. */
export function smoothDamp(cur, target, vel, smoothTime, dt) {
  smoothTime = Math.max(0.0001, smoothTime);
  const omega = 2 / smoothTime;
  const x = omega * dt;
  const ex = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = cur - target;
  const temp = (vel.v + omega * change) * dt;
  vel.v = (vel.v - omega * temp) * ex;
  return target + (change + temp) * ex;
}
