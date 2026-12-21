// Scroll-driven camera rig: Hermite/Catmull-Rom keyframes by scroll s, critically damped, portrait fit,
// pointer parallax, focus(partId).
import * as THREE from 'three';
import { clamp, smoothDamp, smoothstep } from './util.js';

// pos / target in metres (three.js space). `w` = half width and `h` = half height that must stay in frame at the target.
export const KEYFRAMES = [
  { s: 0.0, pos: [4.2, 8.2, 14.5], target: [0.0, 9.9, 0.0], fov: 40, w: 5.4, h: 4.2 }, // hero: crown against the night sky
  { s: 0.17, pos: [4.6, 8.9, 10.8], target: [0.2, 9.3, 0.0], fov: 40, w: 5.8, h: 4.6 }, // crown detail
  { s: 0.38, pos: [7.0, 5.8, 19.5], target: [0.0, 6.2, 0.0], fov: 40, w: 4.4, h: 7.0 }, // whole trunk
  { s: 0.58, pos: [8.0, -1.2, 37.5], target: [0.0, 2.6, 0.0], fov: 40, w: 7.1, h: 13.0 }, // full view crown to roots
  { s: 0.8, pos: [0.8, -2.2, 15.5], target: [0.0, -2.5, 0.0], fov: 40, w: 9.0, h: 3.8 }, // lateral roots
  { s: 1.0, pos: [0.0, -3.6, 13.0], target: [0.0, -4.9, 0.0], fov: 40, w: 4.5, h: 3.6 }, // deep taproot + water
];

const FOCUS = {
  taproot: { off: [0.25, 0.1, 1], dist: 7.5, w: 3.2, h: 3.5 },
  laterals: { off: [0.1, 0.05, 1], dist: 11, w: 8, h: 3 },
  fronds: { off: [0.45, 0.15, 1], dist: 8, w: 3.4, h: 3.2 },
  dry: { off: [0.4, -0.05, 1], dist: 8, w: 3.4, h: 3.2 },
  armor: { off: [0.4, 0.05, 1], dist: 8.5, w: 2.2, h: 3.6 },
  flowers: { off: [0.45, 0.1, 1], dist: 6, w: 2.2, h: 2.2 },
  dates: { off: [0.5, -0.05, 1], dist: 8.5, w: 3.2, h: 3.0 },
  sky: { off: [0.0, 0.0, 1], dist: 12, w: 8, h: 6 },
};

const MAX_YAW = THREE.MathUtils.degToRad(40);
const SWAY_YAW = THREE.MathUtils.degToRad(25);
const SWAY_PERIOD = 20; // s
const SWAY_IDLE = 3000; // ms without input before the turntable starts
/** view 0 = crown close-up (s .17), .5 = full view (s .58), 1 = deep roots + water (s 1) */
export const viewToS = (v) => (v <= 0.5 ? 0.17 + (v / 0.5) * 0.41 : 0.58 + ((v - 0.5) / 0.5) * 0.42);
const sToView = (s) => (s <= 0.58 ? clamp(((s - 0.17) / 0.41) * 0.5) : clamp(0.5 + ((s - 0.58) / 0.42) * 0.5));

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

export class CameraRig {
  constructor(camera, opts = {}) {
    this.camera = camera;
    this.reduced = !!opts.reducedMotion;
    this.fine = typeof matchMedia === 'function' ? matchMedia('(pointer: fine)').matches : false;
    this.getAnchor = opts.getAnchor || (() => new THREE.Vector3());
    this.keys = KEYFRAMES.map((k) => ({ s: k.s, pos: v3(k.pos), target: v3(k.target), fov: k.fov, w: k.w, h: k.h }));
    this.view = 0.5;
    this.s = viewToS(0.5); // requested spline parameter
    this.sSmooth = this.s;
    this.yaw = 0; // user yaw (rad), within +-MAX_YAW
    this.yawSmooth = 0;
    this.yawVel = { v: 0 };
    this.sway = 0; // current turntable yaw (rad)
    this.swayAmt = 0;
    this.swayVel = { v: 0 };
    this.swayT = 0;
    this.dragging = false;
    this.lastInput = -1e9;
    this.sVel = { v: 0 };
    this.focusPart = null;
    this.focusBlend = 0;
    this.focusVel = { v: 0 };
    this.focusPose = null;
    this.aspect = 1.6;
    this.W = 1280;
    this.H = 800;
    this.left = 0;
    this._vo = '';
    this.pointer = new THREE.Vector2();
    this.pointerS = new THREE.Vector2();
    this.pVelX = { v: 0 };
    this.pVelY = { v: 0 };
    this._pos = new THREE.Vector3();
    this._tgt = new THREE.Vector3();
    this._fov = 40;
    this.moving = true;
    this.pose = { pos: new THREE.Vector3(), target: new THREE.Vector3(), fov: 40 };
    this.smoothTime = 0.35;
    this.evalSpline(this.s, this.pose);
    this.fit(this.pose);
    this.apply(this.pose);
    this._onPointer = (e) => {
      if (!this.fine || this.reduced || e.pointerType === 'touch') return;
      this.pointer.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
      this.moving = true;
    };
    if (typeof addEventListener === 'function') addEventListener('pointermove', this._onPointer, { passive: true });
  }

  dispose() {
    removeEventListener('pointermove', this._onPointer);
  }

  /** viewport size in CSS px; the usable (not covered) width is W - left */
  setSize(W, H) {
    this.W = W; this.H = H;
    this.aspect = Math.max(0.1, (W - this.left) / H);
    this.moving = true;
  }

  /** `left` = CSS px covered by UI on the left: the subject is centred in [left, W]. */
  setFrame(left) {
    this.left = Math.max(0, Math.min(left || 0, this.W * 0.8));
    this.aspect = Math.max(0.1, (this.W - this.left) / this.H);
    this.moving = true;
  }

  applyViewOffset(s) {
    const cam = this.camera;
    const W = this.W, H = this.H;
    let ox = -this.left / 2;
    const oy = 0;
    const key = ox.toFixed(1) + ',' + oy.toFixed(1) + ',' + W + ',' + H;
    if (key === this._vo) return;
    this._vo = key;
    if (ox === 0 && oy === 0) cam.clearViewOffset();
    else cam.setViewOffset(W, H, ox, oy, W, H);
    cam.updateProjectionMatrix();
  }

  setScroll(s) {
    s = clamp(s);
    if (Math.abs(s - this.s) > 0.002 && this.focusPart) this.focus(null);
    this.s = s;
    this.view = sToView(s);
    this.moving = true;
  }

  /** v in [0,1]: 0 crown close-up, .5 full view, 1 deep roots. Does not touch focus. */
  setView(v) {
    this.view = clamp(Number(v) || 0);
    this.s = viewToS(this.view);
    this.moving = true;
  }

  setYaw(rad) {
    this.yaw = clamp(Number(rad) || 0, -MAX_YAW, MAX_YAW);
    this.moving = true;
  }

  /** gesture activity: pauses the turntable for SWAY_IDLE ms */
  touch() {
    this.lastInput = performance.now();
    this.moving = true;
  }

  focus(part) {
    if (!part || !FOCUS[part]) {
      this.focusPart = null;
      this.moving = true;
      return;
    }
    const f = FOCUS[part];
    const a = this.getAnchor(part, new THREE.Vector3());
    const off = v3(f.off).normalize();
    const pose = { pos: a.clone().addScaledVector(off, f.dist), target: a.clone(), fov: 40, w: f.w, h: f.h };
    if (part === 'sky') {
      pose.target.set(-8, 35, -120);
      pose.pos.set(4, 6, 14);
    }
    if (part === 'taproot') { pose.target.set(a.x * 0.5, (a.y - 0.5) / 2 - 0.4, 0); pose.pos.copy(pose.target).addScaledVector(off, 10.5); pose.h = 4.2; }
    this.focusPose = pose;
    this.focusPart = part;
    this.moving = true;
  }

  /** Hermite spline with finite-difference tangents (non uniform key spacing). */
  evalSpline(s, out) {
    const K = this.keys;
    let i = 0;
    while (i < K.length - 2 && s > K[i + 1].s) i++;
    const a = K[i], b = K[i + 1];
    const p0 = K[Math.max(0, i - 1)], p3 = K[Math.min(K.length - 1, i + 2)];
    const h = b.s - a.s;
    const t = clamp((s - a.s) / h);
    const t2 = t * t, t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
    const tan = (prev, cur, next, getter, tmp) => {
      const sPrev = prev === cur ? cur.s - 1e-3 : prev.s, sNext = next === cur ? cur.s + 1e-3 : next.s;
      return tmp.copy(getter(next)).sub(getter(prev)).multiplyScalar(1 / (sNext - sPrev));
    };
    const m0 = new THREE.Vector3(), m1 = new THREE.Vector3();
    const evalV = (getter, res) => {
      tan(p0, a, b, getter, m0);
      tan(a, b, p3, getter, m1);
      res.copy(getter(a)).multiplyScalar(h00)
        .addScaledVector(m0, h10 * h)
        .addScaledVector(getter(b), h01)
        .addScaledVector(m1, h11 * h);
    };
    evalV((k) => k.pos, out.pos);
    evalV((k) => k.target, out.target);
    const f = (k) => new THREE.Vector3(k.fov, k.w, k.h);
    const fv = new THREE.Vector3();
    evalV(f, fv);
    out.fov = fv.x;
    out.w = fv.y;
    out.h = fv.z;
    return out;
  }

  /** pull back / widen so that the half extents (w,h) stay inside the frustum, any aspect. */
  fit(pose) {
    const aspect = this.aspect;
    const vf = THREE.MathUtils.degToRad(pose.fov);
    const th = Math.tan(vf / 2);
    const dir = pose.pos.clone().sub(pose.target);
    const d = dir.length();
    const need = Math.max((pose.w || 0) / (th * aspect), (pose.h || 0) / th) * 1.04;
    if (d < need) pose.pos.copy(pose.target).addScaledVector(dir.normalize(), need);
    return pose;
  }

  apply(pose) {
    this.camera.position.copy(pose.pos);
    this.camera.lookAt(pose.target);
    if (this.camera.fov !== pose.fov) {
      this.camera.fov = pose.fov;
      this.camera.updateProjectionMatrix();
    }
  }

  update(dt) {
    dt = Math.min(dt, 0.1);
    const reduced = this.reduced;
    this.sSmooth = reduced ? this.s : smoothDamp(this.sSmooth, this.s, this.sVel, this.smoothTime, dt);
    this.focusBlend = reduced
      ? this.focusPart ? 1 : 0
      : smoothDamp(this.focusBlend, this.focusPart ? 1 : 0, this.focusVel, 0.7, dt);
    const pose = this.pose;
    this.evalSpline(this.sSmooth, pose);
    if (this.focusBlend > 0.001 && this.focusPose) {
      const fp = this.focusPose;
      const k = smoothstep(0, 1, clamp(this.focusBlend));
      pose.pos.lerp(fp.pos, k);
      pose.target.lerp(fp.target, k);
      pose.fov += (fp.fov - pose.fov) * k;
      pose.w += (fp.w - pose.w) * k;
      pose.h += (fp.h - pose.h) * k;
    }
    // portrait: bring the authored camera closer (the palm is tall and narrow), fit() pulls back if w/h need it
    if (this.aspect < 0.8) {
      const k = 1 - 0.17 * clamp((0.8 - this.aspect) / 0.3) * (1 - clamp(this.focusBlend));
      pose.pos.sub(pose.target).multiplyScalar(k).add(pose.target);
    }
    // portrait fit: wider fov for narrow screens, then pull back
    if (this.aspect < 0.8) pose.fov = Math.min(54, pose.fov * (1 + (0.8 - this.aspect) * 0.6));
    this.fit(pose);
    // yaw: user yaw + idle turntable, rotating the camera offset about Y (never beyond +-50 deg: the soil cut-away is front-only)
    const idle = !this.dragging && !this.focusPart && !reduced && performance.now() - this.lastInput > SWAY_IDLE;
    this.swayAmt = smoothDamp(this.swayAmt, idle ? 1 : 0, this.swayVel, 1.2, dt);
    if (this.swayAmt > 0.001) this.swayT += dt;
    this.sway = Math.sin((this.swayT / SWAY_PERIOD) * Math.PI * 2) * SWAY_YAW * this.swayAmt;
    this.yawSmooth = reduced ? this.yaw : smoothDamp(this.yawSmooth, this.yaw, this.yawVel, 0.25, dt);
    const yawTotal = clamp(this.yawSmooth + this.sway, -0.87, 0.87);
    if (Math.abs(yawTotal) > 1e-4) {
      const dx = pose.pos.x - pose.target.x, dz = pose.pos.z - pose.target.z;
      const c = Math.cos(yawTotal), sn = Math.sin(yawTotal);
      pose.pos.x = pose.target.x + dx * c + dz * sn;
      pose.pos.z = pose.target.z - dx * sn + dz * c;
    }
    // pointer parallax (fine pointers only)
    let px = 0, py = 0;
    if (this.fine && !reduced) {
      this.pointerS.x = smoothDamp(this.pointerS.x, this.pointer.x, this.pVelX, 0.5, dt);
      this.pointerS.y = smoothDamp(this.pointerS.y, this.pointer.y, this.pVelY, 0.5, dt);
      px = this.pointerS.x * 0.3;
      py = -this.pointerS.y * 0.15;
    }
    const cam = this.camera;
    cam.position.copy(pose.pos);
    cam.lookAt(pose.target);
    if (px || py) {
      cam.position.addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), px);
      cam.position.y += py;
    }
    if (Math.abs(cam.fov - pose.fov) > 1e-4) {
      cam.fov = pose.fov;
      cam.updateProjectionMatrix();
    }
    this.applyViewOffset(this.sSmooth);
    this.swaying = this.swayAmt > 0.001 || (idle && !reduced);
    this.moving =
      Math.abs(this.yawSmooth - this.yaw) > 1e-4 || Math.abs(this.yawVel.v) > 1e-4 ||
      Math.abs(this.sSmooth - this.s) > 5e-4 || Math.abs(this.sVel.v) > 5e-4 ||
      Math.abs(this.focusBlend - (this.focusPart ? 1 : 0)) > 1e-3 ||
      (this.fine && !reduced && (Math.abs(this.pointerS.x - this.pointer.x) > 2e-3 || Math.abs(this.pointerS.y - this.pointer.y) > 2e-3));
    return this.moving;
  }
}
