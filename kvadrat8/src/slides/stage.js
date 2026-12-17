/* Ортақ көмекшілер: уақыт-қадамдар, камера, сынып үй-жайы. */
import * as THREE from 'three';
import * as kit from '../kit/index.js';

export const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const eio = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const outC = (t) => 1 - Math.pow(1 - t, 3);
export const outB = (t) => { const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** қадам → қосылған уақыт (instant → баяғыда) */
export function stepTimes(ctx, n) {
  const st = new Array(n + 1).fill(null);
  ctx.onStep((i, instant) => { for (let k = 1; k <= i; k++) if (st[k] === null) st[k] = instant ? -100 : ctx.t; });
  return st;
}
/** ағымдағы қадам (қадам уақыттарынан) */
export const curStep = (S, t) => { let k = 0; for (let i = 1; i < S.length; i++) if (S[i] !== null && t >= S[i]) k = i; return k; };
export const chip = (ctx, text, color, kind = 'chip') => ctx.label(text, { color, kind, anchor: P3() });

/** орнықты кадр: орталық, ауқым */
export function setup(ctx, center, size, halfW, halfH) {
  ctx.focus(center, size, { halfW, halfH });
  return ctx;
}
/** сынып: орта, жарықтар; нәтиже — {floor} */
export function room(ctx, o = {}) {
  const r = kit.classroom(ctx, o);
  const R = ctx.root;
  if (o.cork !== false) { const cb = kit.corkBoard(5.2, 3.6); cb.position.set(11.5, 6.2, (o.wallZ ?? -7) + 0.2); R.add(cb); }
  if (o.board !== false) { const bd = kit.chalkBoard(15, 6.4); bd.position.set(-1.5, 6.4, (o.wallZ ?? -7) + 0.2); R.add(bd); ctx.board = bd; }
  return r;
}

/** алмастыру панелі астындағы екі парта (фон) */
export function bgDesks(ctx, spec = [[-13, -3.2, 0.3], [13, -3.6, -0.2]]) {
  spec.forEach(([x, z, r]) => { const d = kit.desk(6, 3, 2.2); d.position.set(x, 0, z); d.rotation.y = r; ctx.root.add(d); });
}
/** мысық жүретін камера: pts — мысық центрлері; период */
export function visitCam(pts, o = {}) {
  const hold = o.hold ?? 3.2, mv = o.move ?? 1.0, intro = o.intro ?? 2.5, over = o.over;
  return (t) => {
    if (t < intro) return over.clone();
    const u = (t - intro) / hold, n = pts.length, i = Math.floor(u) % n, f = u - Math.floor(u);
    const a = pts[i], b = pts[(i + 1) % n];
    const k = f > 1 - mv / hold ? eio((f - (1 - mv / hold)) / (mv / hold)) : 0;
    return a.clone().lerp(b, k);
  };
}
