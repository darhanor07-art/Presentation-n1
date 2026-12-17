import * as THREE from 'three';
import { paintCat, CATS, CW, CH, FEET_Y } from './paint.js';
import { makeCardMaterial, makeShadowTwin, contactPool } from './litcard.js';

export { CATS };
const POSES = {
  idle: { ax: [-0.74, 2.0], ay: [0.74, 2.0], tilt: 0, lean: 0, lg: 1 },
  hold: { ax: [-0.34, 1.78], ay: [0.34, 1.78], tilt: 0, lean: 0, lg: 1, prop: 'hold' },
  point: { ax: [-0.74, 2.0], ay: [1.55, 0.95], tilt: 0.06, lean: 4, lg: 1 },
  wave: { ax: [-0.74, 2.0], ay: [1.25, 0.35], tilt: -0.05, lean: -2, lg: 1, wave: 1 },
  think: { ax: [-0.74, 2.0], ay: [0.42, 1.2], tilt: 0.1, lean: 6, lg: 1 },
  cheer: { ax: [-1.3, 0.45], ay: [1.3, 0.45], tilt: 0, lean: 0, lg: 1.4 },
  shock: { ax: [-1.0, 1.25], ay: [1.0, 1.25], tilt: -0.08, lean: -8, lg: 1.5 },
  lens: { ax: [-0.74, 2.0], ay: [1.32, 1.3], tilt: 0.05, lean: 3, lg: 1, prop: 'lens' },
  flex: { ax: [-1.15, 0.95], ay: [1.15, 0.95], tilt: 0, lean: 0, lg: 1.5 },
};
const KEYS = ['lean', 'tilt', 'lg', 'tail'];
const q = (v, s) => Math.round(v / s);
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Мысық-карточка: ctx.cat(idx, {pos, h, pose, face, side}) */
export class Cat {
  constructor(ctx, idx, o = {}) {
    this.ctx = ctx; this.def = CATS[idx]; this.idx = idx;
    this.H = o.h ?? 4.4; this.W = this.H * CW / CH;
    this.side = o.side ?? 1; this.face = o.face || 'default'; this.poseName = ''; this.cur = null; this.tgt = null;
    this.fadeTop = o.fadeTop ?? false; this.alpha = 1; this.tw = 0; this.seed = (o.seed ?? idx) * 1.7 + 0.3;
    this.cache = new Map(); this.key = ''; this.pt = 0; this.sweat = 0; this.vis = true;
    this.group = new THREE.Group(); this.group.userData.bp = 'hide';
    this.yawGroup = new THREE.Group(); this.group.add(this.yawGroup);
    this.canvas = document.createElement('canvas'); this.canvas.width = CW; this.canvas.height = CH;
    this.g = this.canvas.getContext('2d');
    this.tex = this._newTex();
    this.mat = makeCardMaterial(this.tex);
    ctx.track(this.mat);
    const geo = new THREE.PlaneGeometry(this.W, this.H); geo.translate(0, this.H * (0.5 - (CH - FEET_Y) / CH), 0);
    // табан деңгейі y=0: картаның төменгі шеті FEET_Y-тен төмен
    this.card = new THREE.Mesh(geo, this.mat); this.card.position.y = 0; this.card.renderOrder = 5; this.card.userData.bp = 'hide';
    this.card.layers.enable(1); this.card.frustumCulled = false;
    this.yawGroup.add(this.card);
    this.twinGeo = new THREE.PlaneGeometry(this.W, this.H).translate(0, this.H * (0.5 - (CH - FEET_Y) / CH), 0);
    this.twin = makeShadowTwin(this.twinGeo, this.tex); this.group.add(this.twin);
    this.pool = contactPool(); this.pool.scale.set(this.W * 0.62, 1, this.W * 0.3); this.pool.position.y = 0.025; this.group.add(this.pool);
    ctx.track(geo); ctx.track(this.twinGeo);
    if (o.pos) this.group.position.set(o.pos[0], o.pos[1] ?? 0, o.pos[2] ?? 0);
    this.setPose(o.pose || 'idle', true);
    this.shake = 0;
    if (ctx.cats) ctx.cats.push(this);
    this._blink = 2 + (this.seed % 2);
    this.phase = 0;
  }
  _newTex() { const t = new THREE.CanvasTexture(this.canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; }
  setPose(name, instant = false) {
    const P = POSES[name] || POSES.idle; this.poseName = name;
    this.tgt = { ax: P.ax.slice(), ay: P.ay.slice(), tilt: P.tilt, lean: P.lean, lg: P.lg, tail: 0 };
    this.prop = P.prop === 'lens' ? 'lens' : P.prop ? (this.def.id === 'batyr' ? 'bowl' : this.def.id === 'merekelik' ? 'gift' : null) : (this.def.id === 'kushti' && (name === 'idle' || name === 'flex') ? 'dumb' : null);
    this.wave = !!P.wave;
    if (instant || !this.cur) this.cur = { ax: P.ax.slice(), ay: P.ay.slice(), tilt: P.tilt, lean: P.lean, lg: P.lg, tail: 0 };
  }
  setFace(f) { this.face = f; }
  /** жарық бағыты → көлеңке жағы */
  _blinkShut(t) {
    const per = 3.2 + (this.seed % 1.7), k = ((t + this.seed * 3.1) % per);
    if (k > 0.33) return 0;
    const f = Math.floor(k / 0.0825);
    return f === 0 || f === 3 ? 0.5 : 1;
  }
  update(dt, t) {
    const ctx = this.ctx, cam = ctx.world.camera, gp = this.group.position;
    // жылдам, критикалық демпфирленген (≈1 с) қозғалыс
    const w = 5.5, e = Math.exp(-w * dt);
    const damp = (c, tg, vv) => { const x = c - tg, tmp = (vv.v + w * x) * dt; vv.v = (vv.v - w * tmp) * e; return tg + (x + tmp) * e; };
    const cur = this.cur, tg = this.tgt; this.vel = this.vel || {};
    const vel = (k) => (this.vel[k] = this.vel[k] || { v: 0 });
    let moved = false;
    for (const k of ['tilt', 'lean', 'lg']) { const n = damp(cur[k], tg[k], vel(k)); if (Math.abs(n - cur[k]) > 1e-5) moved = true; cur[k] = n; }
    for (const a of ['ax', 'ay']) for (let i = 0; i < 2; i++) { const n = damp(cur[a][i], tg[a][i], vel(a + i)); if (Math.abs(n - cur[a][i]) > 1e-5) moved = true; cur[a][i] = n; }
    // құйрық пен тыныс (≤1 px)
    const tail = Math.sin(t * 1.7 + this.seed) * 0.5, bob = Math.sin(t * 2.1 + this.seed) * 0.8;
    const wv = this.wave ? Math.sin(t * 9) : 0;
    // жасақ: 14 fps
    this.pt += dt;
    if (this.pt >= 1 / 14 || !this.key) {
      this.pt = 0;
      const shut = (this.face === 'default' || this.face === 'happy') ? this._blinkShut(t) : 0;
      const ay = [cur.ay[0] + wv * 0.1, cur.ay[1] + wv * 0.12];
      const key = [this.face, shut, this.prop, q(cur.ax[0], 0.03), q(cur.ax[1], 0.03), q(ay[0], 0.03), q(ay[1], 0.03), q(cur.tilt, 0.02), q(cur.lean, 1.5), q(cur.lg, 0.1), q(tail, 0.4), q(bob, 1), this.side, this.sweat ? 1 : 0, this.look || 0].join('|');
      if (key !== this.key) {
        this.key = key;
        {
          paintCat(this.g, { cat: this.def, face: this.face, shut, side: this.side, sweat: this.sweat, pose: { ax: cur.ax, ay, tilt: cur.tilt, lean: cur.lean, lg: cur.lg, tail, bob, prop: this.prop, look: this.look || 0 } });
          this.tex.needsUpdate = true;
        }
      }
    }
    // жарықтар
    const U = this.mat.uniforms, L = ctx.lights || [];
    for (let i = 0; i < 4; i++) { const l = L[i]; if (l) { U.uLP.value[i].copy(l.pos); U.uLC.value[i].set(l.col.r, l.col.g, l.col.b).multiplyScalar(l.i); } else U.uLC.value[i].set(0, 0, 0); }
    // камераға қарай (тек Y бойынша)
    const yaw = Math.atan2(cam.position.x - gp.x, cam.position.z - gp.z);
    this.yawGroup.rotation.y = yaw;
    this.group.updateMatrixWorld(true);
    const r = new THREE.Vector3(1, 0, 0).applyQuaternion(this.yawGroup.getWorldQuaternion(new THREE.Quaternion()));
    U.uRight.value.copy(r); U.uFwd.value.set(Math.sin(yaw), 0, Math.cos(yaw));
    const key = L[0];
    if (key) {
      const dir = key.pos.clone().sub(gp.clone().setY(gp.y + this.H * 0.5)).normalize();
      const dx = dir.dot(r), dy = dir.y;
      const m = Math.hypot(dx, dy) || 1; U.uRimDir.value.set(dx / m, dy / m);
      const d2 = key.pos.distanceToSquared(gp);
      const k = Math.min(1, Math.max(0.35, (key.col.r + key.col.g + key.col.b) / 3 * key.i * 100 / Math.max(d2, 16) / Math.PI * 3 * 3));
      U.uRimCol.value.set(key.col.r, key.col.g, key.col.b).multiplyScalar(1.0); U.uRimK.value = k * 0.6;
    }
    // жоғарыдан қарағанда кіші (камера төмендегенде пайда болады)
    let al = 1;
    if (this.fadeTop) { const dd = cam.position.clone().sub(gp); const el = Math.asin(Math.min(1, Math.max(-1, dd.y / dd.length()))) * 180 / Math.PI; al = 1 - sstep(52, 76, el); }
    this.alpha = al; U.uAlpha.value = al * (this.vis ? 1 : 0); this.card.visible = al > 0.01 && this.vis; this.twin.visible = al > 0.5 && this.vis;
    // жарыққа қарай көлеңке «қосы» бұрылады
    if (key) { const sd = key.pos.clone().sub(gp); this.twin.rotation.y = Math.atan2(sd.x, sd.z); }
    const hop = this.hop ? Math.abs(Math.sin(t * 7)) * 0.35 : 0;
    this.yawGroup.position.y = hop;
  }
}
