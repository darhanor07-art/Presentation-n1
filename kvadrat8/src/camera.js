import * as THREE from 'three';

const D2R = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;

const FREE_COND = 0.58; // доля ширины кадра справа от панели текста
const FREE_BP = 0.56;   // доля слева от панели чертежа
const OFF_COND = 0.205; // сдвиг центра проекции (в долях ширины)
const OFF_BP = -0.19;

/** Хореография камеры: старт сверху -> условие (опуститься/повернуться/приблизиться) -> чертёж (dolly-zoom). */
export class CameraRig {
  constructor(camera) {
    this.cam = camera;
    this.cfg = null;
    this.free = null; // функция (cam, t) для теории
    this._v = new THREE.Vector3(); this._b = new THREE.Vector3(); this._r = new THREE.Vector3();
    this._c = new THREE.Vector3(); this._up = new THREE.Vector3();
    this.t0 = 0.7; this.dur = 4.5;
  }

  /** getF() -> {center, size, halfW, halfH, bp:{center,halfW,halfH}} (живой объект: сцена может менять поля по ходу);
   *  plane: 'H' | {normal,up}; view: {endPolar, turn, endDist} (градусы) */
  setup(getF, plane, view = {}) {
    const isH = plane === 'H' || !plane;
    const n = isH ? new THREE.Vector3(0, 1, 0) : plane.normal.clone().normalize();
    const b = isH ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(n.x, 0, n.z).normalize();
    this.getF = getF;
    this.view = view;
    this.cfg = {
      isH, n, b, endPolar: (view.endPolar ?? (isH ? 54 : 76)) * D2R, turn: (view.turn ?? 26) * D2R,
      bpPolar: isH ? 0 : 90 * D2R,
    };
    const size = getF().size;
    this.cam.near = size * 0.08;
    this.cam.far = size * 140;
    this.cam.updateProjectionMatrix();
    this._derive();
  }

  _derive() {
    const c = this.cfg, f = this.getF(), view = this.view;
    const size = f.size, hw = f.halfW ?? size, hh = f.halfH ?? size;
    const { isH, endPolar, turn } = c;
    let hwE, hhE;
    if (isH) {
      hwE = hw * Math.cos(turn) + hh * Math.sin(turn);
      hhE = (hh * Math.cos(turn) + hw * Math.sin(turn)) * Math.cos(endPolar) + 0.14 * size;
    } else {
      hwE = hw * Math.cos(turn) + 0.15 * size;
      hhE = hh * Math.sin(endPolar) + 0.12 * size;
    }
    hwE *= 1.1; hhE *= 1.04;
    const hfEnd = Math.max(hhE / 0.97, hwE / (0.92 * FREE_COND * 16 / 9)) * (view.endDist ?? 1);
    const bpf = f.bp || {};
    const bhw = bpf.halfW ?? hw, bhh = bpf.halfH ?? hh;
    c.kEnd = hfEnd; c.kStart = hfEnd / 0.72;
    c.kBp = Math.max(bhh * 1.2 / 0.84, bhw * 1.32 / (0.82 * FREE_BP * 16 / 9));
    c.center = f.center; c.bpCenter = bpf.center || f.center;
  }

  /** u — прогресс условия 0..1 (после easing), s — прогресс чертежа 0..1 (после easing), t — время для «дыхания» */
  pose(ct, s, t) {
    this._derive();
    const c = this.cfg, cam = this.cam;
    const u = easeIO(clamp((ct - this.t0) / this.dur));
    const breath = clamp((ct - this.t0 - this.dur) / 2) * (1 - s);
    const phi0 = lerp(0, c.endPolar, u) + 1.5 * D2R * Math.sin(t * 0.628) * breath;
    const th0 = lerp(0, c.turn, u) + 1.0 * D2R * Math.cos(t * 0.628) * breath;
    const k0 = lerp(c.kStart, c.kEnd, u);
    const phi = lerp(phi0, c.bpPolar, s), th = lerp(th0, 0, s);
    const k = lerp(k0, c.kBp, s);
    const fov = lerp(38, 16, s);
    const D = k / Math.tan(fov * D2R / 2);
    // центр
    const cx = c.center, bx = c.bpCenter;
    this._c.set(lerp(cx.x, bx.x, s), lerp(cx.y, bx.y, s), lerp(cx.z, bx.z, s));
    // горизонтальные направления
    const b = c.b, r = this._r.set(b.z, 0, -b.x);
    const sp = Math.sin(phi), cp = Math.cos(phi), st = Math.sin(th), ct2 = Math.cos(th);
    const hx = ct2 * b.x + st * r.x, hz = ct2 * b.z + st * r.z;
    cam.position.set(this._c.x + D * sp * hx, this._c.y + D * cp, this._c.z + D * sp * hz);
    cam.up.set(-cp * hx, sp, -cp * hz);
    cam.lookAt(this._c);
    if (cam.fov !== fov) { cam.fov = fov; }
    const off = lerp(OFF_COND, OFF_BP, s);
    cam.setViewOffset(1920, 1080, -off * 1920, 0, 1920, 1080);
    cam.updateMatrixWorld();
  }

  apply(ct, s, t) { if (this.free) this.free(this.cam, ct, t); else if (this.cfg) this.pose(ct, s, t); }
}
export const FREE = { FREE_COND, FREE_BP, OFF_COND, OFF_BP };
